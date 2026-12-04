// Описание эффектов и их ручек — то же, что FX_UI в app.js
#pragma once
#include "Lang.h"
#include "Engine.h"

namespace jl
{
enum Fmt { F_PCT, F_DB, F_HZ, F_CUT, F_MS, F_SEC, F_PAN, F_BITS, F_DIV, F_RATIO, F_PLAIN, F_WIDTH };
enum Kind { K_FLOAT, K_CHOICE, K_BOOL };

struct ParamDef
{
    const char* key; const char* label; int kind; float mn, mx, step; int fmt;
    std::vector<std::pair<const char*, const char*>> opts; // значение → подпись
};
struct FxDef { const char* id; const char* name; const char* hint; std::vector<ParamDef> p; };

inline const std::vector<std::pair<const char*, const char*>>& syncOpts()
{
    static std::vector<std::pair<const char*, const char*>> o {
        { "free", "своё время" }, { "1/16", "1/16" }, { "1/8", "1/8" }, { "1/8т", "1/8 триоль" }, { "1/8.", "1/8 с точкой" },
        { "1/4т", "1/4 триоль" }, { "1/4", "1/4" }, { "1/4.", "1/4 с точкой" }, { "1/2", "1/2" } };
    return o;
}

inline const std::vector<FxDef>& fxDefs()
{
    static std::vector<FxDef> d {
        { "drive", "Овердрайв", "перегруз, «грязь»", { { "amount", "Перегруз", K_FLOAT, 0, 1, 0.01f, F_PCT }, { "tone", "Тон", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "crush", "Биткрашер", "8-бит, «цифровая грязь»", { { "bits", "Разрядность", K_FLOAT, 1, 16, 1, F_BITS }, { "rate", "Частота ÷", K_FLOAT, 1, 32, 1, F_DIV }, { "mix", "Смесь", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "eq", "Эквалайзер", "низ / середина / верх", { { "low", "Низ", K_FLOAT, -12, 12, 1, F_DB }, { "mid", "Середина", K_FLOAT, -12, 12, 1, F_DB }, { "high", "Верх", K_FLOAT, -12, 12, 1, F_DB } } },
        { "filter", "Автофильтр (вау)", "«квакающий» фильтр", {
              { "type", "Тип", K_CHOICE, 0, 0, 0, F_PLAIN, { { "lp", "НЧ (мягкий)" }, { "bp", "полосовой (вау)" }, { "hp", "ВЧ (тонкий)" } } },
              { "cutoff", "Частота", K_FLOAT, 0, 1, 0.01f, F_CUT }, { "res", "Резонанс", K_FLOAT, 0.5f, 12, 0.1f, F_PLAIN },
              { "rate", "Скорость", K_FLOAT, 0.05f, 8, 0.05f, F_HZ }, { "depth", "Глубина", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "comp", "Компрессор", "ровнее и плотнее", { { "threshold", "Порог", K_FLOAT, -40, 0, 1, F_DB }, { "ratio", "Сжатие", K_FLOAT, 1, 20, 0.5f, F_RATIO } } },
        { "phaser", "Фейзер", "«плывущий» звук", { { "rate", "Скорость", K_FLOAT, 0.05f, 5, 0.05f, F_HZ }, { "depth", "Глубина", K_FLOAT, 0, 1, 0.01f, F_PCT }, { "mix", "Смесь", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "flanger", "Флэнджер", "«реактивный» свист", { { "rate", "Скорость", K_FLOAT, 0.05f, 5, 0.05f, F_HZ }, { "depth", "Глубина", K_FLOAT, 0, 1, 0.01f, F_PCT }, { "feedback", "Обр. связь", K_FLOAT, 0, 0.95f, 0.01f, F_PCT }, { "mix", "Смесь", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "chorus", "Хорус", "объём, «хор»", { { "rate", "Скорость", K_FLOAT, 0.1f, 8, 0.1f, F_HZ }, { "depth", "Глубина", K_FLOAT, 0, 1, 0.01f, F_PCT }, { "mix", "Смесь", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "tremolo", "Тремоло / гейт", "пульсация громкости", {
              { "shape", "Форма", K_CHOICE, 0, 0, 0, F_PLAIN, { { "sine", "плавно" }, { "tri", "треугольник" }, { "square", "рубленый (гейт)" } } },
              { "sync", "В такт", K_CHOICE, 0, 0, 0, F_PLAIN, { { "free", "нет (Гц)" }, { "1/16", "1/16" }, { "1/8", "1/8" }, { "1/8т", "1/8 триоль" }, { "1/4", "1/4" } } },
              { "rate", "Скорость", K_FLOAT, 0.5f, 16, 0.1f, F_HZ }, { "depth", "Глубина", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "delay", "Эхо (дилей)", "повторы в такт", {
              { "sync", "Длина", K_CHOICE, 0, 0, 0, F_PLAIN, syncOpts() },
              { "time", "Время", K_FLOAT, 40, 1500, 10, F_MS }, { "feedback", "Повторы", K_FLOAT, 0, 0.9f, 0.01f, F_PCT },
              { "mix", "Громкость", K_FLOAT, 0, 1, 0.01f, F_PCT }, { "pingpong", "Пинг-понг", K_BOOL, 0, 1, 1, F_PLAIN } } },
        { "width", "Ширина стерео", "шире / уже", { { "amount", "Ширина", K_FLOAT, 0, 2, 0.05f, F_WIDTH } } },
        { "reverb", "Реверберация", "зал, пространство", {
              { "type", "Тип", K_CHOICE, 0, 0, 0, F_PLAIN, { { "room", "Комната" }, { "hall", "Зал" }, { "plate", "Пластина" }, { "spring", "Пружина" }, { "space", "Космос" } } },
              { "size", "Хвост", K_FLOAT, 0.3f, 10, 0.1f, F_SEC }, { "mix", "Смесь", K_FLOAT, 0, 1, 0.01f, F_PCT } } },
        { "pan", "Панорама", "лево / право", { { "value", "Положение", K_FLOAT, -1, 1, 0.05f, F_PAN } } },
    };
    return d;
}

inline juce::String pid (const char* fx, const char* key) { return juce::String (fx) + "_" + key; }

inline juce::String fmtValue (int fmt, float v)
{
    switch (fmt)
    {
        case F_PCT: return juce::String (juce::roundToInt (v * 100)) + "%";
        case F_DB: return (v > 0 ? "+" : "") + juce::String (v, 0) + jl::T (" дБ");
        case F_HZ: return juce::String (v, v < 1 ? 2 : 1) + jl::T (" Гц");
        case F_CUT: { const float f = 80 * std::pow (2.0f, v * 8); return f >= 1000 ? juce::String (f / 1000, 1) + jl::T (" кГц") : juce::String (juce::roundToInt (f)) + jl::T (" Гц"); }
        case F_MS: return juce::String (juce::roundToInt (v)) + jl::T (" мс");
        case F_SEC: return juce::String (v, 1) + jl::T (" с");
        case F_PAN: return std::abs (v) < 0.03f ? jl::T ("центр") : (v < 0 ? jl::T ("Л ") : jl::T ("П ")) + juce::String (juce::roundToInt (std::abs (v) * 100));
        case F_BITS: return juce::String (juce::roundToInt (v)) + jl::T (" бит");
        case F_DIV: return jl::T ("÷") + juce::String (juce::roundToInt (v));
        case F_RATIO: return juce::String (v, 1) + ":1";
        case F_WIDTH: return v < 0.05f ? jl::T ("моно") : juce::String (juce::roundToInt (v * 100)) + "%";
        default: return juce::String (v, 1);
    }
}
} // namespace jl
