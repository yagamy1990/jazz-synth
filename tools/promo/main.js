'use strict';
// Рекламный ролик Jazz Synth (20 с, 1920×1080, английский).
// Запуск: electron.exe tools/promo  (Electron 32 из desktop/cache). Переменные:
//   PROMO_OUT — куда сложить результат (по умолчанию dist/promo), PROMO_PLUGIN — снимок плагина (JLGuiShot),
//   PROMO_FFMPEG — путь к ffmpeg, PROMO_STEPS — какие шаги делать: shots,audio,frames,video (по умолчанию shots,frames,video).
// Перед запуском: python tools/promo/music.py  → music.wav
// Шаги: 1) снимки программы на английском (и детский режим «Обезьяны»), 2) audio — демо-проект, сыгранный
//       самим синтезатором (по умолчанию не нужен: музыку делает music.py — чиловый lo-fi),
//       3) 600 кадров из promo.html (графика «танцует» под громкость music.wav), 4) ffmpeg собирает MP4.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = process.env.PROMO_OUT || path.join(ROOT, 'dist', 'promo');
const SHOTS = path.join(OUT, 'shots'), FRAMES = path.join(OUT, 'frames');
const STEPS = (process.env.PROMO_STEPS || 'shots,frames,video').split(',');
const W = 1920, H = 1080, FPS = 30, DUR = 20;
const log = (...a) => { console.log(...a); fs.appendFileSync(path.join(OUT, 'promo.log'), a.join(' ') + '\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
// в ролике не видно, какая MIDI-клавиатура подключена у автора
const MIDI_OK = `(() => { const e = document.getElementById('midiStatus'); if (e) { e.textContent = 'MIDI: USB keyboard'; e.className = 'pill ok'; } const t = document.getElementById('toast'); if (t) t.style.visibility = 'hidden'; return 1; })()`;

// ---------- демо-проект: джазовая тема на ретро-лиде + пэд, грув играет барабаны, бас и аккорды ----------
function demoProject() {
  const sw = 0.62;  // свинг: вторая восьмая чуть позже середины доли
  const at = b => (b % 1 === 0.5 ? Math.floor(b) + sw : b);
  const lead = [
    [0, .5, 65], [.5, .5, 69], [1, .5, 72], [1.5, .5, 76], [2, 1, 74], [3, .5, 72], [3.5, .5, 71],
    [4, .5, 71], [4.5, .5, 74], [5, .5, 77], [5.5, .5, 81], [6, 1, 79], [7, .5, 77], [7.5, .5, 76],
    [8, 2, 76], [10, .5, 74], [10.5, .5, 72], [11, 1, 71],
    [12, .5, 73], [12.5, .5, 76], [13, .5, 79], [13.5, .5, 82], [14, 1.5, 81], [15.5, .5, 79],
    [16, 1, 77], [17, .5, 76], [17.5, .5, 74], [18, .5, 72], [18.5, .5, 69], [19, 1, 65],
    [20, .5, 67], [20.5, .5, 71], [21, .5, 74], [21.5, .5, 77], [22, .5, 76], [22.5, .5, 74], [23, .5, 71], [23.5, .5, 67],
    [24, .5, 64], [24.5, .5, 67], [25, .5, 71], [25.5, .5, 74], [26, 2, 76],
    [28, .5, 79], [28.5, .5, 76], [29, .5, 73], [29.5, .5, 70], [30, 1, 69], [31, .5, 72], [31.5, .5, 73],
    [32, 1, 74], [33, .5, 77], [33.5, .5, 81], [34, .5, 79], [34.5, .5, 77], [35, .5, 74], [35.5, .5, 71],
    [36, 3.5, 72], [36, 3.5, 76], [36, 3.5, 79], [36, 3.5, 83],
  ];
  const pad = [];
  const chords = [[0, [62, 65, 69, 72]], [4, [62, 65, 67, 71]], [8, [60, 64, 67, 71]], [12, [61, 64, 67, 70]],
    [16, [62, 65, 69, 72]], [20, [62, 65, 67, 71]], [24, [60, 64, 67, 71]], [28, [61, 64, 67, 70]], [32, [62, 65, 69, 72]], [34, [62, 65, 67, 71]], [36, [60, 64, 67, 71]]];
  chords.forEach(([b, ns], i) => { const len = (i + 1 < chords.length ? chords[i + 1][0] : 39.5) - b; ns.forEach(m => pad.push([b, len - 0.1, m])); });
  const ev = (list, vel) => {
    const e = [];
    for (const [b, d, m, v] of list) { const s = at(b); e.push([+s.toFixed(3), 1, m, v || vel], [+(s + d * 0.92).toFixed(3), 0, m, 0]); }
    return e.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  };
  return {
    prog: 'Dm7|G7|Cmaj7|A7b9|Dm7|G7|Cmaj7|A7b9|Dm7 G7|Cmaj7', tempo: 120, nextId: 3,
    tracks: [
      { id: 1, name: 'Retro lead', inst: 'sw_lead', events: ev(lead, 100), vol: 0.9, pan: 0.05 },
      { id: 2, name: 'Juno pad', inst: 'sw_juno', events: ev(pad, 62), vol: 0.45, pan: -0.1 },
    ],
  };
}

function mkWin() {
  return new BrowserWindow({
    width: W, height: H, useContentSize: true, show: false, frame: false, enableLargerThanScreen: true,
    webPreferences: { partition: 'promo', backgroundThrottling: false, contextIsolation: false, spellcheck: false, offscreen: true },
  });
}
const loaded = w => new Promise(r => w.webContents.once('did-finish-load', r));
async function open(w, file) { const p = loaded(w); w.loadFile(path.join(ROOT, file)); await p; await sleep(1200); }
const js = (w, code) => w.webContents.executeJavaScript(code, true);
async function snap(w, name) {
  await js(w, MIDI_OK); await sleep(80);
  const im = await w.webContents.capturePage();
  const s = im.getSize();
  fs.writeFileSync(path.join(SHOTS, name + '.png'), im.toPNG());
  log('shot', name, s.width + 'x' + s.height);
}
const rectOf = (w, id) => js(w, `(() => { const r = JL.WM.wins['${id}'].el.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); })()`);

async function shots(meta) {
  const w = mkWin();
  await open(w, 'synth.html');
  await js(w, `localStorage.clear(); localStorage.setItem('jazz.lang', 'en'); localStorage.setItem('jazzSynth.v1.tracks', ${JSON.stringify(JSON.stringify(demoProject()))}); 1`);
  await open(w, 'synth.html');
  log('viewport', JSON.stringify(await js(w, '[innerWidth, innerHeight, devicePixelRatio, document.documentElement.lang]')));
  // 1) звук + эффекты: ретро-лид, сцена эффектов «80-х», зажат аккорд — клавиши подсвечены
  await js(w, `(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    JL.mtPlay(); await s(400); JL.stopBacking();  // форма и темп — как в демо-проекте
    JL.selectInst('sw_lead'); await s(200);
    for (const k of ['drive', 'eq', 'filter']) { const c = document.querySelector('[data-fx=' + k + '] .fxh input'); if (c && !c.checked) c.click(); }
    for (const m of [57, 60, 64, 67, 71]) JL.noteOn(m, 90);
    return 1; })()`);
  await js(w, MIDI_OK);
  await sleep(700);
  meta.fx = await rectOf(w, 'fx'); meta.sound = await rectOf(w, 'sound');
  await snap(w, 'synth');
  await js(w, `for (const m of [57, 60, 64, 67, 71]) JL.noteOff(m); 1`);
  // 2) дорожки и редактор нот
  await js(w, `JL.wmOpen('sound', false); JL.wmOpen('fx', false); JL.wmOpen('tracks', true); JL.edShow(1); JL.mtPlay(); 1`);
  await sleep(4300);  // идёт воспроизведение: в редакторе видна линия курсора
  await js(w, MIDI_OK);
  await snap(w, 'editor');
  // 3) крутилки поверх окна «Звук»
  await js(w, `JL.wmOpen('editor', false); JL.wmOpen('tracks', false); JL.wmOpen('sound', true); JL.wmOpen('knobs', true); 1`);
  await js(w, `JL.stopBacking(); 1`);
  await sleep(600); await js(w, MIDI_OK);
  meta.knobs = await rectOf(w, 'knobs');
  await snap(w, 'knobs');
  // 4) детский режим «Обезьяны»: звуки — фото обезьян (крупная = низкий звук, мелкая = высокий)
  await js(w, `(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    JL.wmOpen('knobs', false); document.getElementById('themeTog').click(); await s(300);
    JL.selectInst('sw_lead'); JL.wmOpen('sound', true); await s(200);
    for (const m of [60, 64, 67]) JL.noteOn(m, 90);
    return 1; })()`);
  await sleep(900); await js(w, MIDI_OK);
  meta.monkey = await rectOf(w, 'sound');
  await snap(w, 'monkey');
  await js(w, `for (const m of [60, 64, 67]) JL.noteOff(m); document.getElementById('themeTog').click(); 1`);
  // 5) тренажёр: урок «Блюз», играет грув, нажаты ноты блюзовой гаммы
  await open(w, 'index.html');
  await js(w, `(async () => {
    const s = ms => new Promise(r => setTimeout(r, ms));
    document.querySelector('.li[data-id=l2]').click(); await s(300);
    JL.startBacking(0); await s(2600);
    for (const m of [60, 63, 65, 66, 67]) { JL.noteOn(m, 90); await s(160); JL.noteOff(m); }
    JL.noteOn(70, 90); JL.noteOn(48, 80); JL.noteOn(58, 80); await s(120); return 1; })()`);
  await js(w, MIDI_OK);
  await snap(w, 'lesson');
  await js(w, `JL.stopBacking(); 1`);
  w.destroy();
  const plug = process.env.PROMO_PLUGIN;
  if (plug && fs.existsSync(plug)) fs.copyFileSync(plug, path.join(SHOTS, 'plugin.png'));
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta));
}

async function audio() {
  const w = mkWin();
  await open(w, 'synth.html');
  await js(w, `localStorage.setItem('jazz.lang', 'en'); localStorage.setItem('jazzSynth.v1.tracks', ${JSON.stringify(JSON.stringify(demoProject()))}); 1`);
  await open(w, 'synth.html');
  await js(w, `(() => {
    JL.st.inst.drums = true; JL.st.inst.bass = true; JL.st.inst.comp = true; JL.S.swing = 0.62;
    window.__R = null; window.__E = null;
    JL.mtRender({ exact: true, title: 'promo' }).then(R => {
      const raw = JL.wavBytes(R.taps[0].bufs, R.sr), u8 = raw instanceof Uint8Array ? raw : new Uint8Array(raw.buffer || raw);
      let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      window.__R = btoa(s);
    }).catch(e => { window.__E = String(e && e.stack || e); });
    return 1; })()`);
  let b64 = null;
  for (let i = 0; i < 90 && !b64; i++) {
    await sleep(1000);
    const st = await js(w, `JSON.stringify({ ctx: JL.ctx && JL.ctx.state, t: JL.ctx && +JL.ctx.currentTime.toFixed(2), playing: JL.S.playing, bounce: !!JL.MT.bounce, err: window.__E, ok: !!window.__R })`);
    if (i % 3 === 0 || /true|err":"/.test(st)) log('render', st);
    const o = JSON.parse(st);
    if (o.err) throw new Error('render: ' + o.err);
    if (o.ok) b64 = await js(w, 'window.__R');
  }
  if (!b64) throw new Error('render timeout');
  fs.writeFileSync(path.join(OUT, 'music.wav'), Buffer.from(b64, 'base64'));
  log('audio bytes', Buffer.from(b64, 'base64').length);
  w.destroy();
}

// громкость музыки по кадрам (для «танцующей» графики): [общая, низы] 0…1 на каждый кадр
function levels(wav) {
  const b = fs.readFileSync(wav);
  let o = 12, sr = 48000, ch = 2, data = null;
  while (o < b.length - 8) {
    const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4);
    if (id === 'fmt ') { ch = b.readUInt16LE(o + 10); sr = b.readUInt32LE(o + 12); }
    if (id === 'data') { data = b.subarray(o + 8, o + 8 + n); break; }
    o += 8 + n + (n & 1);
  }
  const N = data.length / 2 / ch, per = sr / FPS, out = [];
  let lp = 0; const a = 1 - Math.exp(-2 * Math.PI * 120 / sr);
  for (let f = 0; f < FPS * DUR; f++) {
    let e = 0, el = 0; const i0 = Math.floor(f * per), i1 = Math.min(N, Math.floor((f + 1) * per));
    for (let i = i0; i < i1; i++) {
      let x = 0; for (let c = 0; c < ch; c++) x += data.readInt16LE((i * ch + c) * 2) / 32768;
      x /= ch; lp += a * (x - lp); e += x * x; el += lp * lp;
    }
    const k = Math.max(1, i1 - i0); out.push([Math.sqrt(e / k), Math.sqrt(el / k)]);
  }
  const m0 = Math.max(...out.map(v => v[0])), m1 = Math.max(...out.map(v => v[1]));
  return out.map(([x, y]) => [+(x / m0).toFixed(3), +(y / m1).toFixed(3)]);
}

async function frames() {
  fs.mkdirSync(FRAMES, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'meta.json'), 'utf8'));
  meta.audio = levels(path.join(OUT, 'music.wav'));
  try { meta.beats = JSON.parse(fs.readFileSync(path.join(OUT, 'music_beats.json'), 'utf8')); } catch (e) { log('нет music_beats.json'); }
  const w = mkWin();
  const p = loaded(w); w.loadFile(path.join(__dirname, 'promo.html')); await p;
  const base = 'file:///' + SHOTS.replace(/\\/g, '/') + '/';
  log('images', JSON.stringify(await js(w, `init(${JSON.stringify(base)}, ${JSON.stringify(meta)})`)));
  const n = FPS * DUR;
  for (let i = 0; i < n; i++) {
    const url = await js(w, `renderFrame(${i / FPS}); document.getElementById('c').toDataURL('image/png')`);
    fs.writeFileSync(path.join(FRAMES, 'f' + String(i).padStart(4, '0') + '.png'), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    if (i % 60 === 0) log('frame', i);
  }
  w.destroy();
}

// быстрый просмотр: только отдельные кадры (PROMO_TIMES=0.5,3.2,…) → OUT/preview
async function preview() {
  const dir = path.join(OUT, 'preview'); fs.mkdirSync(dir, { recursive: true });
  const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'meta.json'), 'utf8'));
  meta.audio = levels(path.join(OUT, 'music.wav'));
  try { meta.beats = JSON.parse(fs.readFileSync(path.join(OUT, 'music_beats.json'), 'utf8')); } catch (e) { log('нет music_beats.json'); }
  const w = mkWin();
  const p = loaded(w); w.loadFile(path.join(__dirname, 'promo.html')); await p;
  const base = 'file:///' + SHOTS.replace(/\\/g, '/') + '/';
  await js(w, `init(${JSON.stringify(base)}, ${JSON.stringify(meta)})`);
  for (const t of (process.env.PROMO_TIMES || '1,4,7,10,13,16,18,19.5').split(',').map(Number)) {
    const url = await js(w, `renderFrame(${t}); document.getElementById('c').toDataURL('image/png')`);
    fs.writeFileSync(path.join(dir, 't' + t.toFixed(2) + '.png'), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  const errs = await js(w, 'window.__err || null'); if (errs) log('page error', errs);
  w.destroy();
}

function video() {
  const ff = process.env.PROMO_FFMPEG || 'ffmpeg';
  const mp4 = path.join(OUT, 'JazzSynth-promo-20s-1080p.mp4');
  const r = spawnSync(ff, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(FRAMES, 'f%04d.png'),
    '-i', path.join(OUT, 'music.wav'), '-af', `afade=t=in:d=0.04,afade=t=out:st=${DUR - 1.0}:d=1.0`, '-t', String(DUR),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '192k', mp4], { encoding: 'utf8' });
  log('ffmpeg', r.status, (r.stderr || '').slice(0, 2000));
  fs.copyFileSync(path.join(FRAMES, 'f0580.png'), path.join(OUT, 'poster.png'));
}

// окна закрываются между шагами — программа не должна выходить сама
app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.writeFileSync(path.join(OUT, 'promo.log'), '');
  try {
    if (STEPS.includes('shots')) await shots({});
    if (STEPS.includes('audio')) await audio();
    if (STEPS.includes('preview')) await preview();
    if (STEPS.includes('frames')) await frames();
    if (STEPS.includes('video')) video();
    log('done');
  } catch (e) { log('ERROR', e && e.stack || e); }
  app.quit();
});
