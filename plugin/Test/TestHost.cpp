// Проверка собранного VST3: загрузить, сыграть каждым пресетом аккорд и мелодию, проверить звук и отсутствие NaN,
// замерить громкость (RMS), включить автомастеринг на двух копиях, сохранить/восстановить состояние, записать WAV.
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_audio_formats/juce_audio_formats.h>
#include <array>

using namespace juce;

static std::unique_ptr<AudioPluginInstance> load (AudioPluginFormatManager& fm, const String& path, double sr, int bs)
{
    OwnedArray<PluginDescription> types;
    for (auto* f : fm.getFormats()) f->findAllTypesForFile (types, path);
    if (types.isEmpty()) return nullptr;
    String err;
    auto p = fm.createPluginInstance (*types[0], sr, bs, err);
    if (! p) std::cout << "ошибка загрузки: " << err << std::endl;
    return p;
}

// VST3 отдаёт параметры не по строковому имени ("chords"), а по номеру — хэшу имени, как его считает JUCE
static bool sameParam (const String& hostId, const String& id)
{
    return hostId == id || hostId == String ((uint32) id.hashCode() & 0x7fffffffu);
}
static bool setParam (AudioPluginInstance& p, const String& id, float value01)
{
    for (auto* prm : p.getParameters())
        if (auto* h = dynamic_cast<HostedAudioProcessorParameter*> (prm))
            if (sameParam (h->getParameterID(), id)) { h->setValueNotifyingHost (value01); return true; }
    std::cout << "нет параметра " << id << std::endl;
    return false;
}
static const char* kFxIds[] = { "drive", "crush", "eq", "filter", "comp", "phaser", "flanger", "chorus", "tremolo", "delay", "width", "reverb", "pan" };
static void allFx (AudioPluginInstance& p, bool on) { for (auto* f : kFxIds) setParam (p, String (f) + "_on", on ? 1.0f : 0.0f); }

struct Stats { double rms = 0, peak = 0; bool bad = false; };

// сила частоты f в сигнале (алгоритм Гёрцеля) — «слышна ли нота»
static double tone (const AudioBuffer<float>& b, int from, int to, double f, double sr)
{
    const double w = 2 * MathConstants<double>::pi * f / sr, c = 2 * std::cos (w);
    double s1 = 0, s2 = 0;
    for (int i = from; i < to; ++i) { const double x = 0.5 * (b.getSample (0, i) + b.getSample (1, i)), s = x + c * s1 - s2; s2 = s1; s1 = s; }
    return std::sqrt (s1 * s1 + s2 * s2 - c * s1 * s2) / jmax (1, to - from);
}
// сколько нот аккорда C3–E3–G3–B3 звучит (ноты не тише 12% от самой громкой)
static int chordNotes (const AudioBuffer<float>& b, double sr)
{
    const int notes[] = { 48, 52, 55, 59 };
    double m[4], mx = 0;
    for (int k = 0; k < 4; ++k) { m[k] = tone (b, (int) (0.25 * sr), (int) (0.85 * sr), 440 * std::pow (2.0, (notes[k] - 69) / 12.0), sr); mx = jmax (mx, m[k]); }
    int n = 0; for (double x : m) if (x > 0.12 * mx && mx > 1e-6) ++n;
    return n;
}

static Stats render (AudioPluginInstance& p, double sr, int bs, double seconds, std::function<void (MidiBuffer&, int64)> midiAt, AudioBuffer<float>* capture)
{
    Stats s;
    AudioBuffer<float> buf (2, bs);
    const int64 total = (int64) (seconds * sr);
    double sum = 0; int64 n = 0; double maxWin = 0, win = 0; int winN = 0;
    for (int64 pos = 0; pos < total; pos += bs)
    {
        MidiBuffer mb; midiAt (mb, pos);
        buf.clear();
        p.processBlock (buf, mb);
        for (int c = 0; c < 2; ++c)
            for (int i = 0; i < bs; ++i)
            {
                const float x = buf.getSample (c, i);
                if (! std::isfinite (x)) s.bad = true;
                s.peak = jmax (s.peak, (double) std::abs (x));
                sum += x * x; ++n; win += x * x; ++winN;
            }
        if (winN >= (int) (0.05 * sr) * 2) { maxWin = jmax (maxWin, std::sqrt (win / winN)); win = 0; winN = 0; }
        if (capture) { const int at = (int) pos; if (at + bs <= capture->getNumSamples()) for (int c = 0; c < 2; ++c) capture->copyFrom (c, at, buf, c, 0, bs); }
    }
    s.rms = maxWin;
    return s;
}

int main (int argc, char** argv)
{
    ScopedJuceInitialiser_GUI gui;
    if (argc < 2) { std::cout << "usage: JLTestHost <plugin.vst3> [out.wav]" << std::endl; return 2; }
    const String path = String::fromUTF8 (argv[1]);
    AudioPluginFormatManager fm;
    fm.addFormat (std::make_unique<VST3PluginFormat>());
    const double sr = 48000; const int bs = 256;
    auto p = load (fm, path, sr, bs);
    if (! p) { std::cout << "FAIL: плагин не загрузился" << std::endl; return 1; }
    p->setPlayConfigDetails (0, 2, sr, bs);
    p->prepareToPlay (sr, bs);
    std::cout << "загружен: " << p->getName() << ", программ: " << p->getNumPrograms() << ", параметров: " << p->getParameters().size() << std::endl;

    int fails = 0;
    const int np = p->getNumPrograms();
    if (std::getenv ("JL_PARAMS"))
        for (auto* prm : p->getParameters())
            if (auto* h = dynamic_cast<HostedAudioProcessorParameter*> (prm))
                if (h->getName (60).containsIgnoreCase ("аккорд") || h->getName (60).containsIgnoreCase ("chord") || h->getName (60).containsIgnoreCase ("автомас"))
                    std::cout << "param id='" << h->getParameterID() << "' name='" << h->getName (60) << "'" << std::endl;
    // каждый пресет: аккорд + короткая мелодия
    auto midiFn = [&] (MidiBuffer& mb, int64 pos)
    {
        auto at = [&] (double t, const MidiMessage& m) { const int64 s = (int64) (t * sr); if (s >= pos && s < pos + bs) mb.addEvent (m, (int) (s - pos)); };
        const int chord[] = { 48, 52, 55, 59 };
        for (int k : chord) { at (0.0, MidiMessage::noteOn (1, k, (uint8) 100)); at (1.0, MidiMessage::noteOff (1, k)); }
        const int mel[] = { 60, 62, 64, 67, 69, 72 };
        for (int i = 0; i < 6; ++i) { at (1.2 + i * 0.2, MidiMessage::noteOn (1, mel[i], (uint8) 90)); at (1.38 + i * 0.2, MidiMessage::noteOff (1, mel[i])); }
    };
    for (int i = 0; i < np; ++i)
    {
        p->setCurrentProgram (i);
        // эффекты пресета применяются по таймеру — дать ему сработать
        MessageManager::getInstance()->runDispatchLoopUntil (150);
        p->reset();
        const auto t0 = Time::getMillisecondCounterHiRes();
        auto st = render (*p, sr, bs, 3.0, midiFn, nullptr);
        const double cpu = (Time::getMillisecondCounterHiRes() - t0) / 3000.0 * 100;
        const bool silent = st.peak < 1e-3;
        if (st.bad || silent || st.peak > 4) ++fails;
        std::cout << String (i).paddedLeft (' ', 2) << " " << p->getProgramName (i).paddedRight (' ', 22)
                  << " rms50=" << String (st.rms, 3) << " peak=" << String (st.peak, 3) << " cpu=" << String (cpu, 1) << "%"
                  << (st.bad ? "  NaN!" : "") << (silent ? "  ТИШИНА!" : "") << (st.peak > 4 ? "  ПЕРЕГРУЗ!" : "") << std::endl;
    }

    // одноголосные пресеты: без «Играть аккордами» звучит одна нота аккорда, с ним — все
    std::vector<int> monoPresets;
    {
        auto chordOnly = [&] (MidiBuffer& mb, int64 pos)
        {
            auto at = [&] (double t, const MidiMessage& m) { const int64 s = (int64) (t * sr); if (s >= pos && s < pos + bs) mb.addEvent (m, (int) (s - pos)); };
            const int chord[] = { 48, 52, 55, 59 };
            for (int i = 0; i < 4; ++i) { at (0.0 + i * 0.008, MidiMessage::noteOn (1, chord[i], (uint8) 100)); at (1.0, MidiMessage::noteOff (1, chord[i])); }
        };
        int chordFails = 0;
        String line;
        for (int i = 0; i < np; ++i)
        {
            int got[2];
            for (int ch = 0; ch < 2; ++ch)
            {
                p->setCurrentProgram (i); setParam (*p, "chords", (float) ch);
                MessageManager::getInstance()->runDispatchLoopUntil (60);
                allFx (*p, false);   // без эффектов: эхо и реверб не мешают считать ноты
                MessageManager::getInstance()->runDispatchLoopUntil (60);
                p->reset();
                AudioBuffer<float> cap (2, (int) (sr * 1.2)); cap.clear();
                render (*p, sr, bs, 1.2, chordOnly, &cap);
                got[ch] = chordNotes (cap, sr);
            }
            if (got[0] <= 1 && got[1] >= 3) { monoPresets.push_back (i); line << i << " "; }
            else if (got[0] <= 1 && got[1] <= 1) std::cout << "  " << i << " " << p->getProgramName (i) << ": аккорд не различить (шум, арпеджио или притяжение к гамме)" << std::endl;
        }
        setParam (*p, "chords", 0.0f);
        std::cout << "одноголосные пресеты (1 нота из 4, с «Играть аккордами» — все): " << (int) monoPresets.size() << " [" << line.trim() << "]"
                  << (chordFails ? "  FAIL" : "  OK") << std::endl;
        if (chordFails || monoPresets.empty()) ++fails;
    }

    // сложная партия из файла событий (мс, статус, нота, сила) → WAV без и с «Играть аккордами»
    if (argc >= 4 && ! monoPresets.empty())
    {
        auto js = JSON::parse (File (String::fromUTF8 (argv[3])));
        std::vector<std::array<int, 4>> ev;
        if (auto* a = js.getArray()) for (auto& e : *a) ev.push_back ({ (int) e[0], (int) e[1], (int) e[2], (int) e[3] });
        const double len = ev.empty() ? 1 : ev.back()[0] / 1000.0 + 1.5;
        auto play = [&] (MidiBuffer& mb, int64 pos)
        {
            for (auto& e : ev)
            {
                const int64 s = (int64) (e[0] / 1000.0 * sr);
                if (s >= pos && s < pos + bs) mb.addEvent (e[3] > 0 ? MidiMessage::noteOn (1, e[2], (uint8) e[3]) : MidiMessage::noteOff (1, e[2]), (int) (s - pos));
            }
        };
        const File dir = File (String::fromUTF8 (argv[2])).getParentDirectory();
        for (int ch = 0; ch < 2; ++ch)
        {
            p->setCurrentProgram (monoPresets[0]); MessageManager::getInstance()->runDispatchLoopUntil (150);
            setParam (*p, "chords", (float) ch); MessageManager::getInstance()->runDispatchLoopUntil (60); p->reset();
            AudioBuffer<float> cap (2, (int) (sr * len)); cap.clear();
            auto st2 = render (*p, sr, bs, len, play, &cap);
            const File f = dir.getChildFile (String ("plugin_complex_") + (ch ? "chords" : "mono") + ".wav"); f.deleteFile();
            WavAudioFormat wav;
            if (auto os = std::unique_ptr<OutputStream> (f.createOutputStream()))
                if (auto w = std::unique_ptr<AudioFormatWriter> (wav.createWriterFor (os.get(), sr, 2, 16, {}, 0)))
                { os.release(); w->writeFromAudioSampleBuffer (cap, 0, cap.getNumSamples()); }
            std::cout << "сложная партия, " << p->getProgramName (monoPresets[0]) << (ch ? ", аккорды" : ", одна нота") << ": peak=" << String (st2.peak, 3)
                      << (st2.bad ? " NaN!" : "") << " → " << f.getFileName() << std::endl;
            if (st2.bad) ++fails;
        }
        setParam (*p, "chords", 0.0f);
    }

    // сцены и «кубик»: прогнать звук через все эффекты сразу
    allFx (*p, true);
    MessageManager::getInstance()->runDispatchLoopUntil (300);
    auto all = render (*p, sr, bs, 4.0, midiFn, nullptr);
    std::cout << "все 13 эффектов сразу: rms50=" << String (all.rms, 3) << " peak=" << String (all.peak, 3) << (all.bad ? " NaN!" : "") << std::endl;
    if (all.bad || all.peak < 1e-3) ++fails;

    // состояние: сохранить → поменять → восстановить
    MemoryBlock state; p->setCurrentProgram (3); MessageManager::getInstance()->runDispatchLoopUntil (150);
    p->getStateInformation (state);
    p->setCurrentProgram (10); MessageManager::getInstance()->runDispatchLoopUntil (150);
    p->setStateInformation (state.getData(), (int) state.getSize());
    MessageManager::getInstance()->runDispatchLoopUntil (150);
    std::cout << "состояние восстановлено: программа " << p->getCurrentProgram() << (p->getCurrentProgram() == 3 ? " OK" : " FAIL") << std::endl;
    if (p->getCurrentProgram() != 3) ++fails;

    // автомастеринг: две копии (бас и соло) находят друг друга
    auto q = load (fm, path, sr, bs);
    if (q)
    {
        q->setPlayConfigDetails (0, 2, sr, bs); q->prepareToPlay (sr, bs);
        p->setCurrentProgram (0);   // саб
        q->setCurrentProgram (25);  // синтвейв
        MessageManager::getInstance()->runDispatchLoopUntil (200);
        setParam (*p, "auto", 1.0f); setParam (*q, "auto", 1.0f);
        using MF = std::function<void (MidiBuffer&, int64)>;
        auto held = [] (int note, bool first) -> MF
        { return [note, first] (MidiBuffer& mb, int64 pos) { if (first && pos == 0) mb.addEvent (MidiMessage::noteOn (1, note, (uint8) 100), 0); }; };
        Stats a, b;
        for (int k = 0; k < 40; ++k)   // 4 секунды, таймеры автомастеринга идут по 100 мс
        {
            a = render (*p, sr, bs, 0.1, held (36, k == 0), nullptr);
            b = render (*q, sr, bs, 0.1, held (72, k == 0), nullptr);
            MessageManager::getInstance()->runDispatchLoopUntil (100);
        }
        std::cout << "автомастеринг: бас rms50=" << String (a.rms, 3) << " (" << String (Decibels::gainToDecibels (a.rms), 1) << " дБ), соло rms50=" << String (b.rms, 3)
                  << " (" << String (Decibels::gainToDecibels (b.rms), 1) << " дБ)" << std::endl;
        if (a.bad || b.bad) ++fails;
        q->releaseResources();
    }

    // WAV: демо нескольких пресетов
    if (argc >= 3)
    {
        setParam (*p, "auto", 0.0f);
        const int demo[] = { 0, 4, 14, 24, 33, 43 };
        AudioBuffer<float> out (2, (int) (sr * 3.2) * 6); out.clear();
        int off = 0;
        for (int d : demo)
        {
            p->setCurrentProgram (d); MessageManager::getInstance()->runDispatchLoopUntil (150); p->reset();
            AudioBuffer<float> cap (2, (int) (sr * 3.2)); cap.clear();
            render (*p, sr, bs, 3.2, midiFn, &cap);
            for (int c = 0; c < 2; ++c) out.copyFrom (c, off, cap, c, 0, cap.getNumSamples());
            off += cap.getNumSamples();
        }
        File f (String::fromUTF8 (argv[2])); f.deleteFile();
        WavAudioFormat wav;
        if (auto os = std::unique_ptr<OutputStream> (f.createOutputStream()))
            if (auto w = std::unique_ptr<AudioFormatWriter> (wav.createWriterFor (os.get(), sr, 2, 16, {}, 0)))
            { os.release(); w->writeFromAudioSampleBuffer (out, 0, out.getNumSamples()); }
        std::cout << "WAV: " << f.getFullPathName() << std::endl;
    }

    p->releaseResources();
    if (fails == 0) std::cout << "ИТОГ: OK" << std::endl; else std::cout << "ИТОГ: ОШИБОК " << fails << std::endl;
    return fails == 0 ? 0 : 1;
}
