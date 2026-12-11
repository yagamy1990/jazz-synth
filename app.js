'use strict';
(function () {
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const mod12 = x => ((x % 12) + 12) % 12;
// перевод для текста, который не попадает на страницу (холст, окна confirm); остальное переводит i18n.js сам
const L_ = s => (window.I18N ? I18N.T(s) : s);

// =====================================================================
// ТЕОРИЯ
// =====================================================================
const PCN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const PCN_RU = ['До', 'До♯', 'Ре', 'Ми♭', 'Ми', 'Фа', 'Фа♯', 'Соль', 'Ля♭', 'Ля', 'Си♭', 'Си'];
// на других языках «До Ре Ми» пишутся латиницей
if (window.I18N && I18N.lang !== 'ru') PCN_RU.splice(0, 12, 'Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si');
const LET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = {
  maj7: { lab: 'maj7', iv: [0, 4, 7, 11], deg: ['1', '3', '5', '7'], ext: [2, 9], scale: [0, 2, 4, 5, 7, 9, 11], sname: 'ионийский (мажор)', guide: [4, 11] },
  '6':  { lab: '6', iv: [0, 4, 7, 9], deg: ['1', '3', '5', '6'], ext: [2], scale: [0, 2, 4, 5, 7, 9, 11], sname: 'мажор', guide: [4, 9] },
  m7:   { lab: 'm7', iv: [0, 3, 7, 10], deg: ['1', '♭3', '5', '♭7'], ext: [2, 5], scale: [0, 2, 3, 5, 7, 9, 10], sname: 'дорийский', guide: [3, 10] },
  m6:   { lab: 'm6', iv: [0, 3, 7, 9], deg: ['1', '♭3', '5', '6'], ext: [2], scale: [0, 2, 3, 5, 7, 9, 11], sname: 'мелодический минор', guide: [3, 9] },
  '7':  { lab: '7', iv: [0, 4, 7, 10], deg: ['1', '3', '5', '♭7'], ext: [2, 9], scale: [0, 2, 4, 5, 7, 9, 10], sname: 'миксолидийский', guide: [4, 10] },
  m7b5: { lab: 'm7♭5', iv: [0, 3, 6, 10], deg: ['1', '♭3', '♭5', '♭7'], ext: [5], scale: [0, 1, 3, 5, 6, 8, 10], sname: 'локрийский', guide: [3, 10] },
  '7b9': { lab: '7♭9', iv: [0, 4, 7, 10], deg: ['1', '3', '5', '♭7'], ext: [1, 8], scale: [0, 1, 4, 5, 7, 8, 10], sname: 'фригийский доминантовый', guide: [4, 10] },
  dim7: { lab: '°7', iv: [0, 3, 6, 9], deg: ['1', '♭3', '♭5', '𝄫7'], ext: [], scale: [0, 2, 3, 5, 6, 8, 9, 11], sname: 'уменьшённый (тон–полутон)', guide: [3, 9] },
};
const SCALES = {
  blues:     { name: 'блюзовая гамма', iv: [0, 3, 5, 6, 7, 10] },
  minPent:   { name: 'минорная пентатоника', iv: [0, 3, 5, 7, 10] },
  majPent:   { name: 'мажорная пентатоника', iv: [0, 2, 4, 7, 9] },
  major:     { name: 'мажор', iv: [0, 2, 4, 5, 7, 9, 11] },
  dorian:    { name: 'дорийский', iv: [0, 2, 3, 5, 7, 9, 10] },
  harmMinor: { name: 'гармонический минор', iv: [0, 2, 3, 5, 7, 8, 11] },
};
// тоника и лад каждой готовой формы (для выбора тональности)
const PRESET_KEYS = {
  blues: [0, ''], jazzblues: [5, ''], minblues: [0, 'm'], twofive: [0, ''], twofivemin: [0, 'm'],
  turnaround: [0, ''], chain: [7, 'm'], rhythm: [10, ''], modal: [2, 'm'], bossa: [0, ''],
};

function parseChord(sym, tr) {
  const m = /^([A-G])([b#]?)(.*)$/.exec(sym);
  if (!m) throw new Error('Не понял аккорд: ' + sym);
  const q = m[3] === '' ? 'maj7' : m[3];
  const Q = QUAL[q];
  if (!Q) throw new Error('Неизвестный тип аккорда: ' + sym);
  const root = mod12(LET[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + (tr || 0));
  const T = i => (root + i) % 12;
  return {
    sym, root, q, Q, label: PCN[root] + Q.lab,
    tones: Q.iv.map(T), guide: Q.guide.map(T), scale: Q.scale.map(T), ext: Q.ext.map(T),
  };
}
function degOf(ch, pc) { const i = ch.tones.indexOf(pc); return i >= 0 ? ch.Q.deg[i] : null; }

function parseProg(str, tr) {
  const bars = str.split('|').map(b => b.trim().split(/\s+/).filter(Boolean).map(s => parseChord(s, tr)));
  const segs = [];
  bars.forEach((bar, i) => {
    const L = 4 / bar.length;
    bar.forEach((chord, j) => segs.push({ chord, start: i * 4 + j * L, len: L, bar: i, idx: segs.length }));
  });
  return { bars, segs, len: bars.length * 4 };
}

function detectChord(held) {
  if (held.length < 2) return null;
  const sorted = [...held].sort((a, b) => a - b);
  const pcs = new Set(sorted.map(m => m % 12));
  const roots = [...new Set(sorted.map(m => m % 12))]; // от нижней ноты
  const order = ['maj7', 'm7', '7', 'm7b5', 'dim7', '6', 'm6'];
  for (const r of roots) for (const q of order)
    if (QUAL[q].iv.every(i => pcs.has((r + i) % 12))) return PCN[r] + QUAL[q].lab;
  for (const r of roots) {
    const h = i => pcs.has((r + i) % 12);
    if (h(4) && h(11)) return PCN[r] + 'maj7 (шелл)';
    if (h(3) && h(10)) return PCN[r] + 'm7 (шелл)';
    if (h(4) && h(10)) return PCN[r] + '7 (шелл)';
    if (h(4) && h(7)) return PCN[r] + ' (трезвучие)';
    if (h(3) && h(7)) return PCN[r] + 'm (трезвучие)';
  }
  if (pcs.size === 2) {
    const r = roots[0], h = i => pcs.has((r + i) % 12);
    if (h(10)) return PCN[r] + ' 1+♭7 (шелл 7 / m7)';
    if (h(11)) return PCN[r] + ' 1+7 (шелл maj7)';
    if (h(4)) return PCN[r] + ' 1+3 (мажорный шелл)';
    if (h(3)) return PCN[r] + ' 1+♭3 (минорный шелл)';
    if (h(9)) return PCN[r] + ' 1+6';
  }
  return null;
}

// =====================================================================
// СОСТОЯНИЕ И СОХРАНЕНИЕ
// =====================================================================
// synth.html — отдельная программа-синтезатор (без уроков): своя страница, свои сохранённые настройки
const SYNTH = document.body.classList.contains('synth');
const STORE = SYNTH ? 'jazzSynth.v1' : 'jazzLesson.v1';
function loadProgress() {
  try { return Object.assign({ done: {}, goals: {}, last: 'l0', names: 'en', vols: {} }, JSON.parse(localStorage.getItem(STORE) || '{}')); }
  catch (e) { return { done: {}, goals: {}, last: 'l0', names: 'en', vols: {} }; }
}
const st = {
  lesson: null, prog: null, tr: 0, scaleSpec: null,
  show: { scale: true, chord: true, guide: false },
  inst: { drums: true, bass: true, comp: true },
  staticSeg: 0, kbOct: 4,
  progress: loadProgress(),
  free: { preset: 'blues', key: 0, scale: 'auto' },
};
function save() { try { localStorage.setItem(STORE, JSON.stringify(st.progress)); } catch (e) { /* ignore */ } }
function nameOf(pc) { return (st.progress.names === 'ru' ? PCN_RU : PCN)[pc]; }
function lessonScalePcs() {
  const s = st.scaleSpec;
  if (!s) return [];
  return SCALES[s.type].iv.map(i => (s.root + i) % 12);
}
function staticChord() { return (st.prog.segs[st.staticSeg] || st.prog.segs[0]).chord; }

// настройки звука (сохраняются): инструмент, эффекты для каждого инструмента, аккомпанемент
const SND = Object.assign({ inst: SYNTH ? 'sw_supersaw' : 'ep', comp: 'ep', bass: 'upright', drums: 'sticks', vel: 'normal', oct: 0, fxBy: {} }, st.progress.snd || {});
if (!SND.polyBy || typeof SND.polyBy !== 'object') SND.polyBy = {};
// одноголосный звук (лид, бас) играет одну ноту за раз; переключатель «Играть аккордами» снимает это ограничение
function isMono(k) { const I = INSTR[k]; return !!(I && I.mono && !SND.polyBy[k]); }
// разделение клавиатуры (только в программе-синтезаторе): левая рука — бас, правая — основной инструмент
SND.split = Object.assign({ on: false, inst: 'sub_clean', point: 53, oct: 0, vol: 100 }, SND.split || {});
st.progress.snd = SND;
function instFx(id) {
  const o = JSON.parse(JSON.stringify(FX_DEFAULT));
  const add = (INSTR[id] || {}).fx || {};
  for (const k in add) Object.assign(o[k], add[k]);
  return o;
}
function curFx() {
  if (!INSTR[SND.inst]) SND.inst = 'ep';
  let f = SND.fxBy[SND.inst];
  if (!f) f = SND.fxBy[SND.inst] = instFx(SND.inst);
  for (const k in FX_DEFAULT) f[k] = Object.assign({}, FX_DEFAULT[k], f[k]);
  return f;
}
const VEL_CURVES = { soft: 'Лёгкая (громко от слабого касания)', normal: 'Обычная', hard: 'Жёсткая', fixed: 'Без чувствительности' };
function mapVel(v) {
  const x = v / 127;
  // «Лёгкая»: даже самое медленное нажатие звучит не тише ~1/3 силы (сила 2 → 44, 20 → 66, 54 → 90)
  if (SND.vel === 'soft') return Math.round(36 + 91 * Math.pow(x, 0.6));
  if (SND.vel === 'hard') return Math.max(1, Math.round(127 * Math.pow(x, 1.6)));
  if (SND.vel === 'fixed') return 100;
  return v;
}

// =====================================================================
// ЗВУК
// =====================================================================
let ctx = null, master, revGain, noiseBuf, clickBus;
const bus = {};
// колёса на MIDI-клавиатуре: подтяжка высоты (pitch bend) и модуляция (вибрато) — общий сигнал в центах,
// который подключается к высоте (detune) каждой ноты, которую ты играешь
const PM = { sum: null, bend: null, lfoG: null, range: 2, collect: null };
function lat() { return ctx ? (ctx.baseLatency || 0) + (ctx.outputLatency || 0) : 0; }

function initAudio() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  buildMasterChain();
  const conv = ctx.createConvolver(); conv.buffer = makeIR(2.3, 'hall');
  revGain = ctx.createGain(); conv.connect(revGain); revGain.connect(master);
  // партии → свои «полосы» микшера (для автомастеринга) → мастер
  const sends = { comp: 0.7, call: 0.6, drums: 0.25, bass: 0.1 };
  for (const name of Object.keys(sends)) {
    const g = ctx.createGain(); bus[name] = g;
    g.connect(strips[name === 'call' ? 'user' : name].in);
    const s = ctx.createGain(); s.gain.value = sends[name]; g.connect(s); s.connect(conv);
  }
  clickBus = ctx.createGain(); clickBus.gain.value = 0.5; clickBus.connect(master);
  // твой инструмент и запись идут через цепочку эффектов
  fx = buildFx(strips.user.in);
  bus.user = ctx.createGain(); bus.user.connect(fx.in);
  bus.play = ctx.createGain(); bus.play.connect(fx.in);
  bus.split = ctx.createGain(); bus.split.connect(strips.bass.in);
  const ss = ctx.createGain(); ss.gain.value = 0.08; bus.split.connect(ss); ss.connect(conv);
  bus.tracks = gainNode(1); bus.tracks.connect(master);   // записанные дорожки — у каждой свои эффекты и эквалайзер
  initPitchMod();
  applyFx();
  loadCrusher();
  applyVolumes();
  if (st.progress.auto) setAutoMaster(true); else applyAutoMaster();
}

// =====================================================================
// МАСТЕР-ШИНА И АВТОМАСТЕРИНГ
// полосы: фильтры (чистка частот) → авто-громкость → мастер: EQ → компрессор → лимитер
// =====================================================================
const strips = {};
let mst = null;
function buildMasterChain() {
  master = ctx.createGain(); master.gain.value = 0.85;
  mst = {};
  mst.lo = biquad('lowshelf', 120); mst.hi = biquad('highshelf', 9000);
  mst.glue = ctx.createDynamicsCompressor();
  mst.lim = ctx.createDynamicsCompressor();
  mst.out = gainNode(1);
  mst.meter = ctx.createAnalyser(); mst.meter.fftSize = 2048;
  master.connect(mst.lo); mst.lo.connect(mst.hi); mst.hi.connect(mst.glue); mst.glue.connect(mst.lim);
  mst.lim.connect(mst.out); mst.out.connect(ctx.destination); mst.out.connect(mst.meter);
  for (const name of ['user', 'drums', 'bass', 'comp']) {
    const s = { in: gainNode(), hp: biquad('highpass', 10, 0.7), lp: biquad('lowpass', 22000, 0.7), g: gainNode(), an: ctx.createAnalyser() };
    s.an.fftSize = 2048;
    s.in.connect(s.hp); s.hp.connect(s.lp); s.lp.connect(s.g); s.g.connect(master); s.lp.connect(s.an);
    s.level = -90; s.gDb = 0;
    strips[name] = s;
  }
}
const AUTO = { on: false, timer: 0 };
const dbToLin = db => Math.pow(10, db / 20);
function instRole() { return (INSTR[SND.inst] || {}).role || 'keys'; }
function splitOn() { return SYNTH && SND.split.on && INSTR[SND.split.inst]; }
function splitRole() { return (INSTR[SND.split.inst] || {}).role || 'bass'; }
function autoTargets() {
  const role = instRole();
  // цели (RMS, дБ) сняты с исходного сбалансированного микса: барабаны (тарелки) по RMS тихие,
  // бас по RMS громкий — так и должно быть. Соло выходит на ~5 дБ над аккордами, пэд прячется под них,
  // а если ты играешь бас, бас аккомпанемента уходит на второй план.
  return {
    user: { lead: -22, keys: -24, pad: -28, bass: -15, perc: -24 }[role] || -24,
    bass: splitOn() ? (splitRole() === 'bass' ? -14 : -24) : role === 'bass' ? -26 : -14,
    comp: role === 'keys' || role === 'pad' ? -30 : -27,
    drums: -40,
  };
}
function autoCarve() { // какие частоты оставить каждой партии, чтобы не мешали друг другу
  const role = instRole();
  return {
    user: { bass: [25, 20000], lead: [140, 20000], keys: [90, 20000], pad: [180, 14000], perc: [60, 20000] }[role] || [90, 20000],
    bass: splitOn() ? (splitRole() === 'bass' ? [25, role === 'bass' ? 20000 : 3500] : [60, 16000]) : role === 'bass' ? [35, 800] : [35, 2500],
    comp: role === 'bass' ? [220, 12000] : [160, 12000],
    drums: [45, 18000],
  };
}
function applyAutoMaster() {
  if (!ctx) return;
  const T = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, T, 0.08);
  const carve = autoCarve();
  for (const [name, s] of Object.entries(strips)) {
    set(s.hp.frequency, AUTO.on ? carve[name][0] : 10);
    set(s.lp.frequency, AUTO.on ? carve[name][1] : 22000);
    if (!AUTO.on) { s.gDb = 0; set(s.g.gain, 1); }
  }
  const g = mst.glue, l = mst.lim;
  if (AUTO.on) {
    set(mst.hi.gain, 2); set(mst.lo.gain, -0.5);
    g.threshold.value = -18; g.ratio.value = 2.5; g.knee.value = 6; g.attack.value = 0.015; g.release.value = 0.25;
    l.threshold.value = -3; l.ratio.value = 20; l.knee.value = 0; l.attack.value = 0.001; l.release.value = 0.06;
    set(mst.out.gain, dbToLin(3));
  } else {
    set(mst.hi.gain, 0); set(mst.lo.gain, 0);
    g.threshold.value = -14; g.ratio.value = 4; g.knee.value = 10; g.attack.value = 0.003; g.release.value = 0.2;
    l.threshold.value = -1; l.ratio.value = 20; l.knee.value = 0; l.attack.value = 0.001; l.release.value = 0.05;
    set(mst.out.gain, 1);
  }
  clearInterval(AUTO.timer);
  if (AUTO.on) AUTO.timer = setInterval(autoTick, 100);
}
const rmsBuf = new Float32Array(2048);
function rmsDb(an) {
  an.getFloatTimeDomainData(rmsBuf);
  let s = 0; for (let i = 0; i < rmsBuf.length; i++) s += rmsBuf[i] * rmsBuf[i];
  return 10 * Math.log10(s / rmsBuf.length + 1e-12);
}
function autoTick() {
  const tg = autoTargets(), T = ctx.currentTime;
  for (const [name, s] of Object.entries(strips)) {
    const db = rmsDb(s.an);
    // меряем только когда партия звучит: тихие хвосты реверба и паузы не в счёт
    if (db > -50 && (s.level < -80 || db > s.level - 15)) s.level = s.level < -80 ? db : s.level * 0.85 + db * 0.15;
    if (s.level < -80) continue;
    const want = clamp(tg[name] - s.level, -15, 12);
    s.gDb += clamp(want - s.gDb, -0.6, 0.6);
    s.g.gain.setTargetAtTime(dbToLin(s.gDb), T, 0.1);
  }
}
function setAutoMaster(on) {
  AUTO.on = on; st.progress.auto = on; save();
  applyAutoMaster();
  $('btnAuto').classList.toggle('on', on);
  $('btnAuto').textContent = on ? 'Автомастеринг: вкл' : 'Автомастеринг';
  $('btnAuto2').classList.toggle('on', on);
  $('btnAuto2').textContent = on ? 'Выключить автомастеринг' : 'Включить автомастеринг';
  toast(on ? 'Автомастеринг включён: громкость и частоты партий подстраиваются сами' : 'Автомастеринг выключен');
}

// =====================================================================
// ЭФФЕКТЫ: овердрайв → биткрашер → эквалайзер → автофильтр → компрессор → фейзер →
//          флэнджер → хорус → тремоло → эхо → ширина стерео → панорама → реверб
// =====================================================================
const FX_DEFAULT = {
  drive:   { on: false, amount: 0.3, tone: 0.5 },
  crush:   { on: false, bits: 8, rate: 2, mix: 1 },
  eq:      { on: false, low: 0, mid: 0, high: 0 },
  filter:  { on: false, type: 'lp', cutoff: 0.5, res: 2, rate: 0.5, depth: 0.5 },
  comp:    { on: false, threshold: -18, ratio: 4 },
  phaser:  { on: false, rate: 0.4, depth: 0.6, mix: 0.6 },
  flanger: { on: false, rate: 0.3, depth: 0.6, feedback: 0.5, mix: 0.5 },
  chorus:  { on: false, rate: 0.8, depth: 0.5, mix: 0.5 },
  tremolo: { on: false, rate: 4.5, depth: 0.35, shape: 'sine', sync: 'free' },
  delay:   { on: false, sync: '1/8.', time: 350, feedback: 0.35, mix: 0.3, pingpong: false },
  width:   { on: false, amount: 1.5 },
  reverb:  { on: true, type: 'hall', size: 2.2, mix: 0.25 },
  pan:     { on: false, value: 0 },
};
let fx = null;
function biquad(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
function gainNode(v) { const g = ctx.createGain(); g.gain.value = v == null ? 1 : v; return g; }
function lfo(f, type) { const o = ctx.createOscillator(); if (type) o.type = type; o.frequency.value = f; o.start(); return o; }
// блок «сухой / обработанный»: in → dry → out, in → [обработка] → wet → out
function dw(N, key, prev) {
  const b = { in: prev, dry: gainNode(1), wet: gainNode(0), out: gainNode(1) };
  prev.connect(b.dry); b.dry.connect(b.out); b.wet.connect(b.out);
  N[key] = b;
  return b;
}
function buildFx(dest) {
  const N = {};
  N.in = gainNode();
  // овердрайв
  const dr = dw(N, 'drv', N.in);
  N.drvPre = gainNode(); N.shaper = ctx.createWaveShaper(); N.shaper.oversample = '2x'; N.drvTone = biquad('lowpass', 6000, 0.5);
  N.in.connect(N.drvPre); N.drvPre.connect(N.shaper); N.shaper.connect(N.drvTone); N.drvTone.connect(dr.wet);
  // биткрашер (подключается, когда загрузится AudioWorklet)
  const cr = dw(N, 'crush', dr.out);
  // эквалайзер
  N.lo = biquad('lowshelf', 220); N.mid = biquad('peaking', 1000, 0.9); N.hi = biquad('highshelf', 4000);
  cr.out.connect(N.lo); N.lo.connect(N.mid); N.mid.connect(N.hi);
  // автофильтр (вау): фильтр, частоту которого качает LFO
  const fl = dw(N, 'filt', N.hi);
  N.fBq = biquad('lowpass', 1000, 1); N.hi.connect(N.fBq); N.fBq.connect(fl.wet);
  N.fLfo = lfo(0.5); N.fLfoG = gainNode(0); N.fLfo.connect(N.fLfoG); N.fLfoG.connect(N.fBq.detune);
  // компрессор
  const cp = dw(N, 'comp', fl.out);
  N.cmp = ctx.createDynamicsCompressor(); N.cmpMk = gainNode(1);
  fl.out.connect(N.cmp); N.cmp.connect(N.cmpMk); N.cmpMk.connect(cp.wet);
  // фейзер
  const ph = dw(N, 'ph', cp.out);
  N.aps = []; let prev = cp.out;
  for (let i = 0; i < 4; i++) { const ap = biquad('allpass', 1000, 0.7); prev.connect(ap); prev = ap; N.aps.push(ap); }
  prev.connect(ph.wet);
  N.phLfo = lfo(0.4); N.phLfoG = gainNode(0); N.phLfo.connect(N.phLfoG); N.aps.forEach(ap => N.phLfoG.connect(ap.frequency));
  // флэнджер
  const fg = dw(N, 'fl', ph.out);
  N.flD = ctx.createDelay(0.05); N.flD.delayTime.value = 0.003; N.flFb = gainNode(0);
  ph.out.connect(N.flD); N.flD.connect(N.flFb); N.flFb.connect(N.flD); N.flD.connect(fg.wet);
  N.flLfo = lfo(0.3); N.flLfoG = gainNode(0); N.flLfo.connect(N.flLfoG); N.flLfoG.connect(N.flD.delayTime);
  // хорус (стерео)
  const ch = dw(N, 'ch', fg.out);
  N.dL = ctx.createDelay(0.1); N.dR = ctx.createDelay(0.1); N.dL.delayTime.value = 0.014; N.dR.delayTime.value = 0.016;
  N.merge = ctx.createChannelMerger(2);
  fg.out.connect(N.dL); fg.out.connect(N.dR); N.dL.connect(N.merge, 0, 0); N.dR.connect(N.merge, 0, 1);
  N.merge.connect(ch.wet);
  N.chLfo = lfo(0.8); N.chLfoL = gainNode(0); N.chLfoR = gainNode(0);
  N.chLfo.connect(N.chLfoL); N.chLfo.connect(N.chLfoR); N.chLfoL.connect(N.dL.delayTime); N.chLfoR.connect(N.dR.delayTime);
  // тремоло
  N.trem = gainNode(); ch.out.connect(N.trem);
  N.trLfo = lfo(4.5); N.trLfoG = gainNode(0); N.trLfo.connect(N.trLfoG); N.trLfoG.connect(N.trem.gain);
  // эхо: обычное и «пинг-понг» (по очереди слева и справа)
  N.dlOut = gainNode(); N.trem.connect(N.dlOut);
  N.dl = ctx.createDelay(2.5); N.dlLp = biquad('lowpass', 3200, 0.5); N.dlFb = gainNode(0); N.dlWet = gainNode(0); N.dlIn = gainNode(0);
  N.trem.connect(N.dlIn); N.dlIn.connect(N.dl); N.dl.connect(N.dlLp); N.dlLp.connect(N.dlFb); N.dlFb.connect(N.dl);
  N.dlLp.connect(N.dlWet); N.dlWet.connect(N.dlOut);
  N.ppIn = gainNode(0); N.pL = ctx.createDelay(2.5); N.pR = ctx.createDelay(2.5);
  N.pLp = biquad('lowpass', 3200, 0.5); N.pFb = gainNode(0); N.pM = ctx.createChannelMerger(2); N.ppWet = gainNode(0);
  N.trem.connect(N.ppIn); N.ppIn.connect(N.pL); N.pL.connect(N.pLp); N.pLp.connect(N.pM, 0, 0); N.pLp.connect(N.pR);
  N.pR.connect(N.pM, 0, 1); N.pR.connect(N.pFb); N.pFb.connect(N.pL); N.pM.connect(N.ppWet); N.ppWet.connect(N.dlOut);
  // ширина стерео (середина / бока)
  N.wIn = gainNode(); N.wIn.channelCount = 2; N.wIn.channelCountMode = 'explicit'; N.wIn.channelInterpretation = 'speakers';
  N.dlOut.connect(N.wIn);
  N.wS = ctx.createChannelSplitter(2); N.wM = ctx.createChannelMerger(2);
  N.wLL = gainNode(1); N.wRR = gainNode(1); N.wLR = gainNode(0); N.wRL = gainNode(0);
  N.wIn.connect(N.wS);
  N.wS.connect(N.wLL, 0); N.wS.connect(N.wLR, 0); N.wS.connect(N.wRR, 1); N.wS.connect(N.wRL, 1);
  N.wLL.connect(N.wM, 0, 0); N.wRL.connect(N.wM, 0, 0); N.wRR.connect(N.wM, 0, 1); N.wLR.connect(N.wM, 0, 1);
  // панорама и реверб → полоса «твой инструмент» микшера
  N.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : gainNode();
  N.wM.connect(N.pan); N.pan.connect(dest);
  N.rev = ctx.createConvolver(); N.revWet = gainNode(0);
  N.pan.connect(N.rev); N.rev.connect(N.revWet); N.revWet.connect(dest);
  return N;
}
const CRUSH_SRC = `class C extends AudioWorkletProcessor{
static get parameterDescriptors(){return[{name:'bits',defaultValue:8,minValue:1,maxValue:16},{name:'rate',defaultValue:1,minValue:1,maxValue:64}]}
constructor(){super();this.h=[0,0];this.c=0}
process(ins,outs,p){const i=ins[0],o=outs[0];if(!i||!i.length)return true;const q=Math.pow(2,p.bits[0]-1),r=Math.max(1,Math.round(p.rate[0]));const c0=this.c;
for(let ch=0;ch<o.length;ch++){const x=i[ch]||i[0],y=o[ch];let c=c0,h=this.h[ch]||0;for(let n=0;n<y.length;n++){if(c%r===0)h=Math.round(x[n]*q)/q;c++;y[n]=h}this.h[ch]=h}
this.c=c0+o[0].length;return true}}
registerProcessor('jl-crush',C);`;
let crushReady = false;
function loadCrusher() {
  if (!ctx.audioWorklet) return;
  const url = URL.createObjectURL(new Blob([CRUSH_SRC], { type: 'application/javascript' }));
  ctx.audioWorklet.addModule(url).then(() => {
    crushReady = true;
    attachCrusher(fx); applyFx(); mtApplyAll();
  }).catch(e => console.warn('Биткрашер недоступен', e));
}
function attachCrusher(N) {
  if (!crushReady || !N || N.crushNode) return;
  N.crushNode = new AudioWorkletNode(ctx, 'jl-crush', { outputChannelCount: [2] });
  N.crush.in.connect(N.crushNode); N.crushNode.connect(N.crush.wet);
}
function driveCurve(a) {
  const n = 2048, c = new Float32Array(n), k = 1 + a * 30, norm = Math.tanh(k);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / norm; }
  return c;
}
const DELAY_SYNC = { '1/16': 0.25, '1/8': 0.5, '1/8т': 1 / 3, '1/8.': 0.75, '1/4т': 2 / 3, '1/4': 1, '1/4.': 1.5, '1/2': 2 };
function delaySec(dl) { return clamp(dl.sync === 'free' ? dl.time / 1000 : DELAY_SYNC[dl.sync] * 60 / S.tempo, 0.02, 2.4); }
function syncHz(s) { return 1 / ((DELAY_SYNC[s] || 0.25) * 60 / S.tempo); }
function applyFx() { if (fx) applyFxTo(fx, curFx()); }
function applyFxTo(fx, P) {
  const T = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, T, 0.02);
  const sw = (b, on, wet, dry) => { set(b.dry.gain, on ? (dry == null ? 0 : dry) : 1); set(b.wet.gain, on ? wet : 0); };
  const d = P.drive;
  sw(fx.drv, d.on, 1 / (1 + d.amount * 1.5));
  fx.drvPre.gain.value = 1 + d.amount * 4;
  if (fx._drv !== d.amount) { fx.shaper.curve = driveCurve(d.amount); fx._drv = d.amount; }
  set(fx.drvTone.frequency, 1200 + d.tone * 12000);
  const c0 = P.crush;
  if (c0.on && !fx.crushNode) attachCrusher(fx);
  sw(fx.crush, c0.on && !!fx.crushNode, c0.mix, 1 - c0.mix);
  if (fx.crushNode) { fx.crushNode.parameters.get('bits').value = c0.bits; fx.crushNode.parameters.get('rate').value = c0.rate; }
  const e = P.eq;
  set(fx.lo.gain, e.on ? e.low : 0); set(fx.mid.gain, e.on ? e.mid : 0); set(fx.hi.gain, e.on ? e.high : 0);
  const f = P.filter;
  sw(fx.filt, f.on, 1);
  fx.fBq.type = { lp: 'lowpass', bp: 'bandpass', hp: 'highpass' }[f.type] || 'lowpass';
  set(fx.fBq.frequency, 80 * Math.pow(2, f.cutoff * 8));
  fx.fBq.Q.value = f.type === 'bp' ? f.res : 20 * Math.log10(Math.max(0.2, f.res));
  fx.fLfo.frequency.value = f.rate; set(fx.fLfoG.gain, f.depth * 2400);
  const cp = P.comp;
  sw(fx.comp, cp.on, 1);
  fx.cmp.threshold.value = cp.threshold; fx.cmp.ratio.value = cp.ratio; fx.cmp.attack.value = 0.005; fx.cmp.release.value = 0.15;
  set(fx.cmpMk.gain, dbToLin(-cp.threshold * (1 - 1 / cp.ratio) * 0.5));
  const p = P.phaser;
  sw(fx.ph, p.on, p.mix, 1 - p.mix * 0.5);
  fx.phLfo.frequency.value = p.rate; set(fx.phLfoG.gain, p.on ? 150 + p.depth * 800 : 0);
  const fl = P.flanger;
  sw(fx.fl, fl.on, fl.mix, 1 - fl.mix * 0.3);
  fx.flLfo.frequency.value = fl.rate; set(fx.flLfoG.gain, fl.on ? fl.depth * 0.0025 : 0); set(fx.flFb.gain, fl.on ? fl.feedback * 0.9 : 0);
  const c = P.chorus;
  sw(fx.ch, c.on, c.mix, 1 - c.mix * 0.4);
  fx.chLfo.frequency.value = c.rate;
  set(fx.chLfoL.gain, c.on ? c.depth * 0.006 : 0); set(fx.chLfoR.gain, c.on ? -c.depth * 0.006 : 0);
  const tr = P.tremolo, dd = tr.on ? tr.depth : 0;
  fx.trLfo.type = tr.shape === 'square' ? 'square' : tr.shape === 'tri' ? 'triangle' : 'sine';
  set(fx.trem.gain, 1 - dd / 2); set(fx.trLfoG.gain, dd / 2);
  fx.trLfo.frequency.value = tr.sync && tr.sync !== 'free' ? syncHz(tr.sync) : tr.rate;
  const dl = P.delay, ds = delaySec(dl), pp = dl.on && dl.pingpong, nm = dl.on && !dl.pingpong;
  set(fx.dl.delayTime, ds); set(fx.pL.delayTime, ds); set(fx.pR.delayTime, ds);
  set(fx.dlIn.gain, nm ? 1 : 0); set(fx.dlFb.gain, nm ? dl.feedback : 0); set(fx.dlWet.gain, nm ? dl.mix : 0);
  set(fx.ppIn.gain, pp ? 1 : 0); set(fx.pFb.gain, pp ? dl.feedback : 0); set(fx.ppWet.gain, pp ? dl.mix : 0);
  const w = P.width.on ? P.width.amount : 1;
  set(fx.wLL.gain, (1 + w) / 2); set(fx.wRR.gain, (1 + w) / 2); set(fx.wLR.gain, (1 - w) / 2); set(fx.wRL.gain, (1 - w) / 2);
  if (fx.pan.pan) set(fx.pan.pan, P.pan.on ? P.pan.value : 0);
  const r = P.reverb;
  set(fx.revWet.gain, r.on ? r.mix * 1.6 : 0);
  const rk = r.size + r.type;
  if (fx._rev !== rk && (r.on || !fx.lazy)) {  // у дорожек реверб считается, только когда включён
    fx._rev = rk;
    clearTimeout(fx._irT);
    fx._irT = setTimeout(() => { fx.rev.buffer = makeIR(r.size, r.type); }, fx.rev.buffer ? 150 : 0);
  }
}
// импульсная характеристика реверба разных типов
function makeIR(sec, type) {
  type = type || 'hall';
  const sr = ctx.sampleRate, len = Math.max(1, Math.floor(sr * sec)), b = ctx.createBuffer(2, len, sr);
  const pre = { room: 0.004, hall: 0.02, plate: 0.0, spring: 0.01, space: 0.04 }[type] || 0.01;
  const damp = { room: 0.55, hall: 0.4, plate: 0.05, spring: 0.25, space: 0.7 }[type] || 0.4;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const tt = i / sr;
      if (tt < pre) { d[i] = 0; continue; }
      const x = i / len;
      let env = Math.pow(1 - x, type === 'plate' ? 2 : 3);
      if (type === 'space') env *= Math.min(1, (tt - pre) / 0.25);
      lp = lp * damp + (Math.random() * 2 - 1) * (1 - damp);
      d[i] = lp * env;
    }
    if (type === 'room') { // ранние отражения стен
      for (const [ms, a] of [[7, 0.7], [13, 0.5], [19, 0.45], [29, 0.35], [37, 0.3]]) {
        const k = Math.floor((pre + ms / 1000 * (c ? 1.07 : 1)) * sr); if (k < len) d[k] += a;
      }
    }
    if (type === 'spring') { // пружина: металлический гребенчатый отзвук
      const dly = Math.floor(sr * 0.033 * (c ? 1.04 : 1));
      for (let i = dly; i < len; i++) d[i] += d[i - dly] * 0.62;
    }
    let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(d[i]));
    const norm = 0.6 / (mx || 1); for (let i = 0; i < len; i++) d[i] *= norm;
  }
  return b;
}

function applyVolumes() {
  if (!ctx) return;
  const v = id => +$(id).value / 100;
  bus.user.gain.value = v('volUser');
  bus.call.gain.value = v('volUser') * 0.9;
  bus.play.gain.value = v('volUser');
  bus.drums.gain.value = v('volDrums');
  bus.bass.gain.value = v('volBass');
  bus.comp.gain.value = v('volComp') * 0.8;
  revGain.gain.value = v('volRev') * 1.2;
  if (bus.split) bus.split.gain.value = SND.split.vol / 100;
}

// Электропиано (FM): несущая + модулятор 1:1 + «звон» молоточка
function epVoice(midi, vel, t, dest, opts) {
  opts = opts || {};
  const f = mtof(midi), v = clamp(vel / 127, 0.05, 1);
  const car = ctx.createOscillator(); car.frequency.value = f;
  const mod = ctx.createOscillator(); mod.frequency.value = f;
  const mg = ctx.createGain();
  const bright = opts.bright == null ? 1 : opts.bright;
  mg.gain.setValueAtTime(f * (0.5 + 2.2 * v) * bright, t);
  mg.gain.setTargetAtTime(f * 0.1, t, 0.3);
  mod.connect(mg); mg.connect(car.frequency);
  const tine = ctx.createOscillator(); tine.frequency.value = f * 7.02;
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0, t); tg.gain.linearRampToValueAtTime(0.05 * v * bright, t + 0.002); tg.gain.setTargetAtTime(0, t + 0.002, 0.03);
  tine.connect(tg);
  const amp = ctx.createGain();
  const peak = 0.2 * (0.25 + 0.75 * v);
  const tau = Math.max(0.5, 2.4 - (midi - 48) * 0.035);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + 0.004);
  amp.gain.setTargetAtTime(peak * 0.4, t + 0.004, 0.3);
  amp.gain.setTargetAtTime(0.0001, t + 0.5, tau);
  car.connect(amp); tg.connect(amp); amp.connect(dest);
  const oscs = [car, mod, tine];
  if (PM.collect) oscs.forEach(o => PM.collect.push(o.detune));
  oscs.forEach(o => { o.start(t); o.stop(t + 14); });
  return {
    release(t2) {
      t2 = Math.max(t2, t + 0.005);
      if (amp.gain.cancelAndHoldAtTime) amp.gain.cancelAndHoldAtTime(t2); else amp.gain.cancelScheduledValues(t2);
      amp.gain.setTargetAtTime(0, t2, 0.06);
      oscs.forEach(o => { try { o.stop(t2 + 0.6); } catch (e) { /* ignore */ } });
    },
  };
}

// ---------- другие инструменты ----------
function osc(type, f, t) {
  const o = ctx.createOscillator();
  if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
  o.frequency.value = f; o.start(t);
  if (PM.collect) PM.collect.push(o.detune);
  return o;
}
function mkRelease(amp, nodes, t, relTau) {
  nodes.forEach(o => o.stop(t + 30));
  return {
    release(t2) {
      t2 = Math.max(t2, t + 0.005);
      if (amp.gain.cancelAndHoldAtTime) amp.gain.cancelAndHoldAtTime(t2); else amp.gain.cancelScheduledValues(t2);
      amp.gain.setTargetAtTime(0, t2, relTau);
      nodes.forEach(o => { try { o.stop(t2 + relTau * 8 + 0.05); } catch (e) { /* ignore */ } });
    },
  };
}
const waves = {};
function wave(name) {
  if (waves[name]) return waves[name];
  const n = 33, re = new Float32Array(n), im = new Float32Array(n);
  const set = (h, a) => { if (h < n) im[h] = a; };
  if (name === 'piano') for (let h = 1; h < n; h++) set(h, Math.pow(h, -1.35) * (h % 7 === 0 ? 0.3 : 1));
  if (name === 'organ') { // регистр 888400000 от f/2: 16' 8' 5⅓' 4'
    set(1, 1); set(2, 1); set(3, 0.9); set(4, 0.35);
  }
  if (name === 'pulse') for (let h = 1; h < n; h++) set(h, 2 / (h * Math.PI) * Math.sin(h * Math.PI * 0.18));
  waves[name] = ctx.createPeriodicWave(re, im);
  return waves[name];
}
function vnorm(vel) { return clamp(vel / 127, 0.05, 1); }

function pianoVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const o1 = osc(wave('piano'), f, t), o2 = osc(wave('piano'), f * 1.0017, t);
  const g1 = gainNode(0.6), g2 = gainNode(0.4);
  const lp = biquad('lowpass', 1000, 0.4);
  lp.frequency.setValueAtTime(Math.min(16000, f * (3 + 14 * v * v) + 800), t);
  lp.frequency.setTargetAtTime(Math.min(12000, f * 2.2 + 300), t + 0.01, 0.5 + (96 - midi) / 70);
  const amp = gainNode(0), peak = 0.26 * (0.2 + 0.8 * v), tau = clamp(4.5 - (midi - 40) * 0.06, 0.5, 5);
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(peak, t + 0.003);
  amp.gain.setTargetAtTime(peak * 0.55, t + 0.003, 0.12);
  amp.gain.setTargetAtTime(0.0001, t + 0.25, tau);
  o1.connect(g1); o2.connect(g2); g1.connect(lp); g2.connect(lp); lp.connect(amp); amp.connect(dest);
  // удар молоточка
  const n = noiseSrc(t, 0.05), bp = biquad('bandpass', 2400, 1), ng = gainNode(0);
  ng.gain.setValueAtTime(0.06 * v, t); ng.gain.setTargetAtTime(0, t, 0.012);
  n.connect(bp); bp.connect(ng); ng.connect(amp);
  return mkRelease(amp, [o1, o2], t, 0.09);
}
function organVoice(midi, vel, t, dest) { // орган не чувствителен к силе нажатия
  const f = mtof(midi);
  const o = osc(wave('organ'), f / 2, t);
  const perc = osc('sine', f * 3, t), pg = gainNode(0);
  pg.gain.setValueAtTime(0.5, t); pg.gain.setTargetAtTime(0, t, 0.15);
  const amp = gainNode(0);
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(0.19, t + 0.006);
  o.connect(amp); perc.connect(pg); pg.connect(amp); amp.connect(dest);
  const n = noiseSrc(t, 0.02), hp = biquad('highpass', 2500), ng = gainNode(0);
  ng.gain.setValueAtTime(0.04, t); ng.gain.setTargetAtTime(0, t, 0.004);
  n.connect(hp); hp.connect(ng); ng.connect(dest);
  return mkRelease(amp, [o, perc], t, 0.02);
}
function vibesVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const o1 = osc('sine', f, t), o2 = osc('sine', f * 4, t), o3 = osc('sine', f * 9.9, t);
  const g2 = gainNode(0), g3 = gainNode(0);
  g2.gain.setValueAtTime(0.25 * v, t); g2.gain.setTargetAtTime(0, t, 0.25);
  g3.gain.setValueAtTime(0.06 * v, t); g3.gain.setTargetAtTime(0, t, 0.04);
  const trem = gainNode(0.82), lf = osc('sine', 5.2, t), lg = gainNode(0.18);
  lf.connect(lg); lg.connect(trem.gain);
  const amp = gainNode(0), peak = 0.22 * (0.2 + 0.8 * v), tau = clamp(3 - (midi - 53) * 0.04, 0.8, 3);
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(peak, t + 0.002);
  amp.gain.setTargetAtTime(0.0001, t + 0.003, tau);
  o1.connect(amp); o2.connect(g2); g2.connect(amp); o3.connect(g3); g3.connect(amp);
  amp.connect(trem); trem.connect(dest);
  return mkRelease(amp, [o1, o2, o3, lf], t, 0.12);
}
const ksCache = new Map();
function ksBuffer(midi) { // струна по алгоритму Карплуса — Стронга, считается один раз на ноту
  if (ksCache.has(midi)) return ksCache.get(midi);
  const sr = ctx.sampleRate, f = mtof(midi);
  const N = Math.max(2, Math.round(sr / f - 0.5));
  const T60 = clamp(5 - (midi - 40) * 0.08, 1, 5);
  const len = Math.floor(sr * Math.min(T60, 4));
  const rho = Math.pow(0.001, 1 / (f * T60));
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  let p = 0;
  for (let i = 0; i < N; i++) { p = p * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = p; }
  let mean = 0; for (let i = 0; i < N; i++) mean += d[i] / N;
  for (let i = 0; i < N; i++) d[i] -= mean;
  for (let i = N; i < len; i++) d[i] = rho * 0.5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
  let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(d[i]));
  for (let i = 0; i < len; i++) d[i] /= mx || 1;
  const r = { buf, rate: f * (N + 0.5) / sr, dur: len / sr };
  ksCache.set(midi, r);
  return r;
}
function guitarVoice(midi, vel, t, dest) {
  const v = vnorm(vel), ks = ksBuffer(midi);
  const src = ctx.createBufferSource(); src.buffer = ks.buf; src.playbackRate.value = ks.rate;
  const lp = biquad('lowpass', 1500 + 3000 * v, 0.6), body = biquad('peaking', 180, 1.2); body.gain.value = 5;
  const amp = gainNode(0.6 * (0.25 + 0.75 * v));
  src.connect(lp); lp.connect(body); body.connect(amp); amp.connect(dest);
  src.start(t);
  if (PM.collect) PM.collect.push(src.detune);
  return mkRelease(amp, [src], t, 0.05);
}
function clavVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const o = osc(wave('pulse'), f, t);
  const hp = biquad('highpass', 150), lp = biquad('lowpass', 1000, 4);
  lp.frequency.setValueAtTime(800 + 4500 * v, t); lp.frequency.setTargetAtTime(900, t, 0.25);
  const amp = gainNode(0), peak = 0.42 * (0.3 + 0.7 * v);
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(peak, t + 0.002);
  amp.gain.setTargetAtTime(0.0001, t + 0.002, 0.9);
  o.connect(hp); hp.connect(lp); lp.connect(amp); amp.connect(dest);
  return mkRelease(amp, [o], t, 0.02);
}
function stringsVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const os = [-7, 0, 7].map(c => osc('sawtooth', f * Math.pow(2, c / 1200), t));
  const lp = biquad('lowpass', 2600, 0.3);
  const amp = gainNode(0), peak = 0.17 * (0.4 + 0.6 * v);
  amp.gain.setValueAtTime(0, t); amp.gain.setTargetAtTime(peak, t, 0.12);
  os.forEach(o => o.connect(lp)); lp.connect(amp); amp.connect(dest);
  return mkRelease(amp, os, t, 0.35);
}
function leadVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const o1 = osc('sawtooth', f, t), o2 = osc('square', f * 1.003, t), g2 = gainNode(0.5);
  const lp = biquad('lowpass', 1000, 6);
  lp.frequency.setValueAtTime(400 + 6000 * v, t); lp.frequency.setTargetAtTime(1400 + 1500 * v, t, 0.2);
  const amp = gainNode(0), peak = 0.13;
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(peak, t + 0.005);
  amp.gain.setTargetAtTime(peak * 0.75, t + 0.005, 0.2);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(amp); amp.connect(dest);
  return mkRelease(amp, [o1, o2], t, 0.08);
}
function brassVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const o1 = osc('sawtooth', f * 0.9977, t), o2 = osc('sawtooth', f * 1.0023, t);
  const lp = biquad('lowpass', 400, 1.5), top = 1200 + 3500 * v;
  lp.frequency.setValueAtTime(300, t); lp.frequency.setTargetAtTime(top, t, 0.04);
  lp.frequency.setTargetAtTime(top * 0.6, t + 0.15, 0.4);
  const amp = gainNode(0), peak = 0.16 * (0.4 + 0.6 * v);
  amp.gain.setValueAtTime(0, t); amp.gain.setTargetAtTime(peak, t, 0.02);
  o1.connect(lp); o2.connect(lp); lp.connect(amp); amp.connect(dest);
  return mkRelease(amp, [o1, o2], t, 0.1);
}
function uprightVoice(midi, vel, t, dest) {
  const f = mtof(midi), v = vnorm(vel);
  const o1 = osc('triangle', f, t), o2 = osc('sawtooth', f, t), g2 = gainNode(0.35);
  const lp = biquad('lowpass', 1500, 1.5);
  lp.frequency.setValueAtTime(900 + 1200 * v, t); lp.frequency.setTargetAtTime(380, t, 0.07);
  const amp = gainNode(0), peak = 0.28 * (0.3 + 0.7 * v);
  amp.gain.setValueAtTime(0, t); amp.gain.linearRampToValueAtTime(peak, t + 0.006);
  amp.gain.setTargetAtTime(peak * 0.45, t + 0.01, 0.15);
  amp.gain.setTargetAtTime(0.0001, t + 0.4, 1.8);
  o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(amp); amp.connect(dest);
  return mkRelease(amp, [o1, o2], t, 0.05);
}

// Инструменты: звук + «свои» эффекты по умолчанию (как в настоящих синтезаторах)
const INSTR = {
  ep:      { name: 'Электропиано', voice: epVoice, fx: { tremolo: { on: true, rate: 4.5, depth: 0.3 }, chorus: { on: true, rate: 0.6, depth: 0.4, mix: 0.3 } } },
  piano:   { name: 'Фортепиано', voice: pianoVoice, fx: { reverb: { on: true, size: 2.6, mix: 0.3 } } },
  organ:   { name: 'Джаз-орган', voice: organVoice, fx: { chorus: { on: true, rate: 5.5, depth: 0.3, mix: 0.45 }, tremolo: { on: true, rate: 5.5, depth: 0.2 }, drive: { on: true, amount: 0.15, tone: 0.5 }, reverb: { on: true, size: 1.8, mix: 0.15 } } },
  vibes:   { name: 'Вибрафон', voice: vibesVoice, fx: { reverb: { on: true, size: 2.6, mix: 0.3 } } },
  guitar:  { name: 'Джаз-гитара', voice: guitarVoice, fx: { eq: { on: true, low: 2, mid: 0, high: -4 }, reverb: { on: true, size: 1.8, mix: 0.2 } } },
  clav:    { name: 'Клавинет', voice: clavVoice, fx: { phaser: { on: true, rate: 0.5, depth: 0.6, mix: 0.5 }, reverb: { on: true, size: 1.2, mix: 0.1 } } },
  strings: { name: 'Струнные', voice: stringsVoice, fx: { chorus: { on: true, rate: 0.5, depth: 0.6, mix: 0.5 }, reverb: { on: true, size: 3.5, mix: 0.45 } } },
  lead:    { name: 'Синт-соло', voice: leadVoice, fx: { delay: { on: true, sync: '1/8.', time: 350, feedback: 0.35, mix: 0.25 }, chorus: { on: true, rate: 0.7, depth: 0.3, mix: 0.3 } } },
  brass:   { name: 'Синт-духовые', voice: brassVoice, fx: { reverb: { on: true, size: 2.2, mix: 0.3 } } },
  bass:    { name: 'Контрабас', voice: uprightVoice, fx: { reverb: { on: true, size: 1.2, mix: 0.05 } } },
};
const CLASSIC_ROLE = { ep: 'keys', piano: 'keys', organ: 'keys', vibes: 'keys', guitar: 'keys', clav: 'keys', strings: 'pad', lead: 'lead', brass: 'lead', bass: 'bass' };
for (const k in CLASSIC_ROLE) { INSTR[k].cat = 'jazz'; INSTR[k].role = CLASSIC_ROLE[k]; }
// пресеты из patches.js (общие с VST-плагином): саб-басы, 8-бит, синтвейв, эксперимент
for (const p of (window.PATCHES || [])) {
  if (p.pluginOnly) continue;
  INSTR[p.id] = { name: p.name, cat: p.cat, role: p.role, mono: !!p.mono, patch: p, fx: p.fx || {}, snap: p.snap || null,
    voice: (m, v, t, d, o) => p.snap ? snapVoice(p, m, v, t, d, o) : patchVoice(p, m, v, t, d, o) };
}
const CATS = { jazz: 'Джазовые', bass: 'Саб и басы', chip: '8-бит', wave: 'Синтвейв', exp: 'Эксперимент', space: 'Космос' };

// ---------- экспериментальные звуки не фальшивят ----------
// Нажатая клавиша притягивается к ближайшей ноте гаммы, которая звучит сейчас (по аккорду грува
// или выбранной гамме), а у "snap":"chord" — к ближайшему звуку аккорда. Арпеджио таких звуков
// записаны ступенями гаммы, поэтому их «случайные» мелодии тоже всегда в тональности.
function harmonyPcs(mode) {
  let pcs = [];
  try {
    const ch = markerChord();
    pcs = mode === 'chord' ? ch.tones : (st.scaleSpec ? lessonScalePcs() : ch.scale);
  } catch (e) { /* грув ещё не готов */ }
  return pcs && pcs.length ? [...new Set(pcs)].sort((a, b) => a - b) : [0, 2, 4, 7, 9];
}
function snapMidi(m, pcs) {
  for (let d = 0; d < 7; d++) {
    if (pcs.includes(mod12(m - d))) return m - d;   // при равенстве — вниз
    if (pcs.includes(mod12(m + d))) return m + d;
  }
  return m;
}
function degSteps(m, degs, pcs) {  // ступени гаммы → полутоны от ноты m (m уже в гамме)
  const n = pcs.length, i0 = Math.max(0, pcs.indexOf(mod12(m))), base = m - mod12(m);
  return degs.map(d => { const k = i0 + d, o = Math.floor(k / n); return base + 12 * o + pcs[k - o * n] - m; });
}
function snapVoice(p, m, v, t, d, o) {
  const pcs = harmonyPcs(p.snap), mm = snapMidi(m, pcs);
  let P = p;
  if (p.arp && p.arp.deg) {
    let degs = p.arp.deg;
    if (p.arp.rand) degs = Array.from({ length: 16 }, (_, i) => i ? degs[Math.floor(Math.random() * degs.length)] : 0);
    P = Object.assign({}, p, { arp: Object.assign({}, p.arp, { steps: degSteps(mm, degs, pcs) }) });
  }
  if (o && o.glideFrom != null) o = Object.assign({}, o, { glideFrom: snapMidi(o.glideFrom, pcs) });
  return patchVoice(P, mm, v, t, d, o);
}

// ---------- универсальный синтезатор пресетов ----------
const pulseCache = {};
function pulseWave(pw) {
  const k = Math.round(pw * 1000);
  if (pulseCache[k]) return pulseCache[k];
  const n = 128, re = new Float32Array(n), im = new Float32Array(n);
  for (let h = 1; h < n; h++) re[h] = 2 / (h * Math.PI) * Math.sin(h * Math.PI * pw); // косинусная фаза — ровная «полка» без выбросов
  return (pulseCache[k] = ctx.createPeriodicWave(re, im));
}
let nesBuf = null;
function nesNoiseBuf() { // «шум» как в приставке NES: 15-битный регистр сдвига
  if (nesBuf) return nesBuf;
  const len = ctx.sampleRate; nesBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = nesBuf.getChannelData(0); let r = 1;
  for (let i = 0; i < len; i++) {
    if (i % 4 === 0) { const bit = (r ^ (r >> 1)) & 1; r = (r >> 1) | (bit << 14); }
    d[i] = (r & 1) ? 0.8 : -0.8;
  }
  return nesBuf;
}
function patchVoice(P, midi, vel, t, dest, opts) {
  opts = opts || {};
  const v = vnorm(vel), f0 = mtof(midi), nodes = [], targets = [];
  const A = Object.assign({ a: 0.005, d: 0.3, s: 0.8, r: 0.2, vel: 0.5 }, P.amp);
  const level = 0.2 * (P.gain || 1) * (1 - A.vel + A.vel * v);
  // высота: глайд / огибающая высоты, арпеджио, вибрато — всё через detune (центы)
  const pc = ctx.createConstantSource(); pc.offset.value = 0; pc.start(t); nodes.push(pc);
  if (opts.glideFrom != null && P.glide) {
    pc.offset.setValueAtTime((opts.glideFrom - midi) * 100, t); pc.offset.setTargetAtTime(0, t, P.glide / 3);
  } else if (P.pitch) {
    pc.offset.setValueAtTime(P.pitch.amt * 100, t); pc.offset.setTargetAtTime((P.pitch.end || 0) * 100, t, P.pitch.dec);
  }
  let pa = null, vg = null;
  if (P.arp) {
    const ar = P.arp, hz = ar.sync ? syncHz(ar.sync) : ar.rate, step = 1 / hz;
    pa = ctx.createConstantSource(); pa.start(t); nodes.push(pa);
    const N = ar.once ? ar.steps.length : Math.ceil(12 * hz);
    for (let i = 0; i < N; i++) pa.offset.setValueAtTime(ar.steps[i % ar.steps.length] * 100, t + i * step);
  }
  if (P.vib && P.vib.depth) {
    const vl = ctx.createOscillator(); vl.frequency.value = P.vib.rate; vl.start(t); nodes.push(vl);
    vg = gainNode(0); vl.connect(vg);
    vg.gain.setValueAtTime(0, t + (P.vib.delay || 0)); vg.gain.linearRampToValueAtTime(P.vib.depth, t + (P.vib.delay || 0) + 0.4);
  }
  // FM: модулятор качает частоту первого генератора
  let fmG = null;
  if (P.fm) {
    const mo = ctx.createOscillator(); mo.frequency.value = f0 * P.fm.ratio; mo.start(t); nodes.push(mo); targets.push(mo.detune);
    fmG = gainNode(0); const pk = f0 * P.fm.index * (0.4 + 0.6 * v);
    fmG.gain.setValueAtTime(pk, t); fmG.gain.setTargetAtTime(pk * (P.fm.sus || 0), t, P.fm.decay);
    mo.connect(fmG);
  }
  const mix = gainNode(1);
  P.oscs.forEach((o, oi) => {
    const ratio = (o.ratio || 1) * Math.pow(2, (o.oct || 0) + (o.semi || 0) / 12), f = f0 * ratio;
    const lvl = o.lvl == null ? 1 : o.lvl, og = gainNode(lvl);
    if (o.dec) { og.gain.setValueAtTime(lvl, t); og.gain.setTargetAtTime(0, t, o.dec); }
    og.connect(mix);
    const uni = P.uni && ['saw', 'square', 'pulse', 'tri'].includes(o.w) ? P.uni : null, n = uni ? uni.n : 1;
    for (let k = 0; k < n; k++) {
      const pos = n > 1 ? k / (n - 1) * 2 - 1 : 0;
      let src;
      if (o.w === 'noise' || o.w === 'nesnoise') {
        src = ctx.createBufferSource(); src.loop = true;
        src.buffer = o.w === 'noise' ? noiseBuf : nesNoiseBuf();
        if (o.w === 'nesnoise') { src.playbackRate.value = clamp(f / 1000, 0.02, 8); targets.push(src.detune); }
        src.start(t, Math.random() * 0.5);
      } else if (o.w === 'pluck') {
        const ks = ksBuffer(clamp(Math.round(midi + 12 * Math.log2(ratio)), 12, 120));
        src = ctx.createBufferSource(); src.buffer = ks.buf; src.playbackRate.value = ks.rate; src.start(t); targets.push(src.detune);
      } else {
        src = ctx.createOscillator();
        if (o.w === 'sine' || o.w === 'square') src.type = o.w;
        else if (o.w === 'saw') src.type = 'sawtooth';
        else if (o.w === 'tri') src.type = 'triangle';
        else if (o.w === 'pulse') src.setPeriodicWave(pulseWave(o.pw || 0.5));
        else src.setPeriodicWave(wave(o.w));
        src.frequency.value = f; src.detune.value = (o.det || 0) + pos * (uni ? uni.det : 0);
        src.start(t); targets.push(src.detune);
        if (fmG && oi === 0) fmG.connect(src.frequency);
      }
      nodes.push(src);
      let out = src;
      if (n > 1) {
        if (ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = pos * (uni.spread || 0.5); out.connect(pn); out = pn; }
        const ug = gainNode(1 / Math.sqrt(n)); out.connect(ug); out = ug;
      }
      out.connect(og);
    }
  });
  // фильтр с огибающей
  let pre = mix;
  if (P.flt) {
    const F = P.flt, type = { lp: 'lowpass', hp: 'highpass', bp: 'bandpass' }[F.type || 'lp'];
    const base = clamp(F.cut * Math.pow(2, (midi - 60) / 12 * (F.key || 0)), 20, 18000);
    for (let i = 0; i < (F.poles === 4 ? 2 : 1); i++) {
      const bq = biquad(type, base);
      bq.Q.value = type === 'bandpass' ? (F.res || 1) : 20 * Math.log10(Math.max(0.2, F.res || 0.707));
      if (F.env) {
        const eo = F.env * (1 - (F.vel || 0) + (F.vel || 0) * v);
        bq.frequency.setValueAtTime(clamp(base * Math.pow(2, eo), 20, 18000), t);
        bq.frequency.setTargetAtTime(clamp(base * Math.pow(2, eo * (F.sus || 0)), 20, 18000), t, F.dec || 0.3);
      }
      pre.connect(bq); pre = bq;
    }
  }
  // громкость: ADSR
  const amp = gainNode(0);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(level, t + Math.max(0.001, A.a));
  amp.gain.setTargetAtTime(level * A.s, t + Math.max(0.001, A.a), Math.max(0.01, A.d / 3));
  pre.connect(amp);
  let outN = amp;
  if (P.trem) {
    const tr = P.trem, tg = gainNode(1 - tr.depth / 2);
    const lf = ctx.createOscillator(); lf.type = tr.shape === 'square' ? 'square' : 'sine';
    lf.frequency.value = tr.sync ? syncHz(tr.sync) : tr.rate; lf.start(t); nodes.push(lf);
    const lg = gainNode(tr.depth / 2); lf.connect(lg); lg.connect(tg.gain);
    amp.connect(tg); outN = tg;
  }
  outN.connect(dest);
  if (PM.collect) PM.collect.push(...targets);
  for (const p of targets) { pc.connect(p); if (pa) pa.connect(p); if (vg) vg.connect(p); }
  return mkRelease(amp, nodes, t, Math.max(0.01, A.r / 3));
}

const COMP_INSTR = ['ep', 'piano', 'guitar', 'organ', 'vibes', 'sw_dxep', 'sw_pluck', 'sw_juno', 'chip_sq'];
const BASS_TYPES = { upright: 'Контрабас', electric: 'Бас-гитара', synth: 'Синт-бас' };
const DRUM_TYPES = { sticks: 'Палочки (райд)', brushes: 'Щётки' };

function bassNote(midi, t, dur, vel) {
  const f = mtof(midi), type = SND.bass;
  const o1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = f;
  const o2 = ctx.createOscillator(); o2.type = type === 'electric' ? 'sine' : 'sawtooth'; o2.frequency.value = type === 'electric' ? f * 2 : f;
  const o2g = ctx.createGain(); o2g.gain.value = type === 'electric' ? 0.15 : 0.35;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = type === 'synth' ? 7 : 1.5;
  if (type === 'electric') { lp.frequency.value = 1100; }
  else if (type === 'synth') { lp.frequency.setValueAtTime(2200, t); lp.frequency.setTargetAtTime(300, t, 0.09); }
  else { lp.frequency.setValueAtTime(1500, t); lp.frequency.setTargetAtTime(380, t, 0.07); }
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.6 * vel, t + 0.006);
  amp.gain.setTargetAtTime((type === 'upright' ? 0.3 : 0.45) * vel, t + 0.01, type === 'upright' ? 0.12 : 0.3);
  amp.gain.setTargetAtTime(0, t + dur, 0.035);
  o1.connect(lp); o2.connect(o2g); o2g.connect(lp); lp.connect(amp); amp.connect(bus.bass);
  [o1, o2].forEach(o => { o.start(t); o.stop(t + dur + 0.3); });
}

function noiseSrc(t, dur) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  s.start(t, Math.random() * 0.7, dur);
  return s;
}
function ride(t, v) {
  const n = noiseSrc(t, 1.2);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 9000; pk.gain.value = 6;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.14 * v, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.03 * v, t + 0.1);
  g.gain.exponentialRampToValueAtTime(0.0003, t + 1.1);
  n.connect(hp); hp.connect(pk); pk.connect(g); g.connect(bus.drums);
  for (const [fr, a] of [[3135, 0.012], [4970, 0.008]]) {
    const o = ctx.createOscillator(); o.frequency.value = fr;
    const og = ctx.createGain();
    og.gain.setValueAtTime(a * v, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
    o.connect(og); og.connect(bus.drums); o.start(t); o.stop(t + 0.65);
  }
}
function chick(t, v) {
  const n = noiseSrc(t, 0.1);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.13 * v, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);
  n.connect(hp); hp.connect(g); g.connect(bus.drums);
}
function kick(t, v) {
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * v, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.25);
  o.connect(g); g.connect(bus.drums); o.start(t); o.stop(t + 0.3);
}
function brushSwish(t, v, dur) {
  const n = noiseSrc(t, dur + 0.05), bp = biquad('bandpass', 2800, 0.6), g = gainNode(0);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.05 * v, t + dur * 0.35);
  g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
  n.connect(bp); bp.connect(g); g.connect(bus.drums);
}
function brushTap(t, v) {
  const n = noiseSrc(t, 0.15), bp = biquad('bandpass', 1700, 0.8), g = gainNode(0);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16 * v, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
  n.connect(bp); bp.connect(g); g.connect(bus.drums);
}
function click(t, accent) {
  const o = ctx.createOscillator(); o.frequency.value = accent ? 1900 : 1300;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
  o.connect(g); g.connect(clickBus); o.start(t); o.stop(t + 0.06);
}

// =====================================================================
// АККОМПАНЕМЕНТ: транспорт и планировщик
// =====================================================================
const S = {
  playing: false, startTime: 0, tempo: 100, swing: 0.64, nextBeat: 0, countFrom: 0, timer: null,
  bassKey: null, bassLine: [], bassPrev: 40, compAvg: 62, compPat: [],
};
const bd = () => 60 / S.tempo;
const beatTime = b => S.startTime + b * bd();
function heardBeat() { return S.playing ? (ctx.currentTime - lat() - S.startTime) / bd() : null; }

function posAtBeat(beat) {
  const P = st.prog;
  const b = Math.max(0, beat);
  const chorus = Math.floor(b / P.len);
  const fb = b - chorus * P.len;
  let seg = P.segs[0];
  for (let i = P.segs.length - 1; i >= 0; i--) if (fb >= P.segs[i].start - 1e-9) { seg = P.segs[i]; break; }
  const next = P.segs[(seg.idx + 1) % P.segs.length];
  return { chorus, fb, seg, chord: seg.chord, next: next.chord, absSegStart: chorus * P.len + seg.start, bar: Math.floor(fb / 4), bib: Math.floor(fb) % 4 };
}

function startBacking(fromBeat) {
  initAudio();
  if (S.playing) return;
  fromBeat = fromBeat || 0;
  S.playing = true;
  S.countFrom = fromBeat;
  S.nextBeat = fromBeat - 4;
  S.startTime = ctx.currentTime + 0.12 + 4 * bd() - fromBeat * bd();
  S.bassKey = null; S.bassPrev = 40; S.compAvg = 62;
  CR.rounds = []; CR.startBar = Math.floor(fromBeat / 4);
  S.timer = setInterval(tick, 25);
  tick();
  renderTracks();
}
function stopBacking() {
  if (!S.playing) return;
  S.playing = false;
  clearInterval(S.timer); S.timer = null;
  CR.rounds = [];
  if (MT.active) mtFinish();
  if (MT.playing) { MT.playing = false; mtStopVoices(); }
  if (MT.bounce) mtBounceDone();
  renderTracks();
}
function setTempo(v) {
  v = clamp(Math.round(+v || 100), 40, 300);
  if (S.playing && ctx) {
    const now = ctx.currentTime, b = (now - S.startTime) / bd();
    S.tempo = v;
    S.startTime = now - b * bd();
  } else S.tempo = v;
  $('tempo').value = v; $('tempoSlider').value = Math.min(v, 260);
  applyFx(); mtApplyAll();
}

function tick() {
  if (!S.playing) return;
  const ahead = ctx.currentTime + (document.hidden ? 1.5 : 0.12);
  while (S.playing && beatTime(S.nextBeat) < ahead) {
    scheduleBeat(S.nextBeat, beatTime(S.nextBeat));
    S.nextBeat++;
  }
}

const COMP_PATS = [
  [[0, 2]], [[3, 2]], [[0, 1], [3, 2]], [[0, 1], [3, 2]], [[1, 1], [4, 2]], [[2, 1], [5, 2]],
  [[0, 1], [5, 1]], [[3, 1], [6, 2]], [[0, 3]], [[7, 1]], [[1, 1], [3, 1], [6, 1]], [[2, 2]], [],
];

function scheduleBeat(b, t) {
  if (MT.playing) mtSchedule(b);
  const cap = MT.bounce && MT.bounce.cap;  // экспорт в FL Studio: запоминаем, что сыграл аккомпанемент
  const d = bd(), sw = S.swing * d;
  if (b < S.countFrom) { click(t, (b - S.countFrom) === -4); return; }
  const pos = posAtBeat(b);
  const bib = ((b % 4) + 4) % 4;
  if (MT.active && !st.inst.drums) click(t, bib === 0);  // запись без барабанов — метроном, чтобы держать долю

  if (st.inst.drums) {
    if (SND.drums === 'brushes') {
      brushSwish(t, bib % 2 ? 0.9 : 0.7, d * 0.95);
      if (bib % 2) { brushTap(t, 0.9); brushTap(t + sw, 0.35); chick(t, 0.5); }
    } else {
      ride(t, bib % 2 ? 0.8 : 0.6);
      if (bib % 2) { ride(t + sw, 0.45); chick(t, 0.8); }
    }
    kick(t, 0.1);
    if (cap) {  // GM-барабаны: 51 — райд, 44 — хай-хэт педалью, 38 — малый (щётки), 36 — бочка
      const hit = (bt, m, v) => cap.drums.push([bt, m, 0.12, Math.round(v * 115)]);
      if (SND.drums === 'brushes') { hit(b, 38, 0.35); if (bib % 2) { hit(b, 38, 0.8); hit(b + S.swing, 38, 0.35); hit(b, 44, 0.5); } }
      else { hit(b, 51, bib % 2 ? 0.8 : 0.6); if (bib % 2) { hit(b + S.swing, 51, 0.45); hit(b, 44, 0.8); } }
      hit(b, 36, 0.3);
    }
  }
  if (st.inst.bass) {
    if (S.bassKey !== pos.absSegStart) { S.bassKey = pos.absSegStart; S.bassLine = buildBass(pos.seg); }
    const note = S.bassLine[Math.round(b - pos.absSegStart)];
    if (note != null) { bassNote(note, t, d * 0.9, 0.85 + Math.random() * 0.15); if (cap) cap.bass.push([b, note, 0.9, 100]); }
  }
  if (st.inst.comp) {
    if (bib === 0) S.compPat = pick(COMP_PATS);
    for (const [slot, len] of S.compPat) {
      if ((slot >> 1) !== bib) continue;
      const off = slot & 1 ? sw : 0;
      const ch = posAtBeat(b + (slot & 1 ? 0.5 : 0) + (slot === 7 ? 0.5 : 0)).chord;
      const dur = len * d / 2 * 0.85;
      const vel = 55 + Math.random() * 25;
      const cv = (INSTR[SND.comp] || INSTR.ep).voice;
      voicing(ch).forEach((m, i) => {
        const strum = SND.comp === 'guitar' ? i * 0.012 : 0;   // гитара — лёгкий «удар» по струнам
        cv(m, vel, t + off + strum, bus.comp, { bright: 0.55 }).release(t + off + dur);
        if (cap) cap.comp.push([b + (slot & 1 ? S.swing : 0), m, len / 2 * 0.85, Math.round(vel)]);
      });
    }
  }
  if (CR.on && bib === 0) {
    const bar = Math.round(b / 4);
    if (bar >= CR.startBar && (bar - CR.startBar) % 4 === 0) genCall(b, t);
  }
}

// Бас: корень на сильную долю, ход по аккорду, хроматический подход к следующему корню
function buildBass(seg) {
  const P = st.prog, ch = seg.chord, nxt = P.segs[(seg.idx + 1) % P.segs.length].chord;
  const L = Math.round(seg.len), out = [];
  const near = (pc, ref) => {
    let best = null;
    for (let m = 28; m <= 52; m++) if (m % 12 === pc && (best === null || Math.abs(m - ref) < Math.abs(best - ref))) best = m;
    return best;
  };
  let prev = S.bassPrev;
  // держим бас около середины диапазона
  const ref = prev > 47 ? prev - 5 : prev < 33 ? prev + 5 : prev;
  const r = near(ch.root, ref); out.push(r); prev = r;
  if (L >= 4) {
    const [, T3, T5, T7] = ch.tones, S2 = ch.scale[1];
    const pat = pick([[T3, T5], [S2, T3], [T7, T5], [T5, T3], [T3, T5], [ch.root, T5]]);
    for (const pc of pat) {
      let m = near(pc, prev);
      if (m === prev) m = m + 12 <= 52 ? m + 12 : m - 12;
      out.push(m); prev = m;
    }
  }
  if (L >= 2) {
    const tgt = near(nxt.root, prev);
    let a;
    if (Math.random() < 0.25) a = near((nxt.root + 7) % 12, prev);          // через квинту
    else a = tgt + (prev < tgt ? -1 : prev > tgt ? 1 : (Math.random() < 0.5 ? 1 : -1));
    if (a === prev) a = tgt + (a > tgt ? -1 : 1);
    a = clamp(a, 28, 52);
    while (out.length < L - 1) out.push(near(ch.tones[out.length % 4], prev));
    out.push(a); prev = a;
  }
  S.bassPrev = prev;
  return out;
}

// Аккорды: «безкорневые» войсинги 3-5-7-9 с плавным голосоведением
function voicing(ch) {
  let rel;
  if (ch.q === 'dim7') rel = [0, 3, 6, 9];
  else rel = ch.Q.iv.slice(1).concat(ch.Q.ext.length ? [ch.Q.ext[0]] : [0]);
  const pcs = rel.map(i => (ch.root + i) % 12);
  const target = S.compAvg * 0.6 + 62 * 0.4;
  let best = null, bestD = 1e9;
  for (let r = 0; r < pcs.length; r++) {
    const ord = pcs.slice(r).concat(pcs.slice(0, r));
    for (let base = 48; base <= 64; base++) {
      if (base % 12 !== ord[0]) continue;
      const notes = [base];
      for (let k = 1; k < ord.length; k++) { let m = notes[k - 1] + 1; while (m % 12 !== ord[k]) m++; notes.push(m); }
      if (notes[notes.length - 1] > 78) continue;
      const avg = notes.reduce((a, x) => a + x, 0) / notes.length, dd = Math.abs(avg - target);
      if (dd < bestD) { bestD = dd; best = notes; }
    }
  }
  S.compAvg = best.reduce((a, x) => a + x, 0) / best.length;
  return best;
}

// =====================================================================
// «ПОВТОРИ ЗА МНОЙ»
// =====================================================================
const CR = { on: false, level: 3, streak: 0, fails: 0, rounds: [], startBar: 0, last: null, vis: [] };
const CR_RHY = {
  3: [[0, 1, 2], [1, 2, 4], [0, 2, 3], [3, 4, 6], [0, 3, 4], [1, 3, 4]],
  4: [[0, 1, 2, 3], [1, 2, 3, 4], [0, 2, 3, 4], [3, 4, 5, 6], [0, 1, 3, 4], [1, 2, 4, 5]],
  5: [[0, 1, 2, 3, 4], [1, 2, 3, 4, 6], [0, 1, 2, 3, 5], [1, 2, 3, 5, 6]],
  6: [[0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 6]],
};
function genCall(b, t) {
  const d = bd(), sw = S.swing * d;
  let pcs = lessonScalePcs();
  if (!pcs.length) pcs = posAtBeat(b).chord.scale;
  const pool = [];
  for (let m = 60; m <= 76; m++) if (pcs.includes(m % 12)) pool.push(m);
  const startAt = 64 + Math.floor(Math.random() * 6);
  let idx = pool.findIndex(m => m >= startAt);
  if (idx < 0) idx = Math.floor(pool.length / 2);
  const n = CR.level, notes = [];
  for (let i = 0; i < n; i++) {
    notes.push(pool[idx]);
    let step = pick([-2, -1, -1, -1, 1, 1, 1, 2]);
    if (idx + step < 0 || idx + step >= pool.length) step = -step;
    idx = clamp(idx + step, 0, pool.length - 1);
  }
  const rh = pick(CR_RHY[n]);
  notes.forEach((m, i) => {
    const slot = rh[i];
    const nt = t + (slot >> 1) * d + (slot & 1 ? sw : 0);
    const nextSlot = i + 1 < rh.length ? rh[i + 1] : slot + 3;
    const dur = (nextSlot - slot) * d / 2 * 0.9;
    epVoice(m, 100, nt, bus.call).release(nt + dur);
    CR.vis.push({ m, t: nt, end: nt + dur });
  });
  CR.rounds.push({ callBeat: b, winStart: b + 8 - 0.4, winEnd: b + 16 - 0.35, notes, resp: [], done: false });
}
function crNote(midi, beat) {
  for (const r of CR.rounds) if (!r.done && beat >= r.winStart && beat <= r.winEnd) r.resp.push(midi % 12);
}
function crEvaluate(hb) {
  for (const r of CR.rounds) {
    if (r.done || hb < r.winEnd) continue;
    r.done = true;
    const want = r.notes.map(m => m % 12), got = r.resp.slice(0, want.length);
    if (!r.resp.length) { CR.last = { ok: null, want, got }; continue; }
    const ok = got.length === want.length && got.every((p, i) => p === want[i]);
    A.crTotal++;
    CR.last = { ok, want, got: r.resp.slice(0, 10) };
    if (ok) {
      A.cr++; CR.streak++; CR.fails = 0;
      if (CR.streak >= 2 && CR.level < 6) { CR.level++; CR.streak = 0; }
    } else {
      CR.fails++; CR.streak = 0;
      if (CR.fails >= 2 && CR.level > 3) { CR.level--; CR.fails = 0; }
    }
    dirty.goals = true;
  }
  CR.rounds = CR.rounds.filter(r => !r.done || hb - r.winEnd < 1);
}
function setCR(on) {
  CR.on = on;
  CR.rounds = [];
  if (on) {
    if (!S.playing) startBacking(0);
    else CR.startBar = Math.ceil(S.nextBeat / 4);
  }
  $('btnCR').textContent = 'Повтори за мной: ' + (on ? 'вкл' : 'выкл');
  $('btnCR').classList.toggle('primary', !on);
  $('crStatus').classList.toggle('hidden', !on);
  $('crInfo').textContent = on ? 'Длина фразы: ' + CR.level + ' ноты' : 'Фраза 1 такт → пауза → твои 2 такта';
}

// =====================================================================
// ЗАПИСЬ И ПРОСЛУШИВАНИЕ
// =====================================================================
// =====================================================================
// МУЛЬТИДОРОЖКИ: запись слоями, как в DAW. «● Запись» — отсчёт 4 удара, грув и уже записанные
// дорожки играют, ты накладываешь новую партию. У каждой дорожки свой звук с эффектами, громкость,
// панорама, M (выключить), S (соло) и эквалайзер. Экспорт: MIDI для FL Studio и WAV.
// =====================================================================
const REC = { vis: [] };  // ноты дорожек — для подсветки клавиш и ленты
const MT_MAX = 8;
const TRACK_COLORS = ['#e9a93b', '#4aa3ff', '#3ddc84', '#b07cff', '#ff6b8b', '#36cfc9', '#f4d35e', '#ff8c42'];
const EQ_PRESETS = {
  flat:  { name: 'Ровно', eq: { lowcut: 20, low: 0, mid: 0, midF: 1000, high: 0 } },
  bass:  { name: 'Бас: плотный низ', eq: { lowcut: 30, low: 3, mid: -3, midF: 350, high: -2 } },
  lead:  { name: 'Соло: ярче, без гула', eq: { lowcut: 150, low: -2, mid: 2, midF: 2500, high: 3 } },
  keys:  { name: 'Клавиши: чище середина', eq: { lowcut: 90, low: -1, mid: -3, midF: 400, high: 2 } },
  pad:   { name: 'Пэд: мягкий фон', eq: { lowcut: 180, low: -3, mid: -2, midF: 800, high: -3 } },
  perc:  { name: 'Ударное: щелчок', eq: { lowcut: 60, low: 0, mid: 3, midF: 3000, high: 2 } },
  radio: { name: 'Старое радио', eq: { lowcut: 500, low: -8, mid: 6, midF: 1500, high: -10 } },
};
const ROLE_EQ = { bass: 'bass', lead: 'lead', keys: 'keys', pad: 'pad', perc: 'perc' };
const EQ_UI = () => [
  ['lowcut', 'Срез низа', 20, 800, 5, v => Math.round(v) + ' Гц'],
  ['low', 'Низ (100 Гц)', -12, 12, 0.5, v => fDb(v)],
  ['mid', 'Середина', -12, 12, 0.5, v => fDb(v)],
  ['midF', 'Где середина', 200, 5000, 10, v => v >= 1000 ? (v / 1000).toFixed(1) + ' кГц' : Math.round(v) + ' Гц'],
  ['high', 'Верх (8 кГц)', -12, 12, 0.5, v => fDb(v)],
];
const MT = { tracks: [], prog: null, tempo: null, lastTake: [], active: false, rec: null, playing: false, voices: new Map(), open: false, bounce: null, nextId: 1, endBeat: 0 };
const TSTORE = STORE + '.tracks';
const clone = o => JSON.parse(JSON.stringify(o));
const escH = x => String(x).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ROOT_SYM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function progToStr(P) { return P.bars.map(bar => bar.map(c => ROOT_SYM[c.root] + (c.q === 'maj7' ? '' : c.q)).join(' ')).join(' | '); }
function instOptions(sel) {
  const groups = {};
  for (const [k, I] of Object.entries(INSTR)) (groups[I.cat] = groups[I.cat] || []).push(`<option value="${k}"${k === sel ? ' selected' : ''}>${I.name}</option>`);
  return Object.entries(groups).map(([c, o]) => `<optgroup label="${CATS[c] || c}">${o.join('')}</optgroup>`).join('');
}
function saveTracks() {
  try {
    localStorage.setItem(TSTORE, JSON.stringify({ prog: MT.prog, tempo: MT.tempo, nextId: MT.nextId,
      tracks: MT.tracks.map(t => { const o = Object.assign({}, t); delete o.ch; delete o.pIdx; return o; }) }));
  } catch (e) { toast('Не хватает места, чтобы сохранить дорожки — удали лишние'); }
}
let tSaveT = 0;
function saveTracksSoon() { clearTimeout(tSaveT); tSaveT = setTimeout(saveTracks, 400); }
function loadTracks() {
  try {
    const o = JSON.parse(localStorage.getItem(TSTORE) || 'null');
    if (o) mtLoadObj(o);
  } catch (e) { /* испорченные данные — начинаем с чистого листа */ }
}
function mtLoadObj(o) {
  MT.prog = o.prog || null; MT.tempo = o.tempo || null;
  MT.tracks = (o.tracks || []).filter(t => t && INSTR[t.inst] && Array.isArray(t.events)).slice(0, MT_MAX);
  MT.nextId = Math.max(o.nextId || 1, ...MT.tracks.map(t => (+t.id || 0) + 1));
  MT.tracks.forEach((t, i) => {
    t.eq = Object.assign({ on: true }, EQ_PRESETS.flat.eq, t.eq); if (!t.fx) t.fx = instFx(t.inst);
    if (!t.id) t.id = MT.nextId++;
    t.name = String(t.name || INSTR[t.inst].name).slice(0, 24); t.vol = t.vol == null ? 1 : +t.vol; t.pan = +t.pan || 0;
    t.color = t.color || TRACK_COLORS[i % TRACK_COLORS.length]; delete t.ch; delete t.pIdx;
  });
}
function trackAudible(t) { const solo = MT.tracks.some(x => x.solo); return !t.mute && (!solo || t.solo); }
function mtEnd() { let e = 0; for (const t of MT.tracks) for (const ev of t.events) e = Math.max(e, ev[0]); return e; }

// звук дорожки: эффекты (как у живого инструмента) → эквалайзер → громкость → панорама → общий выход
function trackChain(t) {
  if (t.ch || !ctx) return t.ch;
  const c = { eqIn: gainNode(1) };
  c.fx = buildFx(c.eqIn); c.fx.lazy = true;
  c.in = c.fx.in;
  c.hp = biquad('highpass', 20, 0.7); c.lo = biquad('lowshelf', 100); c.mid = biquad('peaking', 1000, 1); c.hi = biquad('highshelf', 8000);
  c.vol = gainNode(1);
  c.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : gainNode(1);
  c.eqIn.connect(c.hp); c.hp.connect(c.lo); c.lo.connect(c.mid); c.mid.connect(c.hi); c.hi.connect(c.vol); c.vol.connect(c.pan); c.pan.connect(bus.tracks);
  t.ch = c;
  applyFxTo(c.fx, t.fx);
  applyTrack(t);
  return c;
}
function applyTrack(t) {
  const c = t.ch; if (!c) return;
  const T = ctx.currentTime, set = (p, v) => p.setTargetAtTime(v, T, 0.02), e = t.eq, on = e.on !== false;
  set(c.hp.frequency, on ? e.lowcut : 10);
  set(c.lo.gain, on ? e.low : 0); set(c.mid.gain, on ? e.mid : 0); set(c.mid.frequency, e.midF); set(c.hi.gain, on ? e.high : 0);
  set(c.vol.gain, trackAudible(t) ? t.vol : 0);
  if (c.pan.pan) set(c.pan.pan, t.pan);
}
function mtApplyAll() { if (ctx) for (const t of MT.tracks) if (t.ch) { applyFxTo(t.ch.fx, t.fx); applyTrack(t); } }
function dropChain(t) {
  const c = t.ch; if (!c) return;
  t.ch = null;
  try { c.pan.disconnect(); } catch (e) { /* ignore */ }
  for (const k of ['fLfo', 'phLfo', 'flLfo', 'chLfo', 'trLfo']) try { c.fx[k].stop(); } catch (e) { /* ignore */ }
}
// кривая эквалайзера для рисунка: отдельные «пробные» фильтры, чтобы картинка менялась сразу
const EQ_F = Float32Array.from({ length: 160 }, (_, i) => 20 * Math.pow(1000, i / 159));
let eqProbe = null;
function eqCurve(t) {
  const n = EQ_F.length, out = new Float32Array(n);
  if (!ctx || t.eq.on === false) return out;
  if (!eqProbe) eqProbe = { hp: biquad('highpass', 20, 0.7), lo: biquad('lowshelf', 100), mid: biquad('peaking', 1000, 1), hi: biquad('highshelf', 8000) };
  const P = eqProbe, e = t.eq;
  P.hp.frequency.value = e.lowcut; P.lo.gain.value = e.low; P.mid.gain.value = e.mid; P.mid.frequency.value = e.midF; P.hi.gain.value = e.high;
  const mag = new Float32Array(n), ph = new Float32Array(n);
  for (const b of [P.hp, P.lo, P.mid, P.hi]) { b.getFrequencyResponse(EQ_F, mag, ph); for (let i = 0; i < n; i++) out[i] += 20 * Math.log10(mag[i] + 1e-9); }
  return out;
}
function newTrack(inst, fx, events, name) {
  const I = INSTR[inst] || INSTR.ep, id = MT.nextId++, pre = ROLE_EQ[I.role] || 'flat';
  // эквалайзер сразу под роль звука (бас, соло, клавиши, пэд) — как «помощники сведения» в DAW
  const t = { id, name: (name || I.name).slice(0, 24), inst, fx: clone(fx), events, vol: 1, pan: 0, mute: false, solo: false,
    eq: Object.assign({ on: true }, EQ_PRESETS[pre].eq), eqPreset: pre, eqOpen: false, color: TRACK_COLORS[(id - 1) % TRACK_COLORS.length] };
  MT.tracks.push(t);
  return t;
}
function leftFx() { const f = clone(FX_DEFAULT); f.reverb.mix = 0.1; return f; }
function useProjectProg() {
  if (MT.tracks.length && MT.tempo && MT.tempo !== S.tempo) setTempo(MT.tempo);  // дорожки играют в своём темпе
  if (!MT.prog || !st.prog || progToStr(st.prog) === MT.prog) return;
  try {
    st.prog = parseProg(MT.prog, 0); S.bassKey = null; renderGrid(); markKey = ''; dirty.keys = true;
    toast('Дорожки записаны на другие аккорды — грув играет их');
  } catch (e) { MT.prog = null; }
}
function mtRecEvent(hand, on, midi, vel) {
  const r = MT.rec;
  if (!MT.active || !r || !S.playing) return;
  const b = heardBeat();
  if (b < -0.5) return;  // ещё идёт отсчёт «раз-два-три-четыре»
  if (on && !r[hand].length) { if (hand === 'R') { r.instR = SND.inst; r.fxR = clone(curFx()); } else r.instL = SND.split.inst; }
  r[hand].push([Math.round(b * 1000) / 1000, on ? 1 : 0, midi, on ? vel : 0]);
}
function mtStartPlayback(from) {
  MT.playing = true; MT.endBeat = mtEnd();
  for (const t of MT.tracks) { t.pIdx = 0; while (t.pIdx < t.events.length && t.events[t.pIdx][0] < from - 0.5) t.pIdx++; }
  startBacking(from);
}
function mtRecord() {
  startApp(); if (!ctx) return;
  if (MT.active) { stopBacking(); return; }
  if (MT.tracks.length >= MT_MAX) { toast('Уже ' + MT_MAX + ' дорожек — удали лишнюю, чтобы записать новую', 4000); return; }
  if (S.playing) stopBacking();
  if (MT.tracks.length) useProjectProg(); else MT.prog = progToStr(st.prog);
  MT.rec = { R: [], L: [], instR: SND.inst, fxR: clone(curFx()), instL: SND.split.inst };
  MT.active = true;
  mtStartPlayback(0);
  toast(MT.tracks.length ? 'Отсчёт 4 удара — записанные дорожки играют, накладывай новую партию. Стоп — «Запись» или пробел'
    : 'Отсчёт 4 удара — и играй. Стоп — ещё раз «Запись» или пробел', 4000);
}
function mtPlay() {
  startApp(); if (!ctx || !MT.tracks.length) return;
  if (S.playing) stopBacking();
  useProjectProg();
  mtStartPlayback(0);
}
function cleanEvents(evs) {  // убрать «отпускания» без нажатий, закрыть висящие ноты
  const open = new Set(), out = [];
  for (const e of evs) {
    if (e[1]) { if (open.has(e[2])) out.push([e[0], 0, e[2], 0]); open.add(e[2]); out.push(e); }
    else if (open.has(e[2])) { open.delete(e[2]); out.push(e); }
  }
  const end = out.length ? out[out.length - 1][0] : 0;
  for (const m of open) out.push([end + 0.5, 0, m, 0]);
  return out;
}
function mtFinish() {
  const r = MT.rec; MT.active = false; MT.rec = null;
  if (!r) return;
  const made = [];
  for (const hand of ['R', 'L']) {
    const evs = cleanEvents(r[hand]);
    if (!evs.some(e => e[1]) || MT.tracks.length >= MT_MAX) continue;
    made.push(hand === 'R' ? newTrack(r.instR, r.fxR, evs) : newTrack(r.instL, leftFx(), evs, 'Левая: ' + INSTR[r.instL].name));
  }
  MT.lastTake = made.map(t => t.id);
  if (made.length) {
    MT.tempo = S.tempo; saveTracks(); if (!wmIsOpen('tracks')) wmOpen('tracks');
    toast(made.length > 1 ? 'Записаны 2 дорожки: правая и левая рука'
      : 'Дорожка «' + made[0].name + '» записана. «● Запись» ещё раз — наложить следующую. Клик по нотам дорожки — редактор', 5000);
  } else toast('Ничего не записалось — сыграй хотя бы одну ноту после отсчёта');
}
function mtStopVoices() {
  const T = ctx.currentTime;
  for (const v of MT.voices.values()) v.release(T);
  MT.voices.clear(); REC.vis = [];
}
function mtSchedule(b) {
  for (const t of MT.tracks) {
    const ev = t.events, I = INSTR[t.inst] || INSTR.ep, pre = t.id + ':';
    if (t.pIdx == null) t.pIdx = ev.length;
    while (t.pIdx < ev.length && ev[t.pIdx][0] < b + 1) {
      const e = ev[t.pIdx++], at = Math.max(ctx.currentTime, beatTime(e[0])), key = pre + e[2], old = MT.voices.get(key);
      if (e[1]) {
        if (old) { old.release(at); MT.voices.delete(key); }
        if (isMono(t.inst)) for (const [k, v] of MT.voices) if (k.startsWith(pre)) { v.release(at); MT.voices.delete(k); }
        if (!trackAudible(t)) continue;
        MT.voices.set(key, I.voice(e[2], e[3], at, trackChain(t).in));
        REC.vis.push({ m: e[2], t: at, end: null });
      } else {
        if (old) { old.release(at); MT.voices.delete(key); }
        for (let i = REC.vis.length - 1; i >= 0; i--) if (REC.vis[i].m === e[2] && REC.vis[i].end === null) { REC.vis[i].end = at; break; }
      }
    }
  }
  if (!MT.active && b > MT.endBeat + 3) setTimeout(stopBacking, 0);
}

// ---------- экспорт ----------
function stamp() { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()); }
function download(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function cp1251(x) {  // названия дорожек: FL Studio на русской Windows читает их в кодировке 1251
  const out = [];
  for (const ch of String(x)) {
    const c = ch.charCodeAt(0);
    out.push(c < 128 ? c : c >= 0x410 && c <= 0x44F ? c - 0x410 + 0xC0 : c === 0x401 ? 0xA8 : c === 0x451 ? 0xB8 : 63);
  }
  return out;
}
// стандартный MIDI-файл (тип 1): первая дорожка — темп и размер 4/4, дальше по дорожке на канал
function mtMidiBytes(extra) {
  const PPQ = 480;
  const vlq = n => { const o = [n & 0x7f]; while ((n >>= 7) > 0) o.unshift((n & 0x7f) | 0x80); return o; };
  const u32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  const chunk = (id, d) => [...id].map(c => c.charCodeAt(0)).concat(u32(d.length), d);
  const meta = (type, bytes) => [0xFF, type].concat(vlq(bytes.length), bytes);
  const us = Math.round(60e6 / S.tempo);
  const t0 = [0].concat(meta(3, cp1251('Jazz Lesson')), [0], meta(0x51, [(us >> 16) & 255, (us >> 8) & 255, us & 255]),
    [0], meta(0x58, [4, 2, 24, 8]), [0], meta(0x2F, []));
  const chunks = [chunk('MTrk', t0)];
  // партии: записанные дорожки, а для ZIP ещё бас, аккорды и барабаны (барабаны — 10-й канал, как принято в MIDI)
  const parts = MT.tracks.map((t, i) => ({ name: t.name, ch: i >= 9 ? i + 1 : i, events: t.events }));
  for (const x of extra || []) {
    const ev = [];
    for (const [b, m, d, v] of x.notes) ev.push([b, 1, m, v], [b + d, 0, m, 0]);
    parts.push({ name: x.name, ch: x.ch, events: ev });
  }
  parts.forEach(t => {
    const ch = t.ch;
    const lastOn = {};
    const evs = t.events.map(e => {
      let tk = Math.max(0, Math.round(e[0] * PPQ));
      if (e[1]) lastOn[e[2]] = tk; else if (lastOn[e[2]] != null && tk <= lastOn[e[2]]) tk = lastOn[e[2]] + 1;
      return { tk, on: e[1], m: clamp(e[2], 0, 127), v: clamp(Math.round(e[3]) || 1, 1, 127) };
    }).sort((a, b) => a.tk - b.tk || a.on - b.on);
    const d = [0].concat(meta(3, cp1251(t.name)));
    let last = 0;
    for (const e of evs) { d.push(...vlq(e.tk - last), (e.on ? 0x90 : 0x80) | ch, e.m, e.on ? e.v : 64); last = e.tk; }
    d.push(0, ...meta(0x2F, []));
    chunks.push(chunk('MTrk', d));
  });
  return new Uint8Array(chunk('MThd', [0, 1, 0, chunks.length, PPQ >> 8, PPQ & 255]).concat(...chunks));
}
function wavBytes(bufs, sr) {
  const n = bufs[0].reduce((a, b) => a + b.length, 0), dv = new DataView(new ArrayBuffer(44 + n * 4));
  const w = (o, x) => { for (let i = 0; i < x.length; i++) dv.setUint8(o + i, x.charCodeAt(i)); };
  w(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true);
  dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * 4, true);
  let o = 44;
  for (let k = 0; k < bufs[0].length; k++) {
    const L = bufs[0][k], R = bufs[1][k];
    for (let i = 0; i < L.length; i++) {
      dv.setInt16(o, Math.round(clamp(L[i], -1, 1) * 32767), true); dv.setInt16(o + 2, Math.round(clamp(R[i], -1, 1) * 32767), true); o += 4;
    }
  }
  return dv.buffer;
}

// ---------- панель «Дорожки» ----------
function renderTracks() {
  updateTransportUI();
  if (wmIsOpen('editor')) edSync();
  if (!$('trList')) return;
  MT.open = wmIsOpen('tracks');
  $('btnTracks').classList.toggle('on', MT.open);
  if (!MT.open) return;
  const n = MT.tracks.length, mk = monkeyOn(), busy = MT.active || !!MT.bounce;
  $('trInfo').textContent = n ? `${n} из ${MT_MAX} · ${Math.max(1, Math.ceil(mtEnd() / 4))} тактов · темп ${S.tempo}`
    : 'пока пусто — нажми «● Запись новой дорожки», после отсчёта «раз-два-три-четыре» играй';
  $('trRec').textContent = MT.active ? '■ Стоп записи' : '● Запись новой дорожки';
  $('trRec').classList.toggle('rec-on', MT.active);
  $('trPlay').textContent = MT.playing && !MT.active ? '■ Стоп' : '▶ Слушать все';
  for (const id of ['trPlay', 'trMidi', 'trClear']) $(id).disabled = !n || busy;
  $('trUndo').classList.toggle('hidden', busy || !MT.tracks.some(t => MT.lastTake.includes(t.id)));
  $('trWav').disabled = !n || MT.active; $('trZip').disabled = !n || busy;
  $('trWav').textContent = MT.bounce ? '● Записываю… (стоп)' : '⬇ WAV (микс)';
  const rows = MT.tracks.map((t, i) => {
    const e = t.eq, m = mk && mkOf(t.inst);
    return `<div class="trk${trackAudible(t) ? '' : ' silent'}" data-i="${i}" style="--tc:${t.color}">
      <span class="tnum">${i + 1}</span><span class="tpic">${m ? mkImg(t.inst) : ''}</span>
      <input class="tname" value="${escH(t.name)}" maxlength="24" title="Название дорожки (можно переименовать)">
      <select class="tinst" title="Звук дорожки">${instOptions(t.inst)}</select>
      <button class="tsnd" title="Поставить на дорожку звук, выбранный сейчас (вместе с его эффектами)">🎹</button>
      <button class="tq${t.orig ? ' on' : ''}" title="${t.orig ? 'Выровнено по сетке. Нажми — вернуть как было сыграно' : 'Выровнять ноты по сетке восьмых (с твоим свингом)'}">⌗</button>
      <button class="tm${t.mute ? ' on' : ''}" title="Выключить дорожку (Mute)">M</button>
      <button class="ts${t.solo ? ' on' : ''}" title="Слушать только эту дорожку (Solo)">S</button>
      <label class="tvl" title="Громкость дорожки">🔊<input type="range" class="tv" min="0" max="150" value="${Math.round(t.vol * 100)}"></label>
      <label class="tvl" title="Панорама: левее или правее">Л<input type="range" class="tp" min="-100" max="100" value="${Math.round(t.pan * 100)}">П</label>
      <button class="teq${t.eqOpen ? ' on' : ''}${e.on !== false ? ' act' : ''}" title="Эквалайзер дорожки">EQ</button>
      <canvas class="tclip" height="30" title="Клик — открыть ноты дорожки в редакторе: двигать, менять, ставить ровно по сетке"></canvas>
      <button class="tdel" title="Удалить дорожку">✕</button>
    </div>` + (!t.eqOpen ? '' : `<div class="treq" data-i="${i}" style="--tc:${t.color}">
      <canvas class="eqc" width="300" height="90"></canvas>
      <div class="eqs">
        <div class="eqtop"><label class="sw" title="Включить эквалайзер"><input type="checkbox" class="eqon"${e.on !== false ? ' checked' : ''}><span></span></label>
          <span>Эквалайзер</span><select class="eqp" title="Готовые настройки">${Object.entries(EQ_PRESETS).map(([k, p]) =>
            `<option value="${k}"${k === t.eqPreset ? ' selected' : ''}>${p.name}</option>`).join('')}<option value=""${t.eqPreset ? '' : ' selected'}>— свои настройки —</option></select></div>
        ${EQ_UI().map(([k, nm, mn, mx, sp, f]) => `<label>${nm}<input type="range" data-eq="${k}" min="${mn}" max="${mx}" step="${sp}" value="${e[k]}"><span>${f(e[k])}</span></label>`).join('')}
      </div></div>`);
  });
  if (MT.active) rows.push(`<div class="trk recrow" data-rec="1"><span class="tnum">●</span><span class="tpic"></span>
    <span class="trlbl">Идёт запись: ${escH(INSTR[SND.inst].name)}${splitOn() ? ' + левая рука' : ''}</span><canvas class="tclip" height="30"></canvas></div>`);
  $('trList').innerHTML = rows.join('');
  drawClips(); drawEqs();
}
function drawClips() {
  if (!MT.open) return;
  const L = Math.max(16, Math.ceil((mtEnd() + 1) / 4) * 4, MT.active && S.playing ? Math.ceil((heardBeat() + 2) / 4) * 4 : 0);
  const now = S.playing && (MT.playing || MT.active) ? heardBeat() : null, dpr = window.devicePixelRatio || 1;
  document.querySelectorAll('#trList .trk').forEach(row => {
    const cv = row.querySelector('.tclip'); if (!cv) return;
    const rec = !!row.dataset.rec, t = rec ? null : MT.tracks[+row.dataset.i];
    const evs = rec ? (MT.rec ? MT.rec.R.concat(MT.rec.L) : []) : t ? t.events : [];
    const w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (let bar = 1; bar * 4 < L; bar += 2) g.fillRect(bar * 4 / L * w, 0, 4 / L * w, h);
    let lo = 127, hi = 0;
    for (const e of evs) if (e[1]) { lo = Math.min(lo, e[2]); hi = Math.max(hi, e[2]); }
    const span = Math.max(12, hi - lo + 1), on = new Map();
    const y = m => h - 4 - (m - lo + (span - (hi - lo)) / 2) / span * (h - 8);
    g.fillStyle = rec ? '#ff5c5c' : t.color; g.globalAlpha = rec || trackAudible(t) ? 1 : 0.35;
    const bar = (b0, b1, m) => g.fillRect(b0 / L * w, y(m) - 1.2, Math.max(1.5, (b1 - b0) / L * w), 2.6);
    for (const e of evs.slice().sort((a, b) => a[0] - b[0])) {
      if (e[1]) on.set(e[2], e[0]);
      else if (on.has(e[2])) { bar(on.get(e[2]), e[0], e[2]); on.delete(e[2]); }
    }
    if (rec && now != null) for (const [m, b0] of on) bar(b0, now, m);
    g.globalAlpha = 1;
    if (now != null && now >= 0) { g.fillStyle = MT.active ? '#ff5c5c' : '#ffffff'; g.fillRect(now / L * w, 0, 1.5, h); }
  });
}
function drawEqs() {
  document.querySelectorAll('#trList .treq').forEach(box => {
    const t = MT.tracks[+box.dataset.i], cv = box.querySelector('.eqc'); if (!t || !cv) return;
    const g = cv.getContext('2d'), w = cv.width, h = cv.height, xf = f => Math.log10(f / 20) / 3 * w, yd = d => h / 2 - d / 15 * (h / 2 - 6);
    g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; g.fillStyle = '#6a6e76'; g.font = '10px sans-serif';
    for (const [f, l] of [[100, '100'], [1000, L_('1к')], [10000, L_('10к')]]) { g.beginPath(); g.moveTo(xf(f), 0); g.lineTo(xf(f), h); g.stroke(); g.fillText(l, xf(f) + 3, h - 4); }
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    if (!ctx) { g.fillText(L_('включи звук, чтобы увидеть кривую'), 8, 14); return; }
    const db = eqCurve(t);
    g.beginPath();
    db.forEach((d, i) => { const x = i / (db.length - 1) * w, yy = clamp(yd(d), 1, h - 1); if (i) g.lineTo(x, yy); else g.moveTo(x, yy); });
    g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fillStyle = t.color + '30'; g.fill();
    g.beginPath();
    db.forEach((d, i) => { const x = i / (db.length - 1) * w, yy = clamp(yd(d), 1, h - 1); if (i) g.lineTo(x, yy); else g.moveTo(x, yy); });
    g.strokeStyle = t.color; g.lineWidth = 2; g.stroke();
  });
}
function previewTrack(t) {
  startApp(); if (!ctx) return;
  const I = INSTR[t.inst], first = t.events.find(e => e[1]), base = first ? first[2] : 60, at = ctx.currentTime + 0.03, c = trackChain(t);
  (isMono(t.inst) ? [0, 7, 12] : [0, 4, 7]).forEach((iv, i) => I.voice(base + iv, 90, at + i * 0.18, c.in).release(at + i * 0.18 + 0.3));
}
// выравнивание по сетке (квантизация): нажатия встают на ближайшую восьмую с учётом свинга,
// длина нот сохраняется; исходная игра хранится, чтобы вернуть как было
function quantize(t) {
  if (t.orig) { t.events = t.orig; delete t.orig; }
  else {
    t.orig = clone(t.events);
    const sw = S.swing, snap = b => { const k = Math.floor(b), f = b - k; let best = 0; for (const p of [sw, 1]) if (Math.abs(f - p) < Math.abs(f - best)) best = p; return k + best; };
    const on = new Map();
    t.events = cleanEvents(t.events.map(e => {
      if (e[1]) { const nb = snap(e[0]); on.set(e[2], [nb, nb - e[0]]); return [nb, 1, e[2], e[3]]; }
      const o = on.get(e[2]) || [e[0], 0];
      return [Math.max(o[0] + 0.05, e[0] + o[1]), 0, e[2], 0];
    }).sort((a, b) => a[0] - b[0] || a[1] - b[1]));
  }
  if (MT.playing && S.playing) { const hb = heardBeat() + 1; t.pIdx = 0; while (t.pIdx < t.events.length && t.events[t.pIdx][0] < hb) t.pIdx++; }
  saveTracks();
  return !!t.orig;
}
function trackOf(el) { const r = el.closest('[data-i]'); return r ? MT.tracks[+r.dataset.i] : null; }
function bindTracks() {
  if (!$('trList')) return;
  $('btnTracks').onclick = () => wmToggle('tracks');
  $('trZip').onclick = exportZip;
  $('trRec').onclick = () => { mtRecord(); renderTracks(); };
  $('trPlay').onclick = () => { if (MT.playing) stopBacking(); else mtPlay(); renderTracks(); };
  $('trMidi').onclick = exportMidi;
  $('trWav').onclick = () => exportMix('wav');
  $('trUndo').onclick = () => {  // отменить последний дубль: удалить только что записанные дорожки
    const gone = MT.tracks.filter(t => MT.lastTake.includes(t.id));
    if (!gone.length) return;
    stopBacking(); gone.forEach(dropChain);
    MT.tracks = MT.tracks.filter(t => !MT.lastTake.includes(t.id)); MT.lastTake = [];
    if (!MT.tracks.length) { MT.prog = null; MT.tempo = null; }
    saveTracks(); renderTracks(); toast('Последняя запись отменена');
  };
  $('trClear').onclick = () => {
    if (!confirm(L_('Удалить все дорожки?'))) return;
    mtClearAll();
  };
  const L = $('trList');
  L.addEventListener('click', e => {
    const clip = e.target.closest('.tclip');
    if (clip && trackOf(clip)) { edShow(trackOf(clip).id); return; }
    const b = e.target.closest('button'), t = trackOf(e.target); if (!b || !t) return;
    const has = c => b.classList.contains(c);
    if (has('tm')) t.mute = !t.mute;
    else if (has('ts')) t.solo = !t.solo;
    else if (has('teq')) t.eqOpen = !t.eqOpen;
    else if (has('tq')) toast(quantize(t) ? 'Ноты выровнены по сетке восьмых (со свингом). Ещё раз ⌗ — вернуть как было' : 'Вернул как было сыграно');
    else if (has('tsnd')) {
      if (t.name === INSTR[t.inst].name) t.name = INSTR[SND.inst].name;
      t.inst = SND.inst; t.fx = clone(curFx()); if (t.ch) applyFxTo(t.ch.fx, t.fx);
      toast('На дорожку поставлен звук «' + INSTR[t.inst].name + '» с эффектами'); previewTrack(t);
    } else if (has('tdel')) {
      if (!confirm(L_('Удалить дорожку «' + t.name + '»?'))) return;
      dropChain(t); MT.tracks.splice(MT.tracks.indexOf(t), 1); if (!MT.tracks.length) MT.prog = null;
    } else return;
    MT.tracks.forEach(applyTrack); saveTracksSoon(); renderTracks();
  });
  L.addEventListener('input', e => {
    const el = e.target, t = trackOf(el); if (!t) return;
    if (el.classList.contains('tname')) { t.name = el.value.slice(0, 24) || INSTR[t.inst].name; saveTracksSoon(); return; }
    if (el.classList.contains('tv')) t.vol = +el.value / 100;
    else if (el.classList.contains('tp')) t.pan = +el.value / 100;
    else if (el.dataset.eq) {
      const k = el.dataset.eq, box = el.closest('.treq');
      t.eq[k] = +el.value; t.eqPreset = ''; t.eq.on = true;
      el.nextElementSibling.textContent = EQ_UI().find(x => x[0] === k)[5](t.eq[k]);
      box.querySelector('.eqp').value = ''; box.querySelector('.eqon').checked = true;
      drawEqs();
    } else return;
    applyTrack(t); saveTracksSoon();
  });
  L.addEventListener('change', e => {
    const el = e.target, t = trackOf(el); if (!t) return;
    if (el.classList.contains('tinst')) {
      if (t.name === INSTR[t.inst].name) t.name = INSTR[el.value].name;
      t.inst = el.value; t.fx = instFx(t.inst); if (t.ch) applyFxTo(t.ch.fx, t.fx); previewTrack(t);
    } else if (el.classList.contains('eqp')) { if (!el.value) return; t.eqPreset = el.value; t.eq = Object.assign({ on: true }, EQ_PRESETS[el.value].eq); }
    else if (el.classList.contains('eqon')) t.eq.on = el.checked;
    else return;
    applyTrack(t); saveTracks(); renderTracks();
  });
}

// =====================================================================
// ТВОЯ ИГРА: синтезатор + анализ
// =====================================================================
const U = { voices: new Map(), held: new Set(), sustain: false, sustained: new Set() };
const dirty = { keys: true, goals: true, stats: true };

const US = { voices: new Map(), held: new Set(), sustained: new Set(), lastMono: null };
function splitNoteOn(midi, vel) {
  const I = INSTR[SND.split.inst], m = midi + 12 * SND.split.oct;
  let glideFrom = null;
  if (isMono(SND.split.inst)) {
    if (US.held.size) monoHint(SND.split.inst);
    if (US.voices.size) glideFrom = US.lastMono;
    for (const k of [...US.voices.keys()]) splitRelease(k);
    US.lastMono = m;
  } else if (US.voices.has(midi)) splitRelease(midi);
  US.voices.set(midi, liveVoice(I, m, vel, bus.split, { glideFrom }));
  mtRecEvent('L', 1, m, vel);
  US.held.add(midi); US.sustained.delete(midi);
  dirty.keys = true;
}
function splitRelease(midi) {
  const v = US.voices.get(midi); if (!v) return;
  v.release(relTime(v)); US.voices.delete(midi);
  mtRecEvent('L', 0, midi + 12 * SND.split.oct);
}
function splitNoteOff(midi) {
  US.held.delete(midi);
  const I = INSTR[SND.split.inst];
  if (isMono(SND.split.inst) && midi + 12 * SND.split.oct === US.lastMono && US.held.size) { // легато, как у правой руки
    const back = [...US.held].pop(), m = back + 12 * SND.split.oct;
    splitRelease(midi);
    US.voices.set(back, liveVoice(I, m, 90, bus.split, { glideFrom: US.lastMono }));
    mtRecEvent('L', 1, m, 90);
    US.lastMono = m; return;
  }
  if (U.sustain) US.sustained.add(midi); else splitRelease(midi);
  dirty.keys = true;
}
function noteOn(midi, vel) {
  if (!ctx) startApp();
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume();
  if (splitOn() && midi < SND.split.point) { splitNoteOn(midi, vel); return; }
  const I = INSTR[SND.inst];
  let glideFrom = null;
  if (isMono(SND.inst)) { // одноголосный инструмент: новая нота заменяет старую (с глайдом)
    if (U.held.size) monoHint(SND.inst);
    if (U.voices.size) glideFrom = U.lastMono;
    for (const m of [...U.voices.keys()]) releaseVoice(m);
    U.lastMono = midi;
  } else if (U.voices.has(midi)) releaseVoice(midi);
  U.voices.set(midi, liveVoice(I, midi, vel, bus.user, { glideFrom }));
  U.held.add(midi); U.sustained.delete(midi);
  mtRecEvent('R', 1, midi, vel);
  analyzeOn(midi, vel);
  dirty.keys = true;
}
function noteOff(midi) {
  if (US.held.has(midi)) { splitNoteOff(midi); return; }
  if (!U.held.has(midi)) return;
  U.held.delete(midi);
  analyzeOff(midi);
  const I = INSTR[SND.inst];
  if (isMono(SND.inst) && midi === U.lastMono && U.held.size) { // легато: вернуться к ещё зажатой ноте
    const back = [...U.held].pop();
    releaseVoice(midi);
    U.voices.set(back, liveVoice(I, back, 90, bus.user, { glideFrom: midi }));
    mtRecEvent('R', 1, back, 90);
    U.lastMono = back; dirty.keys = true; return;
  }
  if (U.sustain) U.sustained.add(midi); else releaseVoice(midi);
  dirty.keys = true;
}
// подсказка один раз на звук: зажал вторую клавишу, а звук одноголосный
const monoHinted = new Set();
function monoHint(k) {
  if (monoHinted.has(k)) return;
  monoHinted.add(k);
  toast(`«${INSTR[k].name}» играет одну ноту за раз. Аккорды — переключатель «Играть аккордами» в окне «Звук»`, 6000);
}
function releaseVoice(midi) {
  const v = U.voices.get(midi);
  if (!v) return;
  v.release(relTime(v));
  U.voices.delete(midi);
  mtRecEvent('R', 0, midi);
}
function setSustain(on) {
  U.sustain = on;
  if (!on) {
    for (const m of U.sustained) if (!U.held.has(m)) releaseVoice(m);
    U.sustained.clear();
    for (const m of US.sustained) if (!US.held.has(m)) splitRelease(m);
    US.sustained.clear();
  }
}

let A;
function resetA() {
  A = {
    notes: [], total: 0, approaches: 0, targets: 0, tKeys: new Set(), onBeat: 0, swungOff: 0, devs: [],
    phrases: 0, phraseNotes: 0, lastOff: 0, chorusNotes: {}, chorusesDone: 0, chorusCounted: new Set(),
    chordsOK: 0, cKeys: new Set(), pcs: new Set(), cOct: new Set(), cr: 0, crTotal: 0, lastNote: null,
    keyCls: new Map(), open: new Map(),
  };
  dirty.goals = dirty.stats = dirty.keys = true;
}

function analyzeOn(midi) {
  const now = ctx.currentTime, th = now - lat();
  let beat = S.playing ? (th - S.startTime) / bd() : null;
  const valid = beat !== null && beat >= S.countFrom - 0.25;
  if (!valid) beat = null;
  const chord = valid ? posAtBeat(beat + 0.15).chord : staticChord();
  const pc = midi % 12;
  let cls;
  if (chord.tones.includes(pc)) cls = 'chord';
  else if (chord.scale.includes(pc) || chord.ext.includes(pc) || lessonScalePcs().includes(pc)) cls = 'scale';
  else cls = 'outside';

  const note = { midi, t: th, end: null, cls };
  // хроматический подход: неаккордовая нота на полутон → звук аккорда
  const prev = A.lastNote;
  if (prev && cls === 'chord' && prev.cls !== 'chord' && prev.cls !== 'approach' && Math.abs(prev.midi - midi) === 1 &&
      th - prev.t < Math.max(0.9, 1.25 * bd())) {
    A.approaches++;
    if (prev.cls === 'outside') { prev.cls = 'approach'; if (A.keyCls.has(prev.midi)) A.keyCls.set(prev.midi, 'approach'); }
    flash('Подход ' + nameOf(prev.midi % 12) + ' → ' + nameOf(pc));
  }
  A.notes.push(note);
  if (A.notes.length > 600) A.notes.splice(0, 100);
  A.lastNote = note;
  A.total++;
  A.open.set(midi, note);
  A.keyCls.set(midi, cls);
  A.pcs.add(pc);
  if (pc === 0) A.cOct.add(Math.floor(midi / 12));
  A.phraseNotes++;

  if (valid) {
    const d = bd();
    const nearest = Math.round(beat), dev = (beat - nearest) * d;
    if (Math.abs(dev) <= 0.06) A.onBeat++;
    else {
      const frac = beat - Math.floor(beat);
      if (Math.abs(frac - S.swing) * d <= 0.06) A.swungOff++;
    }
    if (Math.abs(dev) <= 0.15) { A.devs.push(dev); if (A.devs.length > 24) A.devs.shift(); }
    // попадание в направляющий тон на смене аккорда
    const p2 = posAtBeat(beat + 0.33), dd = beat - p2.absSegStart;
    if (dd >= -0.33 && dd <= 0.33 && p2.chord.guide.includes(pc) && !A.tKeys.has(p2.absSegStart)) {
      A.tKeys.add(p2.absSegStart); A.targets++;
      flash('✓ ' + degOf(p2.chord, pc) + ' у ' + p2.chord.label);
    }
    if (beat >= 0) { const c = Math.floor(beat / st.prog.len); A.chorusNotes[c] = (A.chorusNotes[c] || 0) + 1; }
    if (CR.on) crNote(midi, beat);
  }
  clearTimeout(A.chordTimer);
  A.chordTimer = setTimeout(evalChord, 70);
  dirty.goals = dirty.stats = true;
}
function analyzeOff(midi) {
  const n = A.open.get(midi);
  if (n) { n.end = ctx.currentTime - lat(); A.open.delete(midi); }
  if (U.held.size === 0) A.lastOff = ctx.currentTime - lat();
  if (U.held.size === 1) { $('heldChord').textContent = '—'; $('heldChord').style.color = ''; }
}
function evalChord() {
  const held = [...U.held];
  if (held.length < 2) return;
  const name = detectChord(held);
  const pcs = new Set(held.map(m => m % 12));
  const beat = heardBeat();
  const valid = beat !== null && beat >= S.countFrom - 0.25;
  const pos = valid ? posAtBeat(beat + 0.3) : null;
  const ch = pos ? pos.chord : staticChord();
  const [g3, g7] = ch.guide, has = x => pcs.has(x);
  const allowed = new Set([...ch.tones, ...ch.ext, ...ch.scale]);
  const clean = [...pcs].every(p => allowed.has(p));
  const ok = clean && ((has(g3) && has(g7)) || (has(ch.root) && (has(g3) || has(g7))));
  const el = $('heldChord');
  el.textContent = (name || held.map(m => nameOf(m % 12)).join(' ')) + (ok ? '  ✓ ' + ch.label : '');
  el.style.color = ok ? 'var(--c-chord)' : '';
  if (ok && pos && !A.cKeys.has(pos.absSegStart)) { A.cKeys.add(pos.absSegStart); A.chordsOK++; dirty.goals = true; }
}
function checkPhrases(th) {
  if (A.phraseNotes === 0 || U.held.size > 0) return;
  const gap = S.playing ? 1.25 * bd() : 0.9;
  if (th - A.lastOff >= gap) {
    if (A.phraseNotes >= 3) { A.phrases++; dirty.goals = true; }
    A.phraseNotes = 0;
  }
}
function checkChoruses(hb) {
  if (hb === null) return;
  const c = Math.floor(hb / st.prog.len);
  for (const k of Object.keys(A.chorusNotes)) {
    const ki = +k;
    if (ki < c && !A.chorusCounted.has(ki)) {
      A.chorusCounted.add(ki);
      if (A.chorusNotes[k] >= 6) { A.chorusesDone++; dirty.goals = true; flash('Квадрат сыгран: ' + A.chorusesDone); }
    }
  }
}
function windowStats(n) {
  const w = A.notes.slice(-n);
  const c = { chord: 0, scale: 0, approach: 0, outside: 0 };
  for (const x of w) c[x.cls]++;
  const len = w.length || 1;
  return { len: w.length, c, harmony: (w.length - c.outside) / len, chordTones: c.chord / len };
}

// =====================================================================
// ВВОД: MIDI, компьютерная клавиатура, мышь
// =====================================================================
// любая клавиатура: все каналы, горячее подключение, «занятый» порт, служебные сообщения не мешают
let midiAccess = null;
const MIDI = { names: [], busy: [], warned: '' };
function setMidiStatus(txt, cls) { const el = $('midiStatus'); el.textContent = txt; el.className = 'pill ' + cls; el.title = txt; }
async function initMIDI() {
  if (!navigator.requestMIDIAccess) { setMidiStatus('MIDI не поддерживается — открой в Chrome/Edge', 'off'); return; }
  try { midiAccess = await navigator.requestMIDIAccess({ sysex: false }); }
  catch (e) { setMidiStatus('MIDI: доступ запрещён', 'off'); return; }
  midiAccess.onstatechange = onMidiState;
  refreshInputs();
}
let midiStateT = 0;
function onMidiState(e) {
  const p = e && e.port;
  if (p && p.type === 'input') {
    if (p.state === 'disconnected' && MIDI.names.includes(p.name)) {
      midiPanic();
      toast('Клавиатура отключена: ' + (p.name || 'MIDI') + '. Вставь снова — подхватится сама', 4000);
    } else if (p.state === 'connected' && !MIDI.names.includes(p.name)) toast('Подключена клавиатура: ' + (p.name || 'MIDI'));
  }
  clearTimeout(midiStateT); midiStateT = setTimeout(refreshInputs, 150);  // при подключении событий приходит несколько подряд
}
function refreshInputs() {
  if (!midiAccess) return;
  const sel = $('midiInput'), want = st.progress.midiIn || sel.value || 'all';
  const inputs = [...midiAccess.inputs.values()].filter(i => i.state !== 'disconnected');
  const nm = i => String(i.name || 'MIDI').replace(/[<>"&]/g, '');
  sel.innerHTML = '<option value="all">Все входы</option>' + [...new Set(inputs.map(nm))].map(n => `<option value="${n}">${n}</option>`).join('');
  sel.value = [...sel.options].some(o => o.value === want) ? want : 'all';
  MIDI.names = inputs.map(i => i.name);
  MIDI.busy = [];
  const jobs = inputs.map(i => {
    i.onmidimessage = onMidi;
    const op = i.open ? i.open() : Promise.resolve();
    return op.then(() => { if (i.connection && i.connection !== 'open') MIDI.busy.push(i.name); })
      .catch(() => { MIDI.busy.push(i.name); });
  });
  updateMidiPill();
  Promise.all(jobs).then(updateMidiPill);
}
function updateMidiPill() {
  const ok = MIDI.names.filter(n => !MIDI.busy.includes(n));
  if (MIDI.busy.length) {
    const b = MIDI.busy.join(', ');
    setMidiStatus('MIDI: «' + b + '» занята другой программой', 'warn');
    if (MIDI.warned !== b) { MIDI.warned = b; toast('Клавиатура «' + b + '» занята другой программой (например FL Studio). Закрой её или выключи там этот вход и нажми ⟳', 7000); }
  } else if (ok.length) setMidiStatus('MIDI: ' + ok.join(', '), 'ok');
  else setMidiStatus('MIDI: клавиатура не найдена — подключи по USB, она подхватится сама', 'off');
}
function midiPanic() {  // снять все ноты (клавиатуру выдернули, нажали ⟳, пришло «All notes off»)
  for (const m of [...U.held, ...US.held]) noteOff(m);
  setSustain(false);
  if (ctx) { for (const m of [...U.voices.keys()]) releaseVoice(m); for (const m of [...US.voices.keys()]) splitRelease(m); }
  U.held.clear(); US.held.clear(); midiMap.clear();
  setBend(8192); setModWheel(0);
  dirty.keys = true;
}
let flashT = 0;
const midiMap = new Map(); // клавиша → нота с учётом сдвига октавы
// Время, когда клавиатура на самом деле прислала сообщение (MIDIMessageEvent.timeStamp, шкала performance.now()).
// Если окно было занято (перерисовка, переключение звука), «нажал» и «отпустил» короткой ноты приходят пачкой —
// без этой метки нота длилась бы миллисекунды и не звучала. С меткой она звучит столько, сколько клавишу держали.
let midiStamp = null;
const stampNow = () => (midiStamp != null ? midiStamp : performance.now());
// когда отпускать голос: момент текущего события, отсчитанный от начала ноты по меткам клавиатуры
// Звуковой поток считает на ~10 мс впереди ctx.currentTime. Если начать ноту ровно «сейчас», её огибающая
// оказывается в прошлом, и Chrome иногда строит её неправильно: нота нарастает с нуля секундами и почти не слышна.
// Поэтому живые ноты ставятся чуть впереди — на задержку обработки звука (baseLatency, обычно 10 мс).
const liveLead = () => clamp(ctx.baseLatency || 0.01, 0.005, 0.02);
function relTime(v) {
  const now = ctx.currentTime + liveLead();
  if (!v || v.st == null) return now;
  const at = v.t0 + Math.max(0.03, (stampNow() - v.st) / 1000);
  return Math.min(Math.max(now, at), now + 1);
}
function onMidi(e) {
  const ts = e && e.timeStamp;
  midiStamp = Number.isFinite(ts) && ts > 0 && Math.abs(performance.now() - ts) < 3000 ? ts : null;
  try { onMidiMsg(e); } finally { midiStamp = null; }
}
function onMidiMsg(e) {
  const d = e.data;
  if (!d || !d.length || d[0] >= 0xF0) return;  // часы, «я на связи» и прочее служебное — не ноты
  const sel = $('midiInput').value;
  if (sel !== 'all' && e.target && e.target.name != null && String(e.target.name).replace(/[<>"&]/g, '') !== sel) return;
  const cmd = d[0] & 0xf0, d1 = d[1] || 0, d2 = d[2] || 0;
  if (cmd === 0x90 && d2 > 0) { const nn = d1 + SND.oct * 12; if (nn >= 0 && nn <= 127) { midiMap.set(d1, nn); noteOn(nn, mapVel(d2)); } }
  else if (cmd === 0x80 || cmd === 0x90) { const m = midiMap.has(d1) ? midiMap.get(d1) : d1 + SND.oct * 12; midiMap.delete(d1); noteOff(m); }
  else if (cmd === 0xB0) onCC(d1, d2);
  else if (cmd === 0xE0) setBend((d2 << 7) | d1);
  else if (cmd === 0xC0) programChange(d1);
  else return;  // послекасание и прочее — без вспышки
  const pill = $('midiStatus'); pill.classList.add('flash'); clearTimeout(flashT);
  flashT = setTimeout(() => pill.classList.remove('flash'), 120);
}
function onCC(cc, v) {
  if (cc === 64) { setSustain(v >= 64); return; }
  if (cc === 120 || cc === 123) { midiPanic(); return; }
  if (knobCC(cc, v)) return;
  if (cc === 1) setModWheel(v);
}
function programChange(n) {  // кнопки «Program +/−» на клавиатуре листают звуки текущей вкладки
  const tab = (INSTR[SND.inst] || {}).cat || 'jazz', list = Object.keys(INSTR).filter(k => INSTR[k].cat === tab);
  const k = list[n % list.length];
  if (k && k !== SND.inst) { selectInst(k); flash('Звук: ' + INSTR[k].name); }
}

// ---------- колёса высоты и модуляции ----------
function initPitchMod() {
  PM.sum = gainNode(1);
  PM.bend = ctx.createConstantSource(); PM.bend.offset.value = 0; PM.bend.start(); PM.bend.connect(PM.sum);
  const l = lfo(5.6); PM.lfoG = gainNode(0); l.connect(PM.lfoG); PM.lfoG.connect(PM.sum);
}
function setBend(v14) { if (ctx && PM.bend) PM.bend.offset.setTargetAtTime((v14 - 8192) / 8192 * PM.range * 100, ctx.currentTime, 0.006); }
function setModWheel(v) { if (ctx && PM.lfoG) PM.lfoG.gain.setTargetAtTime(v / 127 * 45, ctx.currentTime, 0.03); }
// нота, которую ты играешь сейчас: подключаем к ней колёса, после отпускания — отключаем
function liveVoice(I, midi, vel, dest, o) {
  const ps = PM.collect = [];
  let v;
  const t = ctx.currentTime + liveLead();
  try { v = I.voice(midi, vel, t, dest, o); } finally { PM.collect = null; }
  v.t0 = t; v.st = stampNow();
  if (!PM.sum || !ps.length) return v;
  ps.forEach(p => PM.sum.connect(p));
  const rel = v.release.bind(v);
  let done = false;
  v.release = t2 => {
    rel(t2);
    if (done) return; done = true;
    setTimeout(() => ps.forEach(p => { try { PM.sum.disconnect(p); } catch (e) { /* уже отключено */ } }), Math.max(0, t2 - ctx.currentTime) * 1000 + 4000);
  };
  return v;
}

// =====================================================================
// КРУТИЛКИ НА MIDI-КЛАВИАТУРЕ → 8 главных эффектов
// Как Multilink в FL Studio (крутишь ручки по очереди — они назначаются по порядку) и как NKS у
// Native Instruments (8 ручек сразу на главных параметрах). Без настройки: известные раскладки
// (Akai MPK mini, Novation Launchkey, Arturia MiniLab…) и стандартные номера GM подключаются сами.
// =====================================================================
const KNOBS = [
  { name: 'Реверб', get: F => F.reverb.on ? F.reverb.mix / 0.8 : 0, set: (F, x) => { F.reverb.on = x > 0.01; F.reverb.mix = x * 0.8; } },
  { name: 'Эхо', get: F => F.delay.on ? F.delay.mix / 0.7 : 0, set: (F, x) => { F.delay.on = x > 0.01; F.delay.mix = x * 0.7; } },
  { name: 'Хорус', get: F => F.chorus.on ? F.chorus.mix : 0, set: (F, x) => { F.chorus.on = x > 0.01; F.chorus.mix = x; } },
  { name: 'Фильтр', get: F => F.filter.on ? clamp((F.filter.cutoff - 0.2) / 0.8, 0, 1) : 1,
    set: (F, x) => { const on = x < 0.98; if (on && !F.filter.on) { F.filter.type = 'lp'; F.filter.depth = 0; } F.filter.on = on; F.filter.cutoff = 0.2 + 0.8 * x; } },
  { name: 'Перегруз', get: F => F.drive.on ? F.drive.amount : 0, set: (F, x) => { F.drive.on = x > 0.02; F.drive.amount = x; } },
  { name: '8-бит', get: F => F.crush.on ? (16 - F.crush.bits) / 13 : 0, set: (F, x) => { F.crush.on = x > 0.02; F.crush.bits = Math.round(16 - 13 * x); F.crush.mix = 1; } },
  { name: 'Фейзер', get: F => F.phaser.on ? F.phaser.mix : 0, set: (F, x) => { F.phaser.on = x > 0.02; F.phaser.mix = x; } },
  { name: 'Громкость', get: () => +$('volUser').value / 150,
    set: (F, x) => { $('volUser').value = Math.round(x * 150); st.progress.vols.volUser = +$('volUser').value; applyVolumes(); } },
];
// раскладки ручек популярных клавиатур (по умолчанию с завода): номер ручки → номер эффекта
const KNOB_BANKS = [[70, 71, 72, 73, 74, 75, 76, 77], [21, 22, 23, 24, 25, 26, 27, 28], [74, 71, 76, 77, 93, 18, 19, 16],
  [14, 15, 16, 17, 18, 19, 20, 21], [102, 103, 104, 105, 106, 107, 108, 109]];
const KNOB_GM = { 91: 0, 93: 2, 74: 3, 7: 7 };  // стандарт GM: 91 — реверб, 93 — хорус, 74 — яркость, 7 — громкость
// эти номера — педали, колесо модуляции и служебные: их ручками не считаем
const KNOB_SKIP = new Set([0, 1, 2, 4, 6, 32, 38, 64, 65, 66, 67, 68, 69, 84, 96, 97, 98, 99, 100, 101, 120, 121, 122, 123, 124, 125, 126, 127]);
const KN = { learn: -1, seq: false, got: new Set(), uiT: 0 };
function knobCfg() {
  const k = st.progress.knobs || (st.progress.knobs = { map: {}, auto: true });
  if (!k.map) k.map = {};
  if (!Array.isArray(k.off)) k.off = [];   // ручки, отключённые крестиком: сами больше не подключаются
  return k;
}
const knobsOn = K => K.on !== false;
const knobFree = (K, i) => !Object.values(K.map).includes(i);
function knobCC(cc, v) {
  const K = knobCfg();
  if (!knobsOn(K)) return false;   // крутилки отключены: ручки клавиатуры не трогают эффекты
  if (KN.learn >= 0 && !KNOB_SKIP.has(cc)) {
    if (!KN.got.has(cc)) {  // новая ручка → в текущий эффект (в режиме «по очереди» — дальше по списку)
      for (const c of Object.keys(K.map)) if (K.map[c] === KN.learn || +c === cc) delete K.map[c];
      K.map[cc] = KN.learn; KN.got.add(cc); K.off = K.off.filter(c => c !== cc);
      const nm = KNOBS[KN.learn].name;
      if (KN.seq && KN.learn < KNOBS.length - 1) {
        KN.learn++;
        toast(`Ручка CC ${cc} → «${nm}». Теперь покрути следующую — она станет «${KNOBS[KN.learn].name}»`, 6000);
      } else { KN.learn = -1; KN.seq = false; toast(`Ручка CC ${cc} → «${nm}». Готово!`); }
      save(); renderKnobs();
    }
  } else if (K.map[cc] == null) {
    if (K.auto === false || KNOB_SKIP.has(cc) || K.off.includes(cc)) return false;
    let i = KNOB_GM[cc];
    if (i == null) { const bank = KNOB_BANKS.find(b => b.includes(cc)); if (bank) i = bank.indexOf(cc); }
    if (i == null || !knobFree(K, i)) i = KNOBS.findIndex((_, j) => knobFree(K, j));
    if (i < 0) return false;
    K.map[cc] = i; save();
    toast(`Новая ручка (CC ${cc}) подключена к эффекту «${KNOBS[i].name}». Поменять: «Звук» → «Крутилки»`, 4000);
    renderKnobs();
  }
  applyKnob(K.map[cc], v);
  return true;
}
function applyKnob(i, v) {
  const k = KNOBS[i]; if (!k) return;
  const x = clamp(v / 127, 0, 1);
  k.set(curFx(), x);
  if (i !== 7) applyFx();
  flash(`🎛 ${k.name}: ${Math.round(x * 100)}%`);
  if (!KN.uiT) KN.uiT = setTimeout(() => { KN.uiT = 0; renderKnobs(); renderSound(true); saveSoon(); }, 120);
}
function renderKnobs() {
  const box = $('knobRows'); if (!box) return;
  const K = knobCfg(), F = curFx(), by = {};
  for (const [c, i] of Object.entries(K.map)) (by[i] = by[i] || []).push('CC ' + c);
  const on = knobsOn(K);
  box.classList.toggle('knoff', !on);
  box.innerHTML = KNOBS.map((k, i) => `<div class="knrow${KN.learn === i ? ' learning' : ''}"><b>${i + 1}</b><span class="kn">${k.name}</span>` +
    `<i class="kbar"><i style="width:${Math.round(clamp(k.get(F), 0, 1) * 100)}%"></i></i>` +
    `<span class="kcc" title="Номер ручки (CC)">${by[i] ? by[i].join(', ') : '—'}</span>` +
    `<button class="mini" data-kl="${i}" title="Нажми и покрути ручку — она будет управлять «${k.name}»">${KN.learn === i && !KN.seq ? 'жду…' : 'учить'}</button>` +
    (by[i] ? `<button class="mini kx" data-kx="${i}" title="Отключить ручку от «${k.name}»">✕</button>` : '<span></span>') + '</div>').join('');
  $('knLearn').textContent = on ? '🎛 Отключить крутилки' : '🎛 Подключить крутилки';
  $('knLearn').classList.toggle('on', on);
  $('knLearn').title = on ? 'Ручки на клавиатуре управляют эффектами. Нажми, чтобы отключить их все'
    : 'Нажми и покрути по очереди ручки на клавиатуре: первая станет «Реверб», вторая — «Эхо»…';
  const s = $('knStatus');
  if (s) {
    s.hidden = KN.learn < 0;
    s.innerHTML = KN.learn < 0 ? '' : (KN.seq ? `Крути ручку №${KN.learn + 1} → «${KNOBS[KN.learn].name}»` : `Жду ручку для «${KNOBS[KN.learn].name}»…`) +
      ' <button class="mini" data-kstop="1">готово</button>';
  }
  $('knAuto').checked = K.auto !== false;
}
function bindKnobs() {
  if (!$('knobBox')) return;
  const go = (i, seq) => { KN.learn = i; KN.seq = seq; KN.got = new Set(); renderKnobs(); };
  $('knLearn').onclick = () => {
    const K = knobCfg();
    if (knobsOn(K)) {   // горит «Отключить крутилки» → ручки клавиатуры больше не трогают эффекты
      K.on = false; save(); go(-1, false);
      toast('Крутилки отключены: ручки на клавиатуре больше не меняют эффекты. Включить — «Подключить крутилки»', 5000);
      return;
    }
    K.on = true; save();
    startApp(); go(0, true);
    if (!MIDI.names.length) { toast('MIDI-клавиатура не найдена. Подключи её по USB — и крути ручки, программа ждёт', 6000); return; }
    toast('Покрути по очереди ручки на клавиатуре: первая станет «Реверб», вторая — «Эхо», третья — «Хорус»… Хватит — нажми кнопку ещё раз', 7000);
  };
  $('knobRows').onclick = e => {
    const x = e.target.closest('[data-kx]');
    if (x) {   // крестик: отключить ручку (или ручки) от этого эффекта
      const K = knobCfg(), i = +x.dataset.kx, ccs = Object.keys(K.map).filter(c => K.map[c] === i).map(Number);
      for (const c of ccs) { delete K.map[c]; if (!K.off.includes(c)) K.off.push(c); }
      if (KN.learn === i && !KN.seq) KN.learn = -1;
      save(); renderKnobs();
      toast(`Ручка ${ccs.map(c => 'CC ' + c).join(', ')} отключена от «${KNOBS[i].name}». Подключить снова — «учить»`, 5000);
      return;
    }
    const b = e.target.closest('[data-kl]'); if (!b) return;
    const i = +b.dataset.kl;
    if (!knobsOn(knobCfg())) { knobCfg().on = true; save(); }
    if (KN.learn === i && !KN.seq) go(-1, false); else { startApp(); go(i, false); toast(`Покрути ручку, которая будет управлять «${KNOBS[i].name}»`); }
  };
  $('knAuto').onchange = () => { knobCfg().auto = $('knAuto').checked; save(); };
  $('knClear').onclick = () => { const K = knobCfg(); K.map = {}; K.off = []; go(-1, false); save(); toast('Назначения ручек сброшены'); };
  if ($('knStatus')) $('knStatus').onclick = e => { if (e.target.closest('[data-kstop]')) go(-1, false); };
  renderKnobs();
}

const KEYMAP = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17 };
const kbDown = new Map();
function isTyping(e) { const t = e.target; return t && (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA'); }
window.addEventListener('keydown', e => {
  if (e.code === 'Escape' && MB.open) { menuClose(); return; }
  if (edKeys(e)) return;
  if (e.code === 'Escape') { if (WM.top && WM.top !== 'editor' && !SYNTH) wmOpen(WM.top, false); return; }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'KeyS' || e.code === 'KeyO')) { e.preventDefault(); if (e.code === 'KeyS') fileSave(); else fileOpen(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e)) return;
  if (!ctx) { startApp(); }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) togglePlay(); return; }
  if (e.repeat) { if (KEYMAP[e.code] != null) e.preventDefault(); return; }
  if (e.code === 'KeyZ') { st.kbOct = clamp(st.kbOct - 1, 1, 7); updateKbOct(); return; }
  if (e.code === 'KeyX') { st.kbOct = clamp(st.kbOct + 1, 1, 7); updateKbOct(); return; }
  const k = KEYMAP[e.code];
  if (k == null) return;
  e.preventDefault();
  const m = 12 * (st.kbOct + 1) + k;
  kbDown.set(e.code, m);
  noteOn(m, 90);
});
window.addEventListener('keyup', e => {
  const m = kbDown.get(e.code);
  if (m == null) return;
  kbDown.delete(e.code);
  noteOff(m);
});
window.addEventListener('blur', () => { for (const m of kbDown.values()) noteOff(m); kbDown.clear(); });
function updateKbOct() { $('kbOct').textContent = ' · Клавиши A–K: октава C' + st.kbOct + ' (Z/X — сменить)'; }

// =====================================================================
// КЛАВИАТУРА НА ЭКРАНЕ
// =====================================================================
const LO = 36, HI = 96;
const isWhite = m => [0, 2, 4, 5, 7, 9, 11].includes(m % 12);
const keyEls = {};
function buildPiano() {
  const el = $('piano');
  el.innerHTML = '';
  let whites = 0;
  for (let m = LO; m <= HI; m++) if (isWhite(m)) whites++;
  const ww = 100 / whites;
  let wi = 0;
  for (let m = LO; m <= HI; m++) {
    const k = document.createElement('div');
    const w = isWhite(m);
    k.className = 'key ' + (w ? 'w' : 'b');
    if (w) { k.style.left = (wi * ww) + '%'; k.style.width = ww + '%'; wi++; }
    else { k.style.left = (wi * ww - ww * 0.31) + '%'; k.style.width = (ww * 0.62) + '%'; }
    k.dataset.m = m;
    k.innerHTML = '<span class="mk"></span><span class="lab"></span>';
    el.appendChild(k);
    keyEls[m] = k;
  }
  updateKeyLabels();
  // мышь / тач
  const ptr = new Map();
  const keyAt = (x, y) => { const t = document.elementFromPoint(x, y); return t && t.closest && t.closest('.key'); };
  el.addEventListener('pointerdown', e => {
    const k = keyAt(e.clientX, e.clientY); if (!k) return;
    el.setPointerCapture(e.pointerId);
    const m = +k.dataset.m; ptr.set(e.pointerId, m); noteOn(m, 85);
  });
  el.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY); if (!k) return;
    const m = +k.dataset.m, old = ptr.get(e.pointerId);
    if (m !== old) { noteOff(old); ptr.set(e.pointerId, m); noteOn(m, 85); }
  });
  const up = e => { if (ptr.has(e.pointerId)) { noteOff(ptr.get(e.pointerId)); ptr.delete(e.pointerId); } };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
function updateKeyLabels() {
  for (let m = LO; m <= HI; m++) {
    const lab = keyEls[m].querySelector('.lab');
    if (!isWhite(m)) { lab.textContent = ''; continue; }
    const pc = m % 12;
    lab.textContent = nameOf(pc) + (pc === 0 ? (Math.floor(m / 12) - 1) : '');
  }
}
let markKey = '';
function markerChord() {
  const hb = S.playing ? heardBeat() : null;
  return hb !== null && hb >= S.countFrom - 0.1 ? posAtBeat(hb + 0.05).chord : staticChord();
}
function renderKeys() {
  const ch = markerChord();
  const scalePcs = st.show.scale ? (st.scaleSpec ? lessonScalePcs() : ch.scale) : [];
  const now = ctx ? ctx.currentTime : 0;
  const callOn = new Set(CR.vis.filter(v => v.t <= now && now < v.end).map(v => v.m));
  const playOn = new Set(REC.vis.filter(v => v.t <= now && (v.end === null || now < v.end)).map(v => v.m));
  const key = ch.label + '|' + scalePcs.join(',') + '|' + st.show.chord + st.show.guide + '|' + [...callOn].join(',') + '|' + [...playOn].join(',');
  if (key === markKey && !dirty.keys) return;
  markKey = key; dirty.keys = false;
  for (let m = LO; m <= HI; m++) {
    const k = keyEls[m], pc = m % 12;
    const isChord = st.show.chord && ch.tones.includes(pc);
    const isGuide = st.show.guide && ch.guide.includes(pc);
    const isScale = scalePcs.includes(pc);
    const left = US.voices.has(m) || US.held.has(m);
    const down = U.voices.has(m) || U.held.has(m) || left;
    const cls = left ? 'split' : down ? (A.keyCls.get(m) || '') : '';
    const want = 'key ' + (isWhite(m) ? 'w' : 'b') +
      (isChord || isGuide ? ' m-chord' : isScale ? ' m-scale' : '') + (isGuide ? ' m-guide' : '') +
      (down ? ' down cls-' + cls : '') + (callOn.has(m) ? ' call' : '') + (playOn.has(m) ? ' play' : '') +
      (splitOn() && m < SND.split.point ? ' lh' : '');
    if (k.className !== want) k.className = want;
    const mk = k.firstChild, txt = (isChord || isGuide) ? (degOf(ch, pc) || '') : '';
    if (mk.textContent !== txt) mk.textContent = txt;
  }
}

// =====================================================================
// ПИАНО-РОЛЛ
// =====================================================================
const roll = { cv: null, g: null, w: 0, h: 0, dpr: 1 };
function sizeRoll() {
  const cv = $('roll');
  roll.dpr = window.devicePixelRatio || 1;
  roll.w = cv.clientWidth; roll.h = 110;
  cv.width = roll.w * roll.dpr; cv.height = roll.h * roll.dpr;
  roll.cv = cv; roll.g = cv.getContext('2d');
}
const CLS_COL = { chord: '#3ddc84', scale: '#4aa3ff', approach: '#b07cff', outside: '#ff5c5c' };
function drawRoll(th) {
  const g = roll.g, W = roll.w, H = roll.h;
  if (!g || !W) return;
  g.setTransform(roll.dpr, 0, 0, roll.dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const pps = 110, nowX = W * 0.72;
  const tx = t => nowX + (t - th) * pps;
  const t0 = th - nowX / pps, t1 = th + (W - nowX) / pps;
  // диапазон высот
  let lo = 55, hi = 79;
  for (const n of A.notes) if (n.t > t0 - 1) { lo = Math.min(lo, n.midi - 2); hi = Math.max(hi, n.midi + 2); }
  const ty = m => H - 14 - (m - lo) / (hi - lo) * (H - 22);
  const nh = Math.max(3, Math.min(8, (H - 22) / (hi - lo)));
  // такты и аккорды
  if (S.playing) {
    const d = bd();
    const b0 = Math.ceil((t0 - S.startTime) / d), b1 = Math.floor((t1 - S.startTime) / d);
    g.font = '11px Segoe UI, sans-serif';
    for (let b = b0; b <= b1; b++) {
      const x = tx(S.startTime + b * d);
      if (b < S.countFrom) continue;
      const isBar = ((b % 4) + 4) % 4 === 0;
      g.fillStyle = isBar ? '#3a3f49' : '#1c1f25';
      g.fillRect(Math.round(x), 0, 1, H);
      const p = posAtBeat(b);
      if (Math.abs(p.absSegStart - b) < 1e-6) {
        g.fillStyle = '#e9a93b';
        g.fillText(p.chord.label, x + 3, 11);
      }
    }
  }
  // ноты: вызов, запись, твои
  const drawSet = (arr, col, getEnd) => {
    for (const n of arr) {
      const end = getEnd(n);
      if (end < t0 || n.t > t1) continue;
      g.fillStyle = col(n);
      const x = tx(n.t);
      g.fillRect(x, ty(n.midi) - nh / 2, Math.max(2, tx(end) - x), nh);
    }
  };
  const nowA = ctx.currentTime;
  drawSet(CR.vis, () => 'rgba(140,196,255,.55)', n => n.end);
  drawSet(REC.vis, () => 'rgba(200,198,191,.5)', n => n.end === null ? nowA : n.end);
  drawSet(A.notes, n => CLS_COL[n.cls], n => n.end === null ? th : n.end);
  g.fillStyle = 'rgba(233,169,59,.7)';
  g.fillRect(nowX, 0, 2, H);
  // чистка старого
  if (CR.vis.length > 200) CR.vis = CR.vis.filter(v => v.end > t0);
  if (REC.vis.length > 300) REC.vis = REC.vis.filter(v => v.end === null || v.end > t0);
}

// =====================================================================
// ПАНЕЛИ: урок, цели, «сейчас», статистика
// =====================================================================
const GOAL_FN = {
  pcsCovered: g => [A.pcs.size, g.n],
  octavesOf: g => [A.cOct.size, g.n],
  onBeat: g => [A.onBeat, g.n],
  swungOff: g => [A.swungOff, g.n],
  choruses: g => [A.chorusesDone, g.n],
  callResponse: g => [A.cr, g.n],
  phrases: g => [A.phrases, g.n],
  targets: g => [A.targets, g.n],
  chords: g => [A.chordsOK, g.n],
  approaches: g => [A.approaches, g.n],
};
function goalState(g) {
  if (g.type === 'notesRatio') {
    const ws = windowStats(g.n);
    const r = g.mode === 'chordTones' ? ws.chordTones : ws.harmony;
    const done = ws.len >= g.n && r >= g.ratio;
    return { frac: Math.min(1, ws.len / g.n) * Math.min(1, ws.len ? r / g.ratio : 0), done,
      text: `${ws.len}/${g.n} · ${Math.round(r * 100)}% (нужно ${Math.round(g.ratio * 100)}%)` };
  }
  if (g.type === 'manual') return { frac: 0, done: false, text: 'отметь сам' };
  const [cur, max] = GOAL_FN[g.type](g);
  return { frac: Math.min(1, cur / max), done: cur >= max, text: `${Math.min(cur, max)} / ${max}` };
}
function lessonGoalsSaved(id) { return st.progress.goals[id] || (st.progress.goals[id] = []); }

function renderLessonList() {
  const nav = $('lessons');
  const done = LESSONS.filter(l => !l.free && st.progress.done[l.id]).length;
  const total = LESSONS.filter(l => !l.free).length;
  let html = `<div class="progress">Пройдено: ${done} из ${total}</div>`;
  LESSONS.forEach((l, i) => {
    if (l.free) html += '<div class="sep"></div>';
    const cls = 'li' + (st.lesson && st.lesson.id === l.id ? ' active' : '') + (st.progress.done[l.id] ? ' done' : '');
    html += `<div class="${cls}" data-id="${l.id}"><span class="n">${l.free ? '♪' : st.progress.done[l.id] ? '✓' : i}</span><span>${l.title}</span></div>`;
  });
  nav.innerHTML = html;
}
function renderGoals(rebuild) {
  const L = st.lesson, box = $('goals');
  if (!L.goals.length) { box.innerHTML = '<div class="small">В свободной игре целей нет — играй и смотри статистику справа. Не забывай про запись ●.</div>'; return; }
  const saved = lessonGoalsSaved(L.id);
  if (rebuild || box.children.length !== L.goals.length) {
    box.innerHTML = L.goals.map((g, i) =>
      `<div class="goal${g.type === 'manual' ? ' manual' : ''}" data-i="${i}"><div class="top"><div class="gl"><span class="chk"></span><span>${g.label}</span></div><span class="val"></span></div>${g.type === 'manual' ? '' : '<div class="bar"><i></i></div>'}</div>`).join('');
  }
  let newly = false;
  L.goals.forEach((g, i) => {
    const el = box.children[i], s = goalState(g);
    if (s.done && !saved[i]) { saved[i] = true; newly = true; toast('Цель выполнена: ' + g.label); }
    const done = !!saved[i];
    el.classList.toggle('done', done);
    el.querySelector('.chk').textContent = done ? '✓' : '';
    el.querySelector('.val').textContent = g.type === 'manual' ? (done ? 'готово' : 'нажми, когда сделаешь') : (done && !s.done ? 'выполнено · сейчас ' + s.text : s.text);
    const bar = el.querySelector('.bar i'); if (bar) bar.style.width = (done ? 100 : s.frac * 100) + '%';
  });
  if (newly) {
    save();
    if (L.goals.every((g, i) => saved[i]) && !st.progress.done[L.id]) {
      st.progress.done[L.id] = true; save(); renderLessonList();
      toast('Урок пройден! Можно идти дальше →', 4000);
    }
  }
}
function renderStats() {
  const ws = windowStats(100), hb = heardBeat();
  const pct = x => Math.round(x * 100) + '%';
  const avgDev = A.devs.length ? A.devs.reduce((a, x) => a + x, 0) / A.devs.length * 1000 : null;
  const w = ws.len || 1;
  let html = `<div class="k">Нот сыграно</div><div class="v">${A.total}</div>`;
  html += `<div class="k">В гармонии (посл. 100)</div><div class="v">${ws.len ? pct(ws.harmony) : '—'}</div>`;
  html += `<div class="meter"><i style="width:${ws.c.chord / w * 100}%;background:var(--c-chord)"></i><i style="width:${ws.c.scale / w * 100}%;background:var(--c-scale)"></i><i style="width:${ws.c.approach / w * 100}%;background:var(--c-appr)"></i><i style="width:${ws.c.outside / w * 100}%;background:var(--c-out)"></i></div>`;
  html += `<div class="k">Звуки аккорда</div><div class="v">${ws.len ? pct(ws.chordTones) : '—'}</div>`;
  html += `<div class="k">Попаданий в 3 / 7</div><div class="v">${A.targets}</div>`;
  html += `<div class="k">Хроматических подходов</div><div class="v">${A.approaches}</div>`;
  html += `<div class="k">Фраз с паузой</div><div class="v">${A.phrases}</div>`;
  html += `<div class="k">Аккордов взято</div><div class="v">${A.chordsOK}</div>`;
  html += `<div class="k">Квадратов</div><div class="v">${A.chorusesDone}</div>`;
  html += `<div class="k">Точно в долю / «ба»</div><div class="v">${A.onBeat} / ${A.swungOff}</div>`;
  html += `<div class="k">Тайминг</div><div class="v">${avgDev === null ? '—' : (avgDev > 0 ? '+' : '') + Math.round(avgDev) + ' мс ' + (Math.abs(avgDev) < 12 ? '(точно)' : avgDev > 0 ? '(тянешь)' : '(спешишь)')}</div>`;
  if (A.crTotal) html += `<div class="k">Повторов верно</div><div class="v">${A.cr} / ${A.crTotal}</div>`;
  if (hb === null && !S.playing) html += `<div class="k" style="grid-column:1/3;margin-top:6px">Аккомпанемент стоит — ноты сверяются с выбранным аккордом (клик по такту).</div>`;
  $('stats').innerHTML = html;
}

let nowKey = '';
function updateNow(hb) {
  let chord, next, dots = -1, form = '', segIdx;
  if (hb !== null && hb < S.countFrom) {
    chord = st.prog.segs[0].chord; next = st.prog.segs[1 % st.prog.segs.length].chord;
    dots = Math.floor(hb - S.countFrom + 4); form = 'Отсчёт… ' + (dots + 1);
    segIdx = posAtBeat(S.countFrom).seg.idx;
  } else if (hb !== null) {
    const p = posAtBeat(hb);
    chord = p.chord; next = p.next; dots = p.bib; segIdx = p.seg.idx;
    form = `Квадрат ${p.chorus + 1} · такт ${p.bar + 1} из ${st.prog.bars.length}` + (REC.playing ? ' · прослушивание' : REC.active ? ' · ● запись' : '');
  } else {
    const s = st.prog.segs[st.staticSeg] || st.prog.segs[0];
    chord = s.chord; next = st.prog.segs[(s.idx + 1) % st.prog.segs.length].chord; segIdx = s.idx;
    form = 'Стоп. Пробел — старт.';
  }
  const key = chord.label + next.label + dots + form + segIdx + st.show.scale + (st.scaleSpec ? st.scaleSpec.type + st.scaleSpec.root : '') + st.progress.names;
  if (key === nowKey) return;
  nowKey = key;
  $('curChord').textContent = chord.label;
  $('nextChord').textContent = next.label;
  [...$('beatDots').children].forEach((el, i) => { el.classList.toggle('on', i === dots); el.classList.toggle('two4', i % 2 === 1); });
  $('formPos').textContent = form;
  let sc;
  if (st.scaleSpec) sc = nameOf(st.scaleSpec.root) + ' ' + SCALES[st.scaleSpec.type].name + ': ' + lessonScalePcs().map(nameOf).join(' ');
  else sc = 'лад: ' + chord.Q.sname + ' — ' + chord.scale.map(nameOf).join(' ');
  $('curScale').textContent = sc;
  document.querySelectorAll('#grid .bar span').forEach(sp => sp.classList.toggle('cur', +sp.dataset.seg === segIdx));
  document.querySelectorAll('#grid .bar').forEach(b => b.classList.toggle('cur', !!b.querySelector('span.cur')));
}
function renderGrid() {
  const P = st.prog;
  $('grid').innerHTML = P.bars.map((bar, i) => {
    const segs = P.segs.filter(s => s.bar === i);
    return `<div class="bar" data-bar="${i}">${segs.map(s => `<span data-seg="${s.idx}">${s.chord.label}</span>`).join('')}</div>`;
  }).join('');
  nowKey = '';
}
function updateCRStatus(hb) {
  const box = $('crStatus');
  if (!CR.on) return;
  let cls = '', main = '', sub = '';
  const r = hb === null ? null : CR.rounds.find(x => hb >= x.callBeat - 0.5 && hb < x.callBeat + 16 - 0.35);
  if (!S.playing) { main = 'Нажми старт'; }
  else if (!r) { main = 'Приготовься…'; cls = 'listen'; }
  else if (hb < r.callBeat + 8 - 0.4) { main = 'Слушай…'; cls = 'listen'; sub = 'фраза из ' + r.notes.length + ' нот'; }
  else { main = 'Твоя очередь! Повтори'; cls = 'yours'; sub = r.resp.length ? 'ты сыграл: ' + r.resp.map(nameOf).join(' ') : ''; }
  if (CR.last && (cls === 'listen' || !r)) {
    if (CR.last.ok === true) { sub = '✓ Верно: ' + CR.last.want.map(nameOf).join(' '); cls = 'good'; main = main + ' (прошлая — верно!)'; }
    else if (CR.last.ok === false) { sub = 'Было: ' + CR.last.want.map(nameOf).join(' ') + ' · ты: ' + CR.last.got.map(nameOf).join(' '); cls = 'bad'; }
    else sub = 'Прошлую фразу ты пропустил';
  }
  const html = `${main}<div class="sub">${sub}</div>`;
  if (box.innerHTML !== html) box.innerHTML = html;
  if (box.dataset.cls !== cls) { box.className = 'crstatus ' + cls; box.dataset.cls = cls; }
  $('crInfo').textContent = 'Длина фразы: ' + CR.level + ' ноты · верно ' + A.cr + ' из ' + A.crTotal;
}

let toastT = 0;
function toast(msg, ms) {
  const el = $('toast'); delete el.dataset.flash; el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), ms || 2200);
}
let flashT2 = 0;
function flash(msg) { // короткая подсказка, если сейчас нет важного тоста
  const el = $('toast');
  if (el.classList.contains('show') && !el.dataset.flash) return;
  el.dataset.flash = '1'; el.textContent = msg; el.classList.add('show');
  clearTimeout(flashT2); flashT2 = setTimeout(() => { el.classList.remove('show'); delete el.dataset.flash; }, 1100);
}

function updateTransportUI() {
  $('btnPlay').textContent = S.playing ? '■ Стоп' : '▶ Старт';
  $('btnPlay').classList.toggle('primary', !S.playing);
  const rb = $('btnRec');
  rb.classList.toggle('rec-on', MT.active);
  rb.textContent = MT.active ? '■ Стоп записи' : '● Запись';
  $('btnPlayRec').disabled = !MT.tracks.length || MT.active;
  $('btnPlayRec').textContent = MT.playing && !MT.active ? '■ Стоп' : '▶ Прослушать';
  if ($('trCount')) $('trCount').textContent = MT.tracks.length;
  for (const k of ['drums', 'bass', 'comp']) $('inst' + k[0].toUpperCase() + k.slice(1)).classList.toggle('on', st.inst[k]);
  $('showScale').checked = st.show.scale; $('showChord').checked = st.show.chord; $('showGuide').checked = st.show.guide;
}
function togglePlay() { if (S.playing) stopBacking(); else if (MT.open && MT.tracks.length) mtPlay(); else startBacking(0); }

// =====================================================================
// УРОКИ
// =====================================================================
function loadLesson(id) {
  const L = LESSONS.find(l => l.id === id) || LESSONS[0];
  stopBacking();
  st.lesson = L;
  st.show = Object.assign({}, L.show);
  st.inst = Object.assign({}, L.inst);
  st.staticSeg = 0;
  setCR(false);
  CR.level = 3; CR.last = null; CR.vis = [];
  if (L.free) applyFree(); else { st.tr = 0; st.prog = parseProg(L.prog, 0); st.scaleSpec = L.scale; }
  setTempo(L.tempo);
  resetA();
  $('lessonTitle').textContent = L.free ? L.title : 'Урок ' + LESSONS.indexOf(L) + '. ' + L.title;
  $('lessonBody').innerHTML = L.html;
  $('freeControls').classList.toggle('hidden', !L.free);
  $('crBox').classList.toggle('hidden', !L.callResponse);
  $('btnDone').classList.toggle('hidden', !!L.free);
  $('btnNext').classList.toggle('hidden', LESSONS.indexOf(L) >= LESSONS.length - 1);
  $('lesson').scrollTop = 0;
  renderGrid(); renderGoals(true); renderLessonList(); updateTransportUI();
  st.progress.last = L.id; save();
  dirty.keys = true;
}
function buildFreeControls() {
  $('freePreset').innerHTML = Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('');
  const sc = [['auto', 'как в форме'], ['chord', 'лад каждого аккорда'], ['blues', 'блюзовая от тоники'], ['minPent', 'минорная пентатоника'],
    ['majPent', 'мажорная пентатоника'], ['major', 'мажор от тоники'], ['dorian', 'дорийский от тоники'], ['harmMinor', 'гармонический минор']];
  $('freeScale').innerHTML = sc.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('freePreset').value = st.free.preset;
  fillFreeKeys(true);
  $('freePreset').onchange = () => { st.free.preset = $('freePreset').value; fillFreeKeys(true); applyFree(); onFormChanged(); };
  $('freeKey').onchange = () => { st.free.key = +$('freeKey').value; applyFree(); onFormChanged(); };
  $('freeScale').onchange = () => { st.free.scale = $('freeScale').value; applyFree(); onFormChanged(); };
}
function fillFreeKeys(reset) {
  const [k0, m] = PRESET_KEYS[st.free.preset];
  if (reset) st.free.key = k0;
  $('freeKey').innerHTML = PCN.map((n, i) => `<option value="${i}">${n}${m}${i === k0 ? ' (исходная)' : ''}</option>`).join('');
  $('freeKey').value = st.free.key;
}
function applyFree() {
  const p = PRESETS[st.free.preset], [k0] = PRESET_KEYS[st.free.preset];
  let tr = mod12(st.free.key - k0); if (tr > 6) tr -= 12;
  st.tr = tr;
  st.prog = parseProg(p.prog, tr);
  const s = st.free.scale;
  if (s === 'auto') st.scaleSpec = p.scale ? { root: mod12(p.scale.root + tr), type: p.scale.type } : null;
  else if (s === 'chord') st.scaleSpec = null;
  else st.scaleSpec = { root: st.free.key, type: s };
  st.staticSeg = 0;
}
function onFormChanged() { S.bassKey = null; renderGrid(); dirty.keys = true; markKey = ''; }

// =====================================================================
// ПАНЕЛЬ «ЗВУК И ЭФФЕКТЫ»
// =====================================================================
const fPct = v => Math.round(v * 100) + '%';
const fDb = v => (v > 0 ? '+' : '') + Math.round(v) + ' дБ';
const fHz = v => (+v).toFixed(v < 1 ? 2 : 1) + ' Гц';
const fMs = v => Math.round(v) + ' мс';
const fSec = v => (+v).toFixed(1) + ' с';
const fPan = v => Math.abs(v) < 0.03 ? 'центр' : (v < 0 ? 'Л ' : 'П ') + Math.round(Math.abs(v) * 100) + '%';
const fCut = v => { const h = 80 * Math.pow(2, v * 8); return h >= 1000 ? (h / 1000).toFixed(1) + ' кГц' : Math.round(h) + ' Гц'; };
const OPT_SYNC = { free: 'свободно', '1/16': '1/16', '1/8': '1/8', '1/8т': '1/8 триоль', '1/8.': '1/8 с точкой', '1/4т': '1/4 триоль', '1/4': '1/4', '1/4.': '1/4 с точкой', '1/2': '1/2' };
const FX_UI = [
  { id: 'drive', name: 'Овердрайв', hint: 'перегруз, «грязь»', p: [['amount', 'Перегруз', 0, 1, 0.01, fPct], ['tone', 'Тон', 0, 1, 0.01, fPct]] },
  { id: 'crush', name: 'Биткрашер', hint: '8-бит, «цифровая грязь»', p: [['bits', 'Разрядность', 1, 16, 1, v => v + ' бит'], ['rate', 'Частота ÷', 1, 32, 1, v => '÷' + v], ['mix', 'Смесь', 0, 1, 0.01, fPct]] },
  { id: 'eq', name: 'Эквалайзер', hint: 'низ / середина / верх', p: [['low', 'Низ', -12, 12, 1, fDb], ['mid', 'Середина', -12, 12, 1, fDb], ['high', 'Верх', -12, 12, 1, fDb]] },
  { id: 'filter', name: 'Автофильтр (вау)', hint: '«квакающий» фильтр', p: [['type', 'Тип', 'select', { lp: 'НЧ (мягкий)', bp: 'полосовой (вау)', hp: 'ВЧ (тонкий)' }], ['cutoff', 'Частота', 0, 1, 0.01, fCut], ['res', 'Резонанс', 0.5, 12, 0.1, v => (+v).toFixed(1)], ['rate', 'Скорость', 0.05, 8, 0.05, fHz], ['depth', 'Глубина', 0, 1, 0.01, fPct]] },
  { id: 'comp', name: 'Компрессор', hint: 'ровнее и плотнее', p: [['threshold', 'Порог', -40, 0, 1, fDb], ['ratio', 'Сжатие', 1, 20, 0.5, v => (+v).toFixed(1) + ':1']] },
  { id: 'phaser', name: 'Фейзер', hint: '«плывущий» звук', p: [['rate', 'Скорость', 0.05, 5, 0.05, fHz], ['depth', 'Глубина', 0, 1, 0.01, fPct], ['mix', 'Смесь', 0, 1, 0.01, fPct]] },
  { id: 'flanger', name: 'Флэнджер', hint: '«реактивный» свист', p: [['rate', 'Скорость', 0.05, 5, 0.05, fHz], ['depth', 'Глубина', 0, 1, 0.01, fPct], ['feedback', 'Обратная связь', 0, 0.95, 0.01, fPct], ['mix', 'Смесь', 0, 1, 0.01, fPct]] },
  { id: 'chorus', name: 'Хорус', hint: 'объём, «хор»', p: [['rate', 'Скорость', 0.1, 8, 0.1, fHz], ['depth', 'Глубина', 0, 1, 0.01, fPct], ['mix', 'Смесь', 0, 1, 0.01, fPct]] },
  { id: 'tremolo', name: 'Тремоло / гейт', hint: 'пульсация громкости', p: [['shape', 'Форма', 'select', { sine: 'плавно', tri: 'треугольник', square: 'рубленый (гейт)' }], ['sync', 'В такт', 'select', { free: 'нет (Гц)', '1/16': '1/16', '1/8': '1/8', '1/8т': '1/8 триоль', '1/4': '1/4' }], ['rate', 'Скорость', 0.5, 16, 0.1, fHz], ['depth', 'Глубина', 0, 1, 0.01, fPct]] },
  { id: 'delay', name: 'Эхо (дилей)', hint: 'повторы в такт', p: [['sync', 'Длина', 'select', OPT_SYNC], ['time', 'Время', 40, 1500, 10, fMs], ['feedback', 'Повторы', 0, 0.9, 0.01, fPct], ['mix', 'Громкость', 0, 1, 0.01, fPct], ['pingpong', 'Пинг-понг', 'bool']] },
  { id: 'width', name: 'Ширина стерео', hint: 'шире / уже', p: [['amount', 'Ширина', 0, 2, 0.05, v => v < 0.05 ? 'моно' : fPct(v)]] },
  { id: 'reverb', name: 'Реверберация', hint: 'зал, пространство', p: [['type', 'Тип', 'select', { room: 'Комната', hall: 'Зал', plate: 'Пластина', spring: 'Пружина', space: 'Космос' }], ['size', 'Длина хвоста', 0.3, 10, 0.1, fSec], ['mix', 'Смесь', 0, 1, 0.01, fPct]] },
  { id: 'pan', name: 'Панорама', hint: 'лево / право', p: [['value', 'Положение', -1, 1, 0.05, fPan]] },
];
// готовые «сцены» эффектов
const FX_SCENES = {
  clean:   { name: 'Чисто', fx: { reverb: { on: true, type: 'room', size: 0.8, mix: 0.1 } } },
  vintage: { name: 'Тёплый винтаж', fx: { drive: { on: true, amount: 0.15, tone: 0.4 }, eq: { on: true, low: 2, mid: 0, high: -3 }, chorus: { on: true, rate: 0.4, depth: 0.3, mix: 0.3 }, reverb: { on: true, type: 'room', size: 1.5, mix: 0.2 } } },
  retro80: { name: 'Ретро 80-х', fx: { comp: { on: true, threshold: -20, ratio: 3 }, chorus: { on: true, rate: 0.5, depth: 0.6, mix: 0.5 }, delay: { on: true, sync: '1/8.', feedback: 0.35, mix: 0.25, pingpong: true }, reverb: { on: true, type: 'hall', size: 3, mix: 0.35 } } },
  bit8:    { name: '8-бит', fx: { crush: { on: true, bits: 6, rate: 3, mix: 1 }, delay: { on: true, sync: '1/8', feedback: 0.25, mix: 0.2 }, reverb: { on: true, type: 'room', size: 0.8, mix: 0.1 } } },
  lofi:    { name: 'Лоу-фай', fx: { crush: { on: true, bits: 10, rate: 2, mix: 0.7 }, filter: { on: true, type: 'lp', cutoff: 0.55, res: 1, rate: 0.1, depth: 0.1 }, tremolo: { on: true, shape: 'sine', sync: 'free', rate: 0.3, depth: 0.15 }, eq: { on: true, low: 1, mid: 0, high: -6 }, reverb: { on: true, type: 'room', size: 1, mix: 0.2 } } },
  space:   { name: 'Космос', fx: { phaser: { on: true, rate: 0.2, depth: 0.7, mix: 0.5 }, delay: { on: true, sync: '1/4.', feedback: 0.55, mix: 0.35, pingpong: true }, width: { on: true, amount: 1.6 }, reverb: { on: true, type: 'space', size: 8, mix: 0.6 } } },
  club:    { name: 'Клуб', fx: { comp: { on: true, threshold: -22, ratio: 4 }, drive: { on: true, amount: 0.2, tone: 0.6 }, eq: { on: true, low: 3, mid: 0, high: 2 }, width: { on: true, amount: 1.4 }, delay: { on: true, sync: '1/8', feedback: 0.2, mix: 0.15 }, reverb: { on: true, type: 'room', size: 1, mix: 0.12 } } },
  water:   { name: 'Под водой', fx: { filter: { on: true, type: 'lp', cutoff: 0.35, res: 3, rate: 0.15, depth: 0.4 }, chorus: { on: true, rate: 0.3, depth: 0.8, mix: 0.6 }, reverb: { on: true, type: 'hall', size: 4, mix: 0.4 } } },
  stadium: { name: 'Стадион', fx: { comp: { on: true, threshold: -18, ratio: 3 }, delay: { on: true, sync: '1/4', feedback: 0.3, mix: 0.2, pingpong: true }, width: { on: true, amount: 1.5 }, reverb: { on: true, type: 'hall', size: 6, mix: 0.45 } } },
  rock:    { name: 'Рок', fx: { drive: { on: true, amount: 0.7, tone: 0.6 }, eq: { on: true, low: 0, mid: 3, high: 1 }, comp: { on: true, threshold: -20, ratio: 4 }, reverb: { on: true, type: 'room', size: 1.2, mix: 0.15 } } },
  funk:    { name: 'Вау-фанк', fx: { filter: { on: true, type: 'bp', cutoff: 0.5, res: 6, rate: 2, depth: 0.7 }, comp: { on: true, threshold: -20, ratio: 4 }, reverb: { on: true, type: 'room', size: 0.8, mix: 0.1 } } },
  gate:    { name: 'Гейт 1/16', fx: { tremolo: { on: true, shape: 'square', sync: '1/16', rate: 8, depth: 1 }, reverb: { on: true, type: 'hall', size: 2.5, mix: 0.3 } } },
  jet:     { name: 'Флэнджер-джет', fx: { flanger: { on: true, rate: 0.2, depth: 0.8, feedback: 0.7, mix: 0.6 }, reverb: { on: true, type: 'room', size: 1.2, mix: 0.15 } } },
  dub:     { name: 'Даб-эхо', fx: { delay: { on: true, sync: '1/4.', feedback: 0.7, mix: 0.45, pingpong: true }, eq: { on: true, low: -4, mid: 2, high: 0 }, reverb: { on: true, type: 'spring', size: 2, mix: 0.3 } } },
  spring:  { name: 'Пружинный ревер', fx: { tremolo: { on: true, shape: 'sine', sync: 'free', rate: 5, depth: 0.2 }, reverb: { on: true, type: 'spring', size: 2, mix: 0.35 } } },
};
function sceneFx(scene) {
  const o = JSON.parse(JSON.stringify(FX_DEFAULT));
  for (const k in o) o[k].on = false;
  for (const k in scene) Object.assign(o[k], scene[k]);
  return o;
}
function randomFx() { // «кубик»: 2–4 случайных эффекта с разумными настройками
  const R = (a, b) => a + Math.random() * (b - a), pickK = o => pick(Object.keys(o));
  const o = sceneFx({});
  const pool = ['drive', 'crush', 'eq', 'filter', 'comp', 'phaser', 'flanger', 'chorus', 'tremolo', 'delay', 'width'];
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const id = pool.splice(Math.floor(Math.random() * pool.length), 1)[0], f = o[id];
    f.on = true;
    for (const [k, , mn, mx, stp, opt] of FX_UI.find(x => x.id === id).p) {
      if (mn === 'select') f[k] = pickK(opt);
      else if (mn === 'bool') f[k] = Math.random() < 0.5;
      else { let v = R(mn, mx); if (stp >= 1) v = Math.round(v); f[k] = +v.toFixed(2); }
    }
    if (id === 'drive') f.amount = R(0.1, 0.5);
    if (id === 'crush') { f.bits = Math.round(R(4, 10)); f.rate = Math.round(R(1, 6)); }
    if (id === 'delay') { f.feedback = R(0.2, 0.55); f.mix = R(0.15, 0.35); }
    if (id === 'filter') f.cutoff = R(0.3, 0.8);
  }
  o.reverb = { on: true, type: pickK({ room: 1, hall: 1, plate: 1, spring: 1, space: 1 }), size: +R(0.8, 6).toFixed(1), mix: +R(0.1, 0.4).toFixed(2) };
  return o;
}
let saveT = 0;
function saveSoon() { clearTimeout(saveT); saveT = setTimeout(save, 300); }
const opts = obj => Object.entries(obj).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');

// ---------- дизайн «Обезьяны»: фото на кнопках подсказывают высоту звука ----------
// ассоциативный ряд: толстая крупная обезьяна — низкий звук (басы), средняя — середина, мелкая — высокий
const MK = window.MONKEYS || null;
const MK_TIER = {
  big: { n: 'низкий', t: 'Крупные', d: 'толстая крупная обезьяна — низкий звук, басы' },
  mid: { n: 'средний', t: 'Средние', d: 'средняя обезьяна — средний звук' },
  small: { n: 'высокий', t: 'Мелкие', d: 'маленькая обезьянка — высокий звук' },
};
const MK_RANK = { big: 0, mid: 1, small: 2 };
const MK_ORDER = MK ? Object.keys(MK.sounds) : [];
function monkeyOn() { return !!MK && st.progress.theme === 'monkey'; }
function mkOf(id) { return MK && MK.sounds[id]; }
function mkSrc(file) { return 'img/monkeys/' + file; }
function mkImg(id) { const m = mkOf(id); return m ? `<img src="${mkSrc(m.img)}" alt="" draggable="false">` : ''; }
function mkSort(a, b) {
  const ma = mkOf(a[0]), mb = mkOf(b[0]);
  if (!ma || !mb) return !ma - !mb;
  return MK_RANK[ma.tier] - MK_RANK[mb.tier] || MK_ORDER.indexOf(a[0]) - MK_ORDER.indexOf(b[0]);
}
function buildMonkeyUI() {
  if (!MK || $('monkeyLegend')) return;
  const ex = t => mkSrc(MK.files[t][0]);
  $('instTabs').insertAdjacentHTML('beforebegin', `<div id="monkeyLegend" class="mk-legend mk-only">
    ${['big', 'mid', 'small'].map(t => `<div class="t-${t}"><img src="${ex(t)}" alt=""><span><b>${MK_TIER[t].t}</b>${MK_TIER[t].n} звук</span></div>`).join('')}
    </div>`);
  $('roll').insertAdjacentHTML('beforebegin', `<div id="monkeyBand" class="mk-band mk-only">
    ${['big', 'mid', 'small'].map(t => `<div class="mk-b t-${t}" data-tier="${t}"><img src="${ex(t)}" alt="">
      <span><b>${t === 'big' ? '← низкие звуки' : t === 'small' ? 'высокие звуки →' : 'средние звуки'}</b>${MK_TIER[t].d}<em></em></span></div>`).join('')}
    </div>`);
  $('nowMonkey').onclick = () => wmOpen('sound');
}
function applyTheme() {
  const on = monkeyOn(), t = $('themeTog');
  document.body.classList.toggle('monkey', on);
  if (t) {
    t.classList.toggle('hidden', !MK);
    t.classList.toggle('on', on);
    t.querySelector('.tt-lbl').textContent = on ? '🐵 Обезьяны' : 'Классика';
  }
  if (on) buildMonkeyUI();
  renderInstGrid(); renderMonkeyBits();
  sizeRoll();
}
function renderMonkeyBits() {
  if (!monkeyOn()) return;
  const m = mkOf(SND.inst), I = INSTR[SND.inst];
  $('nowMonkey').innerHTML = m ? `${mkImg(SND.inst)}<span><b>${I.name}</b><small>${MK_TIER[m.tier].d}</small></span>` : '';
  const sp = SYNTH && splitOn() ? mkOf(SND.split.inst) : null;
  document.querySelectorAll('.mk-b').forEach(e => {
    const me = !!m && e.dataset.tier === m.tier, lh = !!sp && e.dataset.tier === sp.tier;
    e.classList.toggle('cur', me || lh);
    e.querySelector('em').textContent = sp ? [lh ? 'левая рука' : '', me ? 'правая рука' : ''].filter(Boolean).join(' · ') : me ? 'играешь сейчас' : '';
  });
  if ($('splitPic')) {
    const s = mkOf(SND.split.inst);
    $('splitPic').innerHTML = mkImg(SND.split.inst);
    $('splitPic').title = s ? MK_TIER[s.tier].d : '';
  }
}

function renderInstGrid() {
  const tab = SND.tab || INSTR[SND.inst].cat || 'jazz', mk = monkeyOn();
  $('instTabs').innerHTML = Object.entries(CATS).map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('');
  const list = Object.entries(INSTR).filter(([, i]) => i.cat === tab);
  if (mk) list.sort(mkSort);  // слева крупные (низкие), справа мелкие (высокие)
  $('instGrid').innerHTML = list.map(([k, i]) => {
    const m = mk && mkOf(k), on = k === SND.inst ? ' on' : '';
    const one = isMono(k) ? '<i class="one" title="Одноголосный звук: играет одну ноту за раз">1 нота</i>' : '';
    if (!m) return `<button data-inst="${k}" class="${on}">${i.name}${one}</button>`;
    return `<button data-inst="${k}" class="mk-tile t-${m.tier}${on}" title="${i.name}: ${MK_TIER[m.tier].d}">` +
      `<span class="ph">${mkImg(k)}</span><i class="mk-badge">${MK_TIER[m.tier].n}</i>${one}<span class="nm">${i.name}</span></button>`;
  }).join('') + (tab === 'exp' ? `<div class="exp-hint">Странные шумовые звуки, которые <b>не фальшивят</b>: любая клавиша
    сама притягивается к ближайшей ноте гаммы, которая звучит сейчас (а у «Гула пещеры», «Хора» и «Радиоэфира» — к звуку аккорда).
    Их арпеджио и «капли» тоже идут только по нотам гаммы. Включи грув — звуки будут подстраиваться под каждый аккорд.</div>` : tab === 'space' ? `<div class="exp-hint">Звуки космоса и фантастики:
    терменвокс летающих тарелок, «звёздные» трубы и туманность как в фильмах о космосе, бластер, сонар, гиперпрыжок —
    и голоса пришельцев: рёв, щелчки охотника, рык монстра. Колесо высоты на клавиатуре делает рёв ещё страшнее.</div>` : '');
}
function buildDrawer() {
  renderInstGrid();
  $('velCurve').innerHTML = opts(VEL_CURVES);
  $('compInst').innerHTML = COMP_INSTR.filter(k => INSTR[k]).map(k => `<option value="${k}">${INSTR[k].name}</option>`).join('');
  $('bassType').innerHTML = opts(BASS_TYPES);
  $('drumType').innerHTML = opts(DRUM_TYPES);
  $('fxScenes').innerHTML = Object.entries(FX_SCENES).map(([k, s]) => `<button data-scene="${k}">${s.name}</button>`).join('') +
    '<button data-scene="random" class="dice">🎲 Случайно</button>';
  $('fxList').innerHTML = FX_UI.map(f => `
    <div class="fx" data-fx="${f.id}">
      <div class="fxh"><label class="sw"><input type="checkbox"><span></span></label><b>${f.name}</b><span class="small">${f.hint}</span></div>
      <div class="fxp">${f.p.map(([k, n, mn, mx, stp]) =>
        mn === 'select' ? `<label>${n}<select data-k="${k}">${opts(mx)}</select><span></span></label>`
        : mn === 'bool' ? `<label>${n}<input type="checkbox" data-k="${k}"><span></span></label>`
        : `<label>${n}<input type="range" data-k="${k}" min="${mn}" max="${mx}" step="${stp}"><span class="pv"></span></label>`).join('')}</div>
    </div>`).join('');

  $('btnSound').onclick = () => { const on = !(wmIsOpen('sound') || wmIsOpen('fx')); wmOpen('sound', on); wmOpen('fx', on); };
  $('instTabs').onclick = e => { const b = e.target.closest('button[data-tab]'); if (b) { SND.tab = b.dataset.tab; renderInstGrid(); } };
  $('instGrid').onclick = e => {
    const b = e.target.closest('button[data-inst]'); if (!b) return;
    selectInst(b.dataset.inst); demo();
  };
  $('fxScenes').onclick = e => {
    const b = e.target.closest('button[data-scene]'); if (!b) return;
    SND.fxBy[SND.inst] = b.dataset.scene === 'random' ? randomFx() : sceneFx(FX_SCENES[b.dataset.scene].fx);
    renderSound(); applyFx(); saveSoon(); demo();
  };
  $('velCurve').onchange = () => { SND.vel = $('velCurve').value; saveSoon(); };
  if ($('monoPoly')) $('monoPoly').onchange = () => {
    const k = SND.inst;
    if ($('monoPoly').checked) SND.polyBy[k] = true; else delete SND.polyBy[k];
    if (ctx) for (const m of [...U.voices.keys()]) releaseVoice(m);
    U.lastMono = null; renderSound(); saveSoon();
    toast($('monoPoly').checked ? `«${INSTR[k].name}»: можно играть аккорды` : `«${INSTR[k].name}»: снова одна нота за раз, с плавным переходом между нотами`);
  };
  $('octDn').onclick = () => { SND.oct = clamp(SND.oct - 1, -3, 3); renderSound(); saveSoon(); };
  $('octUp').onclick = () => { SND.oct = clamp(SND.oct + 1, -3, 3); renderSound(); saveSoon(); };
  $('compInst').onchange = () => { SND.comp = $('compInst').value; saveSoon(); };
  $('bassType').onchange = () => { SND.bass = $('bassType').value; saveSoon(); };
  $('drumType').onchange = () => { SND.drums = $('drumType').value; saveSoon(); };
  if ($('splitBox')) {
    const sp = SND.split, nm = n => PCN[n % 12] + (Math.floor(n / 12) - 1);
    $('splitInst').innerHTML = instOptions();
    $('splitPoint').innerHTML = Array.from({ length: 25 }, (_, i) => 41 + i).map(n => `<option value="${n}">${nm(n)}</option>`).join('');
    const sync = () => {
      $('splitOn').checked = sp.on; $('splitInst').value = sp.inst; $('splitPoint').value = sp.point;
      $('splitOct').textContent = sp.oct > 0 ? '+' + sp.oct : sp.oct; $('splitVol').value = sp.vol;
      document.body.classList.toggle('split-on', !!sp.on);
      if (sp.on) st.inst.bass = false;
      updateTransportUI(); dirty.keys = true; renderMonkeyBits();
      if (AUTO.on) applyAutoMaster();
    };
    const off = () => { if (ctx) for (const k of [...US.voices.keys()]) splitRelease(k); US.held.clear(); };
    $('splitOn').onchange = () => { sp.on = $('splitOn').checked; off(); sync(); saveSoon(); };
    $('splitInst').onchange = () => {
      off(); sp.inst = $('splitInst').value; sync(); saveSoon();
      startApp();
      if (ctx) { const I = INSTR[sp.inst], t = ctx.currentTime + 0.03; [0, 7, 12].forEach((iv, i) => I.voice(36 + 12 * sp.oct + iv, 95, t + i * 0.3, bus.split).release(t + i * 0.3 + 0.25)); }
    };
    $('splitPoint').onchange = () => { off(); sp.point = +$('splitPoint').value; sync(); saveSoon(); };
    $('splitOctDn').onclick = () => { off(); sp.oct = clamp(sp.oct - 1, -2, 2); sync(); saveSoon(); };
    $('splitOctUp').onclick = () => { off(); sp.oct = clamp(sp.oct + 1, -2, 2); sync(); saveSoon(); };
    $('splitVol').oninput = () => { sp.vol = +$('splitVol').value; applyVolumes(); saveSoon(); };
    sync();
  }
  $('fxReset').onclick = () => { SND.fxBy[SND.inst] = instFx(SND.inst); renderSound(); applyFx(); saveSoon(); };
  $('fxList').addEventListener('click', e => {
    const h = e.target.closest('.fxh'); if (!h || e.target.closest('.sw')) return;
    const cb = h.querySelector('input'); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true }));
  });
  $('fxList').addEventListener('change', onFxInput);
  $('fxList').addEventListener('input', onFxInput);
  $('btnAuto').onclick = () => setAutoMaster(!AUTO.on);
  $('btnAuto2').onclick = () => setAutoMaster(!AUTO.on);
  renderSound();
}
function selectInst(k) {
  if (!INSTR[k]) return;
  if (ctx) for (const m of [...U.voices.keys()]) releaseVoice(m);
  SND.inst = k; renderSound(); applyFx(); saveSoon();
  if (AUTO.on) applyAutoMaster();
}
function onFxInput(e) {
  const card = e.target.closest('.fx'); if (!card) return;
  const P = curFx()[card.dataset.fx], k = e.target.dataset.k;
  if (!k) { if (e.target.type === 'checkbox') P.on = e.target.checked; }
  else {
    P[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : +e.target.value;
    if (!P.on && e.type === 'input' && e.target.type === 'range') P.on = true; // крутишь ручку — эффект включается
  }
  renderSound(); applyFx(); saveSoon();
}
function renderSound(light) {  // light — только эффекты (когда крутишь ручки на клавиатуре)
  const F = curFx();
  if (!light) { renderInstGrid(); renderMonkeyBits(); renderKnobs(); }
  $('fxFor').textContent = INSTR[SND.inst].name;
  if (!light && $('monoRow')) { $('monoRow').hidden = !INSTR[SND.inst].mono; $('monoPoly').checked = !!SND.polyBy[SND.inst]; }
  $('instLabel').textContent = INSTR[SND.inst].name;
  $('velCurve').value = SND.vel; $('octVal').textContent = (SND.oct > 0 ? '+' : '') + SND.oct;
  $('compInst').value = INSTR[SND.comp] ? SND.comp : 'ep'; $('bassType').value = SND.bass; $('drumType').value = SND.drums;
  for (const f of FX_UI) {
    const card = document.querySelector(`.fx[data-fx="${f.id}"]`), P = F[f.id];
    card.classList.toggle('on', !!P.on);
    card.querySelector('.sw input').checked = !!P.on;
    for (const [k, , mn, , , fmt] of f.p) {
      const el = card.querySelector(`[data-k="${k}"]`);
      if (mn === 'bool') { el.checked = !!P[k]; continue; }
      if (document.activeElement !== el) el.value = P[k];
      if (mn === 'select') continue;
      const pv = el.closest('label').querySelector('.pv');
      pv.textContent = fmt(P[k]);
      if (f.id === 'delay' && k === 'time') { el.disabled = P.sync !== 'free'; if (P.sync !== 'free') pv.textContent = fMs(delaySec(P) * 1000); }
      if (f.id === 'tremolo' && k === 'rate') { el.disabled = P.sync && P.sync !== 'free'; }
    }
  }
}
function renderAutoInfo() {
  if (!ctx || !wmIsOpen('auto')) return;
  const names = { user: splitOn() ? 'Правая рука' : 'Твой инструмент', bass: splitOn() ? 'Левая рука' : 'Бас', comp: 'Аккорды', drums: 'Барабаны' };
  const out = rmsDb(mst.meter);
  let h = '';
  for (const [k, s] of Object.entries(strips)) {
    const lvl = s.level < -80 ? '—' : Math.round(s.level) + ' дБ';
    h += `<div>${names[k]}</div><div>${lvl}</div><div>${AUTO.on ? (s.gDb >= 0 ? '+' : '') + s.gDb.toFixed(1) + ' дБ' : '—'}</div>`;
  }
  h += `<div><b>Выход</b></div><div><b>${out < -80 ? '—' : Math.round(out) + ' дБ'}</b></div><div></div>`;
  $('autoInfo').innerHTML = '<div class="h">Партия</div><div class="h">Уровень</div><div class="h">Поправка</div>' + h;
}
function demo() {
  startApp();
  if (!ctx) return;
  const I = INSTR[SND.inst], base = I.role === 'bass' ? 36 : 60, t = ctx.currentTime + 0.03, v = I.voice;
  if (isMono(SND.inst) || I.role === 'perc') {
    [0, 7, 12].forEach((iv, i) => v(base + iv, 95, t + i * 0.3, bus.user).release(t + i * 0.3 + 0.25));
    return;
  }
  [0, 4, 7, 11, 14].forEach((iv, i) => v(base + iv, 85, t + i * 0.13, bus.user).release(t + i * 0.13 + 0.25));
  [0, 4, 7, 11].forEach(iv => v(base + iv, 75, t + 0.75, bus.user).release(t + 2));
}

// =====================================================================
// ОКНА: двигаются за заголовок, меняют размер за края и углы,
// прилипают к краям экрана и друг к другу (как в Windows: к краю — половина экрана, вверх — весь экран)
// =====================================================================
const WSTORE = STORE + '.wins';
const WM = { wins: {}, st: {}, z: 60, top: null, ghost: null };
const WIN_MIN = [260, 140], SNAP_PX = 14;
function workArea() {
  const hd = document.querySelector('header'), top = hd ? Math.round(hd.getBoundingClientRect().bottom) : 0;
  return { x: 0, y: top, w: window.innerWidth, h: window.innerHeight - top };
}
function deskArea() {  // в синтезаторе — «рабочий стол» слева, в тренажёре — всё под шапкой
  const d = $('desk'), A = workArea();
  if (!d) return A;
  const r = d.getBoundingClientRect();
  return r.width > 240 && r.height > 160 ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : A;
}
function winDefault(id) {
  const A = workArea(), W = A.w, H = A.h, T = A.y;
  if (SYNTH) {
    const D = deskArea(), hw = Math.round(D.w / 2), th = Math.round(D.h * 0.5);
    return ({
      sound: [D.x, D.y, hw, D.h], fx: [D.x + hw, D.y, D.w - hw, D.h],
      knobs: [D.x + 40, D.y + 30, 440, Math.min(480, D.h)], auto: [D.x + 80, D.y + 60, 440, Math.min(360, D.h)],
      tracks: [D.x, D.y + th, D.w, D.h - th], editor: [D.x, D.y, D.w, Math.round(D.h * 0.62)],
      settings: [D.x + Math.round(D.w / 2) - 200, D.y + 40, 400, 230],
    })[id];
  }
  const sw = Math.round(Math.min(440, W / 2)), sh = Math.round(H * 0.55), th = Math.round(H * 0.42);
  return ({
    sound: [W - sw, T, sw, sh], fx: [W - sw, T + sh, sw, H - sh],
    knobs: [W - 2 * sw, T, sw, Math.min(480, H)], auto: [W - 2 * sw, T + 30, sw, Math.min(360, H)],
    backing: [W - 2 * sw, T + 60, sw, Math.min(470, H)],
    tracks: [0, T + H - th, W, th], editor: [Math.round(W * 0.04), T + 16, Math.round(W * 0.92), Math.round(H * 0.58)],
    settings: [Math.round(W / 2) - 200, T + 40, 400, 230],
  })[id];
}
function wmSave() { try { localStorage.setItem(WSTORE, JSON.stringify(WM.st)); } catch (e) { /* ignore */ } }
function wmRect(id) {
  const s = WM.st[id], vw = window.innerWidth, vh = window.innerHeight;
  return s.f ? [s.f[0] * vw, s.f[1] * vh, s.f[2] * vw, s.f[3] * vh] : winDefault(id).slice();
}
function wmStore(id, r) {
  const vw = window.innerWidth, vh = window.innerHeight;
  WM.st[id].f = [r[0] / vw, r[1] / vh, r[2] / vw, r[3] / vh].map(v => Math.round(v * 10000) / 10000);
}
function wmFit(r) {  // окно не уезжает за экран: заголовок всегда можно ухватить
  const A = workArea();
  const w = clamp(r[2], WIN_MIN[0], A.w), h = clamp(r[3], WIN_MIN[1], A.h);
  return [clamp(r[0], A.x - w + 90, A.x + A.w - 90), clamp(r[1], A.y, A.y + A.h - 34), w, h];
}
function wmApply(el, r) { el.style.left = Math.round(r[0]) + 'px'; el.style.top = Math.round(r[1]) + 'px'; el.style.width = Math.round(r[2]) + 'px'; el.style.height = Math.round(r[3]) + 'px'; }
function wmPlace(id) {
  const w = WM.wins[id], s = WM.st[id]; if (!w) return;
  const A = workArea();
  wmApply(w.el, s.max ? [A.x, A.y, A.w, A.h] : wmFit(wmRect(id)));
  w.el.classList.toggle('max', !!s.max);
}
function wmInit() {
  const src = $('winsrc'); if (!src || WM.ghost) return;
  try { WM.st = JSON.parse(localStorage.getItem(WSTORE) || '{}') || {}; } catch (e) { WM.st = {}; }
  const layer = document.createElement('div'); layer.id = 'wmLayer'; document.body.appendChild(layer);
  WM.ghost = document.createElement('div'); WM.ghost.className = 'win-ghost'; layer.appendChild(WM.ghost);
  for (const sec of [...src.querySelectorAll('section[data-win]')]) {
    const id = sec.dataset.win, el = document.createElement('div');
    el.className = 'win'; el.dataset.id = id;
    el.innerHTML = `<div class="win-bar"><b>${sec.dataset.title}</b><span class="win-btns">
      <button class="wb-max" title="Развернуть на весь экран / вернуть (или двойной клик по заголовку)">▢</button>
      <button class="wb-x" title="Закрыть. Открыть снова — меню «Окна»">✕</button></span></div><div class="win-body"></div>` +
      ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => `<i class="wr wr-${d}" data-d="${d}"></i>`).join('');
    el.querySelector('.win-body').appendChild(sec);
    layer.appendChild(el);
    WM.wins[id] = { el, title: sec.dataset.title };
    WM.st[id] = Object.assign({ open: SYNTH && (id === 'sound' || id === 'fx'), max: false, z: 0 }, WM.st[id]);
    el.addEventListener('pointerdown', () => wmFront(id), true);
    el.querySelector('.wb-x').onclick = () => wmOpen(id, false);
    el.querySelector('.wb-max').onclick = () => wmMax(id);
    const bar = el.querySelector('.win-bar');
    bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) wmMax(id); });
    bar.addEventListener('pointerdown', e => wmDrag(e, id, null));
    el.querySelectorAll('.wr').forEach(h => h.addEventListener('pointerdown', e => wmDrag(e, id, h.dataset.d)));
  }
  src.remove();
  Object.keys(WM.wins).sort((a, b) => WM.st[a].z - WM.st[b].z).forEach(id => { WM.wins[id].el.style.zIndex = ++WM.z; WM.st[id].z = WM.z; });
  for (const id in WM.wins) { WM.wins[id].el.classList.toggle('open', !!WM.st[id].open); wmPlace(id); }
  // клик мимо окон — клавиши Delete/стрелки снова принадлежат программе, а не редактору нот
  document.addEventListener('pointerdown', e => { if (!(e.target instanceof Element) || !e.target.closest('.win, .menubar, .mb-drop')) WM.top = null; }, true);
  window.addEventListener('resize', () => { for (const id in WM.wins) wmPlace(id); });
  // шапка может переноситься на две строки, рабочий стол — менять размер: окна встают заново
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { for (const id in WM.wins) wmPlace(id); });
    ro.observe(document.querySelector('header')); if ($('desk')) ro.observe($('desk'));
  }
}
function wmFront(id) {
  const w = WM.wins[id]; if (!w) return;
  WM.top = id;
  if (+w.el.style.zIndex !== WM.z) { w.el.style.zIndex = ++WM.z; WM.st[id].z = WM.z; wmSave(); }
  for (const k in WM.wins) WM.wins[k].el.classList.toggle('front', k === id);
}
function wmIsOpen(id) { return !!(WM.st[id] && WM.st[id].open && WM.wins[id]); }
function wmOpen(id, on = true) {
  const w = WM.wins[id]; if (!w) return;
  if (!!WM.st[id].open !== on) { WM.st[id].open = on; w.el.classList.toggle('open', on); wmSave(); }
  if (on) { wmPlace(id); wmFront(id); } else if (WM.top === id) WM.top = null;
  wmChanged(id, on);
}
function wmToggle(id) { wmOpen(id, !wmIsOpen(id)); }
function wmChanged(id, on) {
  if (id === 'tracks') { MT.open = on; renderTracks(); }
  if (id === 'editor' && on) edOpen();
  if (id === 'auto') renderAutoInfo();
  if (id === 'sound' || id === 'fx') $('btnSound').classList.toggle('on', wmIsOpen('sound') || wmIsOpen('fx'));
}
function wmMax(id) {
  const s = WM.st[id]; s.max = !s.max; wmPlace(id); wmSave(); wmResized(id);
}
function wmResized(id) { if (id === 'tracks') drawClips(); if (id === 'editor') edResize(); }
function wmReset() {  // «Упорядочить окна»: всё на свои места по умолчанию
  for (const id in WM.wins) { delete WM.st[id].f; WM.st[id].max = false; wmPlace(id); wmResized(id); }
  wmSave(); toast('Окна расставлены по местам');
}
function wmCloseAll() { for (const id in WM.wins) if (wmIsOpen(id)) wmOpen(id, false); }
// края, к которым прилипает окно: экран, шапка, низ с клавиатурой, рабочий стол и другие открытые окна
function wmEdges(id) {
  const A = workArea(), xs = [A.x, A.x + A.w], ys = [A.y, A.y + A.h];
  const ft = document.querySelector('footer'); if (ft) ys.push(Math.round(ft.getBoundingClientRect().top));
  if (SYNTH) { const D = deskArea(); xs.push(D.x, D.x + D.w); ys.push(D.y + D.h); }
  for (const k in WM.wins) {
    if (k === id || !wmIsOpen(k)) continue;
    const r = WM.wins[k].el.getBoundingClientRect();
    xs.push(Math.round(r.left), Math.round(r.right)); ys.push(Math.round(r.top), Math.round(r.bottom));
  }
  return { xs, ys };
}
function snapNear(v, list) { let best = v, d = SNAP_PX + 1; for (const c of list) { const k = Math.abs(v - c); if (k < d) { d = k; best = c; } } return best; }
function snapSpan(p, size, list) {  // прилипает либо начало, либо конец — что ближе
  const a = snapNear(p, list), b = snapNear(p + size, list) - size;
  if (a === p && b === p) return p;
  if (a === p) return b; if (b === p) return a;
  return Math.abs(a - p) <= Math.abs(b - p) ? a : b;
}
function aeroZone(px, py, A) {
  const W = A.w, H = A.h, half = Math.round(W / 2), hh = Math.round(H / 2), corner = 60;
  if (py < A.y - 6) return px < corner ? [A.x, A.y, half, hh] : px > W - corner ? [half, A.y, W - half, hh] : 'max';
  if (px <= 2) return py > A.y + H - corner ? [0, A.y + hh, half, H - hh] : [0, A.y, half, H];
  if (px >= W - 3) return py > A.y + H - corner ? [half, A.y + hh, W - half, H - hh] : [half, A.y, W - half, H];
  return null;
}
function wmDrag(e, id, dir) {
  if (e.button !== 0 || (!dir && e.target.closest('button, input, select'))) return;
  e.preventDefault();
  const w = WM.wins[id], s = WM.st[id], el = w.el, A = workArea(), sx = e.clientX, sy = e.clientY;
  let r0;
  if (s.max) {
    if (dir) return;
    r0 = wmFit(wmRect(id)); r0[0] = sx - r0[2] / 2; r0[1] = A.y;  // тащишь развёрнутое окно — оно возвращается к своему размеру
  } else { const b = el.getBoundingClientRect(); r0 = [b.left, b.top, b.width, b.height]; }
  const E = wmEdges(id), tgt = e.target;
  let cur = r0.slice(), zone = null, started = false;
  try { tgt.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
  const move = ev => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!started) {
      if (Math.abs(dx) + Math.abs(dy) < 3) return;
      started = true; el.classList.add('dragging');
      if (s.max) { s.max = false; el.classList.remove('max'); }
    }
    let [x, y, ww, hh] = r0;
    if (!dir) {
      x = snapSpan(x + dx, ww, E.xs); y = Math.max(A.y, snapSpan(y + dy, hh, E.ys));
      zone = aeroZone(ev.clientX, ev.clientY, A);
      const g = zone === 'max' ? [A.x, A.y, A.w, A.h] : zone;
      WM.ghost.classList.toggle('on', !!g); if (g) wmApply(WM.ghost, g);
    } else {
      if (dir.includes('e')) ww = Math.max(WIN_MIN[0], snapNear(x + ww + dx, E.xs) - x);
      if (dir.includes('s')) hh = Math.max(WIN_MIN[1], snapNear(y + hh + dy, E.ys) - y);
      if (dir.includes('w')) { const nx = Math.min(snapNear(x + dx, E.xs), x + ww - WIN_MIN[0]); ww += x - nx; x = nx; }
      if (dir.includes('n')) { const ny = clamp(snapNear(y + dy, E.ys), A.y, y + hh - WIN_MIN[1]); hh += y - ny; y = ny; }
    }
    cur = [x, y, ww, hh];
    wmApply(el, cur);
    if (dir && id === 'editor') edResize();
  };
  const up = () => {
    tgt.removeEventListener('pointermove', move); tgt.removeEventListener('pointerup', up); tgt.removeEventListener('pointercancel', up);
    el.classList.remove('dragging'); WM.ghost.classList.remove('on');
    if (!started) return;
    if (zone === 'max') { wmStore(id, r0); s.max = true; }
    else wmStore(id, zone || cur);
    wmPlace(id); wmSave(); wmResized(id);
  };
  tgt.addEventListener('pointermove', move); tgt.addEventListener('pointerup', up); tgt.addEventListener('pointercancel', up);
}

// =====================================================================
// МЕНЮ: «Файл» и «Окна»
// =====================================================================
const MB = { open: null, drop: null };
function menuItems(which) {
  const n = MT.tracks.length, busy = MT.active || !!MT.bounce;
  if (which === 'file') return [
    ['Новый проект', '', fileNew, busy],
    ['Открыть проект…', 'Ctrl+O', fileOpen, busy],
    ['Сохранить проект…', 'Ctrl+S', fileSave, !n],
    '-',
    ['Сохранить WAV (весь микс)', '', () => exportMix('wav'), !n || busy],
    ['Сохранить MP3 (весь микс)', '', () => exportMix('mp3'), !n || busy],
    ['Сохранить MIDI (ноты всех дорожек)', '', exportMidi, !n],
    ['ZIP для FL Studio (MIDI + каждая дорожка WAV)', '', exportZip, !n || busy],
  ];
  if (which === 'lang') return langList().map(([c, nm]) => [nm, '', () => langSet(c), false, c === langCur()]);
  return Object.keys(WM.wins).map(id => [WM.wins[id].title, '', () => wmToggle(id), false, wmIsOpen(id)])
    .concat(['-', ['Упорядочить окна', '', wmReset], ['Открыть все', '', () => { for (const id in WM.wins) wmOpen(id, true); }], ['Закрыть все', '', wmCloseAll]]);
}
// ---------- язык интерфейса (i18n.js) ----------
function langList() { return window.I18N ? I18N.LANGS : [['ru', 'Русский']]; }
function langCur() { return window.I18N ? I18N.lang : 'ru'; }
function langSet(c) { if (c !== langCur() && window.I18N) { save(); saveTracks(); I18N.set(c); } }
function bindLang() {
  const opts = langList().map(([c, nm]) => `<option value="${c}"${c === langCur() ? ' selected' : ''}>${nm}</option>`).join('');
  for (const id of ['langSel', 'ovLang']) { const s = $(id); if (s) { s.innerHTML = opts; s.onchange = () => langSet(s.value); } }
  const mb = document.querySelector('.mb-item[data-menu="lang"]'); if (mb) mb.textContent = '🌐 ' + (window.I18N ? I18N.name(langCur()) : 'Русский');
}
function menuClose() { if (MB.drop) MB.drop.remove(); MB.drop = null; MB.open = null; document.querySelectorAll('.mb-item.on').forEach(x => x.classList.remove('on')); }
function menuShow(item) {
  const which = item.dataset.menu;
  menuClose();
  MB.open = which; item.classList.add('on');
  const d = document.createElement('div'); d.className = 'mb-drop';
  d.innerHTML = menuItems(which).map((it, i) => it === '-' ? '<hr>' :
    `<button data-i="${i}"${it[3] ? ' disabled' : ''}><span class="mk">${it[4] ? '✓' : ''}</span><span class="lb">${it[0]}</span><span class="kb">${it[1]}</span></button>`).join('');
  const r = item.getBoundingClientRect(); d.style.left = r.left + 'px'; d.style.top = r.bottom + 'px';
  d.onclick = e => {
    const b = e.target.closest('button[data-i]'); if (!b) return;
    const it = menuItems(which)[+b.dataset.i]; menuClose(); it[2]();
  };
  document.body.appendChild(d); MB.drop = d;
}
function bindMenu() {
  const bar = $('menubar'); if (!bar) return;
  bar.querySelectorAll('.mb-item').forEach(it => {
    if (it.dataset.menu === 'set') { it.onclick = () => { menuClose(); wmToggle('settings'); }; return; }
    it.onclick = () => { if (MB.open === it.dataset.menu) menuClose(); else menuShow(it); };
    it.onmouseenter = () => { if (MB.open && MB.open !== it.dataset.menu) menuShow(it); };
  });
  document.addEventListener('pointerdown', e => { if (MB.open && !(e.target instanceof Element && e.target.closest('.mb-drop, .mb-item'))) menuClose(); });
}

// ---------- проект: сохранить / открыть / новый ----------
function projectObj() {
  return { app: SYNTH ? 'Jazz Synth' : 'Jazz Lesson', format: 1, saved: new Date().toISOString(), prog: MT.prog || progToStr(st.prog),
    tempo: MT.tempo || S.tempo, swing: S.swing, nextId: MT.nextId,
    tracks: MT.tracks.map(t => { const o = Object.assign({}, t); delete o.ch; delete o.pIdx; return o; }) };
}
function fileSave() {
  if (!MT.tracks.length) { toast('Пока нечего сохранять — запиши дорожку'); return; }
  download('jazz-project-' + stamp() + '.jazz', new Blob([JSON.stringify(projectObj())], { type: 'application/json' }));
  toast('Проект сохранён. Открыть потом: Файл → Открыть проект', 4000);
}
function mtClearAll() {
  stopBacking(); MT.tracks.forEach(dropChain); MT.tracks = []; MT.prog = null; MT.tempo = null; MT.lastTake = [];
  saveTracks(); renderTracks();
}
function fileNew() {
  if (MT.tracks.length && !confirm(L_('Начать новый проект? Все дорожки будут удалены.\nСохранить их можно через Файл → Сохранить проект.'))) return;
  mtClearAll(); toast('Новый проект: нажми «● Запись», чтобы записать первую дорожку');
}
function fileOpen() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.jazz,.json,application/json';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    f.text().then(txt => {
      const o = JSON.parse(txt);
      if (!o || !Array.isArray(o.tracks)) throw new Error('bad');
      stopBacking(); MT.tracks.forEach(dropChain);
      mtLoadObj(o);
      if (!MT.tracks.length) throw new Error('empty');
      if (o.swing) { S.swing = clamp(+o.swing, 0.5, 0.72); $('swing').value = Math.round(S.swing * 100); }
      MT.lastTake = []; useProjectProg(); saveTracks(); wmOpen('tracks'); renderTracks();
      toast('Открыт проект: ' + MT.tracks.length + ' дорожк' + (MT.tracks.length === 1 ? 'а' : MT.tracks.length < 5 ? 'и' : 'ок') + ', темп ' + S.tempo, 4000);
    }).catch(() => toast('Не получилось открыть: это не файл проекта (.jazz)', 4000));
  };
  inp.click();
}

// ---------- экспорт ----------
function exportMidi() {
  if (!MT.tracks.length) return;
  download('jazz-tracks-' + stamp() + '.mid', new Blob([mtMidiBytes()], { type: 'audio/midi' }));
  toast('MIDI сохранён: перетащи файл в FL Studio — каждая дорожка встанет на свой канал', 5000);
}
const BUSY = { el: null };
function busyShow(title) {
  if (!BUSY.el) {
    BUSY.el = document.createElement('div'); BUSY.el.className = 'busy';
    BUSY.el.innerHTML = '<div class="busy-box"><b class="bt"></b><div class="bbar"><i></i></div><div class="small bi"></div>' +
      '<div class="bbtn"><button class="bstop" title="Сохранить то, что уже прозвучало">■ Хватит, сохранить</button><button class="bx">Отмена</button></div></div>';
    document.body.appendChild(BUSY.el);
    BUSY.el.querySelector('.bx').onclick = () => { if (MT.bounce) { MT.bounce.cancel = true; stopBacking(); } };
    BUSY.el.querySelector('.bstop').onclick = () => { if (MT.bounce) stopBacking(); };
  }
  BUSY.el.querySelector('.bt').textContent = title;
  BUSY.el.classList.remove('hidden'); busyTick();
}
function busyHide() { if (BUSY.el) BUSY.el.classList.add('hidden'); }
function busyTick() {
  const B = MT.bounce; if (!BUSY.el || !B || !ctx) return;
  const total = (MT.endBeat + 3) * bd(), done = clamp(ctx.currentTime - B.from, 0, total), mm = x => Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0');
  BUSY.el.querySelector('.bbar i').style.width = (B.from === Infinity ? 0 : done / total * 100) + '%';
  BUSY.el.querySelector('.bi').textContent = (done <= 0 ? 'Отсчёт' : 'Проигрываю и записываю: ' + mm(done) + ' из ' + mm(total)) +
    '. Звук пишется так, как ты его слышишь — дослушай до конца.';
}
// проигрываем проект и пишем звук «как слышно»: общий микс и (для FL Studio) каждую партию отдельно
function mtRender(opt) {
  return new Promise((resolve, reject) => {
    if (!MT.tracks.length) { reject('empty'); return; }
    startApp(); if (!ctx) { reject('noaudio'); return; }
    if (S.playing) stopBacking();
    const sr = ctx.sampleRate, B = { on: true, from: Infinity, taps: [], cap: opt.capture ? { drums: [], bass: [], comp: [] } : null, resolve, reject, cancel: false };
    const tap = (node, name) => {
      const sp = ctx.createScriptProcessor(4096, 2, 2), sink = gainNode(0), T = { name, node, sp, sink, bufs: [[], []] };
      sp.onaudioprocess = e => {
        // в буфер приходит звук, который прозвучал на два буфера раньше playbackTime (двойная буферизация узла)
        const n = e.inputBuffer.length, t0 = e.playbackTime - 2 * n / sr;
        if (!B.on || t0 + n / sr <= B.from) return;
        const skip = clamp(Math.round((B.from - t0) * sr), 0, n);  // все файлы начинаются ровно с одной и той же доли
        for (let c = 0; c < 2; c++) T.bufs[c].push(e.inputBuffer.getChannelData(c).slice(skip));
      };
      node.connect(sp); sp.connect(sink); sink.connect(ctx.destination);
      B.taps.push(T);
    };
    tap(mst.out, 'mix');
    if (opt.stems) {
      for (const t of MT.tracks) if (trackAudible(t)) tap(trackChain(t).pan, t.name);
      for (const [k, nm] of [['drums', 'Барабаны'], ['bass', 'Бас'], ['comp', 'Аккорды']]) if (st.inst[k]) tap(strips[k].g, nm);
    }
    MT.bounce = B;
    mtPlay();
    B.from = opt.exact ? S.startTime : S.startTime - 0.05;  // без отсчёта; для FL Studio — ровно с первой доли
    busyShow(opt.title || 'Записываю звук');
    renderTracks();
  });
}
function mtBounceDone() {
  const B = MT.bounce; MT.bounce = null; if (!B) return;
  const fin = () => {
    B.on = false;
    for (const T of B.taps) { try { T.node.disconnect(T.sp); } catch (e) { /* ignore */ } T.sp.disconnect(); T.sink.disconnect(); }
    busyHide();
    if (B.cancel) { B.reject('cancel'); toast('Отменено'); }
    else if (!B.taps[0].bufs[0].length) { B.reject('empty'); toast('Файл пустой — ничего не прозвучало'); }
    else B.resolve({ sr: ctx.sampleRate, taps: B.taps, cap: B.cap });
    renderTracks();
  };
  if (B.cancel) fin(); else setTimeout(fin, 1500);  // ещё полторы секунды — хвост реверба и эха
}
function mtBounce() { exportMix('wav'); }
let lameP = null;
function loadLame() {  // MP3-кодировщик lamejs (файл lame.min.js рядом с программой)
  if (window.lamejs) return Promise.resolve(true);
  if (!lameP) lameP = new Promise(res => {
    const s = document.createElement('script'); s.src = 'lame.min.js';
    s.onload = () => res(!!window.lamejs); s.onerror = () => { lameP = null; s.remove(); res(false); };
    document.head.appendChild(s);
  });
  return lameP;
}
function mp3Blob(bufs, sr) {
  const join = list => { const n = list.reduce((a, b) => a + b.length, 0), o = new Int16Array(n); let k = 0; for (const b of list) for (let i = 0; i < b.length; i++) o[k++] = clamp(b[i], -1, 1) * 32767; return o; };
  const L = join(bufs[0]), R = join(bufs[1]), enc = new window.lamejs.Mp3Encoder(2, sr, 192), out = [];
  for (let i = 0; i < L.length; i += 1152) { const b = enc.encodeBuffer(L.subarray(i, i + 1152), R.subarray(i, i + 1152)); if (b.length) out.push(new Uint8Array(b)); }
  const f = enc.flush(); if (f.length) out.push(new Uint8Array(f));
  return new Blob(out, { type: 'audio/mpeg' });
}
async function exportMix(kind) {
  if (!MT.tracks.length) { toast('Сначала запиши хотя бы одну дорожку'); return; }
  if (MT.bounce) { stopBacking(); return; }
  if (kind === 'mp3' && !(await loadLame())) {
    toast('Для MP3 нужна библиотека lamejs (файл lame.min.js рядом с программой). Пока сохрани WAV — FL Studio и плееры его открывают', 7000);
    return;
  }
  let R;
  try { R = await mtRender({ title: kind === 'mp3' ? 'Записываю MP3' : 'Записываю WAV' }); } catch (e) { return; }
  const bufs = R.taps[0].bufs;
  if (kind === 'mp3') download('jazz-mix-' + stamp() + '.mp3', mp3Blob(bufs, R.sr));
  else download('jazz-mix-' + stamp() + '.wav', new Blob([wavBytes(bufs, R.sr)], { type: 'audio/wav' }));
  toast((kind === 'mp3' ? 'MP3' : 'WAV') + ' сохранён — его можно бросить в FL Studio или отправить друзьям', 4000);
}
// ZIP без сжатия (как «отправить → сжатая папка»): открывается в Windows и на Mac без лишних программ
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipBlob(files) {
  const enc = new TextEncoder(), parts = [], cen = [], d = new Date();
  const dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true);
    h.setUint16(26, nm.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), nm, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true);
    c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    cen.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + n;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
const TRANSLIT = ['a', 'b', 'v', 'g', 'd', 'e', 'zh', 'z', 'i', 'y', 'k', 'l', 'm', 'n', 'o', 'p', 'r', 's', 't', 'u', 'f', 'h', 'ts', 'ch', 'sh', 'sch', '', 'y', '', 'e', 'yu', 'ya'];
function fileSafe(x) {  // латиницей: такие имена без сюрпризов открываются везде
  let s = '';
  for (const ch of String(x).toLowerCase()) { const c = ch.charCodeAt(0); s += c >= 0x430 && c <= 0x44F ? TRANSLIT[c - 0x430] : ch === 'ё' ? 'e' : ch; }
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'track';
}
async function exportZip() {
  if (!MT.tracks.length) { toast('Сначала запиши хотя бы одну дорожку'); return; }
  if (MT.bounce) return;
  let R;
  try { R = await mtRender({ stems: true, capture: true, exact: true, title: 'Готовлю проект для FL Studio' }); } catch (e) { return; }
  const enc = new TextEncoder(), base = 'jazz-project-' + stamp() + '/', files = [], cap = R.cap, names = [];
  const extra = [];
  if (cap.bass.length) extra.push({ name: 'Бас', ch: 8, notes: cap.bass });
  if (cap.comp.length) extra.push({ name: 'Аккорды', ch: 10, notes: cap.comp });
  if (cap.drums.length) extra.push({ name: 'Барабаны', ch: 9, notes: cap.drums });
  files.push({ name: base + 'song.mid', data: mtMidiBytes(extra) });
  files.push({ name: base + 'mix.wav', data: new Uint8Array(wavBytes(R.taps[0].bufs, R.sr)) });
  R.taps.slice(1).forEach((T, i) => {
    const fn = 'stems/' + String(i + 1).padStart(2, '0') + '-' + fileSafe(T.name) + '.wav';
    names.push('  ' + fn + ' — ' + T.name);
    files.push({ name: base + fn, data: new Uint8Array(wavBytes(T.bufs, R.sr)) });
  });
  files.push({ name: base + 'project.jazz', data: enc.encode(JSON.stringify(projectObj())) });
  const tempo = S.tempo, txt = `Проект из ${SYNTH ? 'Jazz Synth' : 'Jazz Lesson'}: ${MT.tracks.length} дорож., темп ${tempo}, размер 4/4.
Аккорды: ${MT.prog || progToStr(st.prog)}

СНАЧАЛА: распакуй архив (правый клик по архиву → «Извлечь всё…»).

СПОСОБ 1 — НОТЫ (можно менять звуки, двигать ноты в FL Studio)
1. Открой FL Studio и перетащи файл song.mid в окно программы
   (или меню File → Import → MIDI file… и выбери song.mid).
2. В окошке импорта отметь «Start new project» и «Accept tempo» — темп станет ${tempo}.
3. Каждая партия встанет на свой канал с названием: твои дорожки, а ещё Бас, Аккорды и Барабаны.
   На каналы можно поставить плагин Jazz Lesson Synth — звуки там те же, что в программе.

СПОСОБ 2 — ГОТОВЫЙ ЗВУК (звучит точно как в программе)
1. В FL Studio поставь темп ${tempo} (вверху, поле TEMPO).
2. Выдели все файлы в папке stems и перетащи их в Playlist (окно с дорожками, F5).
   Каждый файл встанет на свою дорожку. Все начинаются ровно с первой доли — двигай их к началу.
3. Громкость и эффекты каждой партии настраиваются в микшере FL Studio (F9).

Файлы:
  song.mid — ноты всех партий (MIDI)
  mix.wav — весь микс одним файлом
${names.join('\n')}
  project.jazz — проект для Jazz Lesson / Jazz Synth (Файл → Открыть проект)
`;
  files.push({ name: base + 'README - FL Studio.txt', data: enc.encode('﻿' + txt.replace(/\n/g, '\r\n')) });
  download(base.slice(0, -1) + '.zip', zipBlob(files));
  toast('ZIP для FL Studio сохранён: распакуй и перетащи song.mid или папку stems в FL Studio. Подробно — в README внутри', 7000);
}

// =====================================================================
// РЕДАКТОР НОТ: пиано-ролл записанной дорожки с привязкой к сетке
// =====================================================================
const SNAPS = [['sw', '1/8 со свингом'], ['0.5', '1/8 ровно'], ['1', '1/4'], ['0.25', '1/16'], ['0.3333', '1/8 триоль'], ['0', 'без сетки']];
const ED = { tid: null, src: null, notes: [], sel: new Set(), ppb: 60, x0: -0.5, y0: 84, rowH: 13, undo: [], redo: [], drag: null,
  lastLen: 1, cv: null, g: null, w: 0, h: 0, dpr: 1, fit: true, born: null };
const ED_KEYS = 46, ED_RUL = 24;
const edX = b => ED_KEYS + (b - ED.x0) * ED.ppb;
const edY = m => ED_RUL + (ED.y0 - m) * ED.rowH;
const edBeat = px => ED.x0 + (px - ED_KEYS) / ED.ppb;
const edMidi = py => ED.y0 - Math.floor((py - ED_RUL) / ED.rowH);
const r3 = x => Math.round(x * 1000) / 1000;
function edTrack() { return MT.tracks.find(t => t.id === ED.tid) || null; }
function edSnapV() { const v = st.progress.edSnap || 'sw'; return v === 'sw' ? 'sw' : +v; }
function edStep() { const g = edSnapV(); return g === 'sw' ? 0.5 : g || 0.25; }
function snapB(b, free, floor) {
  const g = edSnapV();
  if (free || g === 0) return r3(b);
  const pts = g === 'sw' ? [0, S.swing, 1] : null;
  if (pts) {
    const k = Math.floor(b), f = b - k;
    if (floor) return k + (f >= S.swing ? S.swing : 0);
    let best = 0; for (const p of pts) if (Math.abs(f - p) < Math.abs(f - best)) best = p;
    return r3(k + best);
  }
  return r3((floor ? Math.floor(b / g + 1e-6) : Math.round(b / g)) * g);
}
function evToNotes(evs) {
  const on = new Map(), out = [];
  for (const e of evs) {
    if (e[1]) { if (on.has(e[2])) { const n = on.get(e[2]); n.e = Math.max(e[0], n.s + 0.02); out.push(n); } on.set(e[2], { s: e[0], m: e[2], v: e[3] || 90 }); }
    else if (on.has(e[2])) { const n = on.get(e[2]); n.e = Math.max(e[0], n.s + 0.02); out.push(n); on.delete(e[2]); }
  }
  for (const n of on.values()) { n.e = n.s + 0.5; out.push(n); }
  return out.sort((a, b) => a.s - b.s || a.m - b.m);
}
function notesToEv(ns) {
  const ev = [];
  for (const n of ns) ev.push([r3(n.s), 1, n.m, Math.round(n.v)], [r3(n.e), 0, n.m, 0]);
  return cleanEvents(ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]));
}
function edLoad(t) {
  ED.tid = t ? t.id : null; ED.src = t ? t.events : null;
  ED.notes = t ? evToNotes(t.events) : []; ED.sel = new Set(); ED.undo = []; ED.redo = []; ED.fit = true;
}
function edSnapshot() { return ED.notes.map(n => [n.s, n.e, n.m, n.v]); }
function edRestore(a) { ED.notes = a.map(x => ({ s: x[0], e: x[1], m: x[2], v: x[3] })); ED.sel = new Set(); }
function edPush() { ED.undo.push(edSnapshot()); if (ED.undo.length > 200) ED.undo.shift(); ED.redo = []; }
function edCommit() {
  const t = edTrack(); if (!t) return;
  ED.notes.sort((a, b) => a.s - b.s || a.m - b.m);
  t.events = notesToEv(ED.notes); ED.src = t.events; delete t.orig;
  if (MT.playing && S.playing) { const hb = heardBeat() + 1; t.pIdx = 0; while (t.pIdx < t.events.length && t.events[t.pIdx][0] < hb) t.pIdx++; MT.endBeat = mtEnd(); }
  saveTracksSoon(); drawClips(); edBar();
}
function edUndo(redo) {
  const from = redo ? ED.redo : ED.undo, to = redo ? ED.undo : ED.redo;
  if (!from.length) return;
  to.push(edSnapshot()); edRestore(from.pop()); edCommit(); edDraw();
}
function edPreview(m, v) {
  const t = edTrack(); if (!t || !ctx) return;
  const I = INSTR[t.inst] || INSTR.ep, at = ctx.currentTime + 0.01;
  I.voice(m, v || 90, at, trackChain(t).in).release(at + 0.22);
}
function edShow(id) { ED.tid = id; if (wmIsOpen('editor')) edOpen(); else wmOpen('editor'); }
function edOpen() { edSync(); edResize(); }
function edSync() {  // дорожки поменялись снаружи (запись, ⌗, удаление) — редактор подхватывает
  const sel = $('edTrack'); if (!sel) return;
  let t = edTrack();
  if (!t) t = MT.tracks[MT.tracks.length - 1] || null;
  if (!t || t.id !== ED.tid || t.events !== ED.src) edLoad(t);
  sel.innerHTML = MT.tracks.map(x => `<option value="${x.id}"${x.id === ED.tid ? ' selected' : ''}>${escH(x.name)}</option>`).join('') +
    (MT.tracks.length < MT_MAX ? '<option value="new">+ новая пустая дорожка</option>' : '');
  if (!MT.tracks.length) sel.value = 'new';
  edBar(); edDraw();
}
function edBar() {
  const has = !!edTrack();
  for (const id of ['edQuant', 'edDel', 'edPlay']) $(id).disabled = !has;
  $('edDel').disabled = !ED.sel.size;
  $('edUndo').disabled = !ED.undo.length; $('edRedo').disabled = !ED.redo.length;
  $('edPlay').textContent = MT.playing && !MT.active ? '■ Стоп' : '▶ Слушать';
}
function edResize() {
  const cv = ED.cv; if (!cv || !wmIsOpen('editor')) return;
  const wrap = cv.parentElement, w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return;
  ED.dpr = window.devicePixelRatio || 1;
  if (ED.w !== w || ED.h !== h || cv.width !== Math.round(w * ED.dpr)) {
    ED.w = w; ED.h = h; cv.width = Math.round(w * ED.dpr); cv.height = Math.round(h * ED.dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }
  if (ED.fit) edFit();
  edDraw();
}
function edFit() {  // показать все ноты дорожки
  ED.fit = false;
  const ns = ED.notes, end = ns.reduce((a, n) => Math.max(a, n.e), 0);
  const L = Math.max(16, Math.ceil((end + 1) / 4) * 4);
  ED.x0 = -0.25; ED.ppb = clamp((ED.w - ED_KEYS - 10) / (L + 0.25), 14, 160);
  const rows = Math.max(8, Math.floor((ED.h - ED_RUL) / ED.rowH));
  if (ns.length) {
    const lo = Math.min(...ns.map(n => n.m)), hi = Math.max(...ns.map(n => n.m));
    ED.y0 = clamp(Math.round((lo + hi) / 2 + rows / 2), rows + 11, 108);
  } else ED.y0 = clamp(72 + Math.floor(rows / 2), rows + 11, 108);
}
function edDraw() {
  const cv = ED.cv; if (!cv || !wmIsOpen('editor') || !ED.w) return;
  const g = ED.g, W = ED.w, H = ED.h, t = edTrack(), col = t ? t.color : '#e9a93b';
  g.setTransform(ED.dpr, 0, 0, ED.dpr, 0, 0);
  g.fillStyle = '#0c0e11'; g.fillRect(0, 0, W, H);
  const top = ED.y0, bot = edMidi(H - 1);
  // ряды: «чёрные» клавиши темнее, до (C) — с линией
  for (let m = top; m >= bot; m--) {
    const y = edY(m);
    if (!isWhite(m)) { g.fillStyle = '#07080a'; g.fillRect(ED_KEYS, y, W - ED_KEYS, ED.rowH); }
    if (m % 12 === 0) { g.fillStyle = '#2a2f38'; g.fillRect(ED_KEYS, y + ED.rowH - 1, W - ED_KEYS, 1); }
  }
  // сетка: такты, доли и шаг привязки
  const b0 = Math.floor(ED.x0) - 1, b1 = Math.ceil(edBeat(W)) + 1, gs = edSnapV();
  for (let b = b0; b <= b1; b++) {
    if (b % 4 === 0 && b >= 0 && Math.floor(b / 4) % 2 === 1) { g.fillStyle = 'rgba(255,255,255,.018)'; g.fillRect(edX(b), ED_RUL, 4 * ED.ppb, H); }
    const sub = gs === 'sw' ? [S.swing] : gs ? Array.from({ length: Math.round(1 / gs) - 1 }, (_, i) => (i + 1) * gs) : [];
    if (ED.ppb * edStep() >= 7) for (const f of sub) { g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(Math.round(edX(b + f)), ED_RUL, 1, H); }
    g.fillStyle = b % 4 === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.09)';
    g.fillRect(Math.round(edX(b)), ED_RUL, 1, H);
  }
  // ноты
  for (const n of ED.notes) {
    const x = edX(n.s), w = Math.max(3, (n.e - n.s) * ED.ppb), y = edY(n.m) + 1, h = ED.rowH - 2;
    if (x > W || x + w < ED_KEYS || y > H || y + h < ED_RUL) continue;
    const sel = ED.sel.has(n);
    g.globalAlpha = 0.55 + 0.45 * clamp(n.v / 127, 0, 1);
    g.fillStyle = sel ? '#ffffff' : col; g.fillRect(x, y, w, h);
    g.globalAlpha = 1;
    g.fillStyle = sel ? col : 'rgba(0,0,0,.35)'; g.fillRect(x + w - 3, y, 3, h);  // за правый край — длина
    if (sel) { g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
    if (w > 26 && h >= 10) { g.fillStyle = sel ? '#111' : 'rgba(0,0,0,.75)'; g.font = '10px sans-serif'; g.fillText(nameOf(n.m % 12) + (Math.floor(n.m / 12) - 1), x + 3, y + h - 2); }
  }
  // рамка выделения
  const D = ED.drag;
  if (D && D.mode === 'band') {
    g.fillStyle = 'rgba(74,163,255,.15)'; g.strokeStyle = '#4aa3ff';
    const x = Math.min(D.x0, D.x1), y = Math.min(D.y0, D.y1), w = Math.abs(D.x1 - D.x0), h = Math.abs(D.y1 - D.y0);
    g.fillRect(x, y, w, h); g.strokeRect(x + 0.5, y + 0.5, w, h);
  }
  // клавиши слева
  g.fillStyle = '#15171b'; g.fillRect(0, ED_RUL, ED_KEYS, H);
  for (let m = top; m >= bot; m--) {
    const y = edY(m);
    g.fillStyle = isWhite(m) ? '#d9d6cf' : '#22252b'; g.fillRect(isWhite(m) ? 0 : 0, y + 0.5, isWhite(m) ? ED_KEYS - 2 : ED_KEYS - 16, ED.rowH - 1);
    if (m % 12 === 0) { g.fillStyle = '#333'; g.font = '10px sans-serif'; g.fillText(nameOf(0) + (m / 12 - 1), 3, y + ED.rowH - 2); }
  }
  // линейка: номера тактов и аккорды
  g.fillStyle = '#17191e'; g.fillRect(0, 0, W, ED_RUL); g.fillStyle = '#2f343d'; g.fillRect(0, ED_RUL - 1, W, 1);
  g.font = '11px sans-serif';
  for (let b = Math.max(0, b0 - (b0 % 4 + 4) % 4); b <= b1; b += 4) {
    const x = edX(b); if (x < ED_KEYS - 2) continue;
    g.fillStyle = '#9a9ea6'; g.fillText(String(b / 4 + 1), x + 3, 10);
  }
  if (st.prog) {
    let last = '';
    for (let b = Math.max(0, b0); b <= b1; b++) {
      const p = posAtBeat(b), lab = p.chord.label + '|' + p.absSegStart;
      if (lab === last) continue; last = lab;
      const x = edX(p.absSegStart > b - 1 ? p.absSegStart : b); if (x < ED_KEYS - 2) continue;
      g.fillStyle = '#e9a93b'; g.fillText(p.chord.label, x + 3, 21);
    }
  }
  g.fillStyle = '#15171b'; g.fillRect(0, 0, ED_KEYS, ED_RUL);
  g.fillStyle = '#6a6e76'; g.font = '10px sans-serif'; g.fillText(L_('такт'), 6, 15);
  // воспроизведение
  if (S.playing && (MT.playing || MT.active)) {
    const hb = heardBeat(), x = edX(hb);
    if (hb >= 0 && x >= ED_KEYS && x <= W) { g.fillStyle = MT.active ? '#ff5c5c' : '#ffffff'; g.fillRect(x, 0, 1.5, H); }
    if (MT.playing && !ED.drag && hb > 0 && x > W - 20) { ED.x0 = hb - 1; }  // листаем за курсором
  }
  if (!t) {
    g.fillStyle = '#9a9ea6'; g.font = '14px sans-serif';
    g.fillText(L_(MT.tracks.length ? 'Выбери дорожку вверху' : 'Дорожек пока нет. Запиши игру («● Запись») или выбери вверху «+ новая пустая дорожка» и ставь ноты мышкой'), ED_KEYS + 14, ED_RUL + 30);
  }
}
function edHit(px, py) {
  for (let i = ED.notes.length - 1; i >= 0; i--) {
    const n = ED.notes[i], x1 = edX(n.s), x2 = Math.max(x1 + 3, edX(n.e)), y = edY(n.m);
    if (py >= y && py < y + ED.rowH && px >= x1 - 1 && px <= x2 + 1) return { n, edge: px >= x2 - Math.min(8, Math.max(4, (x2 - x1) / 3)) };
  }
  return null;
}
function edDelete(list) {
  if (!list.length) return;
  edPush();
  const kill = new Set(list);
  ED.notes = ED.notes.filter(n => !kill.has(n)); ED.sel = new Set([...ED.sel].filter(n => !kill.has(n)));
  edCommit(); edDraw();
}
function edNewTrack() {
  if (MT.tracks.length >= MT_MAX) return null;
  if (!MT.tracks.length) { MT.prog = progToStr(st.prog); MT.tempo = S.tempo; }
  const t = newTrack(SND.inst, curFx(), [], 'Ноты: ' + INSTR[SND.inst].name);
  saveTracks(); renderTracks();
  return t;
}
function bindEditor() {
  const cv = $('edCanvas'); if (!cv) return;
  ED.cv = cv; ED.g = cv.getContext('2d');
  $('edSnap').innerHTML = SNAPS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  $('edSnap').value = st.progress.edSnap || 'sw';
  $('edSnap').onchange = () => { st.progress.edSnap = $('edSnap').value; save(); edDraw(); };
  $('edTrack').onchange = () => {
    const v = $('edTrack').value;
    if (v === 'new') { const t = edNewTrack(); if (t) { edLoad(t); toast('Пустая дорожка со звуком «' + INSTR[t.inst].name + '»: кликай по сетке — появятся ноты', 4500); } }
    else edLoad(MT.tracks.find(t => t.id === +v));
    edSync(); edResize();
  };
  $('edUndo').onclick = () => edUndo(false);
  $('edRedo').onclick = () => edUndo(true);
  $('edDel').onclick = () => edDelete([...ED.sel]);
  $('edQuant').onclick = () => {
    const list = ED.sel.size ? [...ED.sel] : ED.notes; if (!list.length) return;
    edPush();
    for (const n of list) { const len = n.e - n.s, s = snapB(n.s); n.s = Math.max(0, s); n.e = n.s + Math.max(0.05, len); }
    edCommit(); edDraw(); toast('Ноты выровнены по сетке «' + SNAPS.find(x => x[0] === (st.progress.edSnap || 'sw'))[1] + '»');
  };
  const zoom = (k, px) => { const b = edBeat(px == null ? (ED_KEYS + ED.w) / 2 : px); ED.ppb = clamp(ED.ppb * k, 8, 400); ED.x0 = b - ((px == null ? (ED_KEYS + ED.w) / 2 : px) - ED_KEYS) / ED.ppb; edDraw(); };
  $('edZoomIn').onclick = () => zoom(1.25); $('edZoomOut').onclick = () => zoom(0.8);
  $('edPlay').onclick = () => { if (MT.playing && !MT.active) stopBacking(); else mtPlay(); edBar(); };
  if (window.ResizeObserver) new ResizeObserver(() => edResize()).observe(cv.parentElement);
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    const p = pos(e); startApp();
    let t = edTrack();
    if (e.button === 2) { const h = edHit(p.x, p.y); if (h) edDelete(ED.sel.has(h.n) ? [...ED.sel] : [h.n]); return; }
    if (e.button !== 0) return;
    if (p.y < ED_RUL) {  // линейка: играть с этого такта
      if (!MT.tracks.length) return;
      const bar = Math.max(0, Math.floor(edBeat(p.x) / 4));
      if (S.playing) stopBacking(); useProjectProg(); mtStartPlayback(bar * 4); edBar(); return;
    }
    if (p.x < ED_KEYS) { if (t) edPreview(edMidi(p.y), 90); return; }
    if (!t) { t = edNewTrack(); if (!t) return; edLoad(t); edSync(); }
    const h = edHit(p.x, p.y), b = edBeat(p.x), m = clamp(edMidi(p.y), 21, 108);
    if (!h && e.shiftKey) { ED.drag = { mode: 'band', x0: p.x, y0: p.y, x1: p.x, y1: p.y, base: new Set(ED.sel) }; cv.setPointerCapture(e.pointerId); return; }
    edPush();
    let n = h && h.n, created = false, toggle = false;
    if (!n) {
      const s = Math.max(0, snapB(b, e.altKey, true));
      n = { s, e: s + ED.lastLen, m, v: 90 }; ED.notes.push(n); ED.sel = new Set([n]); created = true; ED.born = { n, at: performance.now() };
    } else if (e.shiftKey) { if (ED.sel.has(n)) toggle = true; else ED.sel.add(n); }
    else if (!ED.sel.has(n)) ED.sel = new Set([n]);
    edPreview(n.m, n.v);
    ED.drag = { mode: h && h.edge ? 'len' : 'move', n, b0: b, m0: edMidi(p.y), moved: false, created, toggle, lastM: n.m,
      orig: [...ED.sel].map(x => [x, x.s, x.e, x.m]) };
    cv.setPointerCapture(e.pointerId);
    edBar(); edDraw();
  });
  cv.addEventListener('pointermove', e => {
    const p = pos(e), D = ED.drag;
    if (!D) {
      const h = p.y >= ED_RUL && p.x >= ED_KEYS ? edHit(p.x, p.y) : null;
      cv.style.cursor = p.y < ED_RUL ? 'pointer' : p.x < ED_KEYS ? 'default' : h ? (h.edge ? 'ew-resize' : 'grab') : 'crosshair';
      return;
    }
    if (D.mode === 'band') {
      D.x1 = p.x; D.y1 = p.y;
      const xa = Math.min(D.x0, D.x1), xb = Math.max(D.x0, D.x1), ya = Math.min(D.y0, D.y1), yb = Math.max(D.y0, D.y1);
      ED.sel = new Set(D.base);
      for (const n of ED.notes) { const y = edY(n.m); if (edX(n.e) >= xa && edX(n.s) <= xb && y + ED.rowH >= ya && y <= yb) ED.sel.add(n); }
      edDraw(); return;
    }
    const db = edBeat(p.x) - D.b0, free = e.altKey;
    const P = D.orig.find(o => o[0] === D.n);
    if (D.mode === 'move') {
      let delta = snapB(P[1] + db, free) - P[1];
      delta = Math.max(delta, -Math.min(...D.orig.map(o => o[1])));
      let dm = edMidi(p.y) - D.m0;
      dm = clamp(dm, 21 - Math.min(...D.orig.map(o => o[3])), 108 - Math.max(...D.orig.map(o => o[3])));
      for (const [x, s, en, m] of D.orig) { x.s = r3(s + delta); x.e = r3(en + delta); x.m = m + dm; }
      if (delta || dm) D.moved = true;
      if (D.n.m !== D.lastM) { D.lastM = D.n.m; edPreview(D.n.m, D.n.v); }
      cv.style.cursor = 'grabbing';
    } else {
      const minL = free || !edSnapV() ? 0.05 : Math.min(edStep(), 0.25);
      const ne = Math.max(P[1] + minL, snapB(P[2] + db, free)), dl = ne - P[2];
      for (const [x, s, en] of D.orig) x.e = r3(Math.max(s + minL, en + dl));
      if (dl) D.moved = true;
    }
    edDraw();
  });
  const end = () => {
    const D = ED.drag; if (!D) return;
    ED.drag = null;
    if (D.mode !== 'band') {
      if (!D.moved && !D.created) { ED.undo.pop(); if (D.toggle) ED.sel.delete(D.n); }
      else { if (D.mode === 'len' || D.created) ED.lastLen = r3(D.n.e - D.n.s); edCommit(); }
    }
    edBar(); edDraw();
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('dblclick', e => {
    const p = pos(e), h = edHit(p.x, p.y);
    if (!h) return;
    if (ED.born && ED.born.n === h.n && performance.now() - ED.born.at < 700) return;  // это нота, которую только что поставили первым кликом
    edDelete([h.n]);
  });
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) { const r = cv.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left); return; }
    const rows = Math.floor((ED.h - ED_RUL) / ED.rowH);
    if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) ED.x0 = Math.max(-1, ED.x0 + (e.deltaX || e.deltaY) / ED.ppb);
    else ED.y0 = clamp(ED.y0 - Math.sign(e.deltaY) * 3, rows + 11, 108);
    edDraw();
  }, { passive: false });
}
// клавиши редактора: работают, когда последним щёлкали по окну «Редактор нот»
function edKeys(e) {
  if (WM.top !== 'editor' || !wmIsOpen('editor') || isTyping(e)) return false;
  const k = e.code, ctl = e.ctrlKey || e.metaKey;
  if (ctl && k === 'KeyZ') { edUndo(e.shiftKey); }
  else if (ctl && k === 'KeyY') { edUndo(true); }
  else if (ctl && k === 'KeyA') { ED.sel = new Set(ED.notes); edBar(); edDraw(); }
  else if (!ctl && (k === 'Delete' || k === 'Backspace')) edDelete([...ED.sel]);
  else if (!ctl && /^Arrow/.test(k) && ED.sel.size) {
    edPush();
    const list = [...ED.sel];
    if (k === 'ArrowUp' || k === 'ArrowDown') {
      const d = (k === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1);
      if (list.every(n => n.m + d >= 21 && n.m + d <= 108)) list.forEach(n => { n.m += d; });
      edPreview(list[0].m, list[0].v);
    } else {
      const dir = k === 'ArrowRight' ? 1 : -1, first = list.reduce((a, n) => n.s < a.s ? n : a, list[0]);
      const ns = Math.max(0, e.altKey ? first.s + dir * 0.05 : snapB(first.s + dir * edStep() * 1.0001, false)), d = ns - first.s;
      if (list.every(n => n.s + d >= 0)) list.forEach(n => { n.s = r3(n.s + d); n.e = r3(n.e + d); });
    }
    edCommit(); edDraw();
  } else if (k === 'Escape') { ED.sel = new Set(); edBar(); edDraw(); }
  else return false;
  e.preventDefault();
  return true;
}

// =====================================================================
// СТАРТ
// =====================================================================
let started = false;
function startApp() {
  if (started) { initAudio(); return; }
  started = true;
  $('overlay').classList.add('hidden');
  initAudio();
  initMIDI();
}

function bindUI() {
  $('btnStartApp').onclick = startApp;
  $('themeTog').onclick = () => {
    st.progress.theme = monkeyOn() ? 'classic' : 'monkey'; save(); applyTheme();
    if (monkeyOn()) toast('Дизайн «Обезьяны»: чем крупнее обезьяна, тем ниже звук', 3500);
  };
  $('btnPlay').onclick = togglePlay;
  const userTempo = v => { setTempo(v); if (MT.tracks.length) { MT.tempo = S.tempo; saveTracksSoon(); } };  // темп запоминается вместе с дорожками
  $('tempo').onchange = () => userTempo($('tempo').value);
  $('tempoSlider').oninput = () => userTempo($('tempoSlider').value);
  $('swing').oninput = () => { S.swing = +$('swing').value / 100; };
  document.querySelectorAll('button.tog').forEach(b => b.onclick = () => { st.inst[b.dataset.inst] = !st.inst[b.dataset.inst]; updateTransportUI(); });
  $('btnRec').onclick = () => { mtRecord(); renderTracks(); };
  $('btnPlayRec').onclick = () => { if (MT.playing && !MT.active) stopBacking(); else mtPlay(); renderTracks(); };
  $('midiInput').onchange = () => { st.progress.midiIn = $('midiInput').value; save(); midiPanic(); };
  if ($('midiRescan')) $('midiRescan').onclick = () => { startApp(); midiPanic(); refreshInputs(); toast('MIDI переподключено, зависшие ноты сняты'); };
  bindTracks(); bindKnobs(); bindMenu(); bindEditor(); bindLang();
  ['volUser', 'volDrums', 'volBass', 'volComp', 'volRev'].forEach(id => {
    if (st.progress.vols[id] != null) $(id).value = st.progress.vols[id];
    $(id).oninput = () => { st.progress.vols[id] = +$(id).value; applyVolumes(); save(); };
  });
  $('noteNames').value = st.progress.names;
  $('noteNames').onchange = () => { st.progress.names = $('noteNames').value; save(); updateKeyLabels(); nowKey = ''; };
  $('showScale').onchange = () => { st.show.scale = $('showScale').checked; dirty.keys = true; nowKey = ''; };
  $('showChord').onchange = () => { st.show.chord = $('showChord').checked; dirty.keys = true; };
  $('showGuide').onchange = () => { st.show.guide = $('showGuide').checked; dirty.keys = true; };
  $('lessons').onclick = e => { const li = e.target.closest('.li'); if (li) loadLesson(li.dataset.id); };
  $('grid').onclick = e => {
    const sp = e.target.closest('span[data-seg]'), bar = e.target.closest('.bar');
    if (sp) st.staticSeg = +sp.dataset.seg;
    else if (bar) st.staticSeg = st.prog.segs.find(s => s.bar === +bar.dataset.bar).idx;
    nowKey = ''; dirty.keys = true;
  };
  $('goals').onclick = e => {
    const el = e.target.closest('.goal.manual'); if (!el) return;
    const i = +el.dataset.i, saved = lessonGoalsSaved(st.lesson.id);
    saved[i] = !saved[i]; save();
    if (st.lesson.goals.every((g, k) => saved[k]) && !st.progress.done[st.lesson.id]) {
      st.progress.done[st.lesson.id] = true; save(); renderLessonList(); toast('Урок пройден! Можно идти дальше →', 4000);
    }
    renderGoals();
  };
  $('btnReset').onclick = () => { resetA(); CR.last = null; renderGoals(true); toast('Статистика сброшена'); };
  $('btnDone').onclick = () => { st.progress.done[st.lesson.id] = !st.progress.done[st.lesson.id]; save(); renderLessonList(); };
  $('btnNext').onclick = () => { const i = LESSONS.indexOf(st.lesson); if (i < LESSONS.length - 1) loadLesson(LESSONS[i + 1].id); };
  $('btnCR').onclick = () => { startApp(); setCR(!CR.on); };
  window.addEventListener('resize', () => { sizeRoll(); });
  // чтобы пробел не «нажимал» последнюю кнопку
  document.addEventListener('click', e => { const b = e.target.closest('button, summary'); if (b) b.blur(); });
}

let frame = 0;
function loop() {
  requestAnimationFrame(loop);
  frame++;
  const hb = ctx && S.playing ? heardBeat() : null;
  const th = ctx ? ctx.currentTime - lat() : 0;
  updateNow(hb);
  if (ctx) {
    if (CR.on && hb !== null) crEvaluate(hb);
    updateCRStatus(hb);
    checkPhrases(th);
    checkChoruses(hb);
    drawRoll(th);
  }
  renderKeys();
  if (frame % 15 === 0) renderAutoInfo();
  if (MT.open && S.playing && frame % 3 === 0) drawClips();
  if (S.playing && frame % 2 === 0 && wmIsOpen('editor')) edDraw();
  if (MT.bounce && frame % 10 === 0) busyTick();
  if (frame % 10 === 0 && (dirty.goals || dirty.stats)) { renderGoals(); renderStats(); dirty.goals = dirty.stats = false; }
}

function init() {
  wmInit();
  loadTracks();
  resetA();
  buildPiano();
  buildFreeControls();
  buildDrawer();
  bindUI();
  applyTheme();
  renderTracks();
  sizeRoll();
  updateKbOct();
  loadLesson(SYNTH ? 'free' : st.progress.last);
  renderStats();
  loop();
  // в настольной программе (Electron) звук разрешён без клика — стартуем сразу
  if (/Electron/.test(navigator.userAgent)) startApp();
  if (window.I18N) I18N.start();  // перевод страницы на выбранный язык (русский остаётся как есть)
  document.addEventListener('pointerdown', () => { if (ctx && ctx.state !== 'running') ctx.resume(); });
  // для отладки из консоли
  window.JL = { st, S, CR, REC, MT, U, SND, INSTR, KNOBS, PM, curFx, onMidi, midiPanic, knobCfg, mtRecord, mtPlay, mtMidiBytes, wavBytes, WM, wmOpen, wmIsOpen, ED, edShow, edCommit, evToNotes, notesToEv, zipBlob, crc32, projectObj, mtLoadObj, mtRender, exportZip, exportMix, loadLame, mp3Blob, langSet, bindLang, eqCurve, trackChain, renderTracks, selectInst, get fx() { return fx; }, get ctx() { return ctx; }, get A() { return A; }, get strips() { return strips; }, US, SYNTH, harmonyPcs, snapMidi, noteOn, noteOff, startBacking, stopBacking, parseProg, detectChord, posAtBeat, startApp };
}
init();
})();
