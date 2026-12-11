#include "PluginProcessor.h"
#include "PluginEditor.h"
#include <BinaryData.h>

using namespace jl;

static const char* kRoleChoices[] = { "по пресету", "бас", "соло", "клавиши", "пэд", "перкуссия" };

// гаммы для экспериментальных звуков: ноты гаммы, «родительский» лад (для поиска тональности) и тонический аккорд
struct HScale { const char* name; std::vector<int> iv, parent, chord; };
static const HScale kHScales[] = {
    { "минорная пентатоника", { 0, 3, 5, 7, 10 }, { 0, 2, 3, 5, 7, 8, 10 }, { 0, 3, 7, 10 } },
    { "мажорная пентатоника", { 0, 2, 4, 7, 9 }, { 0, 2, 4, 5, 7, 9, 11 }, { 0, 4, 7, 9 } },
    { "блюзовая гамма", { 0, 3, 5, 6, 7, 10 }, { 0, 2, 3, 5, 7, 8, 10 }, { 0, 3, 7, 10 } },
    { "мажор", { 0, 2, 4, 5, 7, 9, 11 }, { 0, 2, 4, 5, 7, 9, 11 }, { 0, 4, 7, 11 } },
    { "минор", { 0, 2, 3, 5, 7, 8, 10 }, { 0, 2, 3, 5, 7, 8, 10 }, { 0, 3, 7, 10 } },
    { "дорийский", { 0, 2, 3, 5, 7, 9, 10 }, { 0, 2, 3, 5, 7, 9, 10 }, { 0, 3, 7, 10 } },
};
static const char* kKeyNames[] = { "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B" };

static int snapMidi (int m, const std::vector<int>& pcs)
{
    auto in = [&] (int x) { return std::find (pcs.begin(), pcs.end(), ((x % 12) + 12) % 12) != pcs.end(); };
    for (int d = 0; d < 7; ++d)
    {
        if (in (m - d)) return m - d;   // при равенстве — вниз, как в программе
        if (in (m + d)) return m + d;
    }
    return m;
}

std::vector<Patch> JazzSynthProcessor::loadPatches()
{
    std::vector<Patch> out;
    const juce::String src = juce::String::fromUTF8 (BinaryData::patches_js, BinaryData::patches_jsSize);
    const int a = src.indexOfChar ('['), b = src.lastIndexOfChar (']');
    if (a < 0 || b <= a) return out;
    const auto parsed = juce::JSON::parse (src.substring (a, b + 1));
    if (auto* arr = parsed.getArray())
        for (auto& p : *arr) out.push_back (Patch::fromVar (p));
    return out;
}

juce::AudioProcessorValueTreeState::ParameterLayout JazzSynthProcessor::createLayout (const std::vector<Patch>& patches)
{
    using namespace juce;
    AudioProcessorValueTreeState::ParameterLayout L;
    StringArray names;
    for (auto& p : patches) names.add (T (p.name));
    int def = 0;
    for (int i = 0; i < (int) patches.size(); ++i) if (patches[(size_t) i].id == "k_ep") def = i;
    L.add (std::make_unique<AudioParameterChoice> (ParameterID { "preset", 1 }, T ("Пресет"), names, def));
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "volume", 1 }, T ("Громкость"), NormalisableRange<float> (-30, 6, 0.1f), 0.0f,
                                                  AudioParameterFloatAttributes().withLabel (T ("дБ"))));
    L.add (std::make_unique<AudioParameterInt> (ParameterID { "octave", 1 }, T ("Октава"), -3, 3, 0));
    auto mulRange = [] { NormalisableRange<float> r (0.25f, 4.0f, 0.01f); r.setSkewForCentre (1.0f); return r; };
    auto mulAttr = AudioParameterFloatAttributes().withStringFromValueFunction ([] (float v, int) { return T ("×") + String (v, 2); });
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "attack", 1 }, T ("Атака"), mulRange(), 1.0f, mulAttr));
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "release", 1 }, T ("Затухание"), mulRange(), 1.0f, mulAttr));
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "bright", 1 }, T ("Яркость"), NormalisableRange<float> (-3, 3, 0.01f), 0.0f,
                                                  AudioParameterFloatAttributes().withStringFromValueFunction ([] (float v, int) { return (v > 0 ? "+" : "") + String (v, 1) + T (" окт"); })));
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "reso", 1 }, T ("Резонанс"), mulRange(), 1.0f, mulAttr));
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "glide", 1 }, T ("Глайд"), NormalisableRange<float> (0, 0.5f, 0.005f), 0.0f,
                                                  AudioParameterFloatAttributes().withStringFromValueFunction ([] (float v, int) { return String (roundToInt (v * 1000)) + T (" мс"); })));
    L.add (std::make_unique<AudioParameterFloat> (ParameterID { "vibrato", 1 }, T ("Вибрато"), NormalisableRange<float> (0, 60, 1), 0.0f,
                                                  AudioParameterFloatAttributes().withLabel (T ("цент"))));
    L.add (std::make_unique<AudioParameterBool> (ParameterID { "auto", 1 }, T ("Автомастеринг"), false));
    L.add (std::make_unique<AudioParameterBool> (ParameterID { "chords", 1 }, T ("Играть аккордами"), false));
    StringArray roles; for (auto* r : kRoleChoices) roles.add (T (r));
    L.add (std::make_unique<AudioParameterChoice> (ParameterID { "role", 1 }, T ("Роль в миксе"), roles, 0));
    StringArray keys { T ("Авто") }; for (auto* k : kKeyNames) keys.add (k);
    L.add (std::make_unique<AudioParameterChoice> (ParameterID { "hkey", 1 }, T ("Тональность"), keys, 0));
    StringArray scales; for (auto& s : kHScales) scales.add (T (s.name));
    L.add (std::make_unique<AudioParameterChoice> (ParameterID { "hscale", 1 }, T ("Лад"), scales, 0));

    // эффекты: значения по умолчанию — FX_DEFAULT из app.js
    const auto fxData = JSON::parse (String::fromUTF8 (BinaryData::fxdata_json, BinaryData::fxdata_jsonSize));
    const auto defs = fxData["defaults"];
    for (auto& F : fxDefs())
    {
        const auto d = defs[F.id];
        auto group = std::make_unique<AudioProcessorParameterGroup> (F.id, T (F.name), "|");
        group->addChild (std::make_unique<AudioParameterBool> (ParameterID { pid (F.id, "on"), 1 }, T (F.name) + T (": вкл"), (bool) d["on"]));
        for (auto& P : F.p)
        {
            const String id = pid (F.id, P.key), name = T (F.name) + ": " + T (P.label);
            if (P.kind == K_BOOL)
                group->addChild (std::make_unique<AudioParameterBool> (ParameterID { id, 1 }, name, (bool) d[P.key]));
            else if (P.kind == K_CHOICE)
            {
                StringArray opts; int di = 0;
                for (size_t k = 0; k < P.opts.size(); ++k) { opts.add (T (P.opts[k].second)); if (U (P.opts[k].first) == d[P.key].toString()) di = (int) k; }
                group->addChild (std::make_unique<AudioParameterChoice> (ParameterID { id, 1 }, name, opts, di));
            }
            else
            {
                const int fmt = P.fmt;
                group->addChild (std::make_unique<AudioParameterFloat> (ParameterID { id, 1 }, name, NormalisableRange<float> (P.mn, P.mx, P.step),
                                                                         (float) (double) d[P.key],
                                                                         AudioParameterFloatAttributes().withStringFromValueFunction ([fmt] (float v, int) { return fmtValue (fmt, v); })));
            }
        }
        L.add (std::move (group));
    }
    return L;
}

static std::vector<Patch> gPatchesForLayout;

JazzSynthProcessor::JazzSynthProcessor()
    : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true)),
      apvts (*this, nullptr, "JazzSynth", createLayout (gPatchesForLayout = loadPatches())),
      patches (gPatchesForLayout)
{
    fxData = juce::JSON::parse (juce::String::fromUTF8 (BinaryData::fxdata_json, BinaryData::fxdata_jsonSize));
    if (auto* sc = fxData["scenes"].getDynamicObject())
        for (auto& p : sc->getProperties()) { sceneIds.add (p.name.toString()); sceneNames.add (p.value["name"].toString()); }   // имя сцены переводит редактор
    fx.bind (apvts);
    pPreset = apvts.getRawParameterValue ("preset"); pVolume = apvts.getRawParameterValue ("volume");
    pAttack = apvts.getRawParameterValue ("attack"); pRelease = apvts.getRawParameterValue ("release");
    pBright = apvts.getRawParameterValue ("bright"); pReso = apvts.getRawParameterValue ("reso");
    pGlide = apvts.getRawParameterValue ("glide"); pVib = apvts.getRawParameterValue ("vibrato");
    pOctave = apvts.getRawParameterValue ("octave"); pAuto = apvts.getRawParameterValue ("auto"); pRole = apvts.getRawParameterValue ("role");
    pHKey = apvts.getRawParameterValue ("hkey"); pHScale = apvts.getRawParameterValue ("hscale");
    pChords = apvts.getRawParameterValue ("chords");
    for (auto& c : ccOff) c.store (false);
    // эффекты пресета по умолчанию
    appliedPreset = currentPreset();
    if (juce::isPositiveAndBelow (appliedPreset, (int) patches.size())) applyFxVar (patches[(size_t) appliedPreset].fx, false);
    autoMember.name = getProgramName (appliedPreset);
    AutoRegistry::get().add (&autoMember);
    for (auto& c : ccSlot) c.store (-1);
    for (auto& g : learnGot) g.store (false);
    for (auto& k : knobPending) k.store (-1.0f);
    knobTimer.fn = [this] { applyKnobs(); };
    knobTimer.startTimerHz (30);
    startTimerHz (10);
}

JazzSynthProcessor::~JazzSynthProcessor()
{
    stopTimer();
    knobTimer.stopTimer();
    AutoRegistry::get().remove (&autoMember);
}

bool JazzSynthProcessor::isBusesLayoutSupported (const BusesLayout& layouts) const
{
    return layouts.getMainOutputChannelSet() == juce::AudioChannelSet::stereo();
}

void JazzSynthProcessor::prepareToPlay (double sampleRate, int samplesPerBlock)
{
    sr = sampleRate;
    tables.build (sr);
    for (auto& v : voices) { v.prepare (sr); v.active = false; }
    work.setSize (2, juce::jmax (1, samplesPerBlock));
    fx.prepare (sr, juce::jmax (1, samplesPerBlock));
    fx.updateReverbIR();
    autoStage.prepare (sr, juce::jmax (1, samplesPerBlock));
    monoHeld.clear(); lastMono = -1;
}

int JazzSynthProcessor::effectiveRole() const
{
    const int r = juce::roundToInt (pRole->load());
    if (r > 0) { static const int map[] = { R_KEYS, R_BASS, R_LEAD, R_KEYS, R_PAD, R_PERC }; return map[juce::jlimit (0, 5, r)]; }
    const int p = currentPreset();
    return juce::isPositiveAndBelow (p, (int) patches.size()) ? patches[(size_t) p].role : R_KEYS;
}

// ---------------- тональность для экспериментальных звуков ----------------
int JazzSynthProcessor::harmonyRoot() const
{
    const int k = juce::roundToInt (pHKey->load());
    return k <= 0 ? autoKey.load() : k - 1;
}

std::vector<int> JazzSynthProcessor::harmonyPcs (int mode) const
{
    const auto& S = kHScales[juce::jlimit (0, 5, juce::roundToInt (pHScale->load()))];
    const int r = harmonyRoot();
    std::vector<int> out;
    for (int iv : (mode == 2 ? S.chord : S.iv)) out.push_back ((r + iv) % 12);
    std::sort (out.begin(), out.end());
    return out;
}

juce::String JazzSynthProcessor::harmonyText() const
{
    const auto& S = kHScales[juce::jlimit (0, 5, juce::roundToInt (pHScale->load()))];
    juce::String s = juce::String (kKeyNames[harmonyRoot()]) + " " + T (S.name);
    if (juce::roundToInt (pHKey->load()) <= 0) s << T ("\n(тональность найдена по твоей игре)");
    return s;
}

// «Авто»: копим, какие ноты играешь (старые забываются), и ищем тонику, в гамме которой больше всего сыгранного
void JazzSynthProcessor::learnNote (int note)
{
    for (auto& h : pcHist) h *= 0.93f;
    pcHist[note % 12] += 1.0f;
    const auto& S = kHScales[juce::jlimit (0, 5, juce::roundToInt (pHScale->load()))];
    auto score = [&] (int r) {
        float sc = 0;
        for (int iv : S.parent) sc += pcHist[(r + iv) % 12];
        return sc + 0.6f * pcHist[r] + 0.3f * pcHist[(r + 7) % 12];
    };
    int best = autoKey.load();
    float bestSc = score (best) + 0.25f;   // небольшой запас, чтобы тональность не прыгала от каждой ноты
    for (int r = 0; r < 12; ++r) if (score (r) > bestSc) { best = r; bestSc = score (r); }
    autoKey.store (best);
}

// ---------------- MIDI и голоса ----------------
void JazzSynthProcessor::noteOn (int note, float vel)
{
    const int pi = currentPreset();
    if (! juce::isPositiveAndBelow (pi, (int) patches.size())) return;
    const Patch& P = patches[(size_t) pi];
    note = juce::jlimit (0, 127, note + 12 * juce::roundToInt (pOctave->load()));
    learnNote (note);
    const int keyNote = note;   // нажатая клавиша
    std::vector<int> pcs;
    if (P.snap)
    {   // экспериментальный звук: нота притягивается к гамме (или аккорду) — фальшивых нот не бывает
        pcs = harmonyPcs (P.snap);
        note = juce::jlimit (0, 127, snapMidi (note, pcs));
    }
    auto setup = [&] (Voice* slot) {
        slot->key = keyNote;
        if (P.snap && ! P.arpDeg.empty())
        {   // арпеджио по ступеням гаммы: «случайные» мелодии тоже в тональности
            const int n = (int) pcs.size(), base = note - note % 12;
            int i0 = (int) (std::find (pcs.begin(), pcs.end(), note % 12) - pcs.begin()); if (i0 >= n) i0 = 0;
            slot->arpN = Voice::MAXARP;
            for (int k = 0; k < Voice::MAXARP; ++k)
            {
                int d = P.arpRand ? (k == 0 ? 0 : P.arpDeg[(size_t) rand.nextInt ((int) P.arpDeg.size())]) : P.arpDeg[(size_t) (k % (int) P.arpDeg.size())];
                if (! P.arpRand && k >= (int) P.arpDeg.size()) { slot->arpN = (int) P.arpDeg.size(); break; }
                const int kk = i0 + d, o = (int) std::floor ((double) kk / n);
                slot->arpS[k] = (float) (base + 12 * o + pcs[(size_t) (kk - o * n)] - note);
            }
        }
    };
    if (P.mono && pChords->load() < 0.5f)
    {
        monoHeld.erase (std::remove (monoHeld.begin(), monoHeld.end(), keyNote), monoHeld.end());
        bool sounding = false;
        for (auto& v : voices) if (v.active && ! v.releasing) { sounding = true; v.release (macro); }
        monoHeld.push_back (keyNote);
        Voice* slot = nullptr;
        for (auto& v : voices) if (! v.active) { slot = &v; break; }
        if (slot == nullptr) { slot = &voices[0]; for (auto& v : voices) if (v.age < slot->age) slot = &v; }
        slot->start (P, tables, note, vel, (sounding || P.glide > 0) ? lastMono : -1.0f, macro, ++noteCounter);
        setup (slot);
        lastMono = (float) note;
        return;
    }
    for (auto& v : voices) if (v.active && v.key == keyNote && ! v.releasing) v.release (macro);
    Voice* slot = nullptr;
    for (auto& v : voices) if (! v.active) { slot = &v; break; }
    if (slot == nullptr) // занять самый старый голос, лучше уже затухающий
    {
        for (auto& v : voices) if (v.releasing && (slot == nullptr || v.age < slot->age)) slot = &v;
        if (slot == nullptr) { slot = &voices[0]; for (auto& v : voices) if (v.age < slot->age) slot = &v; }
    }
    slot->start (P, tables, note, vel, -1.0f, macro, ++noteCounter);
    setup (slot);
}

void JazzSynthProcessor::noteOff (int note)
{
    note = juce::jlimit (0, 127, note + 12 * juce::roundToInt (pOctave->load()));
    const int pi = currentPreset();
    const bool mono = isMonoNow (pi);
    if (mono && ! monoHeld.empty())
    {
        const bool wasTop = monoHeld.back() == note;
        monoHeld.erase (std::remove (monoHeld.begin(), monoHeld.end(), note), monoHeld.end());
        if (wasTop && ! monoHeld.empty())
        {   // легато: возвращаемся к ещё зажатой клавише
            const int back = monoHeld.back();
            monoHeld.pop_back();
            for (auto& v : voices) if (v.active && v.key == note && ! v.releasing) v.release (macro);
            noteOn (back - 12 * juce::roundToInt (pOctave->load()), 0.8f);
            return;
        }
    }
    for (auto& v : voices)
        if (v.active && v.key == note && ! v.releasing)
        {
            if (sustain) v.sustained = true;
            else v.release (macro);
        }
}

void JazzSynthProcessor::handleMidi (const juce::MidiMessage& m)
{
    if (m.isNoteOn()) noteOn (m.getNoteNumber(), m.getFloatVelocity());
    else if (m.isNoteOff()) noteOff (m.getNoteNumber());
    else if (m.isSustainPedalOn()) sustain = true;
    else if (m.isSustainPedalOff())
    {
        sustain = false;
        for (auto& v : voices) if (v.active && v.sustained) { v.sustained = false; v.release (macro); }
    }
    else if (m.isPitchWheel()) macro.bendCents = (m.getPitchWheelValue() - 8192) / 8192.0f * 200.0f;
    else if (m.isController() && m.getControllerNumber() == 1) macro.modWheel = m.getControllerValue() / 127.0f;
    else if (m.isAllNotesOff() || m.isAllSoundOff())
    {
        for (auto& v : voices) { if (m.isAllSoundOff()) v.active = false; else v.release (macro); }
        monoHeld.clear(); sustain = false;
    }
    else if (m.isController()) onKnobCC (m.getControllerNumber(), m.getControllerValue());
}

// ---------------- крутилки ----------------
// Как Multilink в FL Studio: крутишь ручки по очереди — они встают на эффекты по порядку.
// Без настройки: известные раскладки (Akai MPK mini 70–77, Novation Launchkey 21–28, Arturia MiniLab…)
// и стандартные номера GM (91 — реверб, 93 — хорус, 74 — фильтр, 7 — громкость) подключаются сами.
juce::String JazzSynthProcessor::knobName (int i)
{
    static const char* n[] = { "Реверб", "Эхо", "Хорус", "Фильтр", "Перегруз", "8-бит", "Фейзер", "Громкость" };
    return juce::isPositiveAndBelow (i, NKNOB) ? T (n[i]) : juce::String();
}
static bool knobSkip (int cc)
{
    static const int s[] = { 0, 1, 2, 4, 6, 32, 38, 64, 65, 66, 67, 68, 69, 84, 96, 97, 98, 99, 100, 101 };
    if (cc >= 120) return true;
    for (int x : s) if (x == cc) return true;
    return false;
}
void JazzSynthProcessor::startKnobLearn()
{
    for (auto& g : learnGot) g.store (false);
    knobLearn.store (0);
}
void JazzSynthProcessor::onKnobCC (int cc, int value)
{
    if (! juce::isPositiveAndBelow (cc, 128) || knobSkip (cc) || ! knobsOn.load()) return;
    const int L = knobLearn.load();
    if (L >= 0 && ! learnGot[cc].load())
    {
        for (auto& c : ccSlot) if (c.load() == L) c.store (-1);
        ccSlot[cc].store (L); learnGot[cc].store (true); ccOff[cc].store (false);
        knobLearn.store (L < NKNOB - 1 ? L + 1 : -1);
        knobMapDirty.store (true);
    }
    else if (ccSlot[cc].load() < 0)
    {
        if (ccOff[cc].load()) return;   // ручку отключили крестиком — сама не подключается
        static const int banks[][NKNOB] = { { 70, 71, 72, 73, 74, 75, 76, 77 }, { 21, 22, 23, 24, 25, 26, 27, 28 }, { 74, 71, 76, 77, 93, 18, 19, 16 },
                                            { 14, 15, 16, 17, 18, 19, 20, 21 }, { 102, 103, 104, 105, 106, 107, 108, 109 } };
        auto taken = [this] (int s) { for (auto& c : ccSlot) if (c.load() == s) return true; return false; };
        int s = cc == 91 ? 0 : cc == 93 ? 2 : cc == 74 ? 3 : cc == 7 ? 7 : -1;
        if (s < 0) for (auto& b : banks) { for (int k = 0; k < NKNOB; ++k) if (b[k] == cc) { s = k; break; } if (s >= 0) break; }
        if (s < 0 || taken (s)) { s = -1; for (int k = 0; k < NKNOB; ++k) if (! taken (k)) { s = k; break; } }
        if (s < 0) return;
        ccSlot[cc].store (s);
        knobMapDirty.store (true);
    }
    const int s = ccSlot[cc].load();
    if (s >= 0) knobPending[s].store (value / 127.0f);
}
void JazzSynthProcessor::applyKnobs()
{
    for (int i = 0; i < NKNOB; ++i)
    {
        const float x = knobPending[i].exchange (-1.0f);
        if (x < 0) continue;
        auto on = [this] (const char* id, bool v) { setParam (id, v ? 1.0f : 0.0f); };
        switch (i)
        {
            case 0: on ("reverb_on", x > 0.01f); setParam ("reverb_mix", x * 0.8f); break;
            case 1: on ("delay_on", x > 0.01f); setParam ("delay_mix", x * 0.7f); break;
            case 2: on ("chorus_on", x > 0.01f); setParam ("chorus_mix", x); break;
            case 3:
            {
                const bool f = x < 0.98f;
                if (f && apvts.getRawParameterValue ("filter_on")->load() < 0.5f) { setParam ("filter_type", 0); setParam ("filter_depth", 0); }
                on ("filter_on", f); setParam ("filter_cutoff", 0.2f + 0.8f * x); break;
            }
            case 4: on ("drive_on", x > 0.02f); setParam ("drive_amount", x); break;
            case 5: on ("crush_on", x > 0.02f); setParam ("crush_bits", (float) juce::roundToInt (16.0f - 13.0f * x)); setParam ("crush_mix", 1.0f); break;
            case 6: on ("phaser_on", x > 0.02f); setParam ("phaser_mix", x); break;
            case 7: setParam ("volume", -30.0f + 36.0f * x); break;
            default: break;
        }
    }
    if (knobMapDirty.exchange (false)) storeKnobMap();
}
void JazzSynthProcessor::storeKnobMap()
{
    juce::StringArray a, off;
    for (int c = 0; c < 128; ++c) if (ccSlot[c].load() >= 0) a.add (juce::String (c) + ":" + juce::String (ccSlot[c].load()));
    for (int c = 0; c < 128; ++c) if (ccOff[c].load()) off.add (juce::String (c));
    apvts.state.setProperty ("knobmap", a.joinIntoString (","), nullptr);   // сохраняется вместе с проектом FL
    apvts.state.setProperty ("knoboff", off.joinIntoString (","), nullptr);
    apvts.state.setProperty ("knobson", knobsOn.load(), nullptr);
}
void JazzSynthProcessor::loadKnobMap()
{
    for (auto& c : ccSlot) c.store (-1);
    for (auto& t : juce::StringArray::fromTokens (apvts.state.getProperty ("knobmap").toString(), ",", ""))
    {
        const int cc = t.upToFirstOccurrenceOf (":", false, false).getIntValue(), s = t.fromFirstOccurrenceOf (":", false, false).getIntValue();
        if (juce::isPositiveAndBelow (cc, 128) && juce::isPositiveAndBelow (s, NKNOB)) ccSlot[cc].store (s);
    }
    for (auto& c : ccOff) c.store (false);
    for (auto& t : juce::StringArray::fromTokens (apvts.state.getProperty ("knoboff").toString(), ",", ""))
        if (juce::isPositiveAndBelow (t.getIntValue(), 128)) ccOff[t.getIntValue()].store (true);
    knobsOn.store ((bool) apvts.state.getProperty ("knobson", true));
}
void JazzSynthProcessor::setKnobsEnabled (bool on)
{
    knobsOn.store (on);
    if (! on) knobLearn.store (-1);
    storeKnobMap();
}
juce::String JazzSynthProcessor::knobCCs (int slot) const
{
    juce::StringArray cc;
    for (int c = 0; c < 128; ++c) if (ccSlot[c].load() == slot) cc.add ("CC " + juce::String (c));
    return cc.joinIntoString (", ");
}
void JazzSynthProcessor::disconnectKnob (int slot)
{
    for (int c = 0; c < 128; ++c) if (ccSlot[c].load() == slot) { ccSlot[c].store (-1); ccOff[c].store (true); }
    if (knobLearn.load() == slot) knobLearn.store (-1);
    storeKnobMap();
}
bool JazzSynthProcessor::isMonoNow (int preset) const
{
    return juce::isPositiveAndBelow (preset, (int) patches.size()) && patches[(size_t) preset].mono && pChords->load() < 0.5f;
}
void JazzSynthProcessor::clearKnobs()
{
    for (auto& c : ccSlot) c.store (-1);
    for (auto& c : ccOff) c.store (false);
    knobLearn.store (-1);
    storeKnobMap();
}
int JazzSynthProcessor::knobCount() const
{
    int n = 0;
    for (auto& c : ccSlot) if (c.load() >= 0) ++n;
    return n;
}
juce::String JazzSynthProcessor::knobSummary() const
{
    juce::String s;
    for (int i = 0; i < NKNOB; ++i)
    {
        juce::StringArray cc;
        for (int c = 0; c < 128; ++c) if (ccSlot[c].load() == i) cc.add ("CC " + juce::String (c));
        s << juce::String (i + 1) << ". " << knobName (i) << ": " << (cc.isEmpty() ? juce::String ("-") : cc.joinIntoString (", ")) << "\n";
    }
    return s;
}

void JazzSynthProcessor::renderVoices (float* L, float* R, int n)
{
    for (auto& v : voices) if (v.active) v.render (L, R, n, macro);
}

void JazzSynthProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midi)
{
    juce::ScopedNoDenormals noDenormals;
    const int n = buffer.getNumSamples();
    if (work.getNumSamples() < n) work.setSize (2, n, false, false, true);
    work.clear();
    keyboardState.processNextMidiBuffer (midi, 0, n, true);

    if (auto* ph = getPlayHead())
        if (auto pos = ph->getPosition())
            if (auto bpm = pos->getBpm()) macro.bpm = juce::jlimit (20.0, 400.0, *bpm);
    macro.attackMul = pAttack->load(); macro.releaseMul = pRelease->load();
    macro.brightOct = pBright->load(); macro.resoMul = pReso->load();
    macro.glideAdd = pGlide->load(); macro.vibAdd = pVib->load();

    float* L = work.getWritePointer (0); float* R = work.getWritePointer (1);
    int pos = 0;
    for (const auto meta : midi)
    {
        const int t = juce::jlimit (0, n, meta.samplePosition);
        if (t > pos) { renderVoices (L + pos, R + pos, t - pos); pos = t; }
        handleMidi (meta.getMessage());
    }
    if (pos < n) renderVoices (L + pos, R + pos, n - pos);
    midi.clear();

    juce::AudioBuffer<float> view (work.getArrayOfWritePointers(), 2, n);
    fx.process (view, n, macro.bpm);
    autoStage.measure (view, n);
    autoStage.process (view, n, pAuto->load() > 0.5f, autoMember.gainDb.load(), autoMember.hpHz.load(), autoMember.lpHz.load());
    const float vol = juce::Decibels::decibelsToGain (pVolume->load(), -29.9f);

    float peak = 0;
    for (int c = 0; c < buffer.getNumChannels(); ++c)
    {
        auto* dst = buffer.getWritePointer (c);
        const auto* srcp = work.getReadPointer (juce::jmin (c, 1));
        for (int i = 0; i < n; ++i) { dst[i] = srcp[i] * vol; peak = juce::jmax (peak, std::abs (dst[i])); }
    }
    outLevel.store (juce::Decibels::gainToDecibels (peak, -90.0f));
}

// ---------------- пресеты и эффекты ----------------
void JazzSynthProcessor::setParam (const juce::String& id, float value)
{
    if (auto* p = apvts.getParameter (id))
    {
        p->beginChangeGesture();
        p->setValueNotifyingHost (p->convertTo0to1 (value));
        p->endChangeGesture();
    }
}

void JazzSynthProcessor::setPreset (int index)
{
    if (! juce::isPositiveAndBelow (index, (int) patches.size())) return;
    setParam ("preset", (float) index);
    appliedPreset = index;
    applyFxVar (patches[(size_t) index].fx, false);
    autoMember.name = patches[(size_t) index].name;
}

void JazzSynthProcessor::applyFxVar (const juce::var& fxv, bool allOff)
{
    const auto defs = fxData["defaults"];
    for (auto& F : fxDefs())
    {
        const auto d = defs[F.id], o = fxv[F.id];
        auto get = [&] (const char* k) { return o.isObject() && o.hasProperty (k) ? o[k] : d[k]; };
        const bool on = o.isObject() && o.hasProperty ("on") ? (bool) o["on"] : (allOff ? false : (bool) d["on"]);
        setParam (pid (F.id, "on"), on ? 1.0f : 0.0f);
        for (auto& P : F.p)
        {
            const auto val = get (P.key);
            if (P.kind == K_BOOL) setParam (pid (F.id, P.key), (bool) val ? 1.0f : 0.0f);
            else if (P.kind == K_CHOICE)
            {
                int idx = 0;
                for (size_t k = 0; k < P.opts.size(); ++k) if (U (P.opts[k].first) == val.toString()) idx = (int) k;
                setParam (pid (F.id, P.key), (float) idx);
            }
            else if (! val.isVoid()) setParam (pid (F.id, P.key), (float) (double) val);
        }
    }
}

void JazzSynthProcessor::applyScene (int index)
{
    if (! juce::isPositiveAndBelow (index, sceneIds.size())) return;
    applyFxVar (fxData["scenes"][juce::Identifier (sceneIds[index])]["fx"], true);
}

void JazzSynthProcessor::resetFxToPreset()
{
    const int p = currentPreset();
    if (juce::isPositiveAndBelow (p, (int) patches.size())) applyFxVar (patches[(size_t) p].fx, false);
}

void JazzSynthProcessor::randomFx()  // «кубик»: 2–4 случайных эффекта с разумными настройками, как randomFx() в app.js
{
    juce::Random r;
    auto R = [&] (float a, float b) { return a + r.nextFloat() * (b - a); };
    auto* obj = new juce::DynamicObject();
    juce::var o (obj);
    std::vector<int> pool { FX_DRIVE, FX_CRUSH, FX_EQ, FX_FILTER, FX_COMP, FX_PHASER, FX_FLANGER, FX_CHORUS, FX_TREM, FX_DELAY, FX_WIDTH };
    const int n = 2 + r.nextInt (3);
    for (int i = 0; i < n; ++i)
    {
        const int pick = r.nextInt ((int) pool.size());
        const int id = pool[(size_t) pick]; pool.erase (pool.begin() + pick);
        const auto& F = fxDefs()[(size_t) id];
        auto* f = new juce::DynamicObject();
        f->setProperty ("on", true);
        for (auto& P : F.p)
        {
            if (P.kind == K_CHOICE) f->setProperty (P.key, U (P.opts[(size_t) r.nextInt ((int) P.opts.size())].first));
            else if (P.kind == K_BOOL) f->setProperty (P.key, r.nextBool());
            else { float v = R (P.mn, P.mx); if (P.step >= 1) v = (float) juce::roundToInt (v); f->setProperty (P.key, v); }
        }
        if (id == FX_DRIVE) f->setProperty ("amount", R (0.1f, 0.5f));
        if (id == FX_CRUSH) { f->setProperty ("bits", juce::roundToInt (R (4, 10))); f->setProperty ("rate", juce::roundToInt (R (1, 6))); }
        if (id == FX_DELAY) { f->setProperty ("feedback", R (0.2f, 0.55f)); f->setProperty ("mix", R (0.15f, 0.35f)); }
        if (id == FX_FILTER) f->setProperty ("cutoff", R (0.3f, 0.8f));
        obj->setProperty (F.id, juce::var (f));
    }
    auto* rv = new juce::DynamicObject();
    static const char* types[] = { "room", "hall", "plate", "spring", "space" };
    rv->setProperty ("on", true); rv->setProperty ("type", types[r.nextInt (5)]);
    rv->setProperty ("size", R (0.8f, 6)); rv->setProperty ("mix", R (0.1f, 0.4f));
    obj->setProperty ("reverb", juce::var (rv));
    applyFxVar (o, true);
}

// ---------------- раз в 100 мс: пресет, реверб, автомастеринг ----------------
void JazzSynthProcessor::timerCallback()
{
    const int p = currentPreset();
    if (p != appliedPreset && juce::isPositiveAndBelow (p, (int) patches.size()))
    {   // пресет сменили из FL (автоматизация / список программ) — подтянуть его эффекты
        appliedPreset = p;
        applyFxVar (patches[(size_t) p].fx, false);
        autoMember.name = patches[(size_t) p].name;
    }
    fx.updateReverbIR();

    const bool on = pAuto->load() > 0.5f;
    const int role = effectiveRole();
    autoMember.on = on; autoMember.role = role;
    const float db = autoStage.takeRmsDb();
    const double now = juce::Time::getMillisecondCounterHiRes() / 1000.0;
    const float lv = autoMember.levelDb.load();
    if (db > -50 && (lv < -80 || db > lv - 15))   // меряем, только когда партия звучит: хвосты реверба и паузы не в счёт
    {
        autoMember.lastHeard = now;
        autoMember.levelDb = lv < -80 ? db : lv * 0.85f + db * 0.15f;
    }
    bool present[5]; int count = 0;
    AutoRegistry::get().rolesPresent (present, count);
    present[role] = true;
    float hp, lp;
    roleCarve (role, present, hp, lp);
    autoMember.hpHz = on ? hp : 10.0f; autoMember.lpHz = on ? lp : 22000.0f;
    if (on && autoMember.levelDb.load() > -80)
    {
        // чем больше партий, тем тише каждая — сумма остаётся в пределах
        const float offset = count > 2 ? -1.5f * std::log2 (count / 2.0f) : 0.0f;
        const float want = clampf (roleTargetDb (role) + offset - autoMember.levelDb.load(), -15, 12);
        const float g = autoMember.gainDb.load();
        autoMember.gainDb = g + clampf (want - g, -0.6f, 0.6f);
    }
    else if (! on) autoMember.gainDb = 0;
}

// ---------------- состояние ----------------
void JazzSynthProcessor::getStateInformation (juce::MemoryBlock& destData)
{
    auto state = apvts.copyState();
    if (auto xml = state.createXml()) copyXmlToBinary (*xml, destData);
}

void JazzSynthProcessor::setStateInformation (const void* data, int sizeInBytes)
{
    if (auto xml = getXmlFromBinary (data, sizeInBytes))
        if (xml->hasTagName (apvts.state.getType()))
        {
            apvts.replaceState (juce::ValueTree::fromXml (*xml));
            loadKnobMap();
            appliedPreset = currentPreset();   // эффекты берём из сохранённого состояния, а не из пресета
            autoMember.name = getProgramName (appliedPreset);
        }
}

juce::AudioProcessorEditor* JazzSynthProcessor::createEditor() { return new JazzSynthEditor (*this); }

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new JazzSynthProcessor(); }
