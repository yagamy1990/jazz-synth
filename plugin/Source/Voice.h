// Голос синтезатора: порт patchVoice() из app.js
#pragma once
#include "Engine.h"

namespace jl
{
struct Voice
{
    static constexpr int MAXU = 8, MAXO = 3, KSMAX = 8192;
    const Patch* P = nullptr;
    const WaveTables* tables = nullptr;
    double sr = 48000;
    bool active = false, releasing = false, sustained = false;
    int note = -1; float vel = 1; uint64_t age = 0;
    int key = -1;                       // нажатая клавиша (note — то, что звучит после подстройки к гамме)
    static constexpr int MAXARP = 16;
    float arpS[MAXARP] {}; int arpN = 0;  // шаги арпеджио этого голоса, полутоны
    double t = 0;
    float f0 = 440, level = 0.2f;
    float amp = 0; int stage = 0;          // 0 атака, 1 спад/сустейн, 2 отпускание
    float relTau = 0.05f;
    float pc = 0, pcTarget = 0, pcTau = 0.05f; bool pcMove = false;
    float fmIdx = 0, fmSusIdx = 0;
    float oscLvl[MAXO] {}, oscMul[MAXO] {}, uniMul[MAXO][MAXU] {};
    int uniN[MAXO] {};
    float ph[MAXO][MAXU] {};
    float fmPh = 0;
    uint32_t rng = 1234567;
    uint16_t lfsr[MAXO] {}; float nesAcc[MAXO] {}, nesOut[MAXO] {};
    std::vector<float> ks; int ksN = 2, ksPos = 0; float ksRho = 0.99f, apC = 0, apX = 0, apY = 0, ksAcc = 0;
    Biquad flt[2][2];
    float fCut = 1000, fCutTarget = 1000;
    float vibPh = 0, tremPh = 0;
    float panL[MAXU] {}, panR[MAXU] {};

    void prepare (double sampleRate) { sr = sampleRate; ks.assign (KSMAX, 0.0f); }
    inline float rnd() { rng = rng * 1664525u + 1013904223u; return (float) ((rng >> 8) & 0xFFFF) / 32768.0f - 1.0f; }

    void start (const Patch& p, const WaveTables& wt, int midi, float velocity, float glideFrom, const Macro& M, uint64_t counter)
    {
        P = &p; tables = &wt; note = midi; key = midi; vel = velocity; age = counter;
        arpN = (int) std::min<size_t> (MAXARP, p.arp.size());
        for (int k = 0; k < arpN; ++k) arpS[k] = p.arp[(size_t) k];
        active = true; releasing = false; sustained = false; t = 0; stage = 0; amp = 0;
        rng ^= (uint32_t) (counter * 2654435761u + (uint32_t) midi);
        f0 = mtof ((float) midi);
        const float v = clampf (velocity, 0.05f, 1.0f);
        level = 0.2f * p.gain * (1 - p.avel + p.avel * v);
        pcMove = false; pc = 0;
        const float glide = p.glide + M.glideAdd;
        if (glideFrom >= 0 && glide > 0.001f) { pc = (glideFrom - midi) * 100.0f; pcTarget = 0; pcTau = glide / 3; pcMove = true; }
        else if (p.hasPitch) { pc = p.pAmt * 100.0f; pcTarget = p.pEnd * 100.0f; pcTau = std::max (0.002f, p.pDec); pcMove = true; }
        fmIdx = p.hasFm ? f0 * p.fmIndex * (0.4f + 0.6f * v) : 0.0f;
        fmSusIdx = fmIdx * p.fmSus;
        const int n = p.uniN;
        for (int u = 0; u < n; ++u)
        {
            const float pos = n > 1 ? (float) u / (n - 1) * 2 - 1 : 0;
            const float x = (pos * p.uniSpread + 1) * 0.25f * kPi;  // равная мощность, как StereoPannerNode
            panL[u] = std::cos (x) / std::sqrt ((float) n);
            panR[u] = std::sin (x) / std::sqrt ((float) n);
        }
        for (int o = 0; o < (int) p.oscs.size() && o < MAXO; ++o)
        {
            const auto& d = p.oscs[(size_t) o];
            oscLvl[o] = d.lvl;
            oscMul[o] = d.ratio * std::pow (2.0f, d.oct + d.semi / 12.0f);
            const bool uniOk = n > 1 && (d.w == W_SAW || d.w == W_SQUARE || d.w == W_PULSE || d.w == W_TRI);
            uniN[o] = uniOk ? n : 1;
            for (int u = 0; u < uniN[o]; ++u)
            {
                const float pos = uniN[o] > 1 ? (float) u / (uniN[o] - 1) * 2 - 1 : 0;
                uniMul[o][u] = std::pow (2.0f, (d.det + pos * (uniOk ? p.uniDet : 0)) / 1200.0f);
                ph[o][u] = (rnd() + 1) * 0.5f;
            }
            lfsr[o] = 1; nesAcc[o] = 0; nesOut[o] = 0.8f;
            if (d.w == W_PLUCK) initPluck (oscMul[o]);
        }
        fmPh = 0; vibPh = 0; tremPh = 0;
        if (p.hasFlt)
        {
            const float base = clampf (p.cut * std::pow (2.0f, (midi - 60) / 12.0f * p.fkey) * std::pow (2.0f, M.brightOct), 20, 18000);
            const float eo = p.fenv * (1 - p.fvel + p.fvel * v);
            fCut = p.fenv != 0 ? clampf (base * std::pow (2.0f, eo), 20, 18000) : base;
            fCutTarget = p.fenv != 0 ? clampf (base * std::pow (2.0f, eo * p.fsus), 20, 18000) : base;
            for (auto& a : flt) for (auto& b : a) b.reset();
        }
        relTau = std::max (0.01f, p.r * M.releaseMul / 3);
    }

    void initPluck (float ratio)
    {
        const int midi = juce::jlimit (12, 120, (int) std::round (note + 12 * std::log2 (ratio)));
        const float f = mtof ((float) midi);
        // струна: задержка N + 0.5 (усреднение) + дробная часть через фазовращатель
        const float L = (float) (sr / f);
        ksN = juce::jlimit (2, KSMAX - 2, (int) std::floor (L - 0.6f));
        const float d = L - 0.5f - ksN;
        apC = (1 - d) / (1 + d); apX = apY = 0;
        const float T60 = clampf (5 - (midi - 40) * 0.08f, 1, 5);
        ksRho = (float) std::pow (0.001, 1.0 / (f * T60));
        ksAcc = 0;
        float q = 0, mean = 0, mx = 0;
        for (int i = 0; i < ksN; ++i) { q = q * 0.55f + rnd() * 0.45f; ks[(size_t) i] = q; mean += q; }
        mean /= ksN;
        for (int i = 0; i < ksN; ++i) { ks[(size_t) i] -= mean; mx = std::max (mx, std::abs (ks[(size_t) i])); }
        for (int i = 0; i < ksN; ++i) ks[(size_t) i] /= (mx > 0 ? mx : 1);
        ksPos = 0;
    }

    void release (const Macro& M)
    {
        if (! active || releasing) return;
        releasing = true; stage = 2;
        relTau = std::max (0.01f, P->r * M.releaseMul / 3);
    }

    inline float oscSample (int o, int u, float f, float dt)
    {
        const auto& d = P->oscs[(size_t) o];
        float& p = ph[o][u];
        float y = 0;
        switch (d.w)
        {
            case W_SINE: y = std::sin (k2Pi * p); break;
            case W_TRI: y = 4.0f * std::abs (p - 0.5f) - 1.0f; break;
            case W_SAW: y = 2.0f * p - 1.0f - polyBlep (p, dt); break;
            case W_SQUARE:
            case W_PULSE:
            {
                const float pw = d.w == W_SQUARE ? 0.5f : clampf (d.pw, 0.02f, 0.98f);
                float x = (p < pw ? 1.0f : -1.0f) + polyBlep (p, dt);
                float q = p + 1.0f - pw; if (q >= 1.0f) q -= 1.0f;
                x -= polyBlep (q, dt);
                // как PeriodicWave в браузере: без постоянной составляющей, пик нормирован (с учётом Гиббса)
                y = d.w == W_SQUARE ? x : (x - (2 * pw - 1)) / (1.09f * std::max (2 - 2 * pw, 2 * pw));
                break;
            }
            case W_ORGAN: case W_PIANO: y = WaveTables::read (tables->get (d.w, f), p); break;
            case W_NOISE: return rnd();
            case W_NES:
            {
                nesAcc[o] += clampf (f / 1000.0f, 0.02f, 8.0f) * 0.25f;
                while (nesAcc[o] >= 1.0f)
                {
                    nesAcc[o] -= 1.0f;
                    const uint16_t bit = (lfsr[o] ^ (lfsr[o] >> 1)) & 1;
                    lfsr[o] = (uint16_t) ((lfsr[o] >> 1) | (bit << 14));
                    nesOut[o] = (lfsr[o] & 1) ? 0.8f : -0.8f;
                }
                return nesOut[o];
            }
            case W_PLUCK:
            {
                ksAcc += f / (f0 * oscMul[o]);   // скорость чтения струны следует за изгибом высоты
                float out = ks[(size_t) ksPos];
                int guard = 0;
                while (ksAcc >= 1.0f && guard++ < 4)
                {
                    ksAcc -= 1.0f;
                    const float a = ks[(size_t) ksPos], b = ks[(size_t) ((ksPos + 1) % ksN)];
                    const float avg = ksRho * 0.5f * (a + b);
                    const float yap = apC * avg + apX - apC * apY; apX = avg; apY = yap;
                    ks[(size_t) ksPos] = yap;
                    ksPos = (ksPos + 1) % ksN;
                    out = a;
                }
                return out;
            }
            default: break;
        }
        p += dt; if (p >= 1.0f) p -= 1.0f; else if (p < 0.0f) p += 1.0f;
        return y;
    }

    void render (float* L, float* R, int n, const Macro& M)
    {
        if (! active) return;
        const Patch& p = *P;
        const float isr = (float) (1.0 / sr);
        const float atk = std::max (0.001f, p.a * M.attackMul);
        const float decK = tauCoef (std::max (0.01f, p.d / 3), sr);
        const float relK = tauCoef (relTau, sr);
        const float pcK = tauCoef (pcTau, sr);
        const float fmK = tauCoef (std::max (0.002f, p.fmDecay), sr);
        const float fK = tauCoef (std::max (0.002f, p.fdec), sr);
        const float sustainLvl = level * p.s;
        const int nO = std::min ((int) p.oscs.size(), MAXO);
        const float arpHz = arpN == 0 ? 0 : (p.arpBeats > 0 ? (float) (M.bpm / 60.0 / p.arpBeats) : p.arpRate);
        const float tremHz = p.hasTrem ? (p.tremBeats > 0 ? (float) (M.bpm / 60.0 / p.tremBeats) : p.tremRate) : 0;
        float decayK[MAXO];
        for (int o = 0; o < nO; ++o) decayK[o] = p.oscs[(size_t) o].dec > 0 ? (float) std::exp (-1.0 / (p.oscs[(size_t) o].dec * sr)) : 1.0f;
        const bool useFlt = p.hasFlt;
        const float Q = p.fltType == 2 ? std::max (0.2f, p.res * M.resoMul) : std::max (0.5f, p.res * M.resoMul);
        const int stages = p.poles == 4 ? 2 : 1;
        const float vibDepth = p.vibDepth + M.vibAdd + M.modWheel * 40.0f;
        const float vibRate = p.vibDepth > 0 ? p.vibRate : 5.5f;
        float pitchMul = 1;

        for (int i = 0; i < n; ++i)
        {
            if (stage == 0) { amp += level / (atk * (float) sr); if (amp >= level) { amp = level; stage = 1; } }
            else if (stage == 1) amp += (sustainLvl - amp) * decK;
            else amp += (0 - amp) * relK;

            if (pcMove) pc += (pcTarget - pc) * pcK;
            if (p.hasFm) fmIdx += (fmSusIdx - fmIdx) * fmK;
            if (useFlt) fCut += (fCutTarget - fCut) * fK;

            if ((i & 7) == 0)
            {
                float cents = pc + M.bendCents;
                if (arpHz > 0)
                {
                    int step = (int) std::floor (t * arpHz);
                    if (p.arpOnce) step = std::min (step, arpN - 1);
                    cents += arpS[step % arpN] * 100.0f;
                }
                if (vibDepth > 0)
                {
                    const float ramp = p.vibDepth > 0 ? clampf ((float) ((t - p.vibDelay) / 0.4), 0, 1) : 1.0f;
                    cents += std::sin (k2Pi * vibPh) * vibDepth * ramp;
                }
                pitchMul = std::pow (2.0f, cents / 1200.0f);
                if (useFlt)
                    for (int k = 0; k < stages; ++k) { flt[k][0].set (p.fltType, fCut, Q, sr); copyCoef (flt[k][0], flt[k][1]); }
            }
            if (vibDepth > 0) { vibPh += vibRate * isr; if (vibPh >= 1) vibPh -= 1; }

            const float fmv = p.hasFm ? fmIdx * std::sin (k2Pi * fmPh) : 0.0f;
            float sl = 0, sR = 0;
            for (int o = 0; o < nO; ++o)
            {
                const float fb = f0 * oscMul[o] + (o == 0 ? fmv : 0.0f);
                const int nu = uniN[o];
                float ol = 0, orr = 0;
                for (int u = 0; u < nu; ++u)
                {
                    const float fu = fb * uniMul[o][u] * pitchMul;
                    const float y = oscSample (o, u, std::abs (fu), clampf (fu * isr, -0.49f, 0.49f));
                    if (nu > 1) { ol += y * panL[u]; orr += y * panR[u]; }
                    else { ol += y; orr += y; }
                }
                sl += ol * oscLvl[o]; sR += orr * oscLvl[o];
                oscLvl[o] *= decayK[o];
            }
            if (p.hasFm) { fmPh += f0 * p.fmRatio * pitchMul * isr; if (fmPh >= 1) fmPh -= 1; }

            if (useFlt)
                for (int k = 0; k < stages; ++k) { sl = flt[k][0].process (sl); sR = flt[k][1].process (sR); }

            float g = amp;
            if (p.hasTrem)
            {
                tremPh += tremHz * isr; if (tremPh >= 1) tremPh -= 1;
                const float l = p.tremSquare ? (tremPh < 0.5f ? 1.0f : -1.0f) : std::sin (k2Pi * tremPh);
                g *= (1 - p.tremDepth / 2) + p.tremDepth / 2 * l;
            }
            L[i] += sl * g; R[i] += sR * g;
            t += isr;
        }
        if (! std::isfinite (amp)) { active = false; return; }
        if ((stage == 2 && amp < 2e-5f) || (stage == 1 && p.s <= 0 && amp < 2e-5f)) active = false;
        for (auto& a : flt) for (auto& b : a) if (! std::isfinite (b.z1) || ! std::isfinite (b.z2)) b.reset();
    }

    static void copyCoef (const Biquad& a, Biquad& b) { b.b0 = a.b0; b.b1 = a.b1; b.b2 = a.b2; b.a1 = a.a1; b.a2 = a.a2; }
};
} // namespace jl
