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


# ---------------------------------------------------------------- Themen der Abschnitte (src/audio/score.ts)

def felt(midi, seconds=5.0, dark=900):
    """Gedämpftes Klavier: weicher Filzhammer, leicht verstimmte Saiten, tiefe Töne klingen länger."""
    t = np.arange(int(seconds * SR)) / SR
    f = hz(midi) * (1 + rng.uniform(-0.001, 0.001))
    s = np.zeros(len(t))
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 6000:
            break
        g = np.exp(-fk / dark) * (1 if k == 1 else 0.8 / k ** 0.6)
        s += g * (np.sin(2 * np.pi * fk * t) + 0.6 * np.sin(2 * np.pi * fk * 1.0009 * t + 1)) * np.exp(-t * (0.5 + 0.35 * k) * (f / 200) ** 0.35)
    n = int(0.03 * SR)
    s[:n] += filt(rng.standard_normal(n), 500) * np.linspace(1, 0, n) * 0.5
    return s * np.minimum(1, t / 0.004) * env(len(t), 0.001, 0.4)


def whistle(midi, seconds, slide=0.0):
    """Gepfiffen, wie beim Aufschließen am Morgen."""
    t = np.arange(int(seconds * SR)) / SR
    bend = 1 + slide * np.exp(-t * 18) + 0.006 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t / 0.35)
    f = hz(midi) * bend
    air = filt(rng.standard_normal(len(t)), [hz(midi) * 0.8, hz(midi) * 1.25], 'bandpass')
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * air) * env(len(t), 0.05, min(0.12, seconds / 3))


def choir(midi, seconds, vowel=(400, 750), attack=2.0, release=2.5, voices=5):
    """Chor auf „o“: viele leicht verstimmte Kehlen durch zwei Formanten."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for _ in range(voices):
        f = hz(midi) * 2 ** (rng.normal(0, 14) / 1200) * (1 + 0.006 * np.sin(2 * np.pi * rng.uniform(4.5, 5.8) * t + rng.uniform(0, 6)) * np.minimum(1, t))
        ph = np.cumsum(f) / SR + rng.uniform()
        s += 2 * (ph % 1) - 1
    s = sum(g * filt(s, [v * 0.85, v * 1.18], 'bandpass') for v, g in zip(vowel, (1.0, 0.7))) + 0.12 * filt(s, 300)
    return s / voices * env(n, attack, release)


def cello(midi, seconds, attack=0.35, release=0.5):
    return strings(midi, seconds, 1500, attack, release, 2) + 0.5 * strings(midi, seconds, 600, attack, release, 2)


def organ(midi, seconds, trem=6.2):
    """Kinoorgel mit kräftigem Tremulanten."""
    t = np.arange(int(seconds * SR)) / SR
    f = hz(midi) * (1 + 0.007 * np.sin(2 * np.pi * trem * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.6 * np.sin(2 * ph) + 0.35 * np.sin(3 * ph) + 0.25 * np.sin(4 * ph) + 0.12 * np.sin(6 * ph)
    return s * (1 + 0.25 * np.sin(2 * np.pi * trem * t + 1)) * env(len(t), 0.02, 0.06)


def brush(seconds=0.16, bright=3500):
    n = int(seconds * SR)
    return filt(rng.standard_normal(n), bright, 'highpass') * np.exp(-np.arange(n) / SR * 26) * np.minimum(1, np.arange(n) / (0.012 * SR))


def bass(midi, seconds):
    t = np.arange(int(seconds * SR)) / SR
    f = hz(midi)
    return (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(4 * np.pi * f * t) * np.exp(-t * 4) + 0.2 * np.sin(6 * np.pi * f * t) * np.exp(-t * 7)) * np.exp(-t * 2.2) * env(len(t), 0.006, 0.06)


def tape_colour(x, low, high):
    return np.stack([ring_filter(ring_filter(x[:, c], low, 'highpass'), high) for c in (0, 1)], 1)


MORGEN_CHORDS = [(48, (64, 67, 71)), (52, (62, 67, 71)), (53, (60, 64, 69)), (55, (59, 65, 69)),
                 (48, (64, 67, 71)), (45, (60, 64, 67)), (50, (60, 65, 69)), (55, (59, 65, 69)),
                 (53, (60, 64, 69)), (53, (60, 65, 68)), (52, (62, 67, 71)), (45, (61, 64, 67)),
                 (50, (60, 65, 69)), (55, (59, 65, 69)), (48, (64, 67, 69)), (55, (59, 65, 69))]


def morgen_satz(L, beat, bars=24, miss=0.0, wrong=0.0):
    """Das Hausthema: leichte Fernsehmusik von 1979. `miss` lässt Töne aus, `wrong` verstimmt einzelne."""
    m = lambda x: x + (int(rng.choice([-1, 1])) if rng.random() < wrong else 0)
    play = lambda: rng.random() >= miss
    form = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0, 1, 2, 3, 12, 13, 14, 15][:bars]
    # (Takt, Schlag, Ton, Länge): Mor-gen-rot = Sol Mi Do, die Antwort steigt wieder hinauf
    tune = [(0, 0, 79, 1), (0, 1, 76, 1), (0, 2, 72, 1.8), (1, 1.5, 74, .5), (1, 2, 76, .5), (1, 2.5, 79, 1.4), (2, 0.5, 81, 1), (2, 1.5, 79, .5), (2, 2, 77, 1.5), (3, 0.5, 74, 2.5),
            (4, 0, 79, 1), (4, 1, 76, 1), (4, 2, 72, 1.8), (5, 1.5, 76, .5), (5, 2, 79, .5), (5, 2.5, 84, 1.4), (6, 0.5, 83, 1), (6, 1.5, 81, .5), (6, 2, 77, 1.5), (7, 0.5, 79, 2.5)]
    bridge = [(8, 0, 81, 1.5), (8, 1.5, 84, 2.3), (9, 0, 80, 1.5), (9, 1.5, 84, 2.3), (10, 0, 79, 1.5), (10, 1.5, 83, 2.3), (11, 0.5, 81, 3),
              (12, 0, 77, 1), (12, 1, 81, 1), (12, 2, 84, 1.5), (13, 0, 83, 1), (13, 1, 79, 1), (13, 2, 74, 1.5), (14, 0, 72, 3)]
    for bar in range(bars):
        at = bar * 4 * beat
        root, notes = MORGEN_CHORDS[form[bar]]
        for q in (0, 1.5, 3):
            for i, n in enumerate(notes):
                if play():
                    L.add(epiano(m(n), 1.3 if q == 0 else 0.7), at + q * beat + 0.008 * i, 0.1 if q == 0 else 0.07, -0.4)
        for q, n in ((0, root), (1.5, root + 7), (2, root + 12 if bar % 2 else root + 7), (3.5, root + 7)):
            if play():
                L.add(bass(m(n) - 12, 0.6), at + q * beat, 0.42)
        for k in range(8):
            L.add(brush(0.16 if k % 2 else 0.08), at + (k / 2 + (0.08 if k % 2 else 0)) * beat, 0.05 if k in (2, 6) else 0.028, 0.35)
        if bar >= 8:
            for n in notes[1:]:
                L.add(strings(m(n), 4 * beat + 0.8, 1600, 0.5, 0.7, 4), at, 0.05, 0.5)
    for bar, q, n, d in tune:
        if play():
            L.add(whistle(m(n), d * beat * 0.92, -0.03), (bar * 4 + q) * beat, 0.15, 0.15)
        if play():
            L.add(vibes(m(n) - 12, 1.8), (bar * 4 + q) * beat, 0.12, -0.2)
    for bar, q, n, d in bridge:
        if play():
            L.add(vibes(m(n)), (bar * 4 + q) * beat, 0.26, -0.15)
    for bar, q, n, d in [(b + 16, q, n, d) for b, q, n, d in tune[:10]] + [(b + 8, q, n, d) for b, q, n, d in bridge[7:]]:
        if play():
            L.add(vibes(m(n)), (bar * 4 + q) * beat, 0.24, 0.1)
            L.add(whistle(m(n), d * beat * 0.92, -0.03), (bar * 4 + q) * beat, 0.09, 0.15)


def morgen():
    """Akt 1: das Haus in bester Laune."""
    beat = 60 / 104
    L = Loop(24 * 4 * beat)
    morgen_satz(L, beat)
    L.wow(0.0012, 11)
    L.room(1.2, 0.25, 3800)
    return tape_colour(L.x, 70, 7500)


def hausfunk():
    """Dieselbe Musik aus einem Deckenlautsprecher irgendwo im dunklen Haus: zu langsam, zu tief, Töne fehlen."""
    beat = 60 / 66
    L = Loop(16 * 4 * beat)
    morgen_satz(L, beat, 16, 0.3, 0.13)
    x = np.stack([np.interp(np.arange(L.n) * 0.7493 % L.n, np.arange(L.n), L.x[:, c]) for c in (0, 1)], 1)
    n = int(L.n * 0.72)  # langsamer abgespielt; Ende weich in den Anfang geblendet
    xf = 2 * SR
    w = np.linspace(0, np.pi / 2, xf)[:, None]
    body = x[:n].copy()
    body[:xf] = x[:xf] * np.sin(w) + x[n:n + xf] * np.cos(w)
    L.n, L.x = n, body
    L.wow(0.009, 13)
    t = np.arange(n) / SR
    # Aussetzer: Das Band klebt
    drop = np.ones(n)
    for at in rng.uniform(1, n / SR - 2, 9):
        drop *= 1 - np.exp(-((t - at) / rng.uniform(0.05, 0.22)) ** 2)
    mono = L.x.mean(1) * drop
    mono = ring_filter(ring_filter(mono, 380, 'highpass'), 2600)
    mono = np.tanh(mono / np.sqrt(np.mean(mono ** 2)) * 0.8) + 0.02 * filt(rng.standard_normal(n), [700, 3000], 'bandpass')
    return np.stack([mono, mono], 1)


def gang():
    """Allein im Haus: einzelne Klaviertöne in viel Leere. Das Morgenlied kommt vorbei und findet seinen letzten Ton nicht."""
    L = Loop(88)
    for at, m, g in ((0, 33, 1), (0.05, 45, .5), (11, 34, .9), (22, 33, 1), (33.5, 29, 1), (33.6, 41, .4), (44, 33, 1), (55, 30, .9), (66, 33, 1), (66.1, 45, .4), (77, 28, 1)):
        L.add(felt(m, 9, 700), at, 0.55 * g, -0.2)
    # Mor-gen-… und jedes Mal ein anderer falscher Schluss
    for start, step, notes in ((5, 1.5, (67, 64, 58)), (26, 1.8, (67, 64)), (48.5, 1.6, (67, 64, 59)), (71, 2.2, (55, 52, 46))):
        for i, m in enumerate(notes):
            L.add(felt(m, 6), start + i * step + rng.normal(0, 0.03), 0.34, 0.3)
    for at, m in ((16, 77), (16.35, 78), (39, 82), (60, 77), (60.5, 76), (83, 78)):
        L.add(felt(m, 4, 1800), at, 0.12, 0.6)
    for at, m, d in ((8, 45, 14), (18, 46, 12), (36, 41, 15), (50, 45, 13), (52, 52, 11), (62, 44, 14), (78, 40, 13)):
        L.add(strings(m, d, 380, 5, 6), at, 0.2, rng.uniform(-0.6, 0.6))
    for at in (13, 41, 57, 80):
        L.add(strings(rng.choice([84, 85, 89]), 7, 4200, 3.4, 3, 3), at, 0.022, rng.uniform(-0.8, 0.8))
    L.wow(0.0022, 14)
    L.room(4.8, 0.6, 2000)
    return lift(L.x)


def keller():
    """Unten: etwas Großes atmet, Eisen arbeitet, hinter der Wand singt jemand ohne Worte."""
    beat = 60 / 46
    L = Loop(48 * beat)
    n_all = L.n / SR
    for b in range(48):
        if b % 12 not in (10, 11):
            L.add(drum(41, 1.3, 1.5, 0.08), b * beat, 0.55 if b % 2 == 0 else 0.0)
            L.add(drum(37, 1.1, 1.4, 0.05), b * beat + 0.3, 0.35 if b % 2 == 0 else 0.0)
        if b % 6 == 3:
            L.add(metal(3.5, rng.uniform(140, 230)), b * beat + rng.uniform(-0.1, 0.1), 0.06, rng.uniform(-0.8, 0.8))
    for k in range(8):  # Atem, ein und aus
        n = int(4 * SR)
        L.add(filt(rng.standard_normal(n), [260, 900], 'bandpass') * env(n, 2.8, 1.1), k * n_all / 8, 0.1, -0.3)
        L.add(filt(rng.standard_normal(n), [160, 520], 'bandpass') * env(n, 0.8, 3.0), k * n_all / 8 + 4, 0.12, 0.3)
    for at, d, chord in ((4, 13, (38, 45, 46)), (19, 12, (37, 44, 50)), (33, 14, (38, 45, 51)), (49, 12, (36, 43, 44))):
        for m in chord:
            L.add(choir(m + 12, d, attack=4, release=5), at, 0.55, rng.uniform(-0.7, 0.7))
            L.add(strings(m - 7, d, 240, 4, 5), at, 0.22)
    # Wiegenlied hinter der Wand
    for at, m in ((26, 67), (27.6, 64), (29.2, 59), (56, 67), (57.6, 64), (59.2, 58)):
        L.add(choir(m, 2.4, (380, 850), 0.35, 0.9, 3), at, 0.3, 0.5)
    L.room(3.6, 0.55, 1300)
    return lift(L.x)


def show():
    """Sendesaal: Kinoorgel spielt zur Show auf, Trommelwirbel, und niemand hat das Band gewechselt."""
    beat = 60 / 138
    L = Loop(32 * 3 * beat)
    chords = [(48, 64, 67), (48, 64, 67), (43, 62, 65), (43, 59, 65), (43, 62, 65), (43, 59, 65), (48, 64, 67), (48, 64, 67),
              (45, 60, 64), (45, 60, 64), (50, 60, 65), (50, 57, 65), (44, 60, 66), (44, 60, 66), (43, 59, 65), (43, 59, 65)]
    tune = [(0, 79, 1), (1, 76, 1), (2, 72, 1), (3, 76, 3), (6, 77, 1), (7, 74, 1), (8, 71, 1), (9, 74, 3), (12, 74, 1), (13, 77, 1), (14, 79, 1), (15, 81, 2), (17, 79, 1), (18, 76, 5),
            (24, 81, 1), (25, 79, 1), (26, 76, 1), (27, 84, 3), (30, 81, 1), (31, 77, 1), (32, 74, 1), (33, 81, 3), (36, 80, 2), (38, 78, 1), (39, 75, 3), (42, 74, 1), (43, 75, 1), (44, 76, 1), (45, 78, 3)]
    for bar in range(32):
        at = bar * 3 * beat
        root, a, b = chords[bar % 16]
        sick = 0 if bar < 8 else 1 if bar % 4 == 3 else 0  # der letzte Takt jeder Zeile rutscht ab
        L.add(organ(root - 12, beat * 0.9), at, 0.14)
        for q in (1, 2):
            for m in (a, b):
                L.add(organ(m - sick, beat * 0.45), at + q * beat, 0.05, -0.3)
            L.add(brush(0.1), at + q * beat, 0.05, 0.4)
        if bar % 16 == 15:
            for k in range(36):
                L.add(filt(rng.standard_normal(1200), [180, 2500], 'bandpass') * np.linspace(1, 0, 1200), at + k * 3 * beat / 36, 0.05 + 0.1 * k / 36)
        if bar % 16 == 0:
            L.add(metal(2.5, 520), at, 0.09)
    for rep in (0, 1):
        for q, m, d in tune:
            off = -1 if rep and q % 12 == 3 else 0
            L.add(organ(m + off, d * beat * 0.94), (rep * 48 + q) * beat, 0.09, 0.2)
            if rep:
                L.add(organ(m + 12 + off, d * beat * 0.94, 6.9), (rep * 48 + q) * beat, 0.03, 0.4)
    L.wow(0.004, 9)
    L.room(2.2, 0.4, 3200)
    return tape_colour(L.x, 90, 5200)


def erinnerung():
    """Archiv und Junas Zimmer: Klavier und Cello, traurig, nicht böse. Hier darf das Morgenlied ganz sein."""
    beat = 60 / 58
    L = Loop(20 * 4 * beat)
    chords = [(45, 52, 60, 64), (41, 53, 60, 69), (48, 55, 64, 67), (43, 55, 59, 62), (45, 52, 60, 64), (41, 53, 57, 60), (38, 53, 57, 65), (40, 52, 56, 59),
              (45, 52, 60, 64), (43, 55, 59, 67), (41, 53, 60, 69), (48, 55, 64, 67), (38, 53, 57, 65), (41, 53, 56, 60), (48, 55, 64, 67), (43, 55, 59, 62),
              (41, 53, 57, 60), (40, 52, 55, 60), (38, 50, 57, 65), (40, 52, 56, 64)]
    for bar, c in enumerate(chords):
        at = bar * 4 * beat
        for i, m in enumerate((c[0], c[1], c[2], c[3], c[2], c[1])):
            L.add(felt(m, 5.5), at + i * beat * 4 / 6 + rng.normal(0, 0.015), 0.2 * rng.uniform(0.8, 1), -0.25 + i * 0.08)
        if bar >= 4:
            for m in c[1:3]:
                L.add(strings(m, 4 * beat + 1.5, 700, 1.4, 1.6, 4), at, 0.05, 0.4)
    for bar, q, m in ((0, 0, 79), (0, 1.5, 76), (0, 3, 72), (2, 0, 79), (2, 1.5, 76), (2, 3, 72), (3, 2, 74), (8, 0, 76), (8, 2, 72), (9, 0, 71), (11, 0, 79), (11, 1.5, 76), (11, 3, 72), (14, 0, 84), (14, 1.5, 79), (14, 3, 76)):
        L.add(felt(m, 5, 1600), (bar * 4 + q) * beat, 0.26, 0.2)
    for bar, q, m, d in ((4, 0, 57, 3), (4, 3, 59, 1), (5, 0, 60, 4), (6, 0, 62, 2), (6, 2, 60, 2), (7, 0, 59, 4), (9, 0, 55, 2), (9, 2, 62, 2), (10, 0, 60, 3), (10, 3, 57, 1), (12, 0, 57, 2), (12, 2, 65, 2), (13, 0, 63, 2), (13, 2, 60, 2),
                         (16, 0, 57, 2), (16, 2, 60, 2), (17, 0, 64, 4), (18, 0, 62, 2), (18, 2, 57, 2), (19, 0, 56, 4)):
        L.add(cello(m, d * beat + 0.4), (bar * 4 + q) * beat, 0.13, -0.35)
    L.wow(0.0014, 9)
    L.room(3.0, 0.45, 2800)
    return L.x


def sog():
    """Akt 3, der Zug hinab: Ein Ton fällt und fällt und kommt nie unten an. Das Morgenlied landet jedes Mal zu tief."""
    L = Loop(66)
    n = L.n
    u = np.arange(n) / n
    # Endloses Fallen: Oktavtöne sinken je Schleife genau eine Oktave, oben kommt leise der nächste nach
    for c, det in ((0, 1.0), (1, 1.0035)):
        s = np.zeros(n)
        for o in range(7):
            pos = o + 1 - u
            f = 27.5 * 2 ** pos * det
            g = np.exp(-((pos - 3.1) / 1.35) ** 2)
            # auf ganze Schwingungen bringen, damit die Naht aufgeht
            ph = np.cumsum(f) / SR
            s += g * np.sin(2 * np.pi * ph * np.round(ph[-1]) / ph[-1])
        s *= 0.55 + 0.45 * np.sin(2 * np.pi * 11 * u + c * 0.7) ** 2
        L.x[:, c] += 0.16 * s
    beat = 66 / 60  # schwerer Schritt, der vierte fehlt
    for b in range(60):
        if b % 4 != 3:
            L.add(drum(39, 1.5, 1.5, 0.06), b * beat, 0.7 if b % 4 == 0 else 0.4)
    for at, r in ((0, 33), (16.5, 32), (33, 30), (49.5, 28)):
        for m, g in ((r, 0.34), (r + 12, 0.16), (r + 13, 0.07)):
            L.add(strings(m, 19, 360, 3.5, 4), at, g, rng.uniform(-0.5, 0.5))
        L.add(cello(r + 19, 9, 2.5, 3.5), at + 5.5, 0.07, -0.4)
    for start, notes in ((8.8, (67, 64, 59)), (28.6, (67, 64, 58)), (41.8, (79, 76, 70)), (57.2, (55, 52, 46))):
        for i, m in enumerate(notes):
            L.add(felt(m, 6.5, 1100), start + i * beat, 0.3, 0.25)
            if i == 2:
                L.add(choir(m, 5, (380, 800), 0.6, 3.4, 4), start + i * beat, 0.35, 0.4)
    for at in (14.3, 36.3, 53.9):
        s = metal(5, rng.uniform(150, 260))[::-1]
        L.add(s * env(len(s), 0.5, 0.05), at, 0.045, rng.uniform(-0.8, 0.8))
    L.room(4.2, 0.5, 1700)
    return lift(L.x)


def fremd():
    """Nachgebautes Zuhause, Köder, der Platz: Die Kopie spielt die Musik vom Morgen nach. Jeder Schlag sitzt genau, und kein Schluss stimmt."""
    beat = 60 / 76
    L = Loop(16 * 4 * beat)
    form = (0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 5, 2, 9)
    for bar in range(16):
        at = bar * 4 * beat
        root, notes = MORGEN_CHORDS[form[bar]]
        for q in (0, 1, 2, 3):  # stur auf jeden Schlag, die Lockerheit hat sie nicht begriffen
            for i, m in enumerate(notes):
                L.add(epiano(m - (1 if bar % 4 == 3 and i == 1 else 0), 0.8), at + q * beat, 0.07, -0.35)
        L.add(bass(root - 12, 1.2), at, 0.4)
        L.add(strings(notes[0], 4 * beat + 1, 800, 1, 1.2, 4), at, 0.05, 0.5)
    # Sol Mi Do, gesungen von etwas, das den Mund noch übt; der letzte Ton ist immer ein anderer Fehler
    for bar, notes in ((0, (67, 64, 59)), (4, (67, 64, 61)), (8, (69, 65, 59)), (12, (67, 64, 58))):
        for i, m in enumerate(notes):
            d = beat * (0.95 if i < 2 else 3.6)
            L.add(choir(m, d + 0.25, (430, 820) if i < 2 else (560, 980), 0.09, 0.25 if i < 2 else 1.4, 2), (bar * 4 + i) * beat, 0.55, 0.1)
            L.add(vibes(m + 12, 2.4), (bar * 4 + i) * beat, 0.09, 0.3)
    for bar in (3, 10, 14):  # Sie pfeift. Es ist keine Luft drin.
        for i, m in enumerate((79, 76, 71)):
            t = np.arange(int(0.8 * beat * SR)) / SR
            L.add(np.sin(2 * np.pi * hz(m) * t) * env(len(t), 0.03, 0.1), (bar * 4 + 1 + i * 0.5) * beat, 0.03, -0.3)
    L.wow(0.0035, 10)
    L.room(1.6, 0.3, 2600)
    return tape_colour(L.x, 90, 4800)


def finale():
    """Akt 4, der Weg hinaus: ein Achtelmuster, das nie loslässt, darüber das Morgenlied als Warnung."""
    beat = 60 / 96
    L = Loop(24 * 4 * beat)
    roots = [45, 45, 41, 41, 38, 38, 40, 40]
    for bar in range(24):
        at = bar * 4 * beat
        r = roots[bar % 8]
        layer = bar // 8
        for e, iv in enumerate((0, 7, 12, 7, 15 if r != 40 else 16, 7, 12, 7)):
            L.add(strings(r + iv, beat * 0.55, 900 + 350 * layer, 0.012, 0.1, 3), at + e * beat / 2, (0.24 if e % 4 == 0 else 0.15), -0.4)
            if layer >= 1:
                L.add(strings(r + iv + 12, beat * 0.5, 1800, 0.012, 0.1, 3), at + e * beat / 2 + 0.01, 0.07, 0.4)
        L.add(drum(43, 1.4), at, 0.75)
        if layer >= 1:
            L.add(drum(50, 0.8), at + 2.5 * beat, 0.45)
        if layer == 2:
            for q in (1, 3, 3.5):
                L.add(drum(60, 0.5), at + q * beat, 0.35)
        for m in (r - 12, r):
            L.add(strings(m, 4 * beat + 0.8, 420, 0.4, 0.7, 5), at, 0.2)
    for bar, notes in ((8, (67, 64, 60)), (12, (69, 65, 62)), (16, (79, 76, 72)), (20, (81, 77, 71))):
        for i, m in enumerate(notes):
            for o in (0, -12):
                L.add(strings(m + o, 5 * beat if i == 2 else 3 * beat, 1700, 0.15, 0.5, 6), (bar * 4 + i * 4 if i < 2 else bar * 4 + 8) * beat, 0.13, 0.15)
                L.add(choir(m + o, 5 * beat if i == 2 else 3.4 * beat, (500, 950), 0.3, 0.8, 4), (bar * 4 + i * 4 if i < 2 else bar * 4 + 8) * beat, 0.28, -0.2)
    L.room(2.4, 0.38, 2600)
    return lift(L.x)


OWN.update({'mus_morgen': morgen, 'mus_hausfunk': hausfunk, 'mus_gang': gang, 'mus_keller': keller, 'mus_show': show, 'mus_erinnerung': erinnerung, 'mus_finale': finale, 'mus_sog': sog, 'mus_fremd': fremd})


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
