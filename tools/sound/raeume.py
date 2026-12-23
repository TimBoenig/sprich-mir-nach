"""Klangquellen der Räume, komplett gerechnet: je umgebautem Raum das eine Ding, das man dort hört (rooms.ts, PROP_SOUNDS).

Alles mono, denn es kommt im Spiel von einer Stelle im Raum. Die Nähte gehen im Kreis auf (Loop aus musik.py).
Wird von build.py eingebunden; einzeln neu bauen: build.py --nur src_aquarium
"""
import numpy as np

from musik import SR, Loop, choir, drum, env, filt, metal, ring_filter

rng = np.random.default_rng(1979)


def mono(L):
    m = L.x.mean(1)
    return np.stack([m, m], 1)


def noise(L, lo, hi, gain, swell=None):
    """Rauschen im Kreis; `swell`: Hüllkurve über die ganze Schleife."""
    x = ring_filter(ring_filter(rng.standard_normal(L.n), lo, 'highpass'), hi)
    x /= np.sqrt(np.mean(x ** 2))
    L.x += (x * gain * (1 if swell is None else swell))[:, None]


def hum(L, base, parts, gain, shake=0.0):
    """Brummen; `base` wird auf ganze Schwingungen je Schleife gerundet."""
    t = np.arange(L.n) / L.n
    for r, g in parts:
        c = round(base * r * L.n / SR)
        a = 1 + shake * np.sin(2 * np.pi * round(3 + r) * t + r)
        L.x += (gain * g * a * np.sin(2 * np.pi * c * t + r * 2))[:, None]


def turn(L, k, sharp=1.0, phase=0.0):
    """Hüllkurve mit `k` Umdrehungen je Schleife."""
    return ((1 + np.cos(2 * np.pi * (k * np.arange(L.n) / L.n + phase))) / 2) ** sharp


def bubble(f, d=0.09):
    t = np.arange(int(d * SR)) / SR
    return np.sin(2 * np.pi * np.cumsum(f * (1 + 2.2 * t / d * 0.35)) / SR) * np.exp(-t * 4.5 / d) * np.minimum(1, t / 0.004)


def tick(f, d=0.02, ring=60):
    t = np.arange(int(d * SR)) / SR
    return (np.sin(2 * np.pi * f * t) + 0.5 * rng.standard_normal(len(t))) * np.exp(-t * ring * 4)


def aquarium():
    """Wartezimmer: Membranpumpe und Perlen, die in Schüben aufsteigen."""
    L = Loop(13)
    hum(L, 100, ((1, 1), (2, .5), (3, .25), (5, .1)), 0.05, 0.1)
    noise(L, 900, 4200, 0.02, 0.6 + 0.4 * turn(L, 5))
    at = 0.0
    while at < 12.9:
        burst = rng.integers(3, 12)
        size = rng.uniform(420, 900)
        for _ in range(burst):
            L.add(bubble(size * rng.uniform(0.8, 1.7), rng.uniform(0.04, 0.12)), at, rng.uniform(0.05, 0.3))
            at += rng.exponential(0.045)
        at += rng.uniform(0.08, 0.5)
    L.room(0.35, 0.3, 2500)
    return mono(L)


def orgelwind():
    """Sendesaal: Das Gebläse der Kinoorgel läuft, Pfeifen lecken und schweben gegeneinander."""
    L = Loop(18)
    noise(L, 140, 900, 0.16, 0.8 + 0.2 * turn(L, 4))
    noise(L, 2500, 6000, 0.012)
    hum(L, 65.4, ((1, 1), (2, .3), (1.012, .8), (3, .12)), 0.06, 0.3)
    hum(L, 196, ((1, .5), (1.007, .5)), 0.02, 0.7)
    for at in (3.1, 9.7, 15.2):  # ein Ventil fällt zu
        L.add(drum(120, 0.25, 1.2, 0.8), at, 0.16)
    L.room(1.8, 0.4, 1800)
    return mono(L)


def nachtsaal():
    """Schlafsaal: Alle schlafen unter einer Decke und atmen fast im selben Takt."""
    L = Loop(20)
    for k in range(5):
        for v in range(9):
            late = rng.normal(0, 0.16)
            size = rng.uniform(0.75, 1.3)
            n = int(1.7 * SR)
            L.add(filt(rng.standard_normal(n), [420 * size, 1700 * size], 'bandpass') * env(n, 0.9, 0.7), k * 4 + late, 0.07)
            n = int(2.1 * SR)
            L.add(filt(rng.standard_normal(n), [240 * size, 900 * size], 'bandpass') * env(n, 0.25, 1.8), k * 4 + 1.9 + late, 0.13)
    # Einer hinkt hinterher
    for k in range(5):
        n = int(1.2 * SR)
        L.add(filt(rng.standard_normal(n), [900, 2600], 'bandpass') * env(n, 0.8, 0.2), k * 4 + 3.1, 0.03)
    L.room(1.0, 0.3, 1600)
    return mono(L)


def entwickler():
    """Dunkelkammer: Wasser läuft über die Schalen, eine Laboruhr zählt mit."""
    L = Loop(12)
    noise(L, 1200, 5200, 0.018, 0.7 + 0.3 * turn(L, 7))
    at = 0.0
    while at < 11.95:
        L.add(bubble(rng.uniform(700, 2100), rng.uniform(0.02, 0.06)), at, rng.uniform(0.02, 0.12))
        at += rng.exponential(0.035)
    for s in range(12):
        L.add(tick(2100 if s % 2 else 1800, 0.03, 45), s, 0.12)
    L.room(0.6, 0.35, 3500)
    return mono(L)


def lampen():
    """Lichtstudio, Maske: Drosseln brummen, heißes Blech knackt."""
    L = Loop(16)
    hum(L, 100, ((1, 1), (2, .8), (3, .5), (4, .3), (6, .2), (9, .08)), 0.05, 0.06)
    noise(L, 3000, 8000, 0.006)
    for at in np.sort(rng.uniform(0, 15.8, 11)):
        L.add(tick(rng.uniform(1500, 3800), 0.03, rng.uniform(40, 90)), at, rng.uniform(0.06, 0.25))
    L.room(0.7, 0.25, 4000)
    return mono(L)


def bandwerk():
    """Archiv: Die große Bandmaschine zieht. Walze, Zahnkranz, ein loses Bandende, das bei jeder Umdrehung schlägt."""
    L = Loop(16)
    noise(L, 45, 170, 0.22, 0.75 + 0.25 * turn(L, 8))
    hum(L, 50, ((1, 1), (2, .5), (3, .3)), 0.05, 0.1)
    noise(L, 2600, 7000, 0.012, 0.6 + 0.4 * turn(L, 8))
    for k in range(8):
        n = int(0.07 * SR)
        for j in range(3):
            L.add(filt(rng.standard_normal(n), [500, 3200], 'bandpass') * np.exp(-np.arange(n) / SR * 70), k * 2 + 0.05 * j + rng.normal(0, 0.01), 0.3 / (1 + j))
        L.add(drum(58, 0.5, 1.3, 0.3), k * 2 + 1, 0.2)
    for k in range(64):
        L.add(tick(620, 0.02, 80), k / 4, 0.035)
    L.room(1.2, 0.3, 1500)
    return mono(L)


def schallkammer():
    """Hallraum: Der Raum antwortet, ohne dass jemand gefragt hat. Stehende Wellen, die fast ein Vokal sind."""
    L = Loop(24)
    for at, m, v in ((0, 45, (400, 750)), (6, 47, (420, 1000)), (11.5, 45, (330, 700)), (17, 44, (500, 950))):
        L.add(choir(m, 9, v, 3.5, 4, 4), at, 0.5)
        L.add(choir(m + 12, 7, v, 3, 3.5, 2), at + 1.2, 0.12)
    noise(L, 200, 700, 0.012, 0.5 + 0.5 * turn(L, 4))
    L.room(6, 0.9, 1200)
    return mono(L)


def gesichter():
    """Rohlingslager: Gips trocknet, Masken arbeiten. Kleine Risse, ein Schaben, manchmal ein Mund, der aufgeht."""
    L = Loop(17)
    noise(L, 80, 260, 0.02)
    for at in np.sort(rng.uniform(0, 16.5, 16)):
        for j in range(rng.integers(1, 5)):
            L.add(tick(rng.uniform(500, 2600), 0.02, rng.uniform(60, 160)), at + j * rng.uniform(0.01, 0.05), rng.uniform(0.05, 0.25))
    for at in (4.2, 9.1, 13.8):  # feucht: Lippen lösen sich
        L.add(bubble(rng.uniform(300, 520), 0.05), at, 0.22)
        n = int(0.7 * SR)
        L.add(filt(rng.standard_normal(n), [600, 2200], 'bandpass') * env(n, 0.3, 0.35), at + 0.06, 0.03)
    for at in (1.5, 11.0):
        n = int(1.4 * SR)
        L.add(filt(rng.standard_normal(n), [300, 1300], 'bandpass') * env(n, 0.5, 0.6) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 23 * np.arange(n) / SR))), at, 0.04)
    L.room(1.6, 0.4, 2000)
    return mono(L)


def sonne():
    """Empfang: Die Lichtorgel der Sonne summt einen Dreiklang. Mit der Spannung sinkt sie ab (rooms.ts, `sag`)."""
    L = Loop(16)
    hum(L, 130.8, ((1, 1), (1.26, .5), (1.498, .7), (2, .5), (2.52, .2), (3, .15)), 0.05, 0.35)
    hum(L, 100, ((1, .5), (3, .15)), 0.02)
    noise(L, 1500, 4000, 0.003)
    return mono(L)


def schlund():
    """Sonnengang: Der Gang zieht Luft ein. Sehr langsam, und er lässt sie nicht sofort wieder los."""
    L = Loop(22)
    t = np.arange(L.n) / L.n
    draw = np.clip(np.sin(2 * np.pi * 2 * t), 0, 1) ** 1.5
    push = np.clip(np.sin(2 * np.pi * 2 * t - np.pi * 1.15), 0, 1) ** 2
    noise(L, 160, 620, 0.12, draw)
    noise(L, 70, 300, 0.18, push)
    hum(L, 41, ((1, 1), (1.5, .4)), 0.05, 0.8)
    L.room(2.6, 0.5, 900)
    return mono(L)


def bandharfe():
    """Treppenhaus: Zugluft streicht über gespannte Bänder."""
    L = Loop(21)
    for at, m in ((0, 57), (3.5, 64), (6, 69), (9.5, 58), (12, 65), (15, 57), (17.5, 70)):
        n = int(6 * SR)
        s = np.zeros(n)
        t = np.arange(n) / SR
        f = 440 * 2 ** ((m - 69) / 12)
        for k in (1, 2, 3, 5):
            s += np.sin(2 * np.pi * f * k * 1.001 ** k * t + rng.uniform(0, 6)) / k ** 1.4 * (0.6 + 0.4 * np.sin(2 * np.pi * rng.uniform(0.4, 1.5) * t + rng.uniform(0, 6)))
        L.add(s * env(n, 2.5, 3), at, 0.05)
    noise(L, 500, 1800, 0.012, 0.4 + 0.6 * turn(L, 3))
    L.room(3, 0.6, 2000)
    return mono(L)


def regale():
    """Tiefenarchiv: Hunderte Bänder reden gleichzeitig. Man versteht kein Wort und meint, seinen Namen zu hören."""
    L = Loop(22)
    for v in range(14):
        at, base = rng.uniform(0, 22), rng.uniform(95, 230)
        for _ in range(int(rng.integers(18, 30))):
            d = rng.uniform(0.09, 0.26)
            n = int(d * SR)
            f = base * rng.uniform(0.88, 1.15) * (1 - 0.08 * np.linspace(0, 1, n))
            s = 2 * ((np.cumsum(f) / SR) % 1) - 1
            v1, v2 = ((700, 1150), (400, 1700), (320, 2100), (450, 820), (340, 720))[rng.integers(0, 5)]
            s = filt(s, [v1 * 0.85, v1 * 1.2], 'bandpass') + 0.5 * filt(s, [v2 * 0.9, v2 * 1.12], 'bandpass')
            L.add(s * env(n, 0.02, 0.05), at, rng.uniform(0.05, 0.16))
            at += d + (rng.uniform(0.2, 0.9) if rng.random() < 0.18 else 0.02)
    L.room(4.5, 1.2, 1000)
    noise(L, 60, 200, 0.02)
    return mono(L)


def steigrohre():
    """Kellertreppe: In den Rohren läuft etwas nach unten, neben einem her."""
    L = Loop(15)
    noise(L, 250, 900, 0.03, 0.4 + 0.6 * turn(L, 3, 2))
    for start in (0.5, 5.8, 10.6):
        at = start
        while at < start + rng.uniform(1.6, 2.6):
            L.add(bubble(rng.uniform(150, 420), rng.uniform(0.08, 0.2)), at, rng.uniform(0.1, 0.35))
            at += rng.exponential(0.09)
    for at in (4.4, 9.9, 14.0):
        L.add(metal(1.2, 310), at, 0.05)
    L.room(1.8, 0.5, 1600)
    return mono(L)


def bildroehren():
    """Abgleich: Wand aus Bildschirmen. Zeilensummen, Bildwechsel, ab und zu verliert einer das Bild."""
    L = Loop(14)
    hum(L, 50, ((1, .4), (2, 1), (4, .5), (6, .35), (8, .25), (12, .12)), 0.05, 0.08)
    noise(L, 4000, 9000, 0.01)
    for at in (2.7, 8.3, 11.9):
        n = int(rng.uniform(0.08, 0.3) * SR)
        L.add(filt(rng.standard_normal(n), [1200, 6000], 'bandpass') * np.sign(np.sin(2 * np.pi * 50 * np.arange(n) / SR)), at, 0.07)
    L.room(0.5, 0.2, 3500)
    return mono(L)


ROOMS = {'src_aquarium': aquarium, 'src_orgelwind': orgelwind, 'src_nachtsaal': nachtsaal, 'src_entwickler': entwickler, 'src_lampen': lampen,
         'src_bandwerk': bandwerk, 'src_schallkammer': schallkammer, 'src_gesichter': gesichter, 'src_sonne': sonne, 'src_schlund': schlund,
         'src_bandharfe': bandharfe, 'src_regale': regale, 'src_steigrohre': steigrohre, 'src_bildroehren': bildroehren}
