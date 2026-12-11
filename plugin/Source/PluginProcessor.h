#pragma once
#include "Engine.h"
#include "FxChain.h"
#include "AutoMaster.h"
#include <juce_audio_processors/juce_audio_processors.h>
#include <juce_audio_utils/juce_audio_utils.h>

class JazzSynthProcessor : public juce::AudioProcessor, private juce::Timer
{
public:
    JazzSynthProcessor();
    ~JazzSynthProcessor() override;

    void prepareToPlay (double sampleRate, int samplesPerBlock) override;
    void releaseResources() override {}
    bool isBusesLayoutSupported (const BusesLayout& layouts) const override;
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    using AudioProcessor::processBlock;

    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return "Jazz Lesson Synth"; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    bool isMidiEffect() const override { return false; }
    double getTailLengthSeconds() const override { return 4.0; }
    int getNumPrograms() override { return (int) patches.size(); }
    int getCurrentProgram() override { return currentPreset(); }
    void setCurrentProgram (int index) override { setPreset (index); }
    const juce::String getProgramName (int index) override { return juce::isPositiveAndBelow (index, (int) patches.size()) ? patches[(size_t) index].name : juce::String(); }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock& destData) override;
    void setStateInformation (const void* data, int sizeInBytes) override;

    // ---- для интерфейса ----
    juce::AudioProcessorValueTreeState apvts;
    juce::MidiKeyboardState keyboardState;
    std::vector<jl::Patch> patches;
    juce::StringArray sceneIds, sceneNames;
    jl::AutoMember autoMember;

    int currentPreset() const { return juce::roundToInt (apvts.getRawParameterValue ("preset")->load()); }
    void setPreset (int index);
    void applyFxVar (const juce::var& fx, bool allOff);   // загрузить настройки эффектов (сцена / пресет)
    void applyScene (int index);
    void randomFx();
    void resetFxToPreset();
    void setParam (const juce::String& id, float value);
    int effectiveRole() const;
    float outLevelDb() const { return outLevel.load(); }

    // экспериментальные звуки не фальшивят: тональность выбирается или находится сама по сыгранным нотам
    std::vector<int> harmonyPcs (int mode) const;   // ноты гаммы (mode 1) или тонического аккорда (mode 2)
    int harmonyRoot() const;
    juce::String harmonyText() const;

    // крутилки MIDI-клавиатуры → 8 главных эффектов (как кнопка «Подключить крутилки» в программе)
    static constexpr int NKNOB = 8;
    static juce::String knobName (int i);
    void startKnobLearn();
    void stopKnobLearn() { knobLearn.store (-1); }
    int knobLearnSlot() const { return knobLearn.load(); }
    juce::String knobSummary() const;
    int knobCount() const;
    void clearKnobs();
    // кнопка «Подключить / Отключить крутилки» и крестик у каждой ручки
    bool knobsEnabled() const { return knobsOn.load(); }
    void setKnobsEnabled (bool on);
    juce::String knobCCs (int slot) const;   // «CC 70, CC 21» или пусто
    void disconnectKnob (int slot);           // ручки этого эффекта отключаются и сами больше не подключаются
    // одноголосный пресет (лид, бас): одна нота за раз, пока не включено «Играть аккордами»
    bool isMonoNow (int preset) const;

private:
    void onKnobCC (int cc, int value);   // аудиопоток: только запоминает
    void applyKnobs();                    // поток интерфейса: двигает параметры
    void storeKnobMap();
    void loadKnobMap();
    std::atomic<int> ccSlot[128];
    std::atomic<bool> learnGot[128];
    std::atomic<int> knobLearn { -1 };
    std::atomic<float> knobPending[NKNOB];
    std::atomic<bool> knobMapDirty { false };
    std::atomic<bool> knobsOn { true };
    std::atomic<bool> ccOff[128];
    struct KnobTimer : juce::Timer { std::function<void()> fn; void timerCallback() override { fn(); } } knobTimer;

    void timerCallback() override;
    void handleMidi (const juce::MidiMessage& m);
    void noteOn (int note, float vel);
    void noteOff (int note);
    void renderVoices (float* L, float* R, int n);
    static juce::AudioProcessorValueTreeState::ParameterLayout createLayout (const std::vector<jl::Patch>& patches);
    static std::vector<jl::Patch> loadPatches();

    jl::WaveTables tables;
    static constexpr int NV = 16;
    jl::Voice voices[NV];
    jl::Macro macro;
    juce::var fxData;
    jl::FxChain fx;
    jl::AutoStage autoStage;
    uint64_t noteCounter = 0;
    bool sustain = false;
    std::vector<int> monoHeld;   // зажатые клавиши для одноголосных пресетов
    void learnNote (int note);
    float pcHist[12] {};
    std::atomic<int> autoKey { 0 };
    juce::Random rand;
    float lastMono = -1;
    int appliedPreset = -1;
    double sr = 48000;
    std::atomic<float> outLevel { -90 };
    float levelSmooth = -90;
    juce::AudioBuffer<float> work;
    std::atomic<float>* pPreset, * pVolume, * pAttack, * pRelease, * pBright, * pReso, * pGlide, * pVib, * pOctave, * pAuto, * pRole, * pHKey, * pHScale, * pChords;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (JazzSynthProcessor)
};
