#include "Lang.h"
#include "I18nData.h"
#include <map>

namespace jl
{
const char* const kLangCodes[kNumLangs] = { "ru", "en", "zh", "ja", "ko", "es", "pt", "fr", "de", "it", "tr", "ar" };
const char* const kLangNames[kNumLangs] = {
    "\xd0\xa0\xd1\x83\xd1\x81\xd1\x81\xd0\xba\xd0\xb8\xd0\xb9",   // Русский
    "English",
    "\xe4\xb8\xad\xe6\x96\x87",                                   // 中文
    "\xe6\x97\xa5\xe6\x9c\xac\xe8\xaa\x9e",                       // 日本語
    "\xed\x95\x9c\xea\xb5\xad\xec\x96\xb4",                       // 한국어
    "Espa\xc3\xb1ol", "Portugu\xc3\xaas", "Fran\xc3\xa7" "ais", "Deutsch", "Italiano",
    "T\xc3\xbcrk\xc3\xa7" "e",                                      // Türkçe
    "\xd8\xa7\xd9\x84\xd8\xb9\xd8\xb1\xd8\xa8\xd9\x8a\xd8\xa9",   // العربية
};

static juce::File langFile()
{
    return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("JazzLessonSynth").getChildFile ("lang.txt");
}
static int indexOf (const juce::String& code)
{
    for (int i = 0; i < kNumLangs; ++i) if (code.startsWithIgnoreCase (kLangCodes[i])) return i;
    return -1;
}
static int langState = -1;

int lang()
{
    if (langState < 0)
    {
        langState = indexOf (langFile().loadFileAsString().trim());
        if (langState < 0)
        {
            const auto sys = juce::SystemStats::getUserLanguage();
            langState = indexOf (sys);
            for (auto* c : { "uk", "be", "kk" })   // как в программе: эти Windows — русский
                if (sys.startsWithIgnoreCase (c)) langState = 0;
        }
        if (langState < 0) langState = 1;
    }
    return langState;
}

void setLang (int i, bool persist)
{
    langState = juce::jlimit (0, kNumLangs - 1, i);
    if (persist)
    {
        langFile().getParentDirectory().createDirectory();
        langFile().replaceWithText (kLangCodes[langState]);
    }
}

// ключ — текст на любом из языков (сначала русский), значение — номер строки таблицы:
// так T() переводит и то, что уже было переведено раньше (например, варианты параметров,
// созданные при загрузке плагина на прежнем языке)
static const std::map<juce::String, int>& table()
{
    static const std::map<juce::String, int> t = [] {
        std::map<juce::String, int> m;
        const int rows = (int) (sizeof (kI18nRows) / sizeof (kI18nRows[0]));
        for (int c = 0; c < kNumLangs; ++c)
            for (int i = 0; i < rows; ++i)
                if (kI18nRows[i][c] != nullptr && *kI18nRows[i][c] != 0)
                    m.emplace (juce::String::fromUTF8 (kI18nRows[i][c]), i);
        return m;
    }();
    return t;
}

juce::String T (const juce::String& s)
{
    if (s.isEmpty()) return s;
    const int L = lang();
    int a = 0, b = s.length();
    while (a < b && juce::CharacterFunctions::isWhitespace (s[a])) ++a;
    while (b > a && juce::CharacterFunctions::isWhitespace (s[b - 1])) --b;
    const auto& t = table();
    auto it = t.find (s.substring (a, b));
    if (it == t.end()) return s;
    const char* tr = kI18nRows[it->second][L];
    if (tr == nullptr || *tr == 0) tr = kI18nRows[it->second][1];
    return s.substring (0, a) + juce::String::fromUTF8 (tr) + s.substring (b);
}
} // namespace jl
