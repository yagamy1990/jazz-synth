// Снимок окна плагина в PNG (для проверки интерфейса без FL Studio)
#include "PluginProcessor.h"
#include "PluginEditor.h"

int main (int argc, char** argv)
{
    juce::ScopedJuceInitialiser_GUI gui;
    JazzSynthProcessor proc;
    proc.prepareToPlay (48000, 256);
    if (argc >= 3) proc.setPreset (juce::String (argv[2]).getIntValue());
    if (argc >= 4 && juce::String (argv[3]) == "1") proc.setParam ("auto", 1.0f);
    ui::setMonkeyTheme (argc >= 5 && juce::String (argv[4]) == "monkey", false);
    if (argc >= 6)   // 5-й аргумент — язык интерфейса: ru, en, zh…
        for (int i = 0; i < jl::kNumLangs; ++i) if (juce::String (argv[5]) == jl::kLangCodes[i]) jl::setLang (i, false);   // 4-й аргумент monkey — снимок в дизайне «Обезьяны»
    juce::MessageManager::getInstance()->runDispatchLoopUntil (300);
    std::unique_ptr<juce::AudioProcessorEditor> ed (proc.createEditor());
    juce::MessageManager::getInstance()->runDispatchLoopUntil (500);
    auto img = ed->createComponentSnapshot (ed->getLocalBounds(), true, 1.0f);
    juce::File f (juce::String::fromUTF8 (argc >= 2 ? argv[1] : "gui.png"));
    f.deleteFile();
    juce::FileOutputStream os (f);
    juce::PNGImageFormat png;
    const bool ok = png.writeImageToStream (img, os);
    std::cout << (ok ? "OK " : "FAIL ") << f.getFullPathName() << std::endl;
    ed.reset();
    return ok ? 0 : 1;
}
