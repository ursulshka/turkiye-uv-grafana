"""Demo videosunun arka plan müziği: özgün bir techno parçası.

Developed by İlkim Dinç & Zeliha Ece Sancaklı · MIS 233 · Fall 2026

- 128 BPM, La minör (A minor); akor dizisi Am - F - C - G (her akor 2 ölçü)
- Hazır ses örneği (sample) ya da başka bir şarkıdan parça kullanılmaz: kick, hi-hat, clap, bas, akor ve arpej
  sayılarla (sinüs, testere dişi, filtrelenmiş gürültü) sıfırdan sentezlenir; bu yüzden telif sorunu yoktur.
- Bölümler: giriş (kick + hi-hat) → bas ve clap → tam (akor, arpej, açık hat) → kick'siz ara → tam → çıkış
- Kick vurduğunda bas, akor ve arpej kısılır (sidechain), techno'nun "pompalama" hissi buradan gelir.

Çalıştırma: pip install numpy scipy && python3 make_techno.py   → techno.wav (videonun süresi kadar)
"""
import numpy as np
from scipy.signal import lfilter
from scipy.io import wavfile

SR = 44100
BPM = 128
BEAT = 60 / BPM
BAR = 4 * BEAT
STEP = BEAT / 4
DUR = 332.667
NBARS = int(np.ceil(DUR / BAR)) + 1
N = int(NBARS * BAR * SR) + SR
rng = np.random.default_rng(7)

L = np.zeros(N)
R = np.zeros(N)
duck_src = np.zeros(N)   # kick zamanları (sidechain için)
bus_L = np.zeros(N)      # bas + akor + arp (sidechain uygulanacak)
bus_R = np.zeros(N)


def t_of(n):
    return np.arange(n) / SR


def onepole_lp(x, fc):
    a = np.exp(-2 * np.pi * fc / SR)
    return lfilter([1 - a], [1, -a], x)


def hp(x, fc):
    return x - onepole_lp(x, fc)


def add(buf, start, sig, gain=1.0):
    i = int(start * SR)
    j = min(len(buf), i + len(sig))
    buf[i:j] += sig[: j - i] * gain


# --- tek seferlik sesler ---
def kick():
    n = int(0.45 * SR); t = t_of(n)
    f = 45 + 110 * np.exp(-t / 0.035)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t / 0.22)
    click = rng.standard_normal(n) * np.exp(-t / 0.003) * 0.25
    return np.tanh(1.8 * (body + click)) * 0.95


def hat(decay=0.035):
    n = int(0.25 * SR); t = t_of(n)
    x = hp(hp(rng.standard_normal(n), 7000), 7000)
    return x * np.exp(-t / decay) * 0.5


def clap():
    n = int(0.5 * SR); t = t_of(n)
    noise = rng.standard_normal(n)
    band = hp(onepole_lp(noise, 2500), 900)
    env = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022]):
        i = int(d * SR)
        env[i:] += np.exp(-t[: n - i] / (0.008 if k < 2 else 0.16))
    return band * env * 0.9


def note_hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def saw(freq, n, detune=0.0):
    t = t_of(n)
    return 2 * ((t * freq * (1 + detune)) % 1) - 1


K, H, OH, C = kick(), hat(), hat(0.18), clap()

# Akor dizisi (her biri 2 ölçü): Am - F - C - G
CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
BASS_ROOT = [45, 41, 48, 43]


def section(bar):
    if bar < 8: return 'intro'
    if bar < 32: return 'build'
    if bar < 64: return 'full'
    if bar < 72: return 'break'
    if bar < 136: return 'full2'
    if bar < 144: return 'break'
    if bar < NBARS - 8: return 'full2'
    return 'outro'


for bar in range(NBARS):
    sec = section(bar)
    b0 = bar * BAR
    ci = (bar // 2) % 4
    # Kick: 4 vuruş
    if sec != 'break':
        for b in range(4):
            add(L, b0 + b * BEAT, K, 0.9); add(R, b0 + b * BEAT, K, 0.9)
            duck_src[int((b0 + b * BEAT) * SR)] = 1
    # Hi-hat: ara vuruşlar (8'lik)
    for b in range(4):
        g = 0.22 if sec in ('intro', 'outro') else 0.3
        add(L, b0 + b * BEAT + BEAT / 2, H, g * 0.8); add(R, b0 + b * BEAT + BEAT / 2, H, g)
        if sec in ('full', 'full2'):
            for s in (1, 3):  # 16'lık hafif hat'ler
                add(L, b0 + b * BEAT + s * STEP, H, 0.10); add(R, b0 + b * BEAT + s * STEP, H, 0.07)
    # Açık hat
    if sec in ('full', 'full2'):
        for b in range(4):
            add(L, b0 + b * BEAT + BEAT / 2, OH, 0.10); add(R, b0 + b * BEAT + BEAT / 2, OH, 0.13)
    # Clap 2. ve 4. vuruş (+ kısa yankı)
    if sec in ('build', 'full', 'full2'):
        for b in (1, 3):
            for k, d in enumerate([0, 0.3516, 0.7031]):
                g = 0.5 * (0.35 ** k)
                add(L, b0 + b * BEAT + d, C, g * (1 if k % 2 == 0 else 0.6))
                add(R, b0 + b * BEAT + d, C, g * (0.6 if k % 2 == 0 else 1))
    # Bas: yuvarlanan 16'lıklar (vuruş üzerindeki adım hariç)
    if sec in ('build', 'full', 'full2', 'break'):
        root = BASS_ROOT[ci]
        pattern = [0, 0, 12, 0, 0, 7, 0, 12, 0, 0, 12, 0, 0, 7, 0, 10]
        cutoff = {'build': 380, 'full': 650, 'full2': 900, 'break': 260}[sec]
        for s in range(16):
            if s % 4 == 0 and sec != 'break':
                continue
            n = int(STEP * SR * 0.95); t = t_of(n)
            x = saw(note_hz(root + pattern[s] - 12), n)
            x = onepole_lp(onepole_lp(x, cutoff), cutoff * 1.5)
            x *= np.exp(-t / 0.09) * 0.55
            add(bus_L, b0 + s * STEP, x); add(bus_R, b0 + s * STEP, x)
    # Akor (pad) her 2 ölçüde bir
    if bar % 2 == 0 and sec in ('full', 'full2', 'break'):
        n = int(2 * BAR * SR); t = t_of(n)
        pad = sum(saw(note_hz(m), n, d) for m in CHORDS[ci] for d in (-0.004, 0.004))
        pad = onepole_lp(onepole_lp(pad, 1100 if sec == 'break' else 1600), 2200)
        env = np.minimum(1, t / 0.6) * np.minimum(1, (2 * BAR - t) / 0.8)
        pad *= env * (0.06 if sec != 'break' else 0.09)
        add(bus_L, b0, pad * 1.0); add(bus_R, b0, pad * 0.85)
    # Arp: akor tonları, 16'lık, ping-pong yankı
    if sec in ('full', 'full2'):
        tones = [m + 12 for m in CHORDS[ci]] + [CHORDS[ci][0] + 24]
        for s in range(16):
            m = tones[(s * 3) % len(tones)]
            n = int(STEP * SR * 1.5); t = t_of(n)
            x = np.sign(np.sin(2 * np.pi * note_hz(m) * t)) * 0.5 + saw(note_hz(m), n) * 0.5
            x = onepole_lp(x, 2400 if sec == 'full2' else 1500) * np.exp(-t / 0.06) * 0.07
            add(bus_L, b0 + s * STEP, x); add(bus_R, b0 + s * STEP + 0.3516, x * 0.45)
            add(bus_L, b0 + s * STEP + 0.7031, x * 0.2)

# Sidechain: kick'te bas/akor/arp kısılır
duck = lfilter([1], [1, -np.exp(-1 / (0.14 * SR))], duck_src)
gain = 1 - 0.65 * np.clip(duck, 0, 1)
L += bus_L * gain
R += bus_R * gain

# Master: yumuşak sınırlama, uzunluk, giriş/çıkış
mix = np.stack([L, R], axis=1)[: int(DUR * SR)]
mix = np.tanh(mix * 0.9)
fi, fo = int(2.0 * SR), int(6.0 * SR)
mix[:fi] *= np.linspace(0, 1, fi)[:, None]
mix[-fo:] *= np.linspace(1, 0, fo)[:, None]
mix *= 0.89 / np.max(np.abs(mix))
rms = np.sqrt(np.mean(mix ** 2))
print(f'süre {len(mix)/SR:.2f} sn, tepe {20*np.log10(np.max(np.abs(mix))):.1f} dBFS, RMS {20*np.log10(rms):.1f} dBFS')
wavfile.write('techno.wav', SR, (mix * 32767).astype(np.int16))
