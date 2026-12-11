#pragma once
#include "PluginProcessor.h"
#include "Lang.h"

namespace ui
{
// фон и панели меняются вместе с дизайном (классика / обезьяны), остальные цвета общие
inline juce::Colour bg (0xff14161b), panel (0xff1e2128), panel2 (0xff262a33);
const juce::Colour accent (0xffe8b04b), text (0xffe8e8ea), dim (0xff8b909c), on (0xff4fc38a);

// ---------- дизайн «Обезьяны» ----------
// ассоциативный ряд: толстая крупная обезьяна — низкий звук, средняя — середина, мелкая — высокий.
// Выбор дизайна общий для всех копий плагина и запоминается в файле настроек пользователя.
bool monkeyTheme();
void setMonkeyTheme (bool on, bool persist = true);
void applyThemeColours();
struct Monkey { juce::String tier; juce::Image img; int order = 0; };
const Monkey* monkeyFor (const juce::String& patchId);   // nullptr, если фото нет
juce::Image tierExample (const juce::String& tier);
juce::Colour tierColour (const juce::String& tier);
int tierRank (const juce::String& tier);
juce::String tierWord (const juce::String& tier);       // «низкий» / «средний» / «высокий»

// тумблер дизайна слева вверху
struct ThemeToggle : public juce::Button
{
    ThemeToggle() : juce::Button ("theme") {}
    void paintButton (juce::Graphics&, bool over, bool down) override;
};

// плитка пресета с фото: чем ниже звук, тем крупнее обезьяна на плитке
struct PresetTile : public juce::Button
{
    juce::String name;
    const Monkey* m;
    PresetTile (const juce::String& n, const Monkey* mk) : juce::Button (n), name (n), m (mk) {}
    void paintButton (juce::Graphics&, bool over, bool down) override;
};

class LNF : public juce::LookAndFeel_V4
{
public:
    LNF();
    void drawRotarySlider (juce::Graphics&, int x, int y, int w, int h, float pos, float a0, float a1, juce::Slider&) override;
    void drawButtonBackground (juce::Graphics&, juce::Button&, const juce::Colour&, bool over, bool down) override;
    void drawToggleButton (juce::Graphics&, juce::ToggleButton&, bool over, bool down) override;
    juce::Font getTextButtonFont (juce::TextButton&, int h) override { return juce::Font (juce::FontOptions (juce::jmin (14.0f, h * 0.55f))); }
    void setThemeColours();
};

struct Knob : public juce::Component
{
    juce::Slider s;
    juce::Label l;
    std::unique_ptr<juce::AudioProcessorValueTreeState::SliderAttachment> att;
    bool bar = false;
    Knob (juce::AudioProcessorValueTreeState& st, const juce::String& id, const juce::String& label, bool bar = false);
    void resized() override;
};

struct Choice : public juce::Component
{
    juce::ComboBox c;
    juce::Label l;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ComboBoxAttachment> att;
    Choice (juce::AudioProcessorValueTreeState& st, const juce::String& id, const juce::String& label);
    void resized() override;
};

struct FxCard : public juce::Component
{
    juce::ToggleButton onBtn;
    juce::Label hint;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> onAtt;
    juce::OwnedArray<juce::Component> controls;
    juce::OwnedArray<juce::AudioProcessorValueTreeState::ButtonAttachment> boolAtt;
    juce::AudioProcessorValueTreeState& st;
    juce::String onId;
    FxCard (juce::AudioProcessorValueTreeState& st, const jl::FxDef& def);
    int preferredHeight (int width) const;
    void paint (juce::Graphics&) override;
    void resized() override;
};

// ссылка на Telegram внизу окна: значок + адрес, клик открывает браузер
struct TgLink : public juce::Button
{
    juce::URL url;
    explicit TgLink (const juce::String& u);
    void paintButton (juce::Graphics&, bool over, bool down) override;
    void clicked() override { url.launchInDefaultBrowser(); }
};
// список крутилок (всплывает по кнопке ☰): какая ручка клавиатуры на каком эффекте, крестик — отключить ручку
struct KnobList : public juce::Component, private juce::Timer
{
    explicit KnobList (JazzSynthProcessor&);
    void resized() override;
    void paint (juce::Graphics&) override;
private:
    void timerCallback() override;
    JazzSynthProcessor& proc;
    juce::OwnedArray<juce::Label> names, ccs;
    juce::OwnedArray<juce::TextButton> xs;
    juce::TextButton clearBtn;
};
} // namespace ui

// всё содержимое окна плагина; при смене языка оно создаётся заново (так обновляются все подписи)
class EditorBody : public juce::Component, private juce::Timer
{
public:
    explicit EditorBody (JazzSynthProcessor&);
    ~EditorBody() override;
    void paint (juce::Graphics&) override;
    void resized() override;
    std::function<void()> onLangChange;

private:
    void timerCallback() override;
    void showCategory (const juce::String& cat);
    void refreshPresetButtons();
    void applyTheme();

    JazzSynthProcessor& proc;
    ui::LNF lnf;
    juce::Label title, presetName, autoInfo, autoTitle, fxTitle, soundTitle;
    juce::TextButton prevBtn { "<" }, nextBtn { ">" };
    juce::OwnedArray<juce::TextButton> catBtns;
    juce::OwnedArray<juce::Button> presetBtns;
    ui::ThemeToggle themeBtn;
    bool shownTheme = false;
    juce::Array<int> presetIdx;
    juce::Component presetHolder;
    juce::Viewport presetView;
    juce::String curCat;
    juce::OwnedArray<ui::Knob> knobs;
    std::unique_ptr<ui::Choice> roleChoice, hKeyChoice, hScaleChoice;
    juce::Label hInfo;
    std::unique_ptr<ui::Knob> volKnob, octKnob;
    juce::ComboBox sceneBox;
    juce::TextButton diceBtn, resetBtn;
    juce::Component fxHolder;
    juce::Viewport fxView;
    juce::OwnedArray<ui::FxCard> cards;
    juce::TextButton autoBtn, knobBtn, knobListBtn { juce::String::fromUTF8 ("\xe2\x98\xb0") };
    juce::ToggleButton chordsBtn;
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> chordsAtt;
    bool shownChords = false, shownMonoRow = false;
    juce::TooltipWindow tips { this, 500 };
    std::unique_ptr<juce::AudioProcessorValueTreeState::ButtonAttachment> autoAtt;
    juce::MidiKeyboardComponent keyboard;
    ui::TgLink tgLink { "https://t.me/psyhhs" };
    juce::ComboBox langBox;
    int shownLang = -1;
    float meter = -90;
    int shownPreset = -1;
};

class JazzSynthEditor : public juce::AudioProcessorEditor
{
public:
    explicit JazzSynthEditor (JazzSynthProcessor&);
    void resized() override;

private:
    void rebuild();
    JazzSynthProcessor& proc;
    std::unique_ptr<EditorBody> body;
};
