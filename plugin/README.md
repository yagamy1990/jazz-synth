# Jazz Lesson Synth — плагин VST3 для Windows

Тот же синтезатор, что в тренажёре, в виде инструмента для FL Studio 21 (Windows x64).
Пресеты не копируются в код: плагин читает `../patches.js` при сборке (BinaryData),
поэтому новый пресет в `patches.js` сразу попадает и в браузер, и в плагин.

| Файл | Что внутри |
|---|---|
| `Source/Engine.h`, `Source/Voice.h` | голос синтезатора: порт `patchVoice()` из `app.js` (генераторы с polyBLEP, FM, унисон, фильтр с огибающей, глайд, арпеджио, Карплус — Стронг) |
| `Source/FxSpec.h`, `Source/FxChain.h` | 13 эффектов: порт `buildFx()` / `applyFx()` и тех же ручек, что `FX_UI` |
| `Resources/fxdata.json` | значения эффектов по умолчанию и 15 сцен (взяты из `app.js`) |
| `Source/AutoMaster.h` | автомастеринг между копиями плагина: роли, чистка частот, выравнивание громкости, клей-компрессор, лимитер |
| `Source/PluginProcessor.*`, `Source/PluginEditor.*` | параметры для автоматизации, MIDI, состояние проекта, интерфейс |
| `Test/TestHost.cpp` | загружает готовый VST3, играет все пресеты, проверяет тишину, NaN, перегруз, сохранение состояния и автомастеринг |
| `Source/Lang.*`, `Source/I18nData.h` | 12 языков интерфейса: `T()` переводит русскую строку; таблицу создаёт `tools/gen_plugin_i18n.py` из `i18n_data.js` программы и `i18n_plugin.tsv` (строки только плагина) |
| `Test/GuiShot.cpp` | рисует окно плагина в PNG: `JLGuiShot out.png пресет авто(0/1) monkey|classic язык` |

## Сборка на Windows

Нужны Visual Studio 2022 Build Tools (C++). JUCE 8 и CMake лежат в `_deps`.

```
build.bat JazzLessonSynth_VST3
build.bat JLTestHost
build\JLTestHost_artefacts\Release\JLTestHost.exe "build\JazzLessonSynth_artefacts\Release\VST3\Jazz Lesson Synth.vst3" demo.wav
```

Готовый плагин: `build\JazzLessonSynth_artefacts\Release\VST3\Jazz Lesson Synth.vst3`.

