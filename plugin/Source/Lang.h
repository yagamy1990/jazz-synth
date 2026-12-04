// Языки интерфейса плагина. Исходный текст — русский; T() переводит строку на выбранный язык
// по таблице I18nData.h (её создаёт tools/gen_plugin_i18n.py из того же словаря, что у программы).
// Выбор языка общий для всех копий плагина: %APPDATA%\JazzLessonSynth\lang.txt,
// по умолчанию — язык Windows (если его нет в списке — английский).
#pragma once
#include <juce_core/juce_core.h>

namespace jl
{
constexpr int kNumLangs = 12;
extern const char* const kLangCodes[kNumLangs];   // ru en zh ja ko es pt fr de it tr ar
extern const char* const kLangNames[kNumLangs];   // название языка на нём самом

int lang();                                       // 0 — русский, 1 — английский…
void setLang (int index, bool persist = true);
juce::String T (const juce::String& ru);          // перевод (пробелы и переносы по краям сохраняются)
inline juce::String T (const char* ru) { return T (juce::String::fromUTF8 (ru)); }
} // namespace jl
