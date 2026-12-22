"""Eigene Musikschleifen, komplett gerechnet (keine fremden Aufnahmen, keine Lizenzfragen).

Jede Funktion liefert eine Schleife (Abtastwerte, 2 Kanäle). Ausklänge laufen hinten heraus und
vorn wieder hinein, deshalb ist die Naht unhörbar. Wird von build.py eingebunden.
"""
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
rng = np.random.default_rng(417)
hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)


def filt(x, f, kind='lowpass', order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def ring_filter(x, f, kind='lowpass'):
    """Filtern, als liefe die Schleife schon ewig."""
    return filt(np.concatenate([x, x]), f, kind)[len(x):]


def lift(x):
    """Hebt alles über dem Bass an, damit auch kleine Lautsprecher etwas davon haben."""
    return np.stack([0.45 * x[:, c] + 1.8 * ring_filter(x[:, c], 220, 'highpass') + 1.5 * ring_filter(x[:, c], 900, 'highpass') for c in (0, 1)], 1)


class Loop:
    def __init__(self, seconds):
        self.n = int(seconds * SR)
        self.x = np.zeros((self.n, 2))

    def add(self, sig, at, gain=1.0, pan=0.0):
        i = (int(at * SR) + np.arange(len(sig))) % self.n
        np.add.at(self.x, (i, 0), sig * gain * np.cos((pan + 1) * np.pi / 4))
        np.add.at(self.x, (i, 1), sig * gain * np.sin((pan + 1) * np.pi / 4))

    def room(self, seconds, wet, tone):
        """Hall als Faltung im Kreis."""
        m = int(seconds * SR)
        t = np.arange(m) / m
        for c in (0, 1):
            ir = np.zeros(self.n)
            ir[:m] = filt(rng.standard_normal(m), tone) * (1 - t) ** 3 * np.exp(-3 * t)
            ir /= np.sqrt(np.sum(ir ** 2))
            self.x[:, c] += wet * np.fft.irfft(np.fft.rfft(self.x[:, c]) * np.fft.rfft(ir), self.n)

    def wow(self, depth, turns):
        """Gleichlaufschwankung wie ein müdes Bandgerät; ganze Umdrehungen, damit die Schleife aufgeht."""
        t = np.arange(self.n)
        shift = depth * SR * (np.sin(2 * np.pi * turns * t / self.n) + 0.4 * np.sin(2 * np.pi * turns * 7 * t / self.n))
        for c in (0, 1):
            self.x[:, c] = np.interp((t + shift) % self.n, np.arange(self.n + 1), np.append(self.x[:, c], self.x[0, c]))


def env(n, attack, release):
    e = np.ones(n)
    a, r = int(attack * SR), int(release * SR)
    e[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** 2
    e[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
    return e


def bell(midi, seconds=3.2):
    """Zunge einer Spieluhr: unsauberer Oberton, kurzes Klicken."""
    t = np.arange(int(seconds * SR)) / SR
    f = hz(midi) * (1 + rng.uniform(-0.0015, 0.0015))
    s = sum(g * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, g, d in [(1, 1, 1.7), (2.004, 0.28, 2.6), (3.93, 0.22, 5), (6.27, 0.12, 9)])
    k = int(0.004 * SR)
    s[:k] += rng.standard_normal(k) * 0.12 * np.linspace(1, 0, k)
    return s * np.minimum(1, t / 0.0015)


def strings(midi, seconds, bright, attack, release, players=5, shake=0.0):
    n = int(seconds * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for _ in range(players):
        f = hz(midi) * 2 ** (rng.normal(0, 9) / 1200)
        drift = 1 + 0.004 * np.sin(2 * np.pi * rng.uniform(4.2, 6) * t + rng.uniform(0, 6)) + 0.003 * np.sin(2 * np.pi * rng.uniform(0.1, 0.4) * t + rng.uniform(0, 6))
        ph = np.cumsum(f * drift) / SR + rng.uniform()
        s += 2 * (ph % 1) - 1
    s = filt(s / players, bright) + 0.05 * filt(rng.standard_normal(n), [bright, bright * 2.5], 'bandpass')
    if shake:
        s *= 0.55 + 0.45 * np.abs(np.sin(np.pi * shake * t))
    return s * env(n, attack, release)


def drum(freq, seconds, bend=1.8, noise=0.25):
    t = np.arange(int(seconds * SR)) / SR
    f = freq * (1 + (bend - 1) * np.exp(-t * 28))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5 / seconds)
    return s + noise * filt(rng.standard_normal(len(t)), 900) * np.exp(-t * 40)


def metal(seconds, base):
    t = np.arange(int(seconds * SR)) / SR
    return sum(rng.uniform(0.3, 1) * np.sin(2 * np.pi * base * r * t + rng.uniform(0, 6)) * np.exp(-t * (0.8 + r * 0.35)) for r in (1, 1.47, 2.09, 2.56, 3.41, 4.87, 6.13))


def safe():
    """Schlaflied im sicheren Raum: Walzer aus dem Morgenlied (Sol Mi Sol La Sol), Spieluhr und ein warmer Ton darunter."""
    beat = 60 / 88
    # je Takt drei Viertel, None = Pause; das Morgenlied eröffnet, die Antwort kommt nach Hause
    tune = [[79, None, 76], [79, None, None], [81, None, 79], [None, None, None], [77, None, 74], [77, None, None], [76, None, 72], [None, None, None],
            [79, None, 76], [79, None, None], [81, None, 84], [83, None, None], [81, None, 77], [74, None, 79], [72, None, None], [None, None, None]]
    chords = [(48, 64, 67), (48, 64, 67), (53, 60, 69), (48, 64, 67), (50, 65, 69), (55, 62, 65), (48, 64, 67), (55, 62, 67),
              (48, 64, 67), (45, 60, 64), (53, 60, 69), (55, 62, 67), (53, 65, 69), (55, 62, 65), (48, 64, 67), (48, 64, 67)]
    L = Loop(16 * 3 * beat)
    for bar in range(16):
        at = bar * 3 * beat
        for q, m in enumerate(tune[bar]):
            if m:
                L.add(bell(m), at + q * beat + rng.normal(0, 0.008), 0.5 * rng.uniform(0.85, 1), 0.15)
        root, a, b = chords[bar]
        L.add(bell(root + 12, 2.4), at, 0.2, -0.3)
        for q in (1, 2):
            L.add(bell(a, 1.6), at + q * beat, 0.1, -0.1)
            L.add(bell(b, 1.6), at + q * beat + 0.012, 0.09, 0.3)
        for m in (root, a, b):
            L.add(strings(m, 3 * beat + 1.6, 700, 0.9, 1.4, 3), at - 0.4, 0.09)
    L.wow(0.0016, 9)
    L.room(1.8, 0.35, 3500)
    return L.x


def dread():
    """Spannung: enger tiefer Streicherteppich, dumpfe Schläge ohne festen Takt, weit weg singt Metall."""
    L = Loop(52)
    for m, g, period in [(29, 0.5, 13), (36, 0.4, 13), (37, 0.3, 17.33), (43, 0.22, 10.4), (44, 0.16, 26)]:
        for k in range(round(52 / period)):
            L.add(strings(m, period + 5, 260 if m < 40 else 480, 4, 5), k * period, g, rng.uniform(-0.5, 0.5))
    for at in (0.0, 7.4, 13.1, 21.9, 27.2, 36.5, 41.0, 47.3):
        L.add(drum(38, 2.6), at, 1.0 * rng.uniform(0.7, 1))
        L.add(drum(31, 2.2, 1.4, 0.1), at + rng.uniform(0.32, 0.4), 0.6)
    for at in (4.5, 17.8, 31.6, 43.9):
        s = metal(6, rng.uniform(170, 300))[::-1]  # rückwärts: schwillt an und bricht ab
        L.add(s * env(len(s), 0.5, 0.05), at, 0.05, rng.uniform(-0.8, 0.8))
    for at, m in ((10.2, 80), (24.6, 79), (38.4, 80)):
        L.add(strings(m, 7, 2600, 3, 3, 3, 0), at, 0.05, rng.uniform(-0.7, 0.7))
    L.room(4.5, 0.55, 1400)
    return lift(L.x)


def chase():
    """Antrieb: tiefer Achtelpuls, Trommeln mit fehlendem Schlag, zitternde Halbtöne darüber."""
    beat = 60 / 132
    L = Loop(12 * 4 * beat)
    for bar in range(12):
        at = bar * 4 * beat
        root = 29 if bar % 4 < 3 else 30
        for e in range(8):
            if (bar * 8 + e) % 11 != 10:  # stolpert
                L.add(strings(root + (12 if e % 4 == 3 else 0), beat * 0.5, 620, 0.006, 0.07, 4), at + e * beat / 2, 0.75 if e % 4 == 0 else 0.5, -0.1)
        for q, g in ((0, 1), (1.5, 0.6), (2, 0.85), (3.25 if bar % 2 else 3.5, 0.55)):
            L.add(drum(52, 0.7), at + q * beat, g)
        for e in range(16):
            n = int(0.03 * SR)
            L.add(filt(rng.standard_normal(n), 5000, 'highpass') * np.linspace(1, 0, n) ** 2, at + e * beat / 4, 0.05 if e % 4 else 0.1, 0.4)
        if bar % 2 == 0:
            up = bar // 2
            for m in (68 + up % 3, 69 + up % 3, 75 + up % 3):
                L.add(strings(m, 8 * beat + 0.4, 2400, 1.2, 0.4, 4, 9.5), at, 0.1, rng.uniform(-0.6, 0.6))
        if bar % 4 == 3:
            L.add(metal(1.6, 420), at + 3 * beat, 0.1, 0.5)
    L.room(1.4, 0.3, 2200)
    return lift(L.x)


OWN = {'mus_safe': safe, 'mus_dread': dread, 'mus_chase': chase}
