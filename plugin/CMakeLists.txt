cmake_minimum_required(VERSION 3.22)
project(JazzLessonSynth VERSION 1.3.3)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
if(MSVC)
    add_compile_options(/utf-8 /MP)
endif()

add_subdirectory(_deps/JUCE)

# С„РѕС‚Рѕ РѕР±РµР·СЊСЏРЅ РґР»СЏ РґРёР·Р°Р№РЅР° В«РћР±РµР·СЊСЏРЅС‹В» (РіРѕС‚РѕРІРёС‚ tools/make_monkeys.py)
file(GLOB JL_MONKEYS CONFIGURE_DEPENDS ${CMAKE_CURRENT_SOURCE_DIR}/Resources/monkeys/*.jpg)
juce_add_binary_data(JLData SOURCES ../patches.js Resources/fxdata.json Resources/monkeys/monkeys.json ${JL_MONKEYS})

set(JL_FORMATS VST3)

juce_add_plugin(JazzLessonSynth
    COMPANY_NAME "Jazz Lesson"
    COMPANY_WEBSITE "https://localhost"
    BUNDLE_ID com.jazzlesson.synth
    PLUGIN_MANUFACTURER_CODE Jzls
    PLUGIN_CODE Jzs1
    FORMATS ${JL_FORMATS}
    PRODUCT_NAME "Jazz Lesson Synth"
    IS_SYNTH TRUE
    NEEDS_MIDI_INPUT TRUE
    NEEDS_MIDI_OUTPUT FALSE
    IS_MIDI_EFFECT FALSE
    EDITOR_WANTS_KEYBOARD_FOCUS FALSE
    COPY_PLUGIN_AFTER_BUILD FALSE
    VST3_CATEGORIES Instrument Synth)

target_sources(JazzLessonSynth PRIVATE Source/PluginProcessor.cpp Source/PluginEditor.cpp Source/Lang.cpp)
target_include_directories(JazzLessonSynth PRIVATE Source)
target_compile_definitions(JazzLessonSynth PUBLIC
    JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JUCE_VST3_CAN_REPLACE_VST2=0 JUCE_DISPLAY_SPLASH_SCREEN=0)
target_link_libraries(JazzLessonSynth
    PRIVATE JLData juce::juce_audio_utils juce::juce_dsp
    PUBLIC juce::juce_recommended_config_flags juce::juce_recommended_lto_flags juce::juce_recommended_warning_flags)

# РєРѕРЅСЃРѕР»СЊРЅР°СЏ РїСЂРѕРіСЂР°РјРјР° РґР»СЏ РїСЂРѕРІРµСЂРєРё СЃРѕР±СЂР°РЅРЅРѕРіРѕ VST3: РіСЂСѓР·РёС‚ РїР»Р°РіРёРЅ, РёРіСЂР°РµС‚ РЅРѕС‚С‹ РІСЃРµРјРё РїСЂРµСЃРµС‚Р°РјРё
juce_add_console_app(JLTestHost PRODUCT_NAME "JLTestHost")
target_sources(JLTestHost PRIVATE Test/TestHost.cpp)
target_compile_definitions(JLTestHost PRIVATE JUCE_PLUGINHOST_VST3=1 JUCE_MODAL_LOOPS_PERMITTED=1 JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0)
target_link_libraries(JLTestHost PRIVATE juce::juce_audio_processors juce::juce_audio_formats juce::juce_recommended_config_flags)

# СЃРЅРёРјРѕРє РёРЅС‚РµСЂС„РµР№СЃР° РїР»Р°РіРёРЅР° РІ PNG
juce_add_gui_app(JLGuiShot PRODUCT_NAME "JLGuiShot")
target_sources(JLGuiShot PRIVATE Test/GuiShot.cpp Source/PluginProcessor.cpp Source/PluginEditor.cpp Source/Lang.cpp)
target_include_directories(JLGuiShot PRIVATE Source)
target_compile_definitions(JLGuiShot PRIVATE JUCE_MODAL_LOOPS_PERMITTED=1 JUCE_WEB_BROWSER=0 JUCE_USE_CURL=0 JucePlugin_Name="Jazz Lesson Synth")
target_link_libraries(JLGuiShot PRIVATE JLData juce::juce_audio_utils juce::juce_dsp juce::juce_recommended_config_flags)
set_target_properties(JLGuiShot PROPERTIES WIN32_EXECUTABLE FALSE)
