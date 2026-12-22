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


def epiano(midi, seconds):
    """Weiches E-Piano mit Tremolo."""
    t = np.arange(int(seconds * SR)) / SR
    f = hz(midi) * (1 + rng.uniform(-0.001, 0.001))
    s = np.sin(2 * np.pi * f * t + 0.9 * np.exp(-t * 3) * np.sin(2 * np.pi * f * t)) + 0.12 * np.sin(2 * np.pi * f * 7 * t) * np.exp(-t * 12)
    return s * np.exp(-t * 1.1) * (1 + 0.18 * np.sin(2 * np.pi * 4.6 * t)) * env(len(t), 0.004, 0.12)


def vibes(midi, seconds=2.2):
    t = np.arange(int(seconds * SR)) / SR
    f = hz(midi)
    s = np.sin(2 * np.pi * f * t) * np.exp(-t * 1.6) + 0.22 * np.sin(2 * np.pi * f * 4 * t) * np.exp(-t * 5)
    return s * (1 + 0.3 * np.sin(2 * np.pi * 5.4 * t)) * env(len(t), 0.003, 0.3)


def pause():
    """Pausenmenü: Wartemusik wie am Telefon des Studios. Bossa mit E-Piano, das Morgenlied auf dem Vibraphon, müdes Band."""
    beat = 60 / 100
    chords = [(36, (59, 64, 67, 71)), (45, (55, 60, 64, 67)), (38, (57, 60, 65, 69)), (43, (57, 59, 65, 69))]  # Cmaj7 Am7 Dm7 G9
    # (Takt, Schlag, Ton): Sol Mi Sol La Sol, eine Antwort, dann Ruhe
    tune = [(0, 0, 79), (0, 1.5, 76), (0, 3, 79), (1, 0.5, 81), (1, 2, 79), (2, 0, 77), (2, 1.5, 74), (2, 3, 77), (3, 0.5, 76), (3, 2, 74),
            (4, 0, 79), (4, 1.5, 76), (4, 3, 79), (5, 0.5, 81), (5, 2, 84), (6, 0, 83), (6, 1.5, 81), (6, 3, 77), (7, 0.5, 74), (7, 2, 72),
            (10, 2.5, 76), (11, 0, 74), (14, 2.5, 72), (15, 0, 71)]
    L = Loop(16 * 4 * beat)
    for bar in range(16):
        at = bar * 4 * beat
        root, notes = chords[bar % 4]
        for q in (0, 1.5, 2.5):
            for i, m in enumerate(notes):
                L.add(epiano(m, 1.0 if q else 1.5), at + q * beat + 0.006 * i + rng.normal(0, 0.004), 0.12 * rng.uniform(0.85, 1), -0.35 + 0.2 * i)
        for q, m in ((0, root), (1.5, root + 7), (2, root + 7), (3.5, root + 12)):
            L.add(filt(epiano(m, 0.7), 420), at + q * beat, 0.6)
        for k in range(8):
            n = int(0.05 * SR)
            L.add(filt(rng.standard_normal(n), 5000, 'highpass') * np.exp(-np.arange(n) / SR * 70), at + k * beat / 2, 0.05 if k % 2 else 0.028, 0.4)
        for q in ((0, 1.5, 3) if bar % 2 == 0 else (1, 2.5)):  # Rimshot im Bossa-Muster
            n = int(0.06 * SR)
            L.add(np.sin(2 * np.pi * 1650 * np.arange(n) / SR) * np.exp(-np.arange(n) / SR * 90), at + q * beat, 0.06, -0.4)
    for bar, q, m in tune:
        L.add(vibes(m), (bar * 4 + q) * beat + rng.normal(0, 0.006), 0.34, 0.2)
    L.wow(0.0022, 7)
    L.room(1.1, 0.22, 3000)
    return np.stack([ring_filter(ring_filter(L.x[:, c], 140, 'highpass'), 5200) for c in (0, 1)], 1)


OWN = {'mus_safe': safe, 'mus_dread': dread, 'mus_chase': chase, 'mus_pause': pause}


# ---------------------------------------------------------------- Filmmusik (src/film), auf den Schnitt komponiert

def take(L, seconds, fade_out):
    x = L.x[:int(seconds * SR)].copy()
    n = int(fade_out * SR)
    x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    return x


def film_vorspann():
    """Vorspann: Schnitte bei 5 s (Einladung), 8 s (rote Lampe) und 13,5 s (Schwarz, Titel)."""
    L = Loop(24)  # Rest ist Ausklang und wird abgeschnitten
    for m, g in ((48, 0.16), (55, 0.12), (64, 0.08)):
        L.add(strings(m, 6.4, 900, 2.2, 1.4), 0, g, rng.uniform(-0.4, 0.4))
    # Das Morgenlied, ganz: Sol Mi Sol La Sol
    for at, m in ((0.9, 79), (1.7, 76), (2.5, 79), (3.3, 81), (4.1, 79)):
        L.add(bell(m), at, 0.3, 0.2)
    for m, g in ((45, 0.18), (52, 0.12), (60, 0.09), (64, 0.07)):
        L.add(strings(m, 4.2, 800, 0.05, 1.3), 5, g, rng.uniform(-0.4, 0.4))
    L.add(drum(46, 1.8), 5, 0.5)
    for at, m in ((5.0, 72), (6.0, 76), (7.0, 71)):
        L.add(bell(m), at, 0.2, -0.2)
    # Rote Lampe: der Boden gibt nach
    for m, g in ((29, 0.35), (41, 0.25), (42, 0.16), (48, 0.1), (54, 0.09)):
        L.add(strings(m, 5.5, 650, 0.04, 0.03, 6), 8, g, rng.uniform(-0.5, 0.5))
    L.add(drum(40, 2.4), 8, 0.9)
    for at in (9.2, 10.4, 11.4, 12.2, 12.8, 13.2):
        L.add(drum(48, 0.9), at, 0.25 + (at - 9) * 0.1)
    swell = strings(77, 4.5, 3200, 4.3, 0.03, 5, 7) + strings(78, 4.5, 3200, 4.3, 0.03, 5, 8)
    L.add(swell, 9.0, 0.09)
    # Schwarz: ein Schlag, dann derselbe Schluss, einen halben Ton zu tief
    L.add(drum(34, 3.6), 13.5, 1.3)
    L.add(metal(3.5, 210), 13.5, 0.05)
    L.add(bell(81, 3), 14.5, 0.22, 0.2)
    L.add(bell(78, 4), 15.5, 0.26, 0.2)
    L.room(3.0, 0.4, 2600)
    return take(lifted(L), 18, 1.5)


def film_juna():
    """Junas letzter Tag: Abschied, bei 7,2 s Nebel, bei 13,3 s wartet der Vater. Das Lied hört vor dem letzten Ton auf."""
    L = Loop(26)
    for at, dur, chord in ((0, 4.4, (48, 55, 64, 67)), (3.6, 4.6, (53, 57, 60, 69)), (7.2, 4.2, (45, 52, 60, 64)), (10.6, 3.8, (50, 53, 57, 65)), (13.3, 6.5, (45, 52, 59))):
        for m in chord:
            L.add(strings(m, dur, 950 if at < 7 else 650, 1.0, 1.4, 6), at, 0.12, rng.uniform(-0.5, 0.5))
    for at, m in ((0.8, 79), (1.8, 76), (2.8, 79), (3.8, 81), (4.8, 79), (5.9, 72), (7.6, 76), (8.8, 72), (10.0, 76), (11.2, 77), (12.2, 74), (13.8, 79), (15.1, 76), (16.4, 79), (17.7, 81)):
        L.add(bell(m, 3.6), at, 0.3 * (1 if at < 7 else 0.75), 0.15)
    L.wow(0.0012, 6)
    L.room(2.6, 0.45, 2800)
    return take(L, 19.4, 0.9)


def film_wand():
    """Finale „Die Wand“ (Zeitpunkte: CUT in src/film/wand.ts): 1 s Monitor an, 9,5 bis 19,5 s Rückfahrt, 26 s Schlag und Schwarz."""
    L = Loop(38)
    n = 26 * SR
    L.add(filt(rng.standard_normal(n), 3200, 'highpass') * env(n, 1, 0.02), 0, 0.012)
    L.add(drum(60, 0.5), 1, 0.5)
    L.add(metal(1.2, 900), 1, 0.03)
    # Das Morgenlied, zögernd, ohne seinen letzten Ton
    for at, m in ((2.0, 79), (3.6, 76), (5.2, 79), (7.0, 81)):
        L.add(bell(m, 3.6), at, 0.26, 0.15)
    for m, g in ((36, 0.16), (43, 0.1)):
        L.add(strings(m, 9.5, 420, 3, 1.5), 1, g)
    # Rückfahrt: Ton für Ton kommt eine Stimme dazu
    for i, m in enumerate((29, 36, 41, 48, 53, 56, 60, 63, 65, 68, 72)):
        at = 9.5 + i * 0.95
        L.add(strings(m, 26 - at, 420 + i * 130, 1.6, 0.03, 5, 5 if i > 6 else 0), at, 0.15 if i < 4 else 0.085, (i % 5 - 2) * 0.35)
    beat = 9.5
    step = 1.9
    while beat < 25.8:
        L.add(drum(42, 1.6), beat, 0.5 + 0.03 * (beat - 9.5))
        beat += step
        step = max(0.22, step * 0.875)
    # Das große Umschalten, 19,5 bis 26 s: Halbtöne schwellen an
    for m in (77, 78, 83, 84, 89):
        L.add(strings(m, 6.5, 3600, 6.2, 0.02, 5, 8), 19.5, 0.055, rng.uniform(-0.7, 0.7))
    s = metal(5, 230)[::-1]
    L.add(s * env(len(s), 0.5, 0.02), 26 - len(s) / SR, 0.1)
    # Schwarz
    L.add(drum(32, 4.2), 26, 1.7)
    L.add(metal(4, 190), 26, 0.08)
    L.add(bell(81, 3), 27.4, 0.22, 0.2)
    L.add(bell(78, 4), 28.4, 0.26, 0.2)
    L.room(3.4, 0.4, 2600)
    return take(lifted(L), 31, 1.6)


def film_wand_still():
    """Dieselben Zeitpunkte, aber es löst sich auf. Der fünfte Ton des Lieds fehlt: Den summt in Ende C der Spieler."""
    L = Loop(38)
    for at, dur, chord in ((1, 5.6, (48, 55, 64)), (5.4, 5.4, (45, 52, 60)), (9.5, 5.6, (41, 53, 57, 60, 69)), (14.2, 6, (43, 55, 59, 62, 67)), (19.5, 5, (48, 55, 60, 64, 67, 76)), (23.6, 7, (48, 55, 64, 67, 72))):
        for m in chord:
            L.add(strings(m, dur, 800 if at < 9 else 1300, 1.6, 1.7, 6), at, 0.11, rng.uniform(-0.6, 0.6))
    for at, m in ((2.0, 79), (3.6, 76), (5.2, 79), (7.0, 81), (10.4, 77), (11.6, 81), (12.8, 84), (14.6, 83), (15.8, 79), (17.0, 74), (19.6, 76), (20.8, 79), (22.0, 84), (27.4, 79), (28.2, 76), (29.0, 79), (29.8, 81)):
        L.add(bell(m, 3.8), at, 0.28, 0.15)
    L.wow(0.001, 8)
    L.room(3.0, 0.45, 3000)
    return take(L, 31.5, 1.2)


def film_nachspiel():
    """Nach dem Abspann: Netzbrummen, eine Röhre geht an und bei 12,8 s wieder aus."""
    L = Loop(18)
    n = int(11.6 * SR)
    t = np.arange(n) / SR
    hum = (np.sin(2 * np.pi * 50 * t) + 0.6 * np.sin(2 * np.pi * 100 * t) + 0.35 * np.sin(2 * np.pi * 150 * t + 1) + 0.12 * np.sin(2 * np.pi * 300 * t)) * env(n, 0.4, 0.03)
    L.add(hum, 1.2, 0.05)
    L.add(filt(rng.standard_normal(n), 2500, 'highpass') * env(n, 0.05, 0.03), 1.2, 0.012)
    for at in (1.2, 12.8):
        L.add(drum(70, 0.4), at, 0.5)
        L.add(metal(0.9, 1100), at, 0.02)
    L.room(2.2, 0.3, 2200)
    return take(L, 14, 0.4)


def lifted(L):
    L.x = lift(L.x)
    return L


if __name__ == '__main__':
    # python3 tools/sound/musik.py <ordner>: schreibt musik_<film>.wav für tools/tv/filme.sh
    import os, sys
    from scipy.io import wavfile
    for name, make in (('vorspann', film_vorspann), ('juna', film_juna), ('wand', film_wand), ('wand_still', film_wand_still), ('nachspiel', film_nachspiel)):
        x = make()
        x *= 10 ** (-20 / 20) / np.sqrt(np.mean(x ** 2))
        x = np.tanh(x * 1.0)
        wavfile.write(os.path.join(sys.argv[1], f'musik_{name}.wav'), SR, (x * 32000).astype(np.int16))
        print(name, f'{len(x) / SR:.1f} s, Spitze {np.abs(x).max():.2f}')
