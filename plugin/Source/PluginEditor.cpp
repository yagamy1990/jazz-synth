#include "PluginEditor.h"
#include <BinaryData.h>
#include <map>

using jl::U;
using jl::T;

namespace ui
{
// ---------- дизайн: выбор хранится в %APPDATA%\JazzLessonSynth\design.txt ----------
static juce::File designFile()
{
    return juce::File::getSpecialLocation (juce::File::userApplicationDataDirectory).getChildFile ("JazzLessonSynth").getChildFile ("design.txt");
}
static int themeState = -1;
bool monkeyTheme()
{
    if (themeState < 0) themeState = designFile().loadFileAsString().trim() == "monkey" ? 1 : 0;
    return themeState == 1;
}
void setMonkeyTheme (bool onOff, bool persist)
{
    themeState = onOff ? 1 : 0;
    if (persist)
    {
        designFile().getParentDirectory().createDirectory();
        designFile().replaceWithText (onOff ? "monkey" : "classic");
    }
    applyThemeColours();
}
void applyThemeColours()
{
    const bool m = monkeyTheme();
    bg = juce::Colour (m ? 0xff0f1a12 : 0xff14161b);
    panel = juce::Colour (m ? 0xff16251a : 0xff1e2128);
    panel2 = juce::Colour (m ? 0xff1e3223 : 0xff262a33);
}

// фото обезьян и какая у какого пресета — из Resources/monkeys (их готовит tools/make_monkeys.py)
static juce::Image monkeyImage (const juce::String& file)
{
    int size = 0;
    const auto res = file.replaceCharacter ('.', '_');
    if (auto* data = BinaryData::getNamedResource (res.toRawUTF8(), size))
        return juce::ImageCache::getFromMemory (data, size);
    return {};
}
struct MonkeyDB
{
    std::map<juce::String, Monkey> sounds;
    std::map<juce::String, juce::String> example;
    MonkeyDB()
    {
        int size = 0;
        auto* data = BinaryData::getNamedResource ("monkeys_json", size);
        if (data == nullptr) return;
        const auto v = juce::JSON::parse (juce::String::fromUTF8 (data, size));
        int order = 0;
        if (auto* snd = v["sounds"].getDynamicObject())
            for (auto& p : snd->getProperties())
                sounds[p.name.toString()] = { p.value["tier"].toString(), monkeyImage (p.value["img"].toString()), order++ };
        for (auto t : { "big", "mid", "small" })
            if (auto* arr = v["files"][t].getArray(); arr != nullptr && ! arr->isEmpty())
                example[t] = (*arr)[0].toString();
    }
    static MonkeyDB& get() { static MonkeyDB d; return d; }
};
const Monkey* monkeyFor (const juce::String& id)
{
    auto& s = MonkeyDB::get().sounds;
    auto it = s.find (id);
    return it == s.end() || ! it->second.img.isValid() ? nullptr : &it->second;
}
juce::Image tierExample (const juce::String& tier) { return monkeyImage (MonkeyDB::get().example[tier]); }
juce::Colour tierColour (const juce::String& t) { return juce::Colour (t == "big" ? 0xffe8743b : t == "mid" ? 0xff8fcf5c : 0xff5cbcef); }
int tierRank (const juce::String& t) { return t == "big" ? 0 : t == "mid" ? 1 : 2; }
juce::String tierWord (const juce::String& t) { return T (t == "big" ? "низкий" : t == "mid" ? "средний" : "высокий"); }

// круглое фото с цветным ободком
static void drawRoundPhoto (juce::Graphics& g, const juce::Image& img, juce::Rectangle<float> r, juce::Colour ring, float ringW)
{
    g.saveState();
    juce::Path p; p.addEllipse (r);
    g.reduceClipRegion (p);
    g.drawImage (img, r, juce::RectanglePlacement::fillDestination);
    g.restoreState();
    g.setColour (ring); g.drawEllipse (r.reduced (ringW / 2), ringW);
}

void ThemeToggle::paintButton (juce::Graphics& g, bool over, bool)
{
    const bool m = monkeyTheme();
    auto r = getLocalBounds().toFloat().reduced (1);
    g.setColour (panel2.brighter (over ? 0.08f : 0)); g.fillRoundedRectangle (r, r.getHeight() / 2);
    g.setColour (m ? accent : juce::Colour (0xff3a3f4b)); g.drawRoundedRectangle (r, r.getHeight() / 2, 1.2f);
    auto sw = juce::Rectangle<float> (r.getX() + 6, r.getCentreY() - 8, 30, 16);
    g.setColour (m ? accent : juce::Colour (0xff4a505e)); g.fillRoundedRectangle (sw, 8);
    g.setColour (juce::Colours::white); g.fillEllipse (m ? sw.getRight() - 14 : sw.getX() + 2, sw.getY() + 2, 12, 12);
    g.setColour (m ? accent : ui::text);
    g.setFont (juce::Font (juce::FontOptions (13.0f, m ? juce::Font::bold : juce::Font::plain)));
    g.drawText (m ? T ("Обезьяны") : T ("Классика"), r.withTrimmedLeft (42), juce::Justification::centredLeft, false);
}

void PresetTile::paintButton (juce::Graphics& g, bool over, bool down)
{
    auto r = getLocalBounds().toFloat().reduced (2);
    const bool sel = getToggleState();
    const auto tc = tierColour (m->tier);
    g.setColour (panel2.brighter (over ? 0.06f : 0).darker (down ? 0.1f : 0)); g.fillRoundedRectangle (r, 9);

    auto inner = r.reduced (3);
    auto nameArea = inner.removeFromBottom (22);
    auto photo = inner;
    g.saveState();
    juce::Path clip; clip.addRoundedRectangle (photo, 7);
    g.reduceClipRegion (clip);
    g.setGradientFill (juce::ColourGradient (juce::Colour (0xff2a4a2c), photo.getCentreX(), photo.getBottom(), juce::Colour (0xff122016), photo.getCentreX(), photo.getY(), false));
    g.fillRect (photo);
    const float side = photo.getHeight();
    if (m->tier == "big")             // крупная обезьяна — фото во всю плитку
        g.drawImage (m->img, photo, juce::RectanglePlacement::fillDestination);
    else if (m->tier == "mid")        // средняя — поменьше
    {
        auto q = juce::Rectangle<float> (side * 0.84f, side * 0.84f).withCentre ({ photo.getCentreX(), photo.getBottom() - side * 0.42f });
        juce::Path pp; pp.addRoundedRectangle (q.getX(), q.getY(), q.getWidth(), q.getHeight() + 8, 10);
        g.saveState(); g.reduceClipRegion (pp);
        g.drawImage (m->img, q, juce::RectanglePlacement::fillDestination);
        g.restoreState();
    }
    else                              // мелкая — маленький кружок
        drawRoundPhoto (g, m->img, juce::Rectangle<float> (side * 0.6f, side * 0.6f).withCentre ({ photo.getCentreX(), photo.getCentreY() + side * 0.08f }), tc, 2.0f);
    g.restoreState();

    // значок высоты звука
    const auto word = tierWord (m->tier).toUpperCase();
    juce::Font bf (juce::FontOptions (9.5f, juce::Font::bold));
    auto badge = juce::Rectangle<float> (photo.getX() + 4, photo.getY() + 4, juce::GlyphArrangement::getStringWidth (bf, word) + 12, 15);
    g.setColour (tc); g.fillRoundedRectangle (badge, 7);
    g.setColour (juce::Colour (0xff10170f)); g.setFont (bf); g.drawText (word, badge, juce::Justification::centred, false);

    g.setColour (sel ? accent : ui::text);
    g.setFont (juce::Font (juce::FontOptions (12.5f, sel ? juce::Font::bold : juce::Font::plain)));
    g.drawFittedText (name, nameArea.toNearestInt(), juce::Justification::centred, 1, 0.8f);

    if (sel) { g.setColour (accent.withAlpha (0.25f)); g.drawRoundedRectangle (r.expanded (1), 10, 5); }
    g.setColour (sel ? accent : over ? accent.withAlpha (0.7f) : tc.withAlpha (0.45f));
    g.drawRoundedRectangle (r, 9, sel ? 2.5f : 1.6f);
}

void LNF::setThemeColours()
{
    setColour (juce::ResizableWindow::backgroundColourId, bg);
    setColour (juce::TextButton::buttonColourId, panel2);
    setColour (juce::ComboBox::backgroundColourId, panel2);
    setColour (juce::PopupMenu::backgroundColourId, panel);
}

LNF::LNF()
{
    setColour (juce::ResizableWindow::backgroundColourId, bg);
    setColour (juce::Label::textColourId, text);
    setColour (juce::TextButton::buttonColourId, panel2);
    setColour (juce::TextButton::buttonOnColourId, accent);
    setColour (juce::TextButton::textColourOffId, text);
    setColour (juce::TextButton::textColourOnId, juce::Colours::black);
    setColour (juce::ComboBox::backgroundColourId, panel2);
    setColour (juce::ComboBox::textColourId, text);
    setColour (juce::ComboBox::outlineColourId, juce::Colour (0xff3a3f4b));
    setColour (juce::ComboBox::arrowColourId, accent);
    setColour (juce::PopupMenu::backgroundColourId, panel);
    setColour (juce::PopupMenu::textColourId, text);
    setColour (juce::PopupMenu::highlightedBackgroundColourId, accent);
    setColour (juce::PopupMenu::highlightedTextColourId, juce::Colours::black);
    setColour (juce::Slider::textBoxTextColourId, text);
    setColour (juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
    setColour (juce::Slider::textBoxBackgroundColourId, juce::Colours::transparentBlack);
    setColour (juce::ToggleButton::textColourId, text);
    setColour (juce::ScrollBar::thumbColourId, juce::Colour (0xff4a505e));
}

void LNF::drawRotarySlider (juce::Graphics& g, int x, int y, int w, int h, float pos, float a0, float a1, juce::Slider& s)
{
    const auto r = juce::Rectangle<float> ((float) x, (float) y, (float) w, (float) h).reduced (3);
    const float rad = juce::jmin (r.getWidth(), r.getHeight()) / 2, cx = r.getCentreX(), cy = r.getCentreY();
    const float ang = a0 + pos * (a1 - a0);
    juce::Path bgArc, valArc;
    bgArc.addCentredArc (cx, cy, rad - 2, rad - 2, 0, a0, a1, true);
    g.setColour (juce::Colour (0xff353a46)); g.strokePath (bgArc, juce::PathStrokeType (3.5f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));
    const bool bip = s.getMinimum() < 0 && s.getMaximum() > 0;
    const float from = bip ? a0 + (float) ((0 - s.getMinimum()) / (s.getMaximum() - s.getMinimum())) * (a1 - a0) : a0;
    valArc.addCentredArc (cx, cy, rad - 2, rad - 2, 0, juce::jmin (from, ang), juce::jmax (from, ang), true);
    g.setColour (s.isEnabled() ? accent : dim); g.strokePath (valArc, juce::PathStrokeType (3.5f, juce::PathStrokeType::curved, juce::PathStrokeType::rounded));
    g.setColour (panel2); g.fillEllipse (cx - rad + 6, cy - rad + 6, (rad - 6) * 2, (rad - 6) * 2);
    juce::Path tick; tick.addRoundedRectangle (-1.5f, -(rad - 6), 3.0f, rad * 0.5f, 1.5f);
    g.setColour (text); g.fillPath (tick, juce::AffineTransform::rotation (ang).translated (cx, cy));
}

void LNF::drawButtonBackground (juce::Graphics& g, juce::Button& b, const juce::Colour& c, bool over, bool down)
{
    auto r = b.getLocalBounds().toFloat().reduced (1);
    auto col = b.getToggleState() ? accent : c;
    if (over) col = col.brighter (0.12f);
    if (down) col = col.darker (0.15f);
    g.setColour (col); g.fillRoundedRectangle (r, 6);
}

void LNF::drawToggleButton (juce::Graphics& g, juce::ToggleButton& b, bool over, bool)
{
    auto r = b.getLocalBounds().toFloat();
    const float h = 16, w = 30;
    auto sw = juce::Rectangle<float> (r.getX() + 2, r.getCentreY() - h / 2, w, h);
    g.setColour (b.getToggleState() ? on : juce::Colour (0xff3a3f4b).brighter (over ? 0.1f : 0));
    g.fillRoundedRectangle (sw, h / 2);
    g.setColour (juce::Colours::white);
    const float kx = b.getToggleState() ? sw.getRight() - h + 2 : sw.getX() + 2;
    g.fillEllipse (kx, sw.getY() + 2, h - 4, h - 4);
    g.setColour (b.findColour (juce::ToggleButton::textColourId));
    g.setFont (juce::Font (juce::FontOptions (14.0f, juce::Font::bold)));
    g.drawText (b.getButtonText(), r.withTrimmedLeft (w + 8), juce::Justification::centredLeft, true);
}

Knob::Knob (juce::AudioProcessorValueTreeState& st, const juce::String& id, const juce::String& label, bool isBar) : bar (isBar)
{
    s.setSliderStyle (bar ? juce::Slider::LinearBar : juce::Slider::RotaryHorizontalVerticalDrag);
    s.setTextBoxStyle (bar ? juce::Slider::TextBoxLeft : juce::Slider::TextBoxBelow, false, 70, 15);
    s.setColour (juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
    s.setColour (juce::Slider::trackColourId, accent.withAlpha (0.55f));
    s.setColour (juce::Slider::backgroundColourId, panel2);
    s.setColour (juce::Slider::textBoxTextColourId, bar ? text : dim);
    addAndMakeVisible (s);
    l.setText (label, juce::dontSendNotification);
    l.setJustificationType (juce::Justification::centred);
    l.setFont (juce::Font (juce::FontOptions (12.0f)));
    addAndMakeVisible (l);
    att = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment> (st, id, s);
    if (auto* p = st.getParameter (id)) s.setDoubleClickReturnValue (true, p->convertFrom0to1 (p->getDefaultValue()));
}
void Knob::resized()
{
    auto r = getLocalBounds();
    l.setBounds (r.removeFromTop (15));
    s.setBounds (bar ? r.withSizeKeepingCentre (r.getWidth(), juce::jmin (26, r.getHeight())) : r);
}

Choice::Choice (juce::AudioProcessorValueTreeState& st, const juce::String& id, const juce::String& label)
{
    if (auto* p = dynamic_cast<juce::AudioParameterChoice*> (st.getParameter (id)))
        for (int i = 0; i < p->choices.size(); ++i) c.addItem (T (p->choices[i]), i + 1);   // на текущем языке
    addAndMakeVisible (c);
    l.setText (label, juce::dontSendNotification);
    l.setFont (juce::Font (juce::FontOptions (12.0f)));
    l.setColour (juce::Label::textColourId, dim);
    addAndMakeVisible (l);
    att = std::make_unique<juce::AudioProcessorValueTreeState::ComboBoxAttachment> (st, id, c);
}
void Choice::resized()
{
    auto r = getLocalBounds();
    l.setBounds (r.removeFromTop (16));
    c.setBounds (r.removeFromTop (24));
}

FxCard::FxCard (juce::AudioProcessorValueTreeState& s, const jl::FxDef& def) : st (s)
{
    onId = jl::pid (def.id, "on");
    onBtn.setButtonText (T (def.name));
    addAndMakeVisible (onBtn);
    onAtt = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment> (st, onId, onBtn);
    hint.setText (T (def.hint), juce::dontSendNotification);
    hint.setFont (juce::Font (juce::FontOptions (11.5f)));
    hint.setJustificationType (juce::Justification::centredLeft);
    hint.setColour (juce::Label::textColourId, dim);
    addAndMakeVisible (hint);
    for (auto& P : def.p)
    {
        const auto id = jl::pid (def.id, P.key);
        if (P.kind == jl::K_FLOAT) controls.add (new Knob (st, id, T (P.label)));
        else if (P.kind == jl::K_CHOICE) controls.add (new Choice (st, id, T (P.label)));
        else
        {
            auto* t = new juce::ToggleButton (T (P.label));
            boolAtt.add (new juce::AudioProcessorValueTreeState::ButtonAttachment (st, id, *t));
            controls.add (t);
        }
        addAndMakeVisible (controls.getLast());
    }
}
void FxCard::paint (juce::Graphics& g)
{
    const bool active = st.getRawParameterValue (onId)->load() > 0.5f;
    g.setColour (panel); g.fillRoundedRectangle (getLocalBounds().toFloat().reduced (3), 8);
    g.setColour (active ? on.withAlpha (0.7f) : juce::Colour (0xff2d313b));
    g.drawRoundedRectangle (getLocalBounds().toFloat().reduced (3), 8, 1.3f);
}
static void itemSize (juce::Component* c, int& w, int& h)
{
    if (dynamic_cast<Knob*> (c)) { w = 56; h = 76; }
    else if (dynamic_cast<Choice*> (c)) { w = 116; h = 48; }
    else { w = 110; h = 34; }
}
int FxCard::preferredHeight (int width) const
{
    const int avail = width - 20;
    int x = 0, rowH = 0, total = 0;
    for (auto* c : controls)
    {
        int w, h; itemSize (c, w, h);
        if (x + w > avail && x > 0) { total += rowH; x = 0; rowH = 0; }
        x += w; rowH = juce::jmax (rowH, h);
    }
    return 8 + 22 + 16 + 4 + total + rowH + 12;
}
void FxCard::resized()
{
    auto r = getLocalBounds().reduced (10, 8);
    onBtn.setBounds (r.removeFromTop (22));
    hint.setBounds (r.removeFromTop (16).withTrimmedLeft (36));
    r.removeFromTop (4);
    juce::FlexBox fb; fb.flexWrap = juce::FlexBox::Wrap::wrap; fb.justifyContent = juce::FlexBox::JustifyContent::flexStart;
    for (auto* c : controls)
    {
        int w, h; itemSize (c, w, h);
        if (dynamic_cast<Knob*> (c)) fb.items.add (juce::FlexItem (*c).withWidth ((float) w).withHeight ((float) h));
        else if (dynamic_cast<Choice*> (c)) fb.items.add (juce::FlexItem (*c).withWidth ((float) w - 4).withHeight ((float) h - 4).withMargin ({ 0, 4, 4, 0 }));
        else fb.items.add (juce::FlexItem (*c).withWidth ((float) w).withHeight (24).withMargin ({ 10, 0, 0, 0 }));
    }
    fb.performLayout (r);
}
} // namespace ui

ui::TgLink::TgLink (const juce::String& u) : juce::Button ("Telegram"), url (u)
{
    setMouseCursor (juce::MouseCursor::PointingHandCursor);
    setTooltip (u);
}

void ui::TgLink::paintButton (juce::Graphics& g, bool over, bool down)
{
    auto r = getLocalBounds().toFloat().reduced (0.5f);
    const juce::Colour tg (0xff29a9eb);
    g.setColour (tg.withAlpha (down ? 0.4f : over ? 0.28f : 0.12f));
    g.fillRoundedRectangle (r, r.getHeight() / 2);
    g.setColour (tg.withAlpha (0.45f));
    g.drawRoundedRectangle (r, r.getHeight() / 2, 1.0f);
    // значок: голубой круг с белым «бумажным самолётиком»
    const float d = r.getHeight() - 4, cx = r.getX() + 2 + d / 2, cy = r.getCentreY(), s = d / 24.0f;
    g.setColour (tg); g.fillEllipse (cx - d / 2, cy - d / 2, d, d);
    juce::Path p;
    auto P = [&] (float x, float y) { return juce::Point<float> (cx + (x - 12) * s, cy + (y - 12) * s); };
    p.startNewSubPath (P (5.2f, 11.6f)); p.lineTo (P (17.6f, 6.8f)); p.lineTo (P (15.6f, 17.4f));
    p.lineTo (P (11.6f, 14.6f)); p.lineTo (P (10.0f, 16.4f)); p.lineTo (P (10.2f, 13.4f));
    p.lineTo (P (8.2f, 12.6f)); p.closeSubPath();
    g.setColour (juce::Colours::white); g.fillPath (p);
    g.setColour (over ? juce::Colours::white : juce::Colour (0xff8fd3f7));
    g.setFont (juce::Font (juce::FontOptions (13.0f, juce::Font::bold)));
    g.drawText ("t.me/psyhhs", r.withTrimmedLeft (d + 8).withTrimmedRight (8), juce::Justification::centredLeft, false);
}

// =====================================================================

static const char* kCats[][2] = { { "keys", "Джазовые" }, { "bass", "Саб и басы" }, { "chip", "8-бит" }, { "wave", "Синтвейв" }, { "exp", "Эксперимент" }, { "space", "Космос" } };

EditorBody::EditorBody (JazzSynthProcessor& p)
    : proc (p), keyboard (p.keyboardState, juce::MidiKeyboardComponent::horizontalKeyboard)
{
    ui::applyThemeColours();
    lnf.setThemeColours();
    shownTheme = ui::monkeyTheme();
    setLookAndFeel (&lnf);
    auto& st = proc.apvts;

    themeBtn.setTooltip (T ("Другой дизайн: обезьяны подсказывают высоту звука"));
    themeBtn.onClick = [this] { ui::setMonkeyTheme (! ui::monkeyTheme()); applyTheme(); };
    addAndMakeVisible (themeBtn);
    title.setText ("Jazz Lesson Synth", juce::dontSendNotification);
    title.setFont (juce::Font (juce::FontOptions (20.0f, juce::Font::bold)));
    title.setColour (juce::Label::textColourId, ui::accent);
    addAndMakeVisible (title);
    presetName.setJustificationType (juce::Justification::centred);
    presetName.setFont (juce::Font (juce::FontOptions (18.0f, juce::Font::bold)));
    addAndMakeVisible (presetName);
    for (auto* b : { &prevBtn, &nextBtn }) addAndMakeVisible (b);
    prevBtn.onClick = [this] { const int n = (int) proc.patches.size(); proc.setPreset ((proc.currentPreset() + n - 1) % n); };
    nextBtn.onClick = [this] { const int n = (int) proc.patches.size(); proc.setPreset ((proc.currentPreset() + 1) % n); };
    volKnob = std::make_unique<ui::Knob> (st, "volume", T ("Громкость, дБ"), true);
    octKnob = std::make_unique<ui::Knob> (st, "octave", T ("Октава"), true);
    addAndMakeVisible (*volKnob); addAndMakeVisible (*octKnob);

    // категории и пресеты
    for (auto& c : kCats)
    {
        auto* b = catBtns.add (new juce::TextButton (T (c[1])));
        const juce::String id = c[0];
        b->setClickingTogglesState (false);
        b->onClick = [this, id] { showCategory (id); };
        addAndMakeVisible (b);
    }
    // тональность для экспериментальных звуков (видна на вкладке «Эксперимент»)
    hKeyChoice = std::make_unique<ui::Choice> (st, "hkey", T ("Тональность"));
    hScaleChoice = std::make_unique<ui::Choice> (st, "hscale", T ("Лад"));
    addChildComponent (*hKeyChoice); addChildComponent (*hScaleChoice);
    hInfo.setFont (juce::Font (juce::FontOptions (11.5f)));
    hInfo.setJustificationType (juce::Justification::topLeft);
    hInfo.setColour (juce::Label::textColourId, ui::accent);
    addChildComponent (hInfo);
    presetView.setViewedComponent (&presetHolder, false);
    presetView.setScrollBarsShown (true, false);
    addAndMakeVisible (presetView);

    // звук
    soundTitle.setText (T ("Звук"), juce::dontSendNotification);
    soundTitle.setFont (juce::Font (juce::FontOptions (15.0f, juce::Font::bold)));
    addAndMakeVisible (soundTitle);
    const char* ks[][2] = { { "attack", "Атака" }, { "release", "Затухание" }, { "bright", "Яркость" }, { "reso", "Резонанс" }, { "glide", "Глайд" }, { "vibrato", "Вибрато" } };
    for (auto& k : ks) addAndMakeVisible (knobs.add (new ui::Knob (st, k[0], T (k[1]))));

    // эффекты
    fxTitle.setText (T ("Эффекты"), juce::dontSendNotification);
    fxTitle.setFont (juce::Font (juce::FontOptions (15.0f, juce::Font::bold)));
    addAndMakeVisible (fxTitle);
    sceneBox.setTextWhenNothingSelected (T ("Сцена эффектов…"));
    for (int i = 0; i < proc.sceneNames.size(); ++i) sceneBox.addItem (T (proc.sceneNames[i]), i + 1);
    sceneBox.onChange = [this] { const int i = sceneBox.getSelectedItemIndex(); if (i >= 0) proc.applyScene (i); };
    addAndMakeVisible (sceneBox);
    diceBtn.setButtonText (T ("Кубик: случайные эффекты"));
    diceBtn.onClick = [this] { sceneBox.setSelectedId (0, juce::dontSendNotification); proc.randomFx(); };
    resetBtn.setButtonText (T ("Как в пресете"));
    resetBtn.onClick = [this] { sceneBox.setSelectedId (0, juce::dontSendNotification); proc.resetFxToPreset(); };
    addAndMakeVisible (diceBtn); addAndMakeVisible (resetBtn);
    for (auto& d : jl::fxDefs()) fxHolder.addAndMakeVisible (cards.add (new ui::FxCard (st, d)));
    fxView.setViewedComponent (&fxHolder, false);
    fxView.setScrollBarsShown (true, false);
    addAndMakeVisible (fxView);

    // автомастеринг
    autoTitle.setText (T ("Автомастеринг"), juce::dontSendNotification);
    autoTitle.setFont (juce::Font (juce::FontOptions (15.0f, juce::Font::bold)));
    addAndMakeVisible (autoTitle);
    autoBtn.setButtonText (T ("АВТОМАСТЕРИНГ"));
    autoBtn.setClickingTogglesState (true);
    autoAtt = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment> (st, "auto", autoBtn);
    addAndMakeVisible (autoBtn);
    roleChoice = std::make_unique<ui::Choice> (st, "role", T ("Роль в миксе"));
    addAndMakeVisible (*roleChoice);
    autoInfo.setJustificationType (juce::Justification::topLeft);
    autoInfo.setFont (juce::Font (juce::FontOptions (12.5f)));
    autoInfo.setColour (juce::Label::textColourId, ui::text.withAlpha (0.85f));
    addAndMakeVisible (autoInfo);

    keyboard.setAvailableRange (24, 108);
    keyboard.setColour (juce::MidiKeyboardComponent::keyDownOverlayColourId, ui::accent);
    keyboard.setColour (juce::MidiKeyboardComponent::mouseOverKeyOverlayColourId, ui::accent.withAlpha (0.3f));
    addAndMakeVisible (keyboard);
    addAndMakeVisible (tgLink);
    // язык интерфейса — внизу слева; выбор общий для всех копий плагина
    for (int i = 0; i < jl::kNumLangs; ++i) langBox.addItem (juce::String::fromUTF8 (jl::kLangNames[i]), i + 1);
    shownLang = jl::lang();
    langBox.setSelectedId (shownLang + 1, juce::dontSendNotification);
    langBox.setTooltip ("Language / " + T ("Язык"));
    langBox.onChange = [this] {
        const int i = langBox.getSelectedId() - 1;
        if (i >= 0 && i != jl::lang()) { jl::setLang (i); if (onLangChange) onLangChange(); }
    };
    addAndMakeVisible (langBox);

    const int pi = proc.currentPreset();
    showCategory (juce::isPositiveAndBelow (pi, (int) proc.patches.size()) ? proc.patches[(size_t) pi].cat : "keys");
    setSize (1180, 830);
    // горит «Отключить крутилки» — ручки клавиатуры управляют эффектами; нажал — отключились.
    // «Подключить крутилки» — включает их и ждёт, пока крутишь ручки по очереди
    knobBtn.onClick = [this] {
        if (proc.knobsEnabled()) proc.setKnobsEnabled (false);
        else { proc.setKnobsEnabled (true); proc.startKnobLearn(); }
        timerCallback();
    };
    addAndMakeVisible (knobBtn);
    knobListBtn.setTooltip (T ("Какая ручка на каком эффекте. Крестик отключает ручку от клавиатуры"));
    knobListBtn.onClick = [this] {
        juce::CallOutBox::launchAsynchronously (std::make_unique<ui::KnobList> (proc), knobListBtn.getScreenBounds(), nullptr);
    };
    addAndMakeVisible (knobListBtn);
    chordsBtn.setButtonText (T ("Играть аккордами"));
    chordsBtn.setTooltip (T ("Этот звук играет одну ноту за раз, как настоящий лид или бас. Включи, чтобы играть аккорды"));
    chordsBtn.setColour (juce::ToggleButton::textColourId, ui::text);
    chordsBtn.setColour (juce::ToggleButton::tickColourId, ui::accent);
    chordsAtt = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment> (st, "chords", chordsBtn);
    addChildComponent (chordsBtn);
    shownChords = proc.apvts.getRawParameterValue ("chords")->load() > 0.5f;
    startTimerHz (8);
    timerCallback();
}

EditorBody::~EditorBody() { stopTimer(); setLookAndFeel (nullptr); }

void EditorBody::applyTheme()
{
    ui::applyThemeColours();
    shownTheme = ui::monkeyTheme();
    lnf.setThemeColours();
    sendLookAndFeelChange();
    showCategory (curCat);
    repaint();
}

void EditorBody::showCategory (const juce::String& cat)
{
    curCat = cat;
    presetBtns.clear(); presetIdx.clear();
    const bool mk = ui::monkeyTheme();
    std::vector<int> list;
    for (int i = 0; i < (int) proc.patches.size(); ++i)
        if (proc.patches[(size_t) i].cat == cat) list.push_back (i);
    if (mk)   // слева крупные обезьяны (низкие звуки), справа мелкие (высокие)
    {
        auto key = [this] (int i) { auto* m = ui::monkeyFor (proc.patches[(size_t) i].id); return m ? ui::tierRank (m->tier) * 1000 + m->order : 9999; };
        std::stable_sort (list.begin(), list.end(), [&] (int a, int b) { return key (a) < key (b); });
    }
    for (int i : list)
    {
        const auto& P = proc.patches[(size_t) i];
        auto* m = mk ? ui::monkeyFor (P.id) : nullptr;
        const auto nm = T (P.name) + (proc.isMonoNow (i) ? juce::String::fromUTF8 (" \xc2\xb7 ") + T ("1 нота") : juce::String());
        juce::Button* b = m ? static_cast<juce::Button*> (new ui::PresetTile (nm, m)) : static_cast<juce::Button*> (new juce::TextButton (nm));
        if (proc.isMonoNow (i) && ! m) b->setTooltip (T ("Одноголосный звук: играет одну ноту за раз"));
        if (m) b->setTooltip (T (P.name) + T (": ") + ui::tierWord (m->tier) + T (" звук"));
        presetBtns.add (b);
        b->onClick = [this, i] { proc.setPreset (i); refreshPresetButtons(); };
        presetHolder.addAndMakeVisible (b);
        presetIdx.add (i);
    }
    for (int k = 0; k < catBtns.size(); ++k) catBtns[k]->setToggleState (cat == juce::String (kCats[k][0]), juce::dontSendNotification);
    const bool exp = cat == "exp";
    hKeyChoice->setVisible (exp); hScaleChoice->setVisible (exp); hInfo.setVisible (exp);
    resized();
    refreshPresetButtons();
}

void EditorBody::refreshPresetButtons()
{
    const int cur = proc.currentPreset();
    for (int k = 0; k < presetBtns.size(); ++k) presetBtns[k]->setToggleState (presetIdx[k] == cur, juce::dontSendNotification);
}

void EditorBody::paint (juce::Graphics& g)
{
    const bool mk = ui::monkeyTheme();
    g.fillAll (ui::bg);
    if (mk)
    {
        g.setGradientFill (juce::ColourGradient (juce::Colour (0xff1f3d24), 0, 0, ui::bg, 520, 420, true));
        g.fillRect (getLocalBounds());
        g.setGradientFill (juce::ColourGradient (juce::Colour (0xff1c3a22), 0, 0, juce::Colour (0xff2b2513), (float) getWidth(), 0, false));
    }
    else g.setColour (ui::panel);
    g.fillRect (0, 0, getWidth(), 58);
    for (auto r : { juce::Rectangle<int> (8, 66, 412, 500), juce::Rectangle<int> (8, 574, 412, 128), juce::Rectangle<int> (428, 574, 744, 128) })
    { g.setColour (ui::panel.withAlpha (0.6f)); g.fillRoundedRectangle (r.toFloat(), 10); }
    if (mk)
    {
        // подсказка над плитками: крупная — низкий, средняя — средний, мелкая — высокий
        const char* names[] = { "Крупные", "Средние", "Мелкие" };
        const char* tiers[] = { "big", "mid", "small" };
        const float sizes[] = { 34, 26, 18 };
        for (int k = 0; k < 3; ++k)
        {
            auto cell = juce::Rectangle<float> (16 + k * 132.0f, 108, 132, 38);
            const float d = sizes[k];
            ui::drawRoundPhoto (g, ui::tierExample (tiers[k]), { cell.getX() + 4 + (34 - d) / 2, cell.getCentreY() - d / 2, d, d }, ui::tierColour (tiers[k]), 2);
            auto tr = cell.withTrimmedLeft (44);
            g.setColour (ui::text); g.setFont (juce::Font (juce::FontOptions (12.5f, juce::Font::bold)));
            g.drawText (T (names[k]), tr.removeFromTop (19), juce::Justification::bottomLeft, false);
            g.setColour (ui::dim); g.setFont (juce::Font (juce::FontOptions (11.5f)));
            g.drawText (ui::tierWord (tiers[k]) + T (" звук"), tr, juce::Justification::topLeft, false);
        }
        // какая обезьяна у текущего пресета
        const int cur = proc.currentPreset();
        if (juce::isPositiveAndBelow (cur, (int) proc.patches.size()))
            if (auto* m = ui::monkeyFor (proc.patches[(size_t) cur].id))
            {
                ui::drawRoundPhoto (g, m->img, { 778, 6, 46, 46 }, ui::accent, 2.5f);
                g.setColour (ui::tierColour (m->tier)); g.setFont (juce::Font (juce::FontOptions (12.0f, juce::Font::bold)));
                g.drawText (ui::tierWord (m->tier), 830, 12, 50, 16, juce::Justification::centredLeft, false);
                g.setColour (ui::dim); g.setFont (juce::Font (juce::FontOptions (11.5f)));
                g.drawText (T ("звук"), 830, 28, 50, 16, juce::Justification::centredLeft, false);
            }
    }

    {   // глобус у выбора языка
        const juce::Rectangle<float> gl (12, 801, 18, 18);
        g.setColour (ui::dim); 
        g.drawEllipse (gl, 1.4f);
        g.drawEllipse (gl.reduced (5, 0), 1.2f);
        g.drawLine (gl.getX(), gl.getCentreY(), gl.getRight(), gl.getCentreY(), 1.2f);
        g.drawLine (gl.getCentreX(), gl.getY(), gl.getCentreX(), gl.getBottom(), 1.2f);
    }

    // индикатор уровня
    auto m = juce::Rectangle<float> (1150, 10, 12, 40);
    g.setColour (juce::Colour (0xff2d313b)); g.fillRoundedRectangle (m, 3);
    const float lv = juce::jlimit (0.0f, 1.0f, (meter + 48) / 48);
    g.setColour (meter > -1 ? juce::Colours::red : meter > -6 ? ui::accent : ui::on);
    g.fillRoundedRectangle (m.withTop (m.getBottom() - m.getHeight() * lv), 3);
}

void EditorBody::resized()
{
    themeBtn.setBounds (10, 15, 120, 28);
    title.setBounds (138, 12, 190, 34);
    prevBtn.setBounds (330, 14, 34, 30);
    presetName.setBounds (368, 10, 360, 38);
    nextBtn.setBounds (732, 14, 34, 30);
    octKnob->setBounds (880, 8, 110, 44);
    volKnob->setBounds (1004, 8, 130, 44);

    auto left = juce::Rectangle<int> (16, 72, 396, 488);
    auto tabs = left.removeFromTop (30);
    {   // ширина вкладки — по длине названия, чтобы «Эксперимент» помещался целиком
        static const float wt[] = { 8, 6, 5, 8, 11, 7 };
        float sum = 0; for (int k = 0; k < catBtns.size(); ++k) sum += wt[juce::jmin (k, 5)];
        const int full = tabs.getWidth();
        for (int k = 0; k < catBtns.size(); ++k)
            catBtns[k]->setBounds (tabs.removeFromLeft (k == catBtns.size() - 1 ? tabs.getWidth() : juce::roundToInt (full * wt[juce::jmin (k, 5)] / sum)).reduced (2, 0));
    }
    left.removeFromTop (8);
    const bool mk = ui::monkeyTheme();
    if (mk) left.removeFromTop (44);   // место под подсказку «крупная — низкий звук…»
    {   // одноголосный пресет: переключатель «Играть аккордами»
        const int cur = proc.currentPreset();
        shownMonoRow = juce::isPositiveAndBelow (cur, (int) proc.patches.size()) && proc.patches[(size_t) cur].mono;
        chordsBtn.setVisible (shownMonoRow);
        if (shownMonoRow) { chordsBtn.setBounds (left.removeFromBottom (26)); left.removeFromBottom (4); }
    }
    if (curCat == "exp")
    {   // тональность, к которой подстраиваются экспериментальные звуки
        auto h = left.removeFromBottom (46);
        left.removeFromBottom (6);
        hKeyChoice->setBounds (h.removeFromLeft (92));
        h.removeFromLeft (6);
        hScaleChoice->setBounds (h.removeFromLeft (168));
        h.removeFromLeft (8);
        hInfo.setBounds (h);
    }
    presetView.setBounds (left);
    const int cols = mk ? 3 : 2, bw = (left.getWidth() - 14) / cols;
    const int bh = mk ? juce::roundToInt ((float) bw * 0.8f) + 26 : 34;
    for (int k = 0; k < presetBtns.size(); ++k)
        presetBtns[k]->setBounds ((k % cols) * bw, (k / cols) * (bh + 4), bw - 4, bh);
    presetHolder.setSize (left.getWidth() - 12, ((presetBtns.size() + cols - 1) / cols) * (bh + 4));

    soundTitle.setBounds (18, 578, 200, 20);
    knobBtn.setBounds (222, 572, 160, 26);
    knobListBtn.setBounds (386, 572, 26, 26);
    for (int k = 0; k < knobs.size(); ++k) knobs[k]->setBounds (18 + k * 66, 600, 62, 96);

    fxTitle.setBounds (432, 70, 90, 30);
    sceneBox.setBounds (520, 72, 220, 28);
    diceBtn.setBounds (750, 72, 220, 28);
    resetBtn.setBounds (980, 72, 180, 28);
    fxView.setBounds (428, 106, 744, 460);
    // карточки раскладываются в три колонки «кирпичиками»: каждая — в самую короткую колонку
    const int cw = 240;
    int colH[3] = { 0, 0, 0 };
    for (auto* c : cards)
    {
        int col = 0; for (int k = 1; k < 3; ++k) if (colH[k] < colH[col]) col = k;
        const int h = c->preferredHeight (cw);
        c->setBounds (col * cw, colH[col], cw, h);
        colH[col] += h;
    }
    fxHolder.setSize (3 * cw, juce::jmax (colH[0], juce::jmax (colH[1], colH[2])));

    autoTitle.setBounds (440, 578, 200, 20);
    autoBtn.setBounds (440, 602, 200, 50);
    roleChoice->setBounds (440, 656, 200, 42);
    autoInfo.setBounds (656, 580, 506, 118);

    keyboard.setBounds (8, 710, getWidth() - 16, 82);
    keyboard.setKeyWidth ((getWidth() - 16) / 50.0f);   // 50 белых клавиш от C1 до C8
    tgLink.setBounds (getWidth() - 8 - 128, 798, 128, 24);
    langBox.setBounds (34, 798, 150, 24);
}

void EditorBody::timerCallback()
{
    if (shownTheme != ui::monkeyTheme()) applyTheme();   // дизайн переключили в другой копии плагина
    if (shownLang != jl::lang() && onLangChange) { shownLang = jl::lang(); onLangChange(); return; }   // и язык тоже
    const int cur = proc.currentPreset();
    if (cur != shownPreset)
    {
        shownPreset = cur;
        repaint (770, 0, 120, 58);
        if (juce::isPositiveAndBelow (cur, (int) proc.patches.size()))
        {
            const auto& P = proc.patches[(size_t) cur];
            presetName.setText (T (P.name), juce::dontSendNotification);
            if (P.cat != curCat) showCategory (P.cat);
        }
        refreshPresetButtons();
    }
    {   // крутилки: горит «Отключить крутилки», пока ручки клавиатуры работают; в режиме обучения заголовок подсказывает, какую крутить
        const bool kon = proc.knobsEnabled();
        const auto t = kon ? T ("Отключить крутилки") : T ("Подключить крутилки");
        if (knobBtn.getButtonText() != t) knobBtn.setButtonText (t);
        knobBtn.setToggleState (kon, juce::dontSendNotification);
        knobBtn.setTooltip ((kon ? T ("Ручки на клавиатуре управляют эффектами. Нажми, чтобы отключить их все\n")
                                 : T ("Нажми и крути по очереди ручки на MIDI-клавиатуре: 1-я станет «Реверб», 2-я «Эхо» и т.д.\n")) + proc.knobSummary());
        const int L = proc.knobLearnSlot();
        const auto st = L >= 0 ? T ("Крути ручку ") + juce::String (L + 1) + T (": ") + JazzSynthProcessor::knobName (L) : T ("Звук");
        if (soundTitle.getText() != st) soundTitle.setText (st, juce::dontSendNotification);
        soundTitle.setColour (juce::Label::textColourId, L >= 0 ? ui::accent : ui::text);
    }
    {   // «Играть аккордами» переключили (здесь или из автоматизации FL) — обновить значки «1 нота»
        const bool ch = proc.apvts.getRawParameterValue ("chords")->load() > 0.5f;
        if (ch != shownChords) { shownChords = ch; showCategory (curCat); }
        const bool monoRow = juce::isPositiveAndBelow (cur, (int) proc.patches.size()) && proc.patches[(size_t) cur].mono;
        if (monoRow != shownMonoRow) resized();
    }
    if (hInfo.isVisible()) hInfo.setText (T ("Звучит в: ") + proc.harmonyText(), juce::dontSendNotification);
    meter = juce::jmax (proc.outLevelDb(), meter - 3.0f);
    repaint (1140, 0, 40, 58);
    for (auto* c : cards) c->repaint();

    // кто участвует в автомастеринге
    auto list = jl::AutoRegistry::get().snapshot (&proc.autoMember);
    juce::String s;
    const bool on = proc.apvts.getRawParameterValue ("auto")->load() > 0.5f;
    if (! on)
        s << T ("Нажми кнопку в каждой копии плагина в проекте FL Studio — они договорятся между собой: ")
          << T ("бас получит низ, соло — середину и верх, пэды отойдут на второй план, громкость выровняется сама, ")
          << T ("а лимитер не даст перегрузить мастер.\n");
    int shown = 0;
    for (auto& m : list)
    {
        if (shown++ >= 6) { s << T ("…\n"); break; }
        s << (m.self ? T ("▶ ") : T ("   ")) << "#" << m.number << " " << T (m.name) << T (" — ") << T (jl::roleName (m.role));
        if (! m.on) s << T (": не участвует");
        else if (! m.heard || m.levelDb < -80) s << T (": ждёт звука");
        else s << T (": уровень ") << juce::String (m.levelDb, 1) << T (" дБ, поправка ") << (m.gainDb >= 0 ? "+" : "") << juce::String (m.gainDb, 1)
               << T (" дБ, частоты ") << juce::String (juce::roundToInt (m.hp)) << "–" << (m.lp >= 20000 ? T ("20к") : juce::String (juce::roundToInt (m.lp))) << T (" Гц");
        s << "\n";
    }
    autoInfo.setText (s, juce::dontSendNotification);
}

// ---------------------------------------------------------------------
namespace ui
{
KnobList::KnobList (JazzSynthProcessor& p) : proc (p)
{
    for (int i = 0; i < JazzSynthProcessor::NKNOB; ++i)
    {
        auto* n = names.add (new juce::Label ({}, juce::String (i + 1) + ". " + JazzSynthProcessor::knobName (i)));
        auto* c = ccs.add (new juce::Label());
        auto* x = xs.add (new juce::TextButton (juce::String::fromUTF8 ("\xe2\x9c\x95")));
        n->setColour (juce::Label::textColourId, text);
        c->setColour (juce::Label::textColourId, dim);
        c->setJustificationType (juce::Justification::centredRight);
        x->setTooltip (T ("Отключить ручку от эффекта") + T (": ") + JazzSynthProcessor::knobName (i));
        x->onClick = [this, i] { proc.disconnectKnob (i); timerCallback(); };
        for (juce::Component* q : { (juce::Component*) n, (juce::Component*) c, (juce::Component*) x }) addAndMakeVisible (q);
    }
    clearBtn.setButtonText (T ("сбросить назначения ручек"));
    clearBtn.onClick = [this] { proc.clearKnobs(); timerCallback(); };
    addAndMakeVisible (clearBtn);
    setSize (300, JazzSynthProcessor::NKNOB * 26 + 44);
    timerCallback();
    startTimerHz (4);
}
void KnobList::paint (juce::Graphics& g) { g.fillAll (panel); }
void KnobList::resized()
{
    for (int i = 0; i < names.size(); ++i)
    {
        auto r = juce::Rectangle<int> (6, 6 + i * 26, getWidth() - 12, 24);
        xs[i]->setBounds (r.removeFromRight (26));
        ccs[i]->setBounds (r.removeFromRight (100));
        names[i]->setBounds (r);
    }
    clearBtn.setBounds (6, getHeight() - 34, getWidth() - 12, 26);
}
void KnobList::timerCallback()
{
    for (int i = 0; i < names.size(); ++i)
    {
        const auto c = proc.knobCCs (i);
        ccs[i]->setText (c.isEmpty() ? juce::String ("-") : c, juce::dontSendNotification);
        xs[i]->setEnabled (c.isNotEmpty());
        names[i]->setColour (juce::Label::textColourId, proc.knobLearnSlot() == i ? accent : text);
    }
    setAlpha (proc.knobsEnabled() ? 1.0f : 0.55f);
}
} // namespace ui

// ---------------------------------------------------------------------
JazzSynthEditor::JazzSynthEditor (JazzSynthProcessor& p) : AudioProcessorEditor (p), proc (p) { rebuild(); }

void JazzSynthEditor::rebuild()
{
    body.reset();
    body = std::make_unique<EditorBody> (proc);
    juce::Component::SafePointer<JazzSynthEditor> self (this);
    body->onLangChange = [self] {
        juce::MessageManager::callAsync ([self] { if (auto* e = self.getComponent()) e->rebuild(); });
    };
    addAndMakeVisible (*body);
    setSize (body->getWidth(), body->getHeight());
    body->setBounds (getLocalBounds());
}

void JazzSynthEditor::resized() { if (body != nullptr) body->setBounds (getLocalBounds()); }
