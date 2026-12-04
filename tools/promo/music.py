"""Музыка для рекламного ролика: чистый чиловый lo-fi / chillhop, 86 BPM, 20 секунд.

Всё синтезируется здесь (numpy, без сэмплов): джазовые аккорды на электропиано (FM), мягкий пэд,
чистый саб-бас, аккуратные барабаны со свингом, мелодия на калимбе. Без треска винила и шума плёнки.
Такт = 2,79 с: смены сцен в ролике стоят ровно на тактах, и на каждой смене — переход с эффектом:
  0:02.8  фильтр открывается (вступление звучит «из-за стены») + обратный реверб в долю
  0:05.6  эхо: нота калимбы улетает повторами, барабаны на долю замолкают
  0:08.4  фильтр: весь микс уходит в «подушку» с резонансом и открывается на долю
  0:11.2  реверб: снейр в огромный зал + обратный реверб аккорда, барабаны замолкают
  0:14.0  эхо на аккорде
  0:16.7  фильтр снизу: низ уходит, на долю возвращается весь бас
  0:18.5  финал: последний аккорд в реверб и эхо, звенит до конца
Пишет music.wav и music_beats.json (времена бочки, снейра и хэтов — по ним «танцует» графика).

Запуск:  python tools/promo/music.py [папка]   (по умолчанию dist/promo)
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np

SR = 48000
BPM = 86
BEAT = 60 / BPM
BAR = 4 * BEAT
SWING = 0.58
DUR = 20.6
N = int(DUR * SR)
OUTRO = 6 * BAR + 2.5 * BEAT          # финальная сцена ролика
rng = np.random.default_rng(11)


def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def t_(n):
    return np.arange(n) / SR


def fft_filter(x, lo=None, hi=None, slope=4):
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR) + 1e-9
    g = np.ones_like(f)
    if lo:
        g *= 1 / np.sqrt(1 + (lo / f) ** (2 * slope))
    if hi:
        g *= 1 / np.sqrt(1 + (f / hi) ** (2 * slope))
    return np.fft.irfft(X * g, n)


def place(buf, sig, at, gain=1.0, pan=0.0):
    """mono → стерео с панорамой; stereo (n, 2) кладётся как есть."""
    i = int(round(at * SR))
    if i >= len(buf) or i + len(sig) <= 0:
        return
    j = min(len(buf), i + len(sig))
    s = sig[: j - i] * gain
    if s.ndim == 2:
        buf[i:j] += s
        return
    a = (pan + 1) * np.pi / 4
    buf[i:j, 0] += s * np.cos(a) * 1.414
    buf[i:j, 1] += s * np.sin(a) * 1.414


def sw(beat):
    b = np.floor(beat)
    fr = beat - b
    return b + (SWING if abs(fr - 0.5) < 1e-6 else fr)


def at(bar, beat):
    return bar * BAR + sw(beat) * BEAT


# ---------------- инструменты (чистые) ----------------
def epiano(m, ln, vel=1.0):
    """электропиано: мягкий FM, тёплая вторая гармоника, без резкого «колокольчика»."""
    n = int((ln + 1.6) * SR); t = t_(n)
    f = mtof(m)
    idx = (0.9 * vel + 0.2) * np.exp(-t * 4.0) + 0.08
    s = np.sin(2 * np.pi * f * t + np.sin(2 * np.pi * f * t) * idx)
    s += 0.12 * np.sin(4 * np.pi * f * t) * np.exp(-t * 3)
    s += 0.035 * np.sin(2 * np.pi * f * 7 * t) * np.exp(-t * 40) * vel
    env = np.minimum(1, t / 0.004) * np.exp(-t * 1.1)
    rel = np.clip((ln + 0.35 - t) / 0.5, 0, 1)
    return s * env * rel * vel


def chord(ms, ln, vel=0.8, strum=0.016):
    n = int((ln + 1.7) * SR)
    s = np.zeros(n)
    for k, m in enumerate(ms):
        e = epiano(m, ln, vel * (0.88 + 0.12 * rng.random()))
        i = int(k * strum * SR)
        s[i:i + len(e)] += e[: n - i]
    return s / len(ms) ** 0.6


def pad(ms, ln):
    """мягкий пэд: по три чуть расстроенных синуса на ноту, медленная атака."""
    n = int((ln + 1.0) * SR); t = t_(n)
    s = np.zeros(n)
    for m in ms:
        for c in (-5, 0, 5):
            f = mtof(m) * 2 ** (c / 1200)
            s += np.sin(2 * np.pi * f * t + rng.random() * 6.28)
    env = np.minimum(1, t / 0.7) * np.clip((ln + 0.9 - t) / 0.9, 0, 1)
    return fft_filter(s * env, hi=2500, slope=2) / (3 * len(ms))


def sub(m, ln):
    n = int(ln * SR); t = t_(n)
    f = mtof(m)
    s = np.sin(2 * np.pi * f * t) + 0.12 * np.sin(4 * np.pi * f * t)
    env = np.minimum(1, t / 0.012) * np.clip((ln - t) / 0.1, 0, 1) * (0.8 + 0.2 * np.exp(-t * 3))
    return s * env


def kick():
    n = int(0.45 * SR); t = t_(n)
    f = 46 + 75 * np.exp(-t * 32)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    s += np.sin(2 * np.pi * 1800 * t) * np.exp(-t * 400) * 0.05   # мягкий щелчок, без шума
    return s * 0.85


def snare():
    n = int(0.35 * SR); t = t_(n)
    body = (np.sin(2 * np.pi * 196 * t) + 0.5 * np.sin(2 * np.pi * 330 * t)) * np.exp(-t * 24)
    nz = fft_filter(rng.standard_normal(n), lo=1800, hi=7500, slope=3) * np.exp(-t * 32)
    nz /= np.max(np.abs(nz))
    return (body * 0.55 + nz * 0.32) * np.minimum(1, t / 0.001)


def hat(vel=1.0):
    n = int(0.04 * SR); t = t_(n)
    nz = fft_filter(rng.standard_normal(n), lo=7500, hi=13000, slope=4)
    s = nz * np.exp(-t * 110)
    return s / (np.max(np.abs(s)) + 1e-9) * 0.16 * vel


def kalimba(m, ln=1.3):
    n = int(ln * SR); t = t_(n)
    f = mtof(m)
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 22) + 0.12 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6)
    env = np.minimum(1, t / 0.002) * np.exp(-t * 3.0)
    return s * env * 0.6


# ---------------- эффекты ----------------
def ir(sec, seed):
    r = np.random.default_rng(seed)
    n = int(sec * SR); t = t_(n)
    h = r.standard_normal((n, 2)) * np.exp(-t * 6.9 / sec)[:, None]
    for c in range(2):
        h[:, c] = fft_filter(h[:, c], lo=180, hi=6500, slope=2)
    pre = int(0.02 * SR)
    return np.vstack([np.zeros((pre, 2)), h])


def conv(x, h):
    """x (n,) или (n,2), h (m,2) → (n+m, 2)"""
    if x.ndim == 1:
        x = np.stack([x, x], 1)
    m = len(x) + len(h)
    return np.stack([np.fft.irfft(np.fft.rfft(x[:, c], m) * np.fft.rfft(h[:, c], m), m) for c in range(2)], 1)


def reverb(x, sec=2.4, wet=0.3, seed=1):
    y = conv(x, ir(sec, seed))[: len(x)]
    y *= (np.sqrt(np.mean(x ** 2)) + 1e-9) / (np.sqrt(np.mean(y ** 2)) + 1e-9)
    return x + y * wet


def big_verb(x, sec=4.5, seed=3):
    """«выстрел» в огромный зал: возвращает только хвост, той же громкости, что и сигнал."""
    y = conv(x, ir(sec, seed))
    return y * (np.max(np.abs(x)) + 1e-9) / (np.max(np.abs(y)) + 1e-9) * 0.9


def rev_swell(sig, length):
    """обратный реверб: хвост звука, развёрнутый задом наперёд, нарастает к доле."""
    y = big_verb(sig, 3.5, 7)[: int(length * SR)]
    return y[::-1] * np.linspace(0, 1, len(y))[:, None] ** 1.5


def echo(send, delay, fb=0.5, n=9, hi=3500):
    """пинг-понг эхо: повторы по очереди слева и справа, каждый тише и глуше."""
    x = send.mean(1) if send.ndim == 2 else send
    x = fft_filter(x, lo=250, hi=hi, slope=2)
    out = np.zeros((len(x), 2))
    d = int(delay * SR)
    for k in range(1, n + 1):
        if k * d >= len(x):
            break
        y = x[: len(x) - k * d] * fb ** (k - 1)
        if k > 2:
            y = fft_filter(y, hi=hi * 0.85 ** k, slope=1)
        out[k * d:, k % 2] += y
        out[k * d:, 1 - k % 2] += y * 0.25
    return out


def tv_filter(x, lp, hp, res):
    """фильтр, который меняется во времени (STFT): lp/hp/res — функции времени (Гц, Гц, 0…1)."""
    n, hop = 2048, 512
    win = np.sqrt(np.hanning(n + 1)[:-1])
    f = np.fft.rfftfreq(n, 1 / SR) + 1e-9
    pad_ = np.vstack([np.zeros((n, 2)), x, np.zeros((n, 2))])
    out = np.zeros_like(pad_)
    norm = np.zeros(len(pad_))
    for s in range(0, len(pad_) - n, hop):
        tc = (s + n / 2 - n) / SR
        fl, fh, r = lp(tc), hp(tc), res(tc)
        g = 1 / np.sqrt(1 + (f / fl) ** 8) / np.sqrt(1 + (fh / f) ** 8)
        if r > 0:
            for fc in ([fl] if fl < 15000 else []) + ([fh] if fh > 30 else []):
                g = g * (1 + r * 1.3 * np.exp(-np.log2(f / fc) ** 2 / 0.05))
        for c in range(2):
            out[s:s + n, c] += np.fft.irfft(np.fft.rfft(pad_[s:s + n, c] * win) * g, n) * win
        norm[s:s + n] += win ** 2
    out /= np.maximum(norm, 1e-6)[:, None]
    return out[n:n + len(x)]


def expsweep(t, t0, t1, f0, f1):
    k = min(1.0, max(0.0, (t - t0) / (t1 - t0)))
    return f0 * (f1 / f0) ** k


# ---------------- аранжировка ----------------
def main(out_dir):
    out_dir = Path(out_dir)
    keys = np.zeros((N, 2)); pads = np.zeros((N, 2)); bass = np.zeros((N, 2)); drums = np.zeros((N, 2))
    mel = np.zeros((N, 2)); esend = np.zeros((N, 2)); vsend = np.zeros((N, 2)); fx = np.zeros((N, 2))

    # Dbmaj9 – Cm9 – Bbm9 – Fm9
    prog = [([49, 53, 56, 60, 63], 37), ([48, 51, 55, 58, 62], 36), ([46, 49, 53, 56, 60], 34), ([53, 56, 60, 63, 67], 29)]
    for bar in range(0, 7):
        ch, root = prog[bar % 4]
        last = bar == 6
        place(pads, pad([m + 12 for m in ch[1:4]], BAR if not last else 2.5 * BEAT), at(bar, 0), 0.5)
        place(keys, chord(ch, BEAT * 1.6, 0.85), at(bar, 0), 0.5, -0.15)
        if not last:
            place(keys, chord(ch[1:], BEAT * 0.9, 0.6), at(bar, 2.5), 0.38, 0.2)
        if bar % 2 == 1 and not last:
            place(keys, chord(ch[2:], BEAT * 0.4, 0.5), at(bar, 3.5), 0.3, 0.25)
        if bar >= 1:
            place(bass, sub(root + 12, BEAT * 2.4), at(bar, 0), 0.55)
            if not last:
                place(bass, sub(root + 12, BEAT * 0.9), at(bar, 2.5), 0.45)
                place(bass, sub(root + 19 if bar % 2 else root + 15, BEAT * 0.45), at(bar, 3.5), 0.35)
    # 0:14 — аккорд на «и» четвёртой доли 5-го такта уходит в эхо
    st = chord(prog[0][0][2:], BEAT * 0.4, 0.6)
    place(keys, st, at(4, 3.5), 0.3, 0.2)
    place(esend, st, at(4, 3.5), 0.55)

    # финал: широкий аккорд в реверб и эхо
    fin = [41, 53, 56, 60, 63, 67, 72]
    fc = chord(fin, 1.8, 0.9, 0.03)
    place(keys, fc, OUTRO, 0.55)
    place(vsend, fc, OUTRO, 0.6)
    place(pads, pad([65, 68, 72, 75], 1.8), OUTRO, 0.55)
    place(bass, sub(41, 1.6), OUTRO, 0.45)

    # барабаны; перед переходами «эхо» (0:05.6) и «реверб» (0:11.2) — тишина на последней доле
    K, S = kick(), snare()
    breaks = [(2 * BAR - BEAT, 2 * BAR), (4 * BAR - BEAT, 4 * BAR)]
    kicks, snares, hats = [], [], []
    free = lambda tt: tt < OUTRO - 0.02 and not any(a <= tt < b for a, b in breaks)
    for bar in range(1, 7):
        for b in ([0, 1.5, 2.5] if bar % 2 else [0, 1.75, 2.5]):
            tt = at(bar, b)
            if free(tt):
                place(drums, K, tt, 0.95); kicks.append(tt)
        for b in (1, 3):
            tt = at(bar, b) + 0.012
            if free(tt):
                place(drums, S, tt, 0.6, 0.05); snares.append(tt)
        for k in range(8):
            tt = at(bar, k * 0.5)
            if free(tt):
                place(drums, hat((1.0 if k % 2 else 0.6) * (0.9 + 0.2 * rng.random())), tt, 0.5, 0.3); hats.append(tt)
    place(drums, K, OUTRO, 0.9); kicks.append(OUTRO)
    # 0:11 — последний снейр перед паузой улетает в огромный зал
    place(vsend, S, at(3, 2) + 0.012, 0.9)

    # калимба: мелодия на два такта, на третьем круге — выше
    motif = [(0, 75), (0.5, 72), (1, 70), (2, 68), (2.5, 70), (3.5, 72),
             (4, 75), (4.5, 77), (5, 75), (6, 72), (7, 70)]
    for rep, bar in enumerate(range(1, 7, 2)):
        for b, m in motif:
            bb, bt = bar + int(b // 4), b % 4
            if at(bb, bt) >= OUTRO - 0.05:
                continue
            place(mel, kalimba(m + (12 if rep == 2 and b < 2 else 0)), at(bb, bt), 0.32, 0.3 if int(b * 2) % 2 else -0.2)
    # 0:05.6 — нота калимбы в паузе улетает в эхо
    k = kalimba(79, 1.0)
    place(mel, k, at(1, 3.5), 0.32, 0.2)
    place(esend, k, at(1, 3.5), 0.8)
    # вступление: калимба вдалеке
    for b, m in [(0, 72), (1, 75), (2.5, 77), (3, 79)]:
        place(mel, kalimba(m), at(0, b), 0.22)
    # финал: арпеджио калимбы в эхо
    for j, m in enumerate([72, 75, 79, 84]):
        kk = kalimba(m, 1.6)
        place(mel, kk, OUTRO + 0.12 * j, 0.24, -0.3 + 0.2 * j)
        place(esend, kk, OUTRO + 0.12 * j, 0.5)

    # обратный реверб к долям 0:02.8, 0:11.2 и 0:18.5
    for target, ch in ((BAR, prog[1][0]), (4 * BAR, prog[0][0]), (OUTRO, fin)):
        s_ = rev_swell(chord(ch, 1.0, 0.8), 1.6)
        place(fx, s_, target - len(s_) / SR, 0.5)

    # дыхание: клавиши и пэд чуть приседают под бочку
    duck = np.ones(N)
    for tt in kicks:
        i = int(tt * SR); n = min(int(0.3 * SR), N - i)
        duck[i:i + n] = np.minimum(duck[i:i + n], 1 - 0.25 * np.exp(-t_(n) * 10))
    keys *= duck[:, None]; pads *= duck[:, None]

    keys = reverb(keys, 2.2, 0.28, 1)
    pads = reverb(pads, 3.0, 0.35, 2)
    mel = reverb(mel, 2.8, 0.35, 4)
    drums = reverb(drums, 0.9, 0.08, 5)
    fx += echo(esend, BEAT * 0.75, 0.5) * 0.55
    fx += big_verb(vsend, 4.5, 3)[:N] * 0.45

    mix = keys * 1.0 + pads * 0.55 + bass * 0.48 + drums * 0.8 + mel * 0.95 + fx

    # фильтр-переходы на весь микс
    def lp(tt):
        if tt < BAR:  # вступление «из-за стены», открывается к доле
            return 700.0 if tt < BAR - 0.9 else expsweep(tt, BAR - 0.9, BAR - 0.02, 700, 20000)
        if 2 * BAR + 2 * BEAT <= tt < 3 * BAR:
            return expsweep(tt, 2 * BAR + 2 * BEAT, 3 * BAR - 0.05, 20000, 450)
        return 20000.0

    def hp(tt):
        if 5 * BAR + 2 * BEAT <= tt < 6 * BAR:
            return expsweep(tt, 5 * BAR + 2 * BEAT, 6 * BAR - 0.05, 20, 900)
        return 20.0

    def res(tt):
        if 2 * BAR + 2 * BEAT <= tt < 3 * BAR or 5 * BAR + 2 * BEAT <= tt < 6 * BAR:
            return 0.8
        return 0.35 if tt < BAR else 0.0

    mix = tv_filter(mix, lp, hp, res)
    mix = np.tanh(mix * 0.9) / 0.9   # мягкое «склеивание» без перегруза
    mix *= 0.89 / np.max(np.abs(mix))
    f = int(0.01 * SR)
    mix[:f] *= np.linspace(0, 1, f)[:, None]
    out = out_dir / 'music.wav'
    with wave.open(str(out), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
    (out_dir / 'music_beats.json').write_text(json.dumps({
        'kick': [round(x, 4) for x in sorted(kicks)], 'snare': [round(x, 4) for x in sorted(snares)],
        'hat': [round(x, 4) for x in sorted(hats)], 'bar': BAR, 'outro': OUTRO}))
    print('ok', out, round(len(mix) / SR, 2), 's, bar', round(BAR, 3), 'outro', round(OUTRO, 3))


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    main(sys.argv[1] if len(sys.argv) > 1 else root / 'dist' / 'promo')
