<div align="center">

# 🎹 Jazz Synth

**A free synthesizer for any MIDI keyboard — plus a free VST3 plugin for FL Studio.**
79 sounds · all the effects you need · knobs map themselves · kids mode · jazz lessons from zero

[![Release](https://img.shields.io/github/v/release/yagamy1990/jazz-synth?label=download&color=ff4d6d)](https://github.com/yagamy1990/jazz-synth/releases/latest)
![Windows](https://img.shields.io/badge/Windows-10%20%2F%2011-0a84ff)
![macOS](https://img.shields.io/badge/macOS-10.15%20Catalina%2B-555)
![FL Studio](https://img.shields.io/badge/FL%20Studio-VST3-ff8a00)
[![Telegram](https://img.shields.io/badge/Telegram-psyhhs-29a9eb?logo=telegram&logoColor=white)](https://t.me/psyhhs)

### [▶ Play online — no install](https://yagamy1990.github.io/jazz-synth/synth.html) · [🎓 Jazz lessons online](https://yagamy1990.github.io/jazz-synth/)

<a href="https://github.com/yagamy1990/jazz-synth/releases/latest/download/JazzSynth-promo-20s-1080p.mp4">
  <img src="docs/img/showreel.gif" width="720" alt="Jazz Synth showreel">
</a>

<sub>▶ <a href="https://github.com/yagamy1990/jazz-synth/releases/latest/download/JazzSynth-promo-20s-1080p.mp4">Watch the 20-second promo in 1080p with sound</a></sub>

**[English](#english) · [Русский](#русский)**

</div>

---

## Play online

Open **[yagamy1990.github.io/jazz-synth/synth.html](https://yagamy1990.github.io/jazz-synth/synth.html)** in **Chrome or Edge**,
plug in a MIDI keyboard and play — nothing to install. No keyboard? Play with the letters `A W S E D F T G Y H U J K`.
The jazz lessons trainer is at **[yagamy1990.github.io/jazz-synth](https://yagamy1990.github.io/jazz-synth/)**.
Your settings and recorded tracks stay in your browser. (Safari and Firefox don't support Web MIDI — use the desktop app there.)

## Download

| | Windows 10 / 11 | macOS 10.15 Catalina and newer |
|---|---|---|
| **Jazz Synth** (standalone app) | [JazzSynth-1.5.3-Windows-x64.zip](https://github.com/yagamy1990/jazz-synth/releases/latest/download/JazzSynth-1.5.3-Windows-x64.zip) | [JazzSynth-1.5.3-Mac-Catalina.zip](https://github.com/yagamy1990/jazz-synth/releases/latest/download/JazzSynth-1.5.3-Mac-Catalina.zip) |
| **FL Studio plugin** (VST3 instrument) | [JazzLessonSynth-1.3.4-FL-Studio-VST3-Windows-x64.zip](https://github.com/yagamy1990/jazz-synth/releases/latest/download/JazzLessonSynth-1.3.4-FL-Studio-VST3-Windows-x64.zip) | — |

Everything is free. The apps are not signed with a paid certificate, so the first launch shows a warning:
on Windows press **More info → Run anyway**; on Mac right-click `Install-Jazz-Synth.command` → **Open**.

---

## English

### Plug in and play
Connect any USB MIDI keyboard and play: Jazz Synth finds it by itself, no drivers and no setup.
It survives hot-plugging, a busy port, pitch bend, mod wheel and Program Change.

<img src="docs/img/synth.jpg" alt="Jazz Synth: sounds and effects">

- **79 sounds** in 6 tabs: jazz (electric piano, organ, vibes…), sub & bass (808, Reese…), 8-bit, synthwave, experimental (noise sounds that never play a wrong note) and space (theremin, sonar, alien voices).
- **Keyboard split**: bass in the left hand, lead in the right.
- **Backing band**: drums, bass and chords play a groove under you; the chord names light up as they change.
- **Multitrack recording + note editor**: overdub up to 8 tracks, quantize with swing, fix notes in the piano roll.
- **Export**: MIDI, WAV, MP3 and a ZIP with stems + MIDI ready to drop into FL Studio.

<img src="docs/img/editor.jpg" alt="Tracks and note editor">

### All the effects you need
Reverb, echo, chorus, phaser, flanger, overdrive, bitcrusher, auto-wah, compressor, EQ, tremolo, stereo width,
ping-pong — plus ready-made scenes (Lo-fi, 80s, Club, Stadium, Underwater…) and **auto-mastering** that balances
bass, lead and pads for you.

### Knobs map themselves
Turn any knob on your keyboard — it becomes Reverb, the next one Echo, and so on (like Multilink in FL Studio).
Popular controllers (Akai MPK, Novation Launchkey, Arturia MiniLab…) are mapped automatically.

<img src="docs/img/knobs.jpg" width="49%" alt="Knob mapping"> <img src="docs/img/monkey.jpg" width="49%" alt="Kids mode">

### Kids mode 🐵
One switch turns every sound into a monkey photo: **a big monkey is a low sound, a small monkey is a high one.**
Children (and total beginners) understand pitch before they know any note names.

### Learn jazz from zero
The **Jazz Lesson** trainer (in the same code, `index.html`) has 14 step-by-step lessons, from "where is C" to
ii–V–I and playing over a real standard: swing, the blues scale, call & response, guide tones 3 & 7, modes.
It listens to what you play and colours the keys: green — chord tone, blue — scale tone, red — outside.

<img src="docs/img/lesson.jpg" alt="Jazz Lesson trainer">

### Free VST3 plugin for FL Studio
The same sounds, effects, knob mapping, auto-mastering and kids mode as an instrument inside your project (Windows, VST3).
Unzip, run `Install-VST3.bat`, then in FL Studio: *Options → Manage plugins → Find installed plugins*.

<img src="docs/img/plugin.jpg" width="49%" alt="FL Studio plugin"> <img src="docs/img/plugin-monkey.jpg" width="49%" alt="FL Studio plugin, kids mode">

<sub>The plugin speaks the same 12 languages — pick one with the 🌐 list at the bottom left.</sub>

### 12 languages
English, Русский, 中文, 日本語, 한국어, Español, Português, Français, Deutsch, Italiano, Türkçe, العربية — pick one in **Settings** or with the 🌐 menu.

### Run from source
```bash
# the web version — open http://localhost:8765/synth.html in Chrome or Edge (Web MIDI)
python -m http.server 8765

# desktop apps (Electron 32.3.3 — the last one that runs on macOS Catalina)
python desktop/build.py synth          # Jazz Synth for Windows + Mac → dist/
python desktop/build.py                # Jazz Lesson trainer

# FL Studio plugin (JUCE 8 + CMake, Visual Studio 2022 Build Tools)
plugin\build.bat JazzLessonSynth_VST3
```
Sounds are plain data in `patches.js` (shared by the app and the plugin). The promo video is built by
`tools/promo` (music synthesized in `tools/promo/music.py`, graphics drawn in `tools/promo/promo.html`).

---

## Русский

**Jazz Synth** — бесплатный синтезатор для любой MIDI-клавиатуры и бесплатный VST3-плагин для FL Studio.

- **Подключил и играешь.** Клавиатура находится сама, никаких настроек. Можно отключать и подключать на ходу.
- **79 звуков**: джаз, саб-басы, 8-бит, синтвейв, эксперимент, космос. Можно разделить клавиатуру: слева бас, справа соло.
- **Все нужные эффекты**: реверб, эхо, хорус, фейзер, флэнжер, перегруз, биткрашер, вау, компрессор, эквалайзер и другие. Плюс готовые сцены и **автомастеринг**.
- **Крутилки привязываются сами**: крутишь ручку на клавиатуре — она становится «Ревербом», следующая — «Эхом».
- **Детский режим «Обезьяны»**: крупная обезьяна — низкий звук, маленькая — высокий.
- **Уроки джазовой импровизации с нуля**: тренажёр Jazz Lesson (`index.html`), 14 уроков, подсветка правильных нот.
- **Дорожки, редактор нот, экспорт** в MIDI, WAV, MP3 и ZIP для FL Studio.
- **12 языков интерфейса** — и в программе, и в плагине.

**Играть онлайн, без установки:** [синтезатор](https://yagamy1990.github.io/jazz-synth/synth.html) ·
[уроки джаза](https://yagamy1990.github.io/jazz-synth/) — открой в Chrome или Edge и подключи MIDI-клавиатуру.

Скачать программу — в разделе [Releases](https://github.com/yagamy1990/jazz-synth/releases/latest).
Подробная инструкция на русском: [docs/manual-ru.md](docs/manual-ru.md).

---

<div align="center">

**Questions, ideas, new sounds — come say hi in Telegram:**

[![Telegram](https://img.shields.io/badge/t.me%2Fpsyhhs-29a9eb?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/psyhhs)

<sub>Built with Web Audio + Web MIDI, Electron, JUCE · MP3 encoding by lamejs (LGPL-3.0, see <code>lame.LICENSE.txt</code>)</sub>

</div>
