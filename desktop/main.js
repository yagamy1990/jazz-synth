'use strict';
// Настольная версия «Jazz Lesson»: окно Electron с тем же веб-приложением + доступ к MIDI.
const { app, BrowserWindow, session, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// звук без обязательного клика
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
const PKG = require('./package.json');
const APP_NAME = PKG.productName || 'Jazz Lesson';
const ENTRY = PKG.jlEntry || 'index.html';  // index.html — уроки, synth.html — синтезатор
app.setName(APP_NAME);

// самопроверка идёт с отдельной папкой данных, чтобы не мешать уже открытой программе
if (process.env.JAZZ_SELFTEST) app.setPath('userData', path.join(require('os').tmpdir(), 'jazz-lesson-selftest'));
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
const consoleErrors = [];

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640,
    backgroundColor: '#121418', title: APP_NAME, autoHideMenuBar: true, show: false,
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, spellcheck: false,
    },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('console-message', (e, level, message) => { if (level >= 3) consoleErrors.push(message); });
  win.loadFile(path.join(__dirname, 'web', ENTRY));

  // самопроверка при сборке: JAZZ_SELFTEST=<файл для результата>
  const out = process.env.JAZZ_SELFTEST;
  if (out) {
    win.webContents.once('did-finish-load', async () => {
      await new Promise(r => setTimeout(r, 1500));
      let res;
      try {
        res = await win.webContents.executeJavaScript(`(async () => {
          const sleep = ms => new Promise(r => setTimeout(r, ms));
          const r = { hasApp: !!window.JL, overlayHidden: document.getElementById('overlay').classList.contains('hidden') };
          r.ctxState = JL.ctx && JL.ctx.state;
          r.midiApi = typeof navigator.requestMIDIAccess;
          await sleep(500);
          r.midiStatus = document.getElementById('midiStatus').textContent;
          for (const k of Object.keys(JL.INSTR)) { JL.SND.inst = k; JL.noteOn(60, 90); await sleep(60); JL.noteOff(60); }
          JL.SND.inst = 'ep';
          r.instruments = Object.keys(JL.INSTR).length; r.patches = (window.PATCHES || []).length;
          r.crusher = !!(JL.fx && JL.fx.crushNode);
          JL.startBacking(0); await sleep(1500);
          r.playing = JL.S.playing; r.ctxTime = JL.ctx.currentTime;
          JL.stopBacking();
          r.lessons = document.querySelectorAll('#lessons .li').length;
          // автомастеринг: держим аккорд синт-лидом под аккомпанемент и смотрим уровень и поправку партий
          document.getElementById('btnAuto2').click();
          JL.SND.inst = 'sw_lead'; Object.assign(JL.st.inst, { drums: true, bass: true, comp: true }); JL.startBacking(0);
          for (let k = 0; k < 4; k++) { JL.noteOn(72, 100); JL.noteOn(76, 100); await sleep(1500); JL.noteOff(72); JL.noteOff(76); await sleep(300); }
          r.auto = Object.fromEntries(Object.entries(JL.strips).map(([k, v]) => [k, [+v.level.toFixed(1), +v.gDb.toFixed(1)]]));
          JL.stopBacking(); document.getElementById('btnAuto2').click(); JL.SND.inst = 'ep';
          if (JL.SYNTH) { // синтезатор: разделение клавиатуры — саб в левой руке, лид в правой, автомастеринг сводит их
            const on = document.getElementById('splitOn'); on.checked = true; on.onchange();
            document.getElementById('btnAuto2').click(); JL.SND.inst = 'sw_lead';
            for (let k = 0; k < 4; k++) { JL.noteOn(40, 100); JL.noteOn(72, 100); await sleep(1500); JL.noteOff(40); JL.noteOff(72); await sleep(300); }
            r.split = { leftInst: JL.SND.split.inst, backingBass: JL.st.inst.bass,
              right: [+JL.strips.user.level.toFixed(1), +JL.strips.user.gDb.toFixed(1)], left: [+JL.strips.bass.level.toFixed(1), +JL.strips.bass.gDb.toFixed(1)] };
            document.getElementById('btnAuto2').click(); on.checked = false; on.onchange();
          }
          // экспериментальные звуки не фальшивят: каждая клавиша под каждым аккордом грува попадает в гамму (или аккорд)
          const exp = Object.keys(JL.INSTR).filter(k => JL.INSTR[k].cat === 'exp'), bad = [];
          JL.startBacking(0);
          for (let k = 0; k < 6; k++) {
            for (const mode of ['scale', 'chord']) {
              const pcs = JL.harmonyPcs(mode);
              for (let m = 36; m <= 96; m++) { const s = JL.snapMidi(m, pcs); if (!pcs.includes(s % 12) || Math.abs(s - m) > 2) bad.push(mode + ':' + m + '→' + s); }
            }
            await sleep(700);
          }
          for (const k of exp) { JL.SND.inst = k; JL.noteOn(61, 100); await sleep(250); JL.noteOff(61); }
          JL.stopBacking(); JL.SND.inst = 'ep';
          r.exp = { sounds: exp.length, offKey: bad.slice(0, 10), offKeyCount: bad.length };
          // мультидорожки, MIDI с любой клавиатуры и крутилки: пишем дорожку, шлём служебные сообщения, колёса и ручки
          r.space = Object.keys(JL.INSTR).filter(k => JL.INSTR[k].cat === 'space').length;
          document.getElementById('tempo').value = 200; document.getElementById('tempo').onchange();
          JL.SND.inst = 'space_theremin';
          JL.MT.tracks.splice(0);
          JL.mtRecord(); await sleep(60 / 200 * 4 * 1000 + 300);
          for (const m of [60, 64, 67]) { JL.noteOn(m, 100); await sleep(200); JL.noteOff(m); }
          const fake = d => JL.onMidi({ data: new Uint8Array(d), target: { name: 'Selftest' } });
          fake([0xF8]); fake([0xFE]); fake([0xE0, 0, 100]); fake([0xB0, 1, 80]); fake([0xB0, 70, 90]); fake([0xB0, 21, 60]);
          fake([0x92, 62, 90]); await sleep(200); fake([0x82, 62, 0]); fake([0xE0, 0, 64]); fake([0xB0, 1, 0]);
          await sleep(300); JL.stopBacking(); await sleep(300);
          const mid = JL.mtMidiBytes(), t0 = JL.MT.tracks[0];
          r.tracks = { count: JL.MT.tracks.length, events: t0 ? t0.events.length : 0, inst: t0 && t0.inst, eq: t0 && t0.eqPreset,
            midiHead: String.fromCharCode(...mid.slice(0, 4)), midiBytes: mid.length, bend: JL.PM.bend.offset.value,
            knobs: JL.knobCfg().map, reverbMix: +JL.curFx().reverb.mix.toFixed(2), eqCurve: !!JL.eqCurve(t0).some(x => Math.abs(x) > 1) };
          JL.mtPlay(); await sleep(1200); r.tracks.played = JL.MT.playing; JL.stopBacking(); JL.SND.inst = 'ep';
          // окна, редактор нот и ZIP для FL Studio (скачивание перехватываем, чтобы не открывалось окно сохранения)
          r.wins = { list: Object.keys(JL.WM.wins).join(','), menubar: !!document.getElementById('menubar') };
          JL.wmOpen('tracks'); JL.edShow(t0.id); await sleep(400);
          r.wins.editorNotes = JL.ED.notes.length; r.wins.canvas = JL.ED.w > 0;
          JL.ED.notes.push({ s: 4, e: 5, m: 72, v: 90 }); JL.edCommit(); r.wins.afterAdd = JL.evToNotes(t0.events).length;
          const dl = [], oc = URL.createObjectURL, ac = HTMLAnchorElement.prototype.click;
          URL.createObjectURL = b => { dl.push(b); return oc.call(URL, b); };
          HTMLAnchorElement.prototype.click = function () { dl.name = this.download; };
          JL.exportZip();
          for (let k = 0; k < 60 && !dl.length; k++) await sleep(250);
          URL.createObjectURL = oc; HTMLAnchorElement.prototype.click = ac;
          r.zip = { name: dl.name, size: dl[0] && dl[0].size, type: dl[0] && dl[0].type };
          JL.wmOpen('editor', false); JL.wmOpen('tracks', false);
          // MP3: кодировщик lamejs подключается и кодирует секунду звука
          r.mp3 = { lib: await JL.loadLame() };
          if (r.mp3.lib) { const sine = Float32Array.from({ length: 48000 }, (_, i) => 0.3 * Math.sin(i / 10)); r.mp3.bytes = JL.mp3Blob([[sine], [sine]], 48000).size; }
          // дизайн «Обезьяны»: тумблер слева вверху, фото на кнопках звуков загружаются
          const tog = document.getElementById('themeTog'), was = document.body.classList.contains('monkey');
          if (!was) tog.click();
          await sleep(800);
          const imgs = [...document.querySelectorAll('#instGrid img, #monkeyBand img, #nowMonkey img')];
          r.monkey = { on: document.body.classList.contains('monkey'), tiles: document.querySelectorAll('.mk-tile').length,
            images: imgs.length, broken: imgs.filter(i => !i.complete || !i.naturalWidth).map(i => i.getAttribute('src')),
            sounds: window.MONKEYS ? Object.keys(JL.INSTR).filter(k => !window.MONKEYS.sounds[k]) : 'нет monkeys.js' };
          tog.click(); r.monkey.offAgain = !document.body.classList.contains('monkey');
          if (was) tog.click();
          // языки: словарь загружен, перевод строк работает (сама страница остаётся на языке пользователя)
          r.i18n = window.I18N ? { lang: I18N.lang, langs: I18N.LANGS.length, words: I18N.size(), lessonsEn: typeof window.LESSONS === 'object',
            sample: (() => { const T = I18N.T; return [T('Файл'), T('Удалить дорожку «Бас»?')]; })(),
            menu: !!document.querySelector('.mb-item[data-menu=lang]'), settings: !!JL.WM.wins.settings } : null;
          r.ua = navigator.userAgent;
          return r;
        })()`);
      } catch (e) { res = { error: String(e) }; }
      res.consoleErrors = consoleErrors;
      fs.writeFileSync(out, JSON.stringify(res, null, 2));
      app.quit();
    });
  }
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

app.whenReady().then(() => {
  const allow = p => p === 'midi' || p === 'midiSysex';
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(allow(p)));
  session.defaultSession.setPermissionCheckHandler((wc, p) => allow(p));
  // «⬇ MIDI» и «⬇ WAV»: окно сохранения сразу открывается в «Документах»
  session.defaultSession.on('will-download', (e, item) => {
    item.setSaveDialogOptions({ title: 'Сохранить файл', defaultPath: path.join(app.getPath('documents'), item.getFilename()) });
  });
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  } else {
    Menu.setApplicationMenu(null);
  }
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('window-all-closed', () => app.quit());
