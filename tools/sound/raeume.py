"""Klangquellen der Räume, komplett gerechnet: je umgebautem Raum das eine Ding, das man dort hört (rooms.ts, PROP_SOUNDS).

Alles mono, denn es kommt im Spiel von einer Stelle im Raum. Die Nähte gehen im Kreis auf (Loop aus musik.py).
Wird von build.py eingebunden; einzeln neu bauen: build.py --nur src_aquarium
"""
import numpy as np

from musik import SR, Loop, bell, choir, drum, env, filt, metal, ring_filter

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


def murmeln(L, stimmen, silben, pegel, lo=95, hi=230):
    """Unverständliches Reden: Silben aus Sägezahn und zwei Formanten, im Kreis verteilt."""
    for _ in range(stimmen):
        at, base = rng.uniform(0, L.n / SR), rng.uniform(lo, hi)
        for _ in range(silben):
            d = rng.uniform(0.09, 0.26)
            n = int(d * SR)
            q = 2 * ((np.cumsum(base * rng.uniform(0.88, 1.15) * (1 - 0.08 * np.linspace(0, 1, n))) / SR) % 1) - 1
            v1, v2 = ((700, 1150), (400, 1700), (450, 820), (340, 720))[rng.integers(0, 4)]
            L.add((filt(q, [v1 * 0.85, v1 * 1.2], 'bandpass') + 0.5 * filt(q, [v2 * 0.9, v2 * 1.12], 'bandpass')) * env(n, 0.02, 0.05), at, pegel * rng.uniform(0.4, 1))
            at += d + (rng.uniform(0.3, 1.2) if rng.random() < 0.2 else 0.02)


def dumpf(L, f, wet=1.0):
    """Hinter Stoff oder Wand: alles über `f` weg."""
    for c in (0, 1):
        L.x[:, c] = wet * ring_filter(L.x[:, c], f)


def dachschrift():
    """Vorplatz: Die Leuchtschrift auf dem Dach surrt. Ein Buchstabe setzt aus, Draht schlägt im Wind ans Gestell."""
    L = Loop(19)
    hum(L, 100, ((1, .5), (2, 1), (4, .6), (6, .4), (10, .2)), 0.05, 0.1)
    aus = np.ones(L.n)
    for at, d in ((4.0, .25), (4.6, .08), (5.0, .9), (13.2, .12), (13.5, .5)):
        aus[int(at * SR):int((at + d) * SR)] = 0.25
    L.x *= ring_filter(aus, 60)[:, None]
    for at in (4.0, 4.6, 5.9, 13.2, 14.0):
        L.add(tick(2400, 0.05, 35), at, 0.2)
    for at in (1.2, 1.75, 8.1, 8.5, 9.4, 16.7):
        L.add(metal(0.9, 520), at + rng.uniform(0, .1), 0.05)
    noise(L, 350, 1100, 0.02, 0.3 + 0.7 * turn(L, 3))
    L.room(0.9, 0.2, 3000)
    return mono(L)


def hof():
    """Innenhof: ein Schacht aus Luft. Trockenes Laub läuft im Kreis über den Kies, als ginge dort jemand sehr Leichtes."""
    L = Loop(20)
    noise(L, 220, 800, 0.035, 0.35 + 0.65 * turn(L, 3))
    hum(L, 233, ((1, 1), (1.004, .8), (2.01, .2)), 0.012, 0.8)
    for start in (1.0, 7.4, 13.1):
        at = start
        for k in range(int(rng.integers(6, 10))):  # Schritte aus Laub
            for _ in range(14):
                L.add(tick(rng.uniform(1800, 5200), 0.012, rng.uniform(80, 200)), at + rng.exponential(0.035), rng.uniform(0.02, 0.10))
            at += 0.52 + rng.normal(0, 0.03)
    L.room(0.7, 0.35, 3500)
    return mono(L)


def foyer():
    """Foyer: Hinter dem Samtvorhang steht noch das Publikum von 1979. Reden, ein Glas, einmal räuspern."""
    L = Loop(23)
    murmeln(L, 12, 26, 0.10)
    for at in (2.9, 9.6, 10.1, 17.3):
        L.add(metal(0.8, 1450), at, 0.03)
    dumpf(L, 750, 1.6)
    noise(L, 200, 600, 0.008)
    L.room(1.4, 0.5, 900)
    return mono(L)


def regie():
    """Regie: Das Pult denkt. Lüfter, Relais in Gruppen, ein Übersprechen, das fast ein Sender ist."""
    L = Loop(17)
    noise(L, 380, 1500, 0.022)
    hum(L, 50, ((2, 1), (3, .6), (5, .3), (7, .15)), 0.02, 0.05)
    at = 0.6
    while at < 16.5:
        for j in range(int(rng.integers(1, 6))):
            L.add(tick(rng.choice([1250, 1500, 1900]), 0.02, 75), at + j * 0.085, rng.uniform(0.12, 0.3))
        at += rng.uniform(0.7, 2.4)
    t = np.arange(int(2.6 * SR)) / SR
    for at in (3.4, 11.8):
        f = np.cumsum(1050 + 420 * np.sin(2 * np.pi * 0.35 * t) + 60 * np.sin(2 * np.pi * 6 * t)) / SR
        L.add(np.sin(2 * np.pi * f) * env(len(t), 0.9, 0.9), at, 0.014)
    L.room(0.25, 0.2, 4000)
    return mono(L)


def haube():
    """Maske: Die Trockenhaube läuft, obwohl niemand darunter sitzt. Etwas darin eiert und klopft leise an."""
    L = Loop(14)
    noise(L, 420, 1900, 0.05, 0.9 + 0.1 * turn(L, 14))
    hum(L, 147, ((1, 1), (2, .6), (3, .35), (4, .2)), 0.035, 0.12)
    for k in range(28):
        L.add(tick(780, 0.03, 55), k / 2 + rng.normal(0, 0.012), 0.10 if k % 4 else 0.2)
    L.room(0.35, 0.25, 3000)
    return mono(L)


def spuele():
    """Teeküche: Der Hahn tropft ins Blech. Jeder vierte Tropfen fehlt, und man wartet auf ihn."""
    L = Loop(16)
    for k in range(16):
        if k % 4 == 3:
            continue
        L.add(bubble(rng.uniform(820, 980), 0.07), k + 0.2, 0.4)
        L.add(metal(0.5, 640), k + 0.2, 0.05)
    noise(L, 900, 2600, 0.003)
    L.room(0.7, 0.4, 4500)
    return mono(L)


def hoerrohre():
    """Heizungskeller: In den Hörrohren reden die Zimmer von oben, blechern und zu spät."""
    L = Loop(21)
    murmeln(L, 4, 22, 0.2, 110, 250)
    for c in (0, 1):  # Rohr: enge Resonanzen
        x = L.x[:, c].copy()
        L.x[:, c] = sum(ring_filter(ring_filter(x, f * 0.92, 'highpass'), f * 1.08) for f in (420, 840, 1260, 1700))
    for at in (6.5, 15.8):
        n = int(1.8 * SR)
        L.add(filt(rng.standard_normal(n), [380, 1300], 'bandpass') * env(n, 0.9, 0.5), at, 0.05)
    L.room(1.1, 0.5, 2200)
    return mono(L)


def lueftung():
    """Hinterhaus: Im Schacht klappert ein Blech im Takt von jemandem, der schläft."""
    L = Loop(18)
    zug = 0.5 - 0.5 * np.cos(2 * np.pi * 4 * np.arange(L.n) / L.n)
    noise(L, 260, 1000, 0.05, 0.25 + 0.75 * zug ** 1.5)
    for k in range(4):
        for j in range(5):
            L.add(metal(0.5, 390 + 14 * j), k * 4.5 + 2.1 + j * (0.07 + 0.025 * j), 0.075 / (1 + 0.5 * j))
    L.room(1.5, 0.4, 1800)
    return mono(L)


def schleuse():
    """Schleuse: Das Laufwerk der Lächelskala klingelt vor sich hin, freundlich, drei Töne, einer davon verstimmt."""
    L = Loop(12)
    for k in range(48):
        L.add(tick(1100, 0.015, 110), k / 4, 0.05)
    for at, m in ((0, 79), (0.5, 76), (1.0, 72), (4, 79), (4.5, 76), (5.0, 71.4), (8, 79), (8.5, 76), (9.25, 72)):
        L.add(bell(m, 2.2), at, 0.09)
    hum(L, 120, ((1, 1), (2, .5), (3, .3)), 0.012, 0.1)
    L.room(0.4, 0.3, 4000)
    return mono(L)


def rille():
    """Junas Zimmer: Die Platte ist zu Ende. Die Nadel läuft in der Auslaufrille, 33 Umdrehungen, seit 1979."""
    L = Loop(18)
    noise(L, 1500, 5500, 0.010)
    muster = [(rng.uniform(0, 1.8), rng.uniform(1500, 4200), rng.uniform(.05, .3)) for _ in range(9)]
    for k in range(10):
        for at, f, g in muster:
            if rng.random() < 0.85:
                L.add(tick(f, 0.008, 220), k * 1.8 + at, g * rng.uniform(.6, 1))
        n = int(0.09 * SR)
        L.add(filt(rng.standard_normal(n), [220, 900], 'bandpass') * env(n, 0.02, 0.06), k * 1.8 + 0.9, 0.16)
    return mono(L)


def windmaschine():
    """Geräuschkammer: Die Windtrommel dreht sich von selbst weiter. Latten streichen über Segeltuch, die Achse klagt."""
    L = Loop(16)
    noise(L, 500, 2300, 0.07, 0.25 + 0.75 * turn(L, 8, 1.5))
    for k in range(96):
        n = int(0.05 * SR)
        L.add(filt(rng.standard_normal(n), [700, 3000], 'bandpass') * env(n, 0.01, 0.035), k / 6, 0.05)
    for k in range(8):
        n = int(0.5 * SR)
        f = np.cumsum(np.interp(np.arange(n) / n, [0, .5, 1], [610, 760, 580]) * rng.uniform(.96, 1.04)) / SR
        L.add(np.sin(2 * np.pi * f) * (0.6 + 0.4 * np.sin(2 * np.pi * 31 * np.arange(n) / SR)) * env(n, .15, .2), k * 2 + 1.1, 0.03)
    L.room(0.3, 0.2, 3500)
    return mono(L)


def handlauf():
    """Hoftreppe: Weit unten klopft jemand mit dem Ring ans Geländer, und der Handlauf trägt es bis hier herauf."""
    L = Loop(22)
    for start, zahl in ((1.5, 3), (8.2, 2), (14.6, 4)):
        for j in range(zahl):
            L.add(metal(2.6, 445), start + j * 0.62 + rng.normal(0, 0.02), 0.07)
            L.add(tick(2100, 0.02, 90), start + j * 0.62, 0.05)
    noise(L, 300, 900, 0.010, 0.4 + 0.6 * turn(L, 2))
    L.room(2.4, 0.7, 2200)
    return mono(L)


def kulisse():
    """Kulisse 0417: Das Zimmer ist nur eine Wand. Dahinter: Holz, Stoff, ein Scheinwerfer, und einer vom Team schluckt."""
    L = Loop(20)
    hum(L, 100, ((2, 1), (4, .4), (6, .3)), 0.008, 0.05)
    noise(L, 500, 1600, 0.006)
    for at in np.sort(rng.uniform(0, 19, 7)):  # Latten arbeiten
        for j in range(int(rng.integers(2, 6))):
            L.add(tick(rng.uniform(420, 900), 0.03, 60), at + j * rng.uniform(0.03, 0.07), rng.uniform(0.08, 0.22))
    for at in (4.4, 12.9):  # Stoff, ein Schritt zur Seite
        n = int(0.8 * SR)
        L.add(filt(rng.standard_normal(n), [700, 3200], 'bandpass') * env(n, 0.3, 0.3), at, 0.03)
    for at in (8.8, 17.0):
        L.add(bubble(340, 0.09), at, 0.12)
        L.add(bubble(520, 0.05), at + 0.12, 0.08)
    L.room(0.9, 0.4, 2200)
    return mono(L)


def blut():
    """Stimmkabine 1: So still, dass man sich selbst hört. Das eigene Blut rauscht, darüber ein sehr hoher Ton."""
    L = Loop(15)
    puls = np.zeros(L.n)
    for k in range(17):
        i = (int(k * 15 / 17 * SR) + np.arange(int(.5 * SR))) % L.n
        puls[i] += np.exp(-np.arange(len(i)) / SR * 7) * np.minimum(1, np.arange(len(i)) / SR / .05)
    noise(L, 240, 700, 0.05, 0.25 + puls)
    hum(L, 3150, ((1, 1), (1.0007, .8)), 0.0025)
    return mono(L)


def vorecho():
    """Stimmkabine 2: Leeres Band läuft. Darauf, sehr schwach, schimmert durch, was gleich gesagt wird."""
    L = Loop(19)
    murmeln(L, 1, 20, 0.05, 150, 210)
    dumpf(L, 1500)
    noise(L, 1200, 5200, 0.014, 0.85 + 0.15 * turn(L, 30))
    hum(L, 100, ((1, 1), (3, .3)), 0.004)
    return mono(L)


ROOMS = {'src_aquarium': aquarium, 'src_orgelwind': orgelwind, 'src_nachtsaal': nachtsaal, 'src_entwickler': entwickler, 'src_lampen': lampen,
         'src_bandwerk': bandwerk, 'src_schallkammer': schallkammer, 'src_gesichter': gesichter, 'src_sonne': sonne, 'src_schlund': schlund,
         'src_bandharfe': bandharfe, 'src_regale': regale, 'src_steigrohre': steigrohre, 'src_bildroehren': bildroehren,
         'src_dachschrift': dachschrift, 'src_hof': hof, 'src_foyer': foyer, 'src_regie': regie, 'src_haube': haube, 'src_spuele': spuele,
         'src_hoerrohre': hoerrohre, 'src_lueftung': lueftung, 'src_schleuse': schleuse, 'src_rille': rille, 'src_windmaschine': windmaschine,
         'src_handlauf': handlauf, 'src_kulisse': kulisse, 'src_blut': blut, 'src_vorecho': vorecho}
