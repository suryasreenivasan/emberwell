"""The trailer's music, made from sine waves and noise at 120 beats a minute so every cut lands on a beat. Writes dev/out/mix.wav."""
import pathlib, wave, numpy as np
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"; OUT.mkdir(exist_ok=True); R = 48000; N = R * 22; rng = np.random.default_rng(9); dry = np.zeros((N + 4 * R, 2)); wet = np.zeros_like(dry); tau = 2 * np.pi
T = lambda d: np.arange(int(d * R)) / R; hz = lambda n: 146.83 * 2 ** (n / 12)                       # 0 is the D below middle C
def add(t, x, v, pan=0., send=.3):
    i = int(t * R); y = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * v; dry[i:i + len(y)] += y; wet[i:i + len(y)] += y * send
def band(x, lo, hi): X = np.fft.rfft(x); k = np.fft.rfftfreq(len(x), 1 / R) + 1e-9; return np.fft.irfft(X / np.sqrt((1 + (k / hi) ** 4) * (1 + (lo / k) ** 4)), len(x))
noise = lambda d, lo, hi: band(rng.standard_normal(int(d * R)), lo, hi)
def pad(n, d, up=.5): t = T(d); return sum(np.sin(tau * hz(n + c) * k * t + c * 40 + k) / k ** 1.5 for c in (-.08, 0, .07) for k in (1, 2, 3, 4)) / 3 * np.minimum(1, t / up) * np.minimum(1, (d - t) / .5)
def bell(n, d=1.6): t = T(d); p = tau * hz(n) * t; return (np.sin(p + 1.2 * np.exp(-t * 5) * np.sin(2.0 * p)) + .3 * np.sin(3.01 * p) * np.exp(-t * 7)) * np.exp(-t * 3) * np.minimum(1, t * 300) * np.minimum(1, (d - t) * 20)
def low(n, d=.5): t = T(d); p = tau * hz(n) * t; return np.tanh(1.7 * (np.sin(p) + .35 * np.sin(2 * p))) * np.exp(-t * 3) * np.minimum(1, t * 200) * np.minimum(1, (d - t) * 40)
def boom(d=1.6, f=36): t = T(d); return np.sin(tau * (f * t + 5 * (1 - np.exp(-t * 9)))) * np.exp(-t * 2.8) * np.minimum(1, (d - t) * 8) + .18 * noise(d, 80, 700) * np.exp(-t * 9)
def beat(): t = T(.35); return np.sin(tau * (45 * t + 3 * (1 - np.exp(-t * 26)))) * np.exp(-t * 10) * np.minimum(1, (.35 - t) * 50)
def tick(): t = T(.06); return noise(.06, 5000, 13000) * np.exp(-t * 70)
def swell(d, lo=300, hi=3500): t = T(d); return noise(d, lo, hi) * (t / d) ** 3 * np.minimum(1, (d - t) * 60)
def chord(t, d, notes, v): [add(t, pad(n, d + .4), v, (i / (len(notes) - 1) - .5) * 1.2, .5) for i, n in enumerate(notes)]
Dm, Bb, F, C, Gm = (-12, 0, 3, 7, 14), (-16, -4, 3, 7, 10), (-9, -2, 3, 7, 12), (-14, -2, 2, 7, 10), (-7, -2, 3, 10, 14)
add(0, boom(), .5); chord(0, 2, Dm, .075); chord(2, 2, Bb, .08); [add(s, bell(n), .13, p, .7) for s, n, p in ((.5, 19, -.4), (1, 14, .3), (1.5, 15, -.2), (2.5, 22, .4), (3, 19, -.3))]; add(3, swell(1), .14)
chord(4, 1.4, (-12, 0, 7), .06); add(4, boom(), .3); add(4.6, swell(.9), .3)                             # straight light: thin and still
add(5.5, boom(1.8, 33), .75); chord(5.5, 1.5, Gm, .1); [add(5.5 + i * .125, bell(n), .13, -.5 + i * .2, .7) for i, n in enumerate((7, 10, 14, 19, 22))]; add(6.4, swell(.6), .15)
def drive(t0, root, notes, v, full):                                            # one second of pulse
    for i in range(8):
        t = t0 + i * .125; add(t, bell(notes[(i * 3 + int(t0)) % len(notes)] + (12 if i % 3 else 0), .8), .055 * v, .6 * (-1) ** i, .6)
        if i % 4 == 0: add(t, beat(), .5 * v, 0, .05)
        if i in (0, 3, 6): add(t, low(root - 12, .42), .22 * v, 0, .05)
        if full and i % 2: add(t, tick(), .09, -.3 if i % 4 == 1 else .3, .1)
for s, c, full in ((7, Dm, 0), (8, Dm, 0), (9, Bb, 1), (10, F, 1), (11, F, 1), (12, C, 1), (13, Dm, 1), (14, Bb, 1), (15, Gm, 1), (16, F, 1), (17, C, 1), (18, C, 1)): chord(s, 1, c, .07); drive(s, c[0], c[1:], 1, full)
add(7, boom(), .3); add(10, boom(), .4); [add(s, boom(1.1, 40), .6) for s in (13, 14, 15)]; add(12.3, swell(.7), .22); add(15.5, swell(.5), .14); add(18.1, swell(.9), .28)
add(19, boom(2.4, 32), .8, 0, .4); chord(19, 2.5, (-12, -5, 0, 4, 7, 14), .1); [add(19 + i * .125, bell(n, 2.2), .15, -.6 + i * .2, .8) for i, n in enumerate((7, 12, 16, 19, 24, 28))]     # ends in the major
d = T(2.2); ir = np.stack([noise(2.2, 180, 4200), noise(2.2, 180, 4200)], 1) * (np.exp(-d * 2.6) * np.minimum(1, d * 60))[:, None]; ir /= np.sqrt((ir ** 2).sum(0)); L = len(wet) + len(d)
m = (dry + np.fft.irfft(np.fft.rfft(wet, L, axis=0) * np.fft.rfft(ir, L, axis=0), L, axis=0)[:len(dry)])[:N]; m = np.tanh(m / np.percentile(abs(m), 99.7) * .95); m *= .84 / abs(m).max(); m[:144] *= np.linspace(0, 1, 144)[:, None]; k = int(.9 * R); m[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.3
w = wave.open(str(OUT / "mix.wav"), "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((m * 32767).astype("<i2").tobytes()); w.close()
print("peak", round(20 * np.log10(abs(m).max()), 2), "each second", [round(20 * np.log10(np.sqrt((m[i * R:(i + 1) * R] ** 2).mean()))) for i in range(22)])
