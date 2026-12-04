// Цепочка эффектов: овердрайв → биткрашер → эквалайзер → автофильтр → компрессор → фейзер →
// флэнджер → хорус → тремоло → эхо → ширина → панорама → реверб. Порт buildFx()/applyFx() из app.js.
#pragma once
#include "FxSpec.h"
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_dsp/juce_dsp.h>
#include <atomic>

namespace jl
{
enum FxIndex { FX_DRIVE, FX_CRUSH, FX_EQ, FX_FILTER, FX_COMP, FX_PHASER, FX_FLANGER, FX_CHORUS, FX_TREM, FX_DELAY, FX_WIDTH, FX_REVERB, FX_PAN, FX_COUNT };

struct DelayLine
{
    std::vector<float> buf; int w = 0;
    void init (int n) { buf.assign ((size_t) juce::jmax (4, n), 0.0f); w = 0; }
    void clear() { std::fill (buf.begin(), buf.end(), 0.0f); }
    inline void push (float x) { buf[(size_t) w] = x; if (++w >= (int) buf.size()) w = 0; }
    // задержка в сэмплах (≥ 1), линейная интерполяция
    inline float read (float d) const
    {
        const int n = (int) buf.size();
        d = clampf (d, 1.0f, (float) (n - 2));
        float rp = (float) w - d; while (rp < 0) rp += (float) n;
        const int i = (int) rp; const float fr = rp - (float) i;
        return buf[(size_t) i] + (buf[(size_t) ((i + 1) % n)] - buf[(size_t) i]) * fr;
    }
};

struct Smooth
{
    float v = 0, target = 0, k = 0.001f;
    void setK (double sr, float tau = 0.02f) { k = tauCoef (tau, sr); }
    inline float next() { v += (target - v) * k; return v; }
};

class FxChain
{
public:
    // указатели на значения параметров: on[fx], val[fx][param]
    std::atomic<float>* on[FX_COUNT] {};
    std::atomic<float>* val[FX_COUNT][6] {};

    void bind (juce::AudioProcessorValueTreeState& s)
    {
        const auto& D = fxDefs();
        for (int i = 0; i < FX_COUNT; ++i)
        {
            on[i] = s.getRawParameterValue (pid (D[(size_t) i].id, "on"));
            for (size_t j = 0; j < D[(size_t) i].p.size(); ++j) val[i][j] = s.getRawParameterValue (pid (D[(size_t) i].id, D[(size_t) i].p[j].key));
        }
    }
    bool isOn (int i) const { return on[i]->load() > 0.5f; }
    float v (int i, int j) const { return val[i][j]->load(); }
    int vi (int i, int j) const { return juce::roundToInt (val[i][j]->load()); }

    void prepare (double sampleRate, int maxBlock)
    {
        sr = sampleRate;
        for (auto& s : sm) s.setK (sr);
        drvLp[0].reset(); drvLp[1].reset();
        flD[0].init ((int) (sr * 0.05)); flD[1].init ((int) (sr * 0.05));
        chD[0].init ((int) (sr * 0.1)); chD[1].init ((int) (sr * 0.1));
        for (int c = 0; c < 2; ++c) { dl[c].init ((int) (sr * 2.5)); dlLp[c].reset(); }
        ppL.init ((int) (sr * 2.5)); ppR.init ((int) (sr * 2.5)); ppLp.reset();
        juce::dsp::ProcessSpec spec { sr, (juce::uint32) maxBlock, 2 };
        comp.prepare (spec); comp.setAttack (5.0f); comp.setRelease (150.0f);
        reverb.reset(); reverb.prepare (spec);
        revBuf.setSize (2, maxBlock);
        dlSec.v = dlSec.target = 0.35f; dlSec.setK (sr, 0.05f);
        crushHold[0] = crushHold[1] = 0; crushCnt = 0;
        lastIrKey = {};
        for (auto& p : phAp) for (auto& b : p) b.reset();
        for (auto& b : eqLo) b.reset(); for (auto& b : eqMid) b.reset(); for (auto& b : eqHi) b.reset();
        for (auto& b : fBq) b.reset();
        lfoF = lfoPh = lfoFl = lfoCh = lfoTr = 0;
    }

    // вызывать с потока сообщений: пересобрать импульс реверба, если поменялись тип или длина
    void updateReverbIR()
    {
        if (sr <= 0) return;
        const int type = vi (FX_REVERB, 0);
        const float size = v (FX_REVERB, 1);
        const juce::String key = juce::String (type) + ":" + juce::String (size, 1) + ":" + juce::String (sr);
        if (key == lastIrKey) return;
        lastIrKey = key;
        reverb.loadImpulseResponse (makeIR (size, type), sr, juce::dsp::Convolution::Stereo::yes,
                                    juce::dsp::Convolution::Trim::no, juce::dsp::Convolution::Normalise::no);
    }

    juce::AudioBuffer<float> makeIR (float sec, int type)
    {
        static const float preT[] = { 0.004f, 0.02f, 0.0f, 0.01f, 0.04f };
        static const float dampT[] = { 0.55f, 0.4f, 0.05f, 0.25f, 0.7f };
        const float pre = preT[juce::jlimit (0, 4, type)], damp = dampT[juce::jlimit (0, 4, type)];
        const int len = juce::jmax (1, (int) (sr * sec));
        juce::AudioBuffer<float> b (2, len);
        juce::Random rnd (12345 + type * 7);
        for (int c = 0; c < 2; ++c)
        {
            float* d = b.getWritePointer (c);
            float lp = 0;
            for (int i = 0; i < len; ++i)
            {
                const double tt = i / sr;
                if (tt < pre) { d[i] = 0; continue; }
                const double x = (double) i / len;
                double env = std::pow (1 - x, type == 2 ? 2 : 3);
                if (type == 4) env *= juce::jmin (1.0, (tt - pre) / 0.25);
                lp = lp * damp + (rnd.nextFloat() * 2 - 1) * (1 - damp);
                d[i] = (float) (lp * env);
            }
            if (type == 0)
            {
                const float refl[5][2] = { { 7, 0.7f }, { 13, 0.5f }, { 19, 0.45f }, { 29, 0.35f }, { 37, 0.3f } };
                for (auto& r : refl) { const int k = (int) ((pre + r[0] / 1000 * (c ? 1.07 : 1.0)) * sr); if (k < len) d[k] += r[1]; }
            }
            if (type == 3)
            {
                const int dly = (int) (sr * 0.033 * (c ? 1.04 : 1.0));
                for (int i = dly; i < len; ++i) d[i] += d[i - dly] * 0.62f;
            }
            float mx = 0; for (int i = 0; i < len; ++i) mx = juce::jmax (mx, std::abs (d[i]));
            const float norm = 0.6f / (mx > 0 ? mx : 1);
            for (int i = 0; i < len; ++i) d[i] *= norm;
        }
        // нормировка как у ConvolverNode (normalize = true) в браузере
        double power = 0;
        for (int c = 0; c < 2; ++c) { auto* d = b.getReadPointer (c); for (int i = 0; i < len; ++i) power += (double) d[i] * d[i]; }
        power = juce::jmax (std::sqrt (power / (2.0 * len)), 0.000125);
        b.applyGain ((float) (0.00125 / power * 44100.0 / sr));
        return b;
    }

    void process (juce::AudioBuffer<float>& buffer, int numSamples, double bpm)
    {
        float* L = buffer.getWritePointer (0);
        float* R = buffer.getWritePointer (1);
        const float isr = (float) (1.0 / sr);

        // ---- значения параметров на блок ----
        const bool drvOn = isOn (FX_DRIVE); const float drvAmt = v (FX_DRIVE, 0), drvTone = v (FX_DRIVE, 1);
        if (drvAmt != lastDrv) { lastDrv = drvAmt; drvK = 1 + drvAmt * 30; drvNorm = std::tanh (drvK); }
        sm[S_DRV_WET].target = drvOn ? 1 / (1 + drvAmt * 1.5f) : 0; sm[S_DRV_DRY].target = drvOn ? 0 : 1;
        const float drvPre = 1 + drvAmt * 4;
        drvLp[0].lp (1200 + drvTone * 12000, 0.5, sr); Voice::copyCoef (drvLp[0], drvLp[1]);

        const bool crOn = isOn (FX_CRUSH); const int bits = vi (FX_CRUSH, 0), crRate = juce::jmax (1, vi (FX_CRUSH, 1)); const float crMix = v (FX_CRUSH, 2);
        sm[S_CR_WET].target = crOn ? crMix : 0; sm[S_CR_DRY].target = crOn ? 1 - crMix : 1;
        const float q = std::pow (2.0f, (float) bits - 1);

        const bool eqOn = isOn (FX_EQ);
        eqLo[0].lowShelf (220, eqOn ? v (FX_EQ, 0) : 0, sr); Voice::copyCoef (eqLo[0], eqLo[1]);
        eqMid[0].peak (1000, 0.9, eqOn ? v (FX_EQ, 1) : 0, sr); Voice::copyCoef (eqMid[0], eqMid[1]);
        eqHi[0].highShelf (4000, eqOn ? v (FX_EQ, 2) : 0, sr); Voice::copyCoef (eqHi[0], eqHi[1]);

        const bool fOn = isOn (FX_FILTER); const int fType = vi (FX_FILTER, 0);
        const float fCut = 80 * std::pow (2.0f, v (FX_FILTER, 1) * 8), fRes = v (FX_FILTER, 2), fRate = v (FX_FILTER, 3), fDepth = v (FX_FILTER, 4);
        sm[S_F_WET].target = fOn ? 1 : 0; sm[S_F_DRY].target = fOn ? 0 : 1;
        const int fTypeB = fType == 1 ? 2 : fType == 2 ? 1 : 0; // lp, bp, hp → тип биквада

        const bool cOn = isOn (FX_COMP); const float thr = v (FX_COMP, 0), ratio = v (FX_COMP, 1);
        comp.setThreshold (thr); comp.setRatio (juce::jmax (1.0f, ratio));
        sm[S_C_WET].target = cOn ? juce::Decibels::decibelsToGain (-thr * (1 - 1 / juce::jmax (1.0f, ratio)) * 0.5f) : 0;
        sm[S_C_DRY].target = cOn ? 0 : 1;

        const bool phOn = isOn (FX_PHASER); const float phRate = v (FX_PHASER, 0), phDepth = v (FX_PHASER, 1), phMix = v (FX_PHASER, 2);
        sm[S_PH_WET].target = phOn ? phMix : 0; sm[S_PH_DRY].target = phOn ? 1 - phMix * 0.5f : 1;

        const bool flOn = isOn (FX_FLANGER); const float flRate = v (FX_FLANGER, 0), flDepth = v (FX_FLANGER, 1), flFb = v (FX_FLANGER, 2), flMix = v (FX_FLANGER, 3);
        sm[S_FL_WET].target = flOn ? flMix : 0; sm[S_FL_DRY].target = flOn ? 1 - flMix * 0.3f : 1;

        const bool chOn = isOn (FX_CHORUS); const float chRate = v (FX_CHORUS, 0), chDepth = v (FX_CHORUS, 1), chMix = v (FX_CHORUS, 2);
        sm[S_CH_WET].target = chOn ? chMix : 0; sm[S_CH_DRY].target = chOn ? 1 - chMix * 0.4f : 1;

        const bool trOn = isOn (FX_TREM); const int trShape = vi (FX_TREM, 0), trSync = vi (FX_TREM, 1);
        static const float trBeats[] = { 0.25f, 0.25f, 0.5f, 1.0f / 3.0f, 1.0f };
        const float trHz = trSync > 0 ? (float) (bpm / 60.0 / trBeats[juce::jlimit (0, 4, trSync)]) : v (FX_TREM, 2);
        sm[S_TR_D].target = trOn ? v (FX_TREM, 3) : 0;

        const bool dOn = isOn (FX_DELAY); const int dSync = vi (FX_DELAY, 0);
        const float dTime = v (FX_DELAY, 1), dFb = v (FX_DELAY, 2), dMix = v (FX_DELAY, 3); const bool pp = v (FX_DELAY, 4) > 0.5f;
        const float dSec = clampf (dSync == 0 ? dTime / 1000 : (float) (syncBeatsAt (dSync) * 60.0 / bpm), 0.02f, 2.4f);
        dlSec.target = dSec;
        sm[S_DL_N].target = dOn && ! pp ? 1 : 0; sm[S_DL_P].target = dOn && pp ? 1 : 0;
        sm[S_DL_FB].target = dOn ? dFb : 0; sm[S_DL_MIX].target = dOn ? dMix : 0;
        dlLp[0].lp (3200, 0.5, sr); Voice::copyCoef (dlLp[0], dlLp[1]); Voice::copyCoef (dlLp[0], ppLp);

        const float w = isOn (FX_WIDTH) ? v (FX_WIDTH, 0) : 1.0f;
        sm[S_W].target = w;
        sm[S_PAN].target = isOn (FX_PAN) ? v (FX_PAN, 0) : 0.0f;
        sm[S_REV].target = isOn (FX_REVERB) ? v (FX_REVERB, 2) * 1.6f : 0.0f;

        // ---- сэмпл за сэмплом ----
        for (int i = 0; i < numSamples; ++i)
        {
            float x[2] = { L[i], R[i] };
            // овердрайв
            {
                const float wet = sm[S_DRV_WET].next(), dry = sm[S_DRV_DRY].next();
                if (wet > 1e-4f)
                    for (int c = 0; c < 2; ++c)
                    {
                        const float sh = std::tanh (drvK * clampf (x[c] * drvPre, -1, 1)) / drvNorm; // WaveShaper ограничивает вход ±1
                        x[c] = x[c] * dry + drvLp[c].process (sh) * wet;
                    }
            }
            // биткрашер
            {
                const float wet = sm[S_CR_WET].next(), dry = sm[S_CR_DRY].next();
                if (crushCnt % crRate == 0) { crushHold[0] = std::round (x[0] * q) / q; crushHold[1] = std::round (x[1] * q) / q; }
                ++crushCnt;
                if (wet > 1e-4f) for (int c = 0; c < 2; ++c) x[c] = x[c] * dry + crushHold[c] * wet;
            }
            // эквалайзер
            if (eqOn) for (int c = 0; c < 2; ++c) x[c] = eqHi[c].process (eqMid[c].process (eqLo[c].process (x[c])));
            // автофильтр
            {
                const float wet = sm[S_F_WET].next(), dry = sm[S_F_DRY].next();
                lfoF += fRate * isr; if (lfoF >= 1) lfoF -= 1;
                if ((i & 15) == 0)
                {
                    const float f = fCut * std::pow (2.0f, std::sin (k2Pi * lfoF) * fDepth * 2.0f);
                    fBq[0].set (fTypeB, f, juce::jmax (0.2f, fRes), sr); Voice::copyCoef (fBq[0], fBq[1]);
                }
                if (wet > 1e-4f) for (int c = 0; c < 2; ++c) x[c] = x[c] * dry + fBq[c].process (x[c]) * wet;
                else { fBq[0].reset(); fBq[1].reset(); }
            }
            L[i] = x[0]; R[i] = x[1];
        }
        // компрессор (блоком)
        {
            const bool active = cOn || sm[S_C_WET].v > 1e-4f;
            if (active)
            {
                revBuf.makeCopyOf (buffer, true);
                juce::dsp::AudioBlock<float> blk (revBuf);
                auto sub = blk.getSubBlock (0, (size_t) numSamples);
                comp.process (juce::dsp::ProcessContextReplacing<float> (sub));
                for (int i = 0; i < numSamples; ++i)
                {
                    const float wet = sm[S_C_WET].next(), dry = sm[S_C_DRY].next();
                    L[i] = L[i] * dry + revBuf.getSample (0, i) * wet;
                    R[i] = R[i] * dry + revBuf.getSample (1, i) * wet;
                }
            }
        }
        for (int i = 0; i < numSamples; ++i)
        {
            float x[2] = { L[i], R[i] };
            // фейзер: 4 фазовращателя, частоту качает LFO
            {
                const float wet = sm[S_PH_WET].next(), dry = sm[S_PH_DRY].next();
                lfoPh += phRate * isr; if (lfoPh >= 1) lfoPh -= 1;
                if (wet > 1e-4f)
                {
                    if ((i & 15) == 0)
                    {
                        const float f = juce::jmax (20.0f, 1000 + std::sin (k2Pi * lfoPh) * (150 + phDepth * 800));
                        for (int k = 0; k < 4; ++k) { phAp[k][0].ap (f, 0.7, sr); Voice::copyCoef (phAp[k][0], phAp[k][1]); }
                    }
                    for (int c = 0; c < 2; ++c)
                    {
                        float y = x[c];
                        for (int k = 0; k < 4; ++k) y = phAp[k][c].process (y);
                        x[c] = x[c] * dry + y * wet;
                    }
                }
            }
            // флэнджер
            {
                const float wet = sm[S_FL_WET].next(), dry = sm[S_FL_DRY].next();
                lfoFl += flRate * isr; if (lfoFl >= 1) lfoFl -= 1;
                const float d = (0.003f + std::sin (k2Pi * lfoFl) * flDepth * 0.0025f) * (float) sr;
                for (int c = 0; c < 2; ++c)
                {
                    const float y = flD[c].read (d);
                    flD[c].push (x[c] + y * (flOn ? flFb * 0.9f : 0.0f));
                    if (wet > 1e-4f) x[c] = x[c] * dry + y * wet;
                }
            }
            // хорус: две линии задержки, качаются в противофазе
            {
                const float wet = sm[S_CH_WET].next(), dry = sm[S_CH_DRY].next();
                lfoCh += chRate * isr; if (lfoCh >= 1) lfoCh -= 1;
                const float m = (x[0] + x[1]) * 0.5f, s = std::sin (k2Pi * lfoCh) * chDepth * 0.006f;
                chD[0].push (m); chD[1].push (m);
                if (wet > 1e-4f)
                {
                    const float yl = chD[0].read ((0.014f + s) * (float) sr), yr = chD[1].read ((0.016f - s) * (float) sr);
                    x[0] = x[0] * dry + yl * wet; x[1] = x[1] * dry + yr * wet;
                }
            }
            // тремоло
            {
                const float dd = sm[S_TR_D].next();
                lfoTr += trHz * isr; if (lfoTr >= 1) lfoTr -= 1;
                if (dd > 1e-4f)
                {
                    float l = trShape == 2 ? (lfoTr < 0.5f ? 1.0f : -1.0f) : trShape == 1 ? 4 * std::abs (lfoTr - 0.5f) - 1 : std::sin (k2Pi * lfoTr);
                    if (trShape == 1) l = -l;
                    const float g = 1 - dd / 2 + dd / 2 * l;
                    x[0] *= g; x[1] *= g;
                }
            }
            // эхо: обычное и пинг-понг
            {
                const float n = sm[S_DL_N].next(), p = sm[S_DL_P].next(), fb = sm[S_DL_FB].next(), mix = sm[S_DL_MIX].next();
                const float ds = dlSec.next() * (float) sr;
                float out[2] = { x[0], x[1] };
                for (int c = 0; c < 2; ++c)
                {
                    const float y = dlLp[c].process (dl[c].read (ds));
                    dl[c].push (x[c] * n + y * fb * (n > 1e-4f ? 1.0f : 0.0f));
                    out[c] += y * mix * n;
                }
                const float yl = ppLp.process (ppL.read (ds));
                const float yr = ppR.read (ds);
                ppL.push ((x[0] + x[1]) * 0.5f * p + yr * fb * (p > 1e-4f ? 1.0f : 0.0f));
                ppR.push (yl);
                out[0] += yl * mix * p; out[1] += yr * mix * p;
                x[0] = out[0]; x[1] = out[1];
            }
            // ширина: середина / бока
            {
                const float wv = sm[S_W].next(), a = (1 + wv) / 2, b = (1 - wv) / 2;
                const float l = x[0] * a + x[1] * b, r = x[1] * a + x[0] * b;
                x[0] = l; x[1] = r;
            }
            // панорама (как StereoPannerNode для стерео-входа)
            {
                const float pn = sm[S_PAN].next();
                if (std::abs (pn) > 1e-4f)
                {
                    const float xx = pn <= 0 ? pn + 1 : pn;
                    const float gl = std::cos (xx * kPi / 2), gr = std::sin (xx * kPi / 2);
                    if (pn <= 0) { x[0] = x[0] + x[1] * gl; x[1] = x[1] * gr; }
                    else { const float l = x[0] * gl; x[1] = x[1] + x[0] * gr; x[0] = l; }
                }
            }
            L[i] = x[0]; R[i] = x[1];
        }
        // реверб: сухой сигнал + свёртка
        {
            const bool active = sm[S_REV].target > 1e-4f || sm[S_REV].v > 1e-4f;
            if (active)
            {
                revBuf.makeCopyOf (buffer, true);
                juce::dsp::AudioBlock<float> blk (revBuf);
                auto sub = blk.getSubBlock (0, (size_t) numSamples);
                reverb.process (juce::dsp::ProcessContextReplacing<float> (sub));
                for (int i = 0; i < numSamples; ++i)
                {
                    const float g = sm[S_REV].next();
                    L[i] += revBuf.getSample (0, i) * g; R[i] += revBuf.getSample (1, i) * g;
                }
            }
        }
        // защита от «взрыва» обратной связи
        for (int i = 0; i < numSamples; ++i)
            if (! std::isfinite (L[i]) || ! std::isfinite (R[i])) { buffer.clear(); prepareKeepIR(); break; }
    }

    double sr = 0;

private:
    void prepareKeepIR()
    {
        for (auto& d : flD) d.clear(); for (auto& d : chD) d.clear(); for (auto& d : dl) d.clear();
        ppL.clear(); ppR.clear();
        for (auto& p : phAp) for (auto& b : p) b.reset();
        for (auto& b : fBq) b.reset(); for (auto& b : drvLp) b.reset(); for (auto& b : dlLp) b.reset(); ppLp.reset();
        for (auto& b : eqLo) b.reset(); for (auto& b : eqMid) b.reset(); for (auto& b : eqHi) b.reset();
        comp.reset(); reverb.reset();
    }

    enum { S_DRV_WET, S_DRV_DRY, S_CR_WET, S_CR_DRY, S_F_WET, S_F_DRY, S_C_WET, S_C_DRY, S_PH_WET, S_PH_DRY, S_FL_WET, S_FL_DRY,
           S_CH_WET, S_CH_DRY, S_TR_D, S_DL_N, S_DL_P, S_DL_FB, S_DL_MIX, S_W, S_PAN, S_REV, S_COUNT };
    Smooth sm[S_COUNT];
    Smooth dlSec;
    Biquad drvLp[2], eqLo[2], eqMid[2], eqHi[2], fBq[2], phAp[4][2], dlLp[2], ppLp;
    float lastDrv = -1, drvK = 1, drvNorm = 1;
    float crushHold[2] {}; juce::int64 crushCnt = 0;
    DelayLine flD[2], chD[2], dl[2], ppL, ppR;
    float lfoF = 0, lfoPh = 0, lfoFl = 0, lfoCh = 0, lfoTr = 0;
    juce::dsp::Compressor<float> comp;
    juce::dsp::Convolution reverb;
    juce::AudioBuffer<float> revBuf;
    juce::String lastIrKey;
};
} // namespace jl
