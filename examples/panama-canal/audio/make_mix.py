# The sound: the voice untouched, a quiet bed that changes chord with the story, and a few designed sounds.
#   python audio/make_mix.py   ->  audio/mix.wav  (48 kHz stereo)
# Cue times come from words.js (the same word timings the picture uses), so a new voice moves the sound too.
# No whooshes, no paper or "swish" sounds: stone, a bell, ticks, a low groan, soft soil.
import json, os, re
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SR = 48000
rng = np.random.default_rng(7)

# ---------- the voice and the words
sr, vo = wavfile.read(os.path.join(HERE, 'vo.wav'))
vo = vo.astype(np.float32) / (32768.0 if vo.dtype == np.int16 else 1.0)
if vo.ndim > 1: vo = vo.mean(axis=1)
if sr != SR:
    from scipy.signal import resample_poly
    vo = resample_poly(vo, SR, sr).astype(np.float32)
W = json.loads(re.search(r'window\.WORDS\s*=\s*(\[.*\])', open(os.path.join(ROOT, 'words.js'), encoding='utf8').read(), re.S).group(1))
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())
def at(word, nth=1, key='s'):
    n = 0
    for w in W:
        if norm(w['w']) == norm(word):
            n += 1
            if n == nth: return w[key]
    raise KeyError(word)
VO_END = W[-1]['e']
DUR = round((VO_END + 2.9) * 60) / 60            # the same as M.DUR in film.js
N = int(DUR * SR) + SR // 2
B = dict(climb=at('climb'), m26=at('26'), canal=at('Canal'), crosses=at('crosses'), lake=at('lake'), high=at('high'), sea=at('sea'),
         three=at('Three'), lift=at('lift'), step=at('step'), pumps=at('pumps'), falls=at('falls'), lake2=at('lake', 2), l200=at('200'),
         every=at('every', 2), then=at('then'), down=at('down'), ocean=at('ocean'))

# ---------- tools
t_ = lambda d: np.arange(int(d * SR)) / SR
def env(d, a=0.005, r=None):
    t = t_(d); r = d - a if r is None else r
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / max(r / 5, 1e-4))
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
dry = np.zeros((N, 2), np.float32); send = np.zeros((N, 2), np.float32)
def place(x, t, gain=1.0, pan=0.0, wet=0.3):
    i = int(t * SR)
    if i >= N: return
    x = x[: N - i] * gain
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    dry[i:i + len(x), 0] += x * l * (1 - wet * 0.5); dry[i:i + len(x), 1] += x * r * (1 - wet * 0.5)
    send[i:i + len(x), 0] += x * l * wet; send[i:i + len(x), 1] += x * r * wet

# ---------- instruments
def mallet(f, d=1.2):                   # a soft wooden-mallet note (ticks of the counter, letters)
    t = t_(d); x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 3.98 * t) * np.exp(-t * 18)
    return x * env(d, 0.002, d * 0.6) * 0.5
def stone(d=1.4, f=55):                 # a heavy stone set down: a low body, a short grit, no swish
    t = t_(d); body = np.sin(2 * np.pi * f * t * (1 + 0.25 * np.exp(-t * 9))) * np.exp(-t * 5.5)
    grit = lp(hp(rng.standard_normal(len(t)), 300), 2200) * np.exp(-t * 28) * 0.35
    return (body + grit) * env(d, 0.004, d)
def groan(d=2.4, f=38):                 # the ground giving way: a slow, rough low tone that bends down
    t = t_(d); ph = 2 * np.pi * np.cumsum(f * (1 - 0.18 * t / d)) / SR
    x = np.sin(ph) + 0.5 * np.sin(2.01 * ph) + 0.25 * np.sin(3.03 * ph)
    rough = 1 + 0.35 * lp(rng.standard_normal(len(t)), 18)
    return lp(x * rough, 400) * np.sin(np.pi * np.minimum(1, t / d)) ** 0.7
def bell(f=196, d=7.0):                 # a far bronze bell: inharmonic partials, long ring
    t = t_(d); x = np.zeros_like(t)
    for m, a, dec in [(0.5, .5, .5), (1, 1, .8), (1.19, .6, 1.2), (1.5, .45, 1.6), (2.0, .4, 2.2), (2.74, .22, 3), (3.76, .12, 4.5)]:
        x += a * np.sin(2 * np.pi * f * m * t + m) * np.exp(-t * dec)
    return x * env(d, 0.003, d) * 0.35
def soil(d=2.0):                        # soil taken out: fine grains (tiny pitched clicks) over a soft low rumble
    t = t_(d); x = lp(rng.standard_normal(len(t)), 260) * 0.6
    for k in range(int(d * 60)):
        i = int(rng.uniform(0, len(t) - 400)); f = rng.uniform(1800, 4200)
        x[i:i + 400] += np.sin(2 * np.pi * f * t[:400]) * np.exp(-t[:400] * 900) * rng.uniform(.05, .18)
    return x * np.sin(np.pi * t / d) ** 0.5
def pad(freqs, d):                      # the bed: soft detuned sines, slow swell
    t = t_(d); x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.12, 0.13):
            x += np.sin(2 * np.pi * (f + det) * t + rng.uniform(0, 6))
    x = lp(x, 1400) / (len(freqs) * 2)
    return x * np.minimum(1, t / 1.2) * np.minimum(1, (d - t) / 1.4).clip(0)

# ---------- the bed: one chord per part of the story (A minor / F / C), overlapping
nf = lambda n: 440 * 2 ** ((n - 69) / 12)
chords = [
    (0.0, B['canal'] + 0.6, [38, 45, 50, 54, 57]),               # D: the ship waits
    (B['canal'], B['three'] + 0.6, [43, 50, 55, 59, 62]),        # G: the map, the lake
    (B['three'], B['l200'] + 0.6, [40, 47, 52, 55, 59]),         # Em: climbing
    (B['l200'], B['then'] + 0.6, [36, 43, 48, 52, 55]),          # C: the litres
    (B['then'], DUR, [38, 45, 50, 57, 62]),                      # D: another ocean
]
for a, b, ns in chords: place(pad([nf(n) for n in ns], b - a + 1.2), max(0, a - 0.4), 0.16, 0, 0.5)

# ---------- cues
def water(d=2.0, f0=300, f1=900):                                       # water filling a chamber: rising filtered noise with small bubbles
    t = t_(d); x = bp(rng.standard_normal(len(t)), f0, f1) * 0.8
    for k in range(int(d * 40)):
        i = int(rng.uniform(0, len(t) - 600)); f = rng.uniform(500, 1400) * (1 + i / len(t))
        x[i:i + 600] += np.sin(2 * np.pi * f * t[:600] * (1 + t[:600] * 30)) * np.exp(-t[:600] * 300) * 0.25
    return x * np.sin(np.pi * t / d) ** 0.6
def gate(d=1.0):                                                        # a heavy steel gate: a low groan and a clunk
    return groan(d, 48) * 0.6 + np.concatenate([np.zeros(int(SR * (d - 0.25))), stone(0.25, 60)])[: int(d * SR)]
place(groan(2.0, 38) * 0.4, 0.2, 0.3, 0, 0.3)                               # the ship's engine, far
place(mallet(nf(79)), B['m26'] + 0.1, 0.28, 0.4, 0.3)
for i, x in enumerate(np.linspace(0, 1, 10)): place(mallet(nf(72 + i), 0.4), B['canal'] - 0.2 + 0.9 * x, 0.08, -0.4 + 0.08 * i, 0.3)   # the voxel wipe
for i, x in enumerate(np.linspace(0, 1, 8)): place(mallet(nf(84), 0.3), B['crosses'] + 1.2 * x, 0.07, 0, 0.3)                            # the route draws on
place(water(1.2, 200, 600), B['lake'] - 0.05, 0.4, 0, 0.3)                  # the lake rises
place(mallet(nf(76), 1.2), B['high'] + 0.05, 0.25, 0.2, 0.4)
for i, x in enumerate(np.linspace(0, 1, 10)): place(mallet(nf(84 - i), 0.4), B['three'] - 0.6 + 0.9 * x, 0.08, 0.4 - 0.08 * i, 0.3)    # wipe back
for a, b in [(B['lift'] - 0.1, B['step'] + 0.4), (B['pumps'] + 0.2, B['lake2'] + 0.2), (B['l200'], B['every'] + 0.3)]:
    place(gate(1.0), a - 0.6, 0.4, -0.2, 0.3); place(water(b - a, 250, 800), a, 0.55, 0.1, 0.35)                                        # gate shuts, water fills
for i in range(12): place(mallet(nf(88 - (i % 4) * 2), 0.3), B['l200'] - 0.1 + i * 0.09, 0.07, 0.3, 0.3)                                  # the litres counter
place(gate(1.0), B['every'] + 0.3, 0.35, 0.2, 0.3)
for i, x in enumerate(np.linspace(0, 1, 10)): place(mallet(nf(72 + i), 0.4), B['then'] - 0.1 + 0.9 * x, 0.08, -0.4 + 0.08 * i, 0.3)
place(bell(262, 6.0) * 0.6, B['ocean'] + 0.2, 0.2, 0.1, 0.7)               # the other ocean: one quiet bell

# ---------- hall, duck under the voice, levels
def hall(d=2.6):
    t = t_(d); n = rng.standard_normal((len(t), 2)) * np.exp(-t * 3.2)[:, None]
    return np.stack([lp(n[:, 0], 5000), lp(n[:, 1], 5000)], 1) * 0.05
ir = hall()
wet = np.stack([fftconvolve(send[:, c], ir[:, c])[:N] for c in range(2)], 1)
fx = dry + wet
v = np.zeros(N, np.float32); v[:len(vo)] = vo[:N]
venv = np.convolve(np.abs(v), np.ones(2400) / 2400, 'same'); duck = 1 - 0.35 * np.clip(venv / (venv.max() + 1e-9) * 4, 0, 1)
fx *= duck[:, None]
rms = lambda x: np.sqrt(np.mean(x ** 2) + 1e-12)
vr = rms(v[v != 0]); fr = rms(fx)
fx *= (vr / fr) * 10 ** (-14.0 / 20)                       # sounds sit ~14 dB under the voice on average
mix = fx + v[:, None]
mix *= 0.89 / max(1e-9, np.abs(mix).max())
for i in range(0, int(DUR), 2):                            # the level of every 2 s without the voice (the end must not be the loudest)
    seg = fx[i * SR:(i + 2) * SR] * (0.89 / max(1e-9, np.abs(fx + v[:, None]).max()))
    print(f'{i:>2}-{i+2:<2}s  {20*np.log10(rms(seg)+1e-9):6.1f} dB')
mix = mix[: int(DUR * SR)]
wavfile.write(os.path.join(HERE, 'mix.wav'), SR, (mix * 32767).astype(np.int16))
print('audio/mix.wav', f'{DUR:.2f}s')
