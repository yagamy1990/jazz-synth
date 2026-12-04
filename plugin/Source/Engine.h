// Синтезатор пресетов Jazz Lesson — тот же алгоритм, что patchVoice() в app.js.
#pragma once
#include <juce_audio_basics/juce_audio_basics.h>
#include <juce_core/juce_core.h>
#include <array>
#include <cmath>
#include <vector>

namespace jl
{
constexpr float kPi = 3.14159265358979f;
constexpr float k2Pi = 6.28318530717959f;
inline float mtof (float m) { return 440.0f * std::pow (2.0f, (m - 69.0f) / 12.0f); }
inline float clampf (float v, float a, float b) { return v < a ? a : (v > b ? b : v); }
inline juce::String U (const char* s) { return juce::String::fromUTF8 (s); }

// длительности «в такт» (в долях), порядок как в app.js
inline const juce::StringArray& syncNames()
{
    static juce::StringArray s { "free", "1/16", "1/8", U ("1/8т"), "1/8.", U ("1/4т"), "1/4", "1/4.", "1/2" };
    return s;
}
inline float syncBeatsAt (int i)
{
    static const float b[] = { 0.25f, 0.25f, 0.5f, 1.0f / 3.0f, 0.75f, 2.0f / 3.0f, 1.0f, 1.5f, 2.0f };
    return b[juce::jlimit (0, 8, i)];
}
inline float syncBeats (const juce::String& s)
{
    static const float b[] = { 0.25f, 0.25f, 0.5f, 1.0f / 3.0f, 0.75f, 2.0f / 3.0f, 1.0f, 1.5f, 2.0f };
    const int i = syncNames().indexOf (s);
    return i < 0 ? 0.25f : b[i];
}

enum Wave { W_SINE, W_TRI, W_SAW, W_SQUARE, W_PULSE, W_NOISE, W_NES, W_ORGAN, W_PIANO, W_PLUCK };
inline int waveFromName (const juce::String& s)
{
    static const char* n[] = { "sine", "tri", "saw", "square", "pulse", "noise", "nesnoise", "organ", "piano", "pluck" };
    for (int i = 0; i < 10; ++i) if (s == n[i]) return i;
    return W_SINE;
}

enum Role { R_KEYS, R_BASS, R_LEAD, R_PAD, R_PERC };
inline int roleFromName (const juce::String& s)
{
    if (s == "bass") return R_BASS; if (s == "lead") return R_LEAD; if (s == "pad") return R_PAD; if (s == "perc") return R_PERC;
    return R_KEYS;
}

struct OscDef { int w = W_SINE; float lvl = 1, oct = 0, semi = 0, det = 0, pw = 0.5f, dec = 0, ratio = 1; };

struct Patch
{
    juce::String id, name, cat;
    int role = R_KEYS;
    bool mono = false; float glide = 0, gain = 1;
    std::vector<OscDef> oscs;
    bool hasFm = false; float fmRatio = 1, fmIndex = 0, fmDecay = 0.3f, fmSus = 0;
    int uniN = 1; float uniDet = 0, uniSpread = 0.5f;
    bool hasFlt = false; int fltType = 0, poles = 2; float cut = 1000, res = 0.707f, fenv = 0, fdec = 0.3f, fsus = 0, fkey = 0, fvel = 0;
    float a = 0.005f, d = 0.3f, s = 0.8f, r = 0.2f, avel = 0.5f;
    bool hasPitch = false; float pAmt = 0, pDec = 0.05f, pEnd = 0;
    float vibRate = 5, vibDepth = 0, vibDelay = 0;
    bool hasTrem = false; float tremRate = 5, tremDepth = 0; juce::String tremSync; bool tremSquare = false;
    std::vector<float> arp; float arpRate = 0; juce::String arpSync; bool arpOnce = false; float arpBeats = 0, tremBeats = 0;
    int snap = 0;                 // 1 — нота притягивается к гамме, 2 — к звуку аккорда (экспериментальные звуки не фальшивят)
    std::vector<int> arpDeg; bool arpRand = false;   // арпеджио по ступеням гамме вместо полутонов
    juce::var fx;

    static float num (const juce::var& o, const char* k, float def)
    {
        const auto& v = o[k];
        return v.isVoid() ? def : (float) (double) v;
    }

    static Patch fromVar (const juce::var& p)
    {
        Patch P;
        P.id = p["id"].toString(); P.name = p["name"].toString(); P.cat = p["cat"].toString();
        P.role = roleFromName (p["role"].toString());
        P.mono = (bool) p["mono"]; P.glide = num (p, "glide", 0); P.gain = num (p, "gain", 1);
        P.snap = p["snap"].toString() == "chord" ? 2 : p["snap"].toString() == "scale" ? 1 : 0;
        if (auto* arr = p["oscs"].getArray())
            for (auto& o : *arr)
            {
                OscDef d; d.w = waveFromName (o["w"].toString());
                d.lvl = num (o, "lvl", 1); d.oct = num (o, "oct", 0); d.semi = num (o, "semi", 0); d.det = num (o, "det", 0);
                d.pw = num (o, "pw", 0.5f); d.dec = num (o, "dec", 0); d.ratio = num (o, "ratio", 1);
                P.oscs.push_back (d);
            }
        if (p["fm"].isObject()) { auto f = p["fm"]; P.hasFm = true; P.fmRatio = num (f, "ratio", 1); P.fmIndex = num (f, "index", 0); P.fmDecay = num (f, "decay", 0.3f); P.fmSus = num (f, "sus", 0); }
        if (p["uni"].isObject()) { auto u = p["uni"]; P.uniN = juce::jlimit (1, 8, (int) num (u, "n", 1)); P.uniDet = num (u, "det", 0); P.uniSpread = num (u, "spread", 0.5f); }
        if (p["flt"].isObject())
        {
            auto f = p["flt"]; P.hasFlt = true;
            const auto t = f["type"].toString();
            P.fltType = t == "hp" ? 1 : t == "bp" ? 2 : 0;
            P.cut = num (f, "cut", 1000); P.res = num (f, "res", P.fltType == 2 ? 1.0f : 0.707f); P.fenv = num (f, "env", 0);
            P.fdec = num (f, "dec", 0.3f); P.fsus = num (f, "sus", 0); P.fkey = num (f, "key", 0); P.fvel = num (f, "vel", 0);
            P.poles = (int) num (f, "poles", 2);
        }
        if (p["amp"].isObject()) { auto a = p["amp"]; P.a = num (a, "a", 0.005f); P.d = num (a, "d", 0.3f); P.s = num (a, "s", 0.8f); P.r = num (a, "r", 0.2f); P.avel = num (a, "vel", 0.5f); }
        if (p["pitch"].isObject()) { auto q = p["pitch"]; P.hasPitch = true; P.pAmt = num (q, "amt", 0); P.pDec = num (q, "dec", 0.05f); P.pEnd = num (q, "end", 0); }
        if (p["vib"].isObject()) { auto v = p["vib"]; P.vibRate = num (v, "rate", 5); P.vibDepth = num (v, "depth", 0); P.vibDelay = num (v, "delay", 0); }
        if (p["trem"].isObject()) { auto t = p["trem"]; P.hasTrem = true; P.tremRate = num (t, "rate", 5); P.tremDepth = num (t, "depth", 0); P.tremSync = t["sync"].toString(); P.tremSquare = t["shape"].toString() == "square"; }
        if (p["arp"].isObject())
        {
            auto a = p["arp"];
            if (auto* st = a["steps"].getArray()) for (auto& x : *st) P.arp.push_back ((float) (double) x);
            P.arpRate = num (a, "rate", 10); P.arpSync = a["sync"].toString(); P.arpOnce = (bool) a["once"];
            if (auto* dg = a["deg"].getArray()) for (auto& x : *dg) P.arpDeg.push_back ((int) x);
            P.arpRand = (bool) a["rand"];
        }
        if (P.arpSync.isNotEmpty()) P.arpBeats = syncBeats (P.arpSync);
        if (P.tremSync.isNotEmpty()) P.tremBeats = syncBeats (P.tremSync);
        P.fx = p["fx"];
        return P;
    }
};

// ---------- волновые таблицы (орган, фортепиано) с «мип-уровнями» против алиасинга ----------
struct WaveTables
{
    static constexpr int N = 2048, LEVELS = 11;
    std::vector<float> organ[LEVELS], piano[LEVELS];

    void build (double sr)
    {
        for (int k = 0; k < LEVELS; ++k)
        {
            const double ftop = 20.0 * std::pow (2.0, k + 1);
            const int H = juce::jlimit (1, 32, (int) (sr * 0.5 / ftop));
            make (organ[k], H, [] (int h) { return h == 1 ? 1.0 : h == 2 ? 1.0 : h == 3 ? 0.9 : h == 4 ? 0.35 : 0.0; });
            make (piano[k], H, [] (int h) { return std::pow ((double) h, -1.35) * (h % 7 == 0 ? 0.3 : 1.0); });
        }
    }
    template <typename F> static void make (std::vector<float>& t, int H, F amp)
    {
        t.assign (N + 1, 0.0f);
        double mx = 0;
        std::vector<double> tmp (N);
        for (int i = 0; i < N; ++i)
        {
            double s = 0;
            for (int h = 1; h <= H; ++h) s += amp (h) * std::sin (2.0 * juce::MathConstants<double>::pi * h * i / N);
            tmp[i] = s; mx = std::max (mx, std::abs (s));
        }
        for (int i = 0; i < N; ++i) t[i] = (float) (tmp[i] / (mx > 0 ? mx : 1));
        t[N] = t[0];
    }
    const std::vector<float>& get (int w, float f) const
    {
        const int k = juce::jlimit (0, LEVELS - 1, (int) std::ceil (std::log2 (std::max (f, 20.0f) / 20.0f)) - 1);
        return w == W_ORGAN ? organ[k] : piano[k];
    }
    static float read (const std::vector<float>& t, float ph)
    {
        const float x = ph * N; const int i = (int) x; const float fr = x - i;
        return t[i] + (t[i + 1] - t[i]) * fr;
    }
};

inline float polyBlep (float t, float dt)
{
    if (t < dt) { t /= dt; return t + t - t * t - 1.0f; }
    if (t > 1.0f - dt) { t = (t - 1.0f) / dt; return t * t + t + t + 1.0f; }
    return 0.0f;
}

// ---------- биквад-фильтр (формулы RBJ, как BiquadFilterNode в браузере) ----------
struct Biquad
{
    float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    void reset() { z1 = z2 = 0; }
    inline float process (float x) { const float y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; return y; }
    void norm (double B0, double B1, double B2, double A0, double A1, double A2)
    { b0 = (float) (B0 / A0); b1 = (float) (B1 / A0); b2 = (float) (B2 / A0); a1 = (float) (A1 / A0); a2 = (float) (A2 / A0); }
    static void wc (double f, double sr, double& cs, double& sn) { const double w = 2.0 * juce::MathConstants<double>::pi * juce::jlimit (10.0, sr * 0.49, f) / sr; cs = std::cos (w); sn = std::sin (w); }
    void lp (double f, double Q, double sr) { double cs, sn; wc (f, sr, cs, sn); const double al = sn / (2 * Q); norm ((1 - cs) / 2, 1 - cs, (1 - cs) / 2, 1 + al, -2 * cs, 1 - al); }
    void hp (double f, double Q, double sr) { double cs, sn; wc (f, sr, cs, sn); const double al = sn / (2 * Q); norm ((1 + cs) / 2, -(1 + cs), (1 + cs) / 2, 1 + al, -2 * cs, 1 - al); }
    void bp (double f, double Q, double sr) { double cs, sn; wc (f, sr, cs, sn); const double al = sn / (2 * Q); norm (al, 0, -al, 1 + al, -2 * cs, 1 - al); }
    void ap (double f, double Q, double sr) { double cs, sn; wc (f, sr, cs, sn); const double al = sn / (2 * Q); norm (1 - al, -2 * cs, 1 + al, 1 + al, -2 * cs, 1 - al); }
    void peak (double f, double Q, double g, double sr)
    { double cs, sn; wc (f, sr, cs, sn); const double A = std::pow (10.0, g / 40), al = sn / (2 * Q); norm (1 + al * A, -2 * cs, 1 - al * A, 1 + al / A, -2 * cs, 1 - al / A); }
    void lowShelf (double f, double g, double sr)
    {
        double cs, sn; wc (f, sr, cs, sn); const double A = std::pow (10.0, g / 40), al = sn / 2 * std::sqrt (2.0), s = 2 * std::sqrt (A) * al;
        norm (A * ((A + 1) - (A - 1) * cs + s), 2 * A * ((A - 1) - (A + 1) * cs), A * ((A + 1) - (A - 1) * cs - s),
              (A + 1) + (A - 1) * cs + s, -2 * ((A - 1) + (A + 1) * cs), (A + 1) + (A - 1) * cs - s);
    }
    void highShelf (double f, double g, double sr)
    {
        double cs, sn; wc (f, sr, cs, sn); const double A = std::pow (10.0, g / 40), al = sn / 2 * std::sqrt (2.0), s = 2 * std::sqrt (A) * al;
        norm (A * ((A + 1) + (A - 1) * cs + s), -2 * A * ((A - 1) + (A + 1) * cs), A * ((A + 1) + (A - 1) * cs - s),
              (A + 1) - (A - 1) * cs + s, 2 * ((A - 1) - (A + 1) * cs), (A + 1) - (A - 1) * cs - s);
    }
    void set (int type, double f, double Q, double sr) { if (type == 1) hp (f, Q, sr); else if (type == 2) bp (f, Q, sr); else lp (f, Q, sr); }
};

// приближение к setTargetAtTime: значение экспоненциально идёт к цели
inline float tauCoef (float tau, double sr) { return tau <= 0 ? 1.0f : 1.0f - (float) std::exp (-1.0 / (tau * sr)); }

struct Macro // ручки «Звук» в плагине
{
    float attackMul = 1, releaseMul = 1, brightOct = 0, resoMul = 1, glideAdd = 0, vibAdd = 0, bendCents = 0, modWheel = 0;
    double bpm = 120;
};

} // namespace jl

#include "Voice.h"
