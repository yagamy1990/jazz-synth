// Автомастеринг между копиями плагина: все экземпляры Jazz Lesson Synth в одном проекте FL Studio
// видят друг друга, делят частоты по ролям (бас / соло / клавиши / пэд / перкуссия) и подгоняют громкость.
#pragma once
#include "Engine.h"
#include <juce_dsp/juce_dsp.h>
#include <atomic>
#include <mutex>

namespace jl
{
struct AutoMember
{
    std::atomic<bool> on { false };
    std::atomic<int> role { R_KEYS };
    std::atomic<float> levelDb { -90 }, gainDb { 0 }, hpHz { 10 }, lpHz { 22000 };
    std::atomic<double> lastHeard { 0 };
    juce::String name;  // меняется только на потоке сообщений
    int number = 0;
};

class AutoRegistry
{
public:
    static AutoRegistry& get() { static AutoRegistry r; return r; }
    void add (AutoMember* m) { std::lock_guard<std::mutex> g (mx); m->number = ++counter; members.push_back (m); }
    void remove (AutoMember* m) { std::lock_guard<std::mutex> g (mx); members.erase (std::remove (members.begin(), members.end(), m), members.end()); }

    struct Info { int number; juce::String name; int role; float levelDb, gainDb, hp, lp; bool on, self, heard; };
    std::vector<Info> snapshot (const AutoMember* self)
    {
        std::lock_guard<std::mutex> g (mx);
        std::vector<Info> v;
        const double now = juce::Time::getMillisecondCounterHiRes() / 1000.0;
        for (auto* m : members)
            v.push_back ({ m->number, m->name, m->role.load(), m->levelDb.load(), m->gainDb.load(), m->hpHz.load(), m->lpHz.load(),
                           m->on.load(), m == self, now - m->lastHeard.load() < 8.0 });
        return v;
    }

    // какие роли сейчас участвуют в автомастеринге (звучали за последние 8 секунд)
    void rolesPresent (bool out[5], int& count)
    {
        std::lock_guard<std::mutex> g (mx);
        const double now = juce::Time::getMillisecondCounterHiRes() / 1000.0;
        for (int i = 0; i < 5; ++i) out[i] = false;
        count = 0;
        for (auto* m : members)
            if (m->on.load() && now - m->lastHeard.load() < 8.0) { out[juce::jlimit (0, 4, m->role.load())] = true; ++count; }
    }

private:
    std::mutex mx;
    std::vector<AutoMember*> members;
    int counter = 0;
};

inline const char* roleName (int r)
{
    static const char* n[] = { "клавиши", "бас", "соло", "пэд", "перкуссия" };
    return n[juce::jlimit (0, 4, r)];
}

// целевая громкость партии (RMS, дБ) — как autoTargets() в app.js
inline float roleTargetDb (int role)
{
    // бас по RMS громче всех (низ слышен тише при той же энергии), соло впереди, клавиши чуть тише, пэд на втором плане
    switch (role) { case R_BASS: return -16; case R_LEAD: return -19; case R_PAD: return -25; case R_PERC: return -22; default: return -21; }
}

// какие частоты оставить партии, чтобы не мешала остальным — как autoCarve() в app.js
inline void roleCarve (int role, const bool present[5], float& hp, float& lp)
{
    const bool bass = present[R_BASS], mids = present[R_KEYS] || present[R_PAD], lead = present[R_LEAD];
    switch (role)
    {
        case R_BASS: hp = 25; lp = (mids || lead) ? 3500.0f : 20000.0f; break;
        case R_LEAD: hp = bass ? 140.0f : 70.0f; lp = 20000; break;
        case R_PAD:  hp = bass ? 180.0f : 90.0f; lp = lead ? 12000.0f : 16000.0f; break;
        case R_PERC: hp = bass ? 60.0f : 35.0f; lp = 20000; break;
        default:     hp = bass ? 110.0f : 45.0f; lp = lead ? 14000.0f : 20000.0f; break;
    }
}

// обработка на выходе экземпляра: чистка частот → авто-громкость → «клей» → лимитер
class AutoStage
{
public:
    void prepare (double sampleRate, int maxBlock)
    {
        sr = sampleRate;
        juce::dsp::ProcessSpec spec { sr, (juce::uint32) maxBlock, 2 };
        glue.prepare (spec); glue.setThreshold (-18); glue.setRatio (2.5f); glue.setAttack (15); glue.setRelease (250);
        lim.prepare (spec); lim.setThreshold (-1.0f); lim.setRelease (60);
        for (auto& a : hp) for (auto& b : a) b.reset();
        for (auto& a : lp) for (auto& b : a) b.reset();
        for (auto& b : shelf) b.reset();
        g = 1; mix = 0;
    }

    // измерение громкости на входе (до коррекции) — для расчёта поправки
    void measure (const juce::AudioBuffer<float>& b, int n)
    {
        double s = 0;
        for (int c = 0; c < 2; ++c) { auto* p = b.getReadPointer (c); for (int i = 0; i < n; ++i) s += (double) p[i] * p[i]; }
        sumSq.store (sumSq.load() + (float) s); sumN.store (sumN.load() + 2 * n);
    }
    float takeRmsDb()
    {
        const float s = sumSq.exchange (0), n = (float) sumN.exchange (0);
        return n > 0 ? 10 * std::log10 (s / n + 1e-12f) : -120.0f;
    }

    void process (juce::AudioBuffer<float>& b, int n, bool on, float gainDb, float hpHz, float lpHz)
    {
        const float target = on ? 1.0f : 0.0f;
        if (! on && mix < 1e-4f) { mix = 0; return; }
        const float k = tauCoef (0.05f, sr);
        const float gTarget = juce::Decibels::decibelsToGain (gainDb);
        for (int s = 0; s < 2; ++s)
        {
            hp[s][0].hp (hpHz, 0.707, sr); Voice::copyCoef (hp[s][0], hp[s][1]);
            lp[s][0].lp (lpHz, 0.707, sr); Voice::copyCoef (lp[s][0], lp[s][1]);
        }
        shelf[0].highShelf (9000, 1.5, sr); Voice::copyCoef (shelf[0], shelf[1]);
        dry.makeCopyOf (b, true);
        float* L = b.getWritePointer (0); float* R = b.getWritePointer (1);
        for (int i = 0; i < n; ++i)
        {
            g += (gTarget - g) * k;
            float x[2] = { L[i], R[i] };
            for (int c = 0; c < 2; ++c)
            {
                float y = hp[0][c].process (x[c]);
                if (hpHz > 60) y = hp[1][c].process (y);   // крутой срез, когда рядом есть бас
                y = lp[0][c].process (y);
                y = shelf[c].process (y);
                x[c] = y * g;
            }
            L[i] = x[0]; R[i] = x[1];
        }
        juce::dsp::AudioBlock<float> blk (b);
        auto sub = blk.getSubBlock (0, (size_t) n);
        juce::dsp::ProcessContextReplacing<float> ctx (sub);
        glue.process (ctx);
        lim.process (ctx);
        // плавное включение/выключение
        for (int i = 0; i < n; ++i)
        {
            mix += (target - mix) * k;
            for (int c = 0; c < 2; ++c)
                b.setSample (c, i, dry.getSample (c, i) * (1 - mix) + b.getSample (c, i) * mix);
        }
    }

private:
    double sr = 48000;
    Biquad hp[2][2], lp[2][2], shelf[2];
    float g = 1, mix = 0;
    juce::dsp::Compressor<float> glue;
    juce::dsp::Limiter<float> lim;
    juce::AudioBuffer<float> dry;
    std::atomic<float> sumSq { 0 }; std::atomic<int> sumN { 0 };
};
} // namespace jl
