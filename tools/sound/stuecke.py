"""Einmalige Musikstücke für Einleitung und Enden (Abspann und Schluss der Demo: nachsprechen.py), komplett gerechnet und auf den Bildschnitt komponiert.

Die Zeiten in den Beschreibungen sind Schnittzeiten der Bilder: Wer sie ändert, ändert beides. Abspielen: AudioService.playScore.
"""
import numpy as np
from musik import SR, Loop, bass, bell, brush, cello, choir, drum, env, felt, filt, hz, lifted, metal, rng, strings, take, whistle


def grand(L, at, root, notes, seconds, g=1.0, bright=2200):
    """Voller Einsatz: Pauke, Bässe, Streicher und Chor auf einmal."""
    L.add(drum(42, 3), at, 1.1 * g)
    L.add(metal(3.5, 330), at, 0.05 * g, 0.4)
    for m in (root - 12, root):
        L.add(strings(m, seconds, 600, 0.06, 1.2, 6), at, 0.24 * g)
    for m in notes:
        L.add(strings(m, seconds, bright, 0.08, 1.2, 6), at, 0.1 * g, rng.uniform(-0.6, 0.6))
        L.add(choir(m, seconds, (600, 1050), 0.15, 1.2, 5), at, 0.2 * g, rng.uniform(-0.6, 0.6))


def lied_ton(L, midi, at, seconds, g, pan):
    """Ein Ton von Junas Lied: gedämpftes Klavier, eine Oktave tiefer. Glöckchen klangen hier nach Weihnachtslied."""
    L.add(felt(midi - 12, seconds + 1, 1100), at, g * 1.3, pan)


def einleitung():
    """
    Werbeband des Studios, darüber spricht fast durchgehend ein Mann: Bass, Besen und ein paar leise Klaviertöne, die Mitten bleiben frei.
    0 Beifahrersitz (Fahrgeräusch), 2,4 Taste: Die Musik kommt klein aus dem Rekorder, 8 Straße (sie wird groß), 15,2 Empfang,
    19 Gast und Kopie, 25 Gang, 31 Porträtwand, 35,5 leerer Rahmen, 37,5 das Band leiert, 38,4 Licht aus, 39,5 Schwarz und Titel, 43 Ende.
    """
    L = Loop(54)
    # (Beginn, Dauer, Bass, zwei hohe Töne): C F, dann a F G, am leeren Rahmen as statt C
    plan = ((2.7, 2.65, 36, (79, 84)), (5.35, 2.65, 43, (79, 83)), (8, 3.6, 36, (79, 84)), (11.6, 3.6, 41, (81, 84)), (15.2, 3.8, 33, (76, 84)), (19, 3, 41, (77, 84)), (22, 3, 43, (74, 83)),
            (25, 3, 36, (76, 79)), (28, 3, 41, (77, 81)), (31, 4.5, 43, (77, 83)), (35.5, 2.9, 32, (77, 80)))
    for at, d, root, high in plan:
        for m, g in ((root, 0.3), (root + 7, 0.14), (root + 12, 0.12)):
            L.add(strings(m, d + 1.2, 420, 0.5, 1.2, 5), at, g, rng.uniform(-0.3, 0.3))
        for m in high:
            L.add(strings(m, d + 1, 5200, 0.9, 1.4, 4), at, 0.022, rng.uniform(-0.7, 0.7))
        L.add(felt(root + 12, 5), at, 0.5, -0.2)
    beat = 0.6  # leichter Gang bis zum leeren Rahmen
    for k in range(int((35.5 - 2.7) / beat)):
        at = 2.7 + k * beat
        L.add(brush(0.07, 5000), at, 0.032 if k % 2 else 0.017, 0.4)
        if k % 2 == 0:
            root = next(r for a, d, r, _ in reversed(plan) if at >= a - 0.01)
            L.add(felt(root + (12 if k % 4 == 0 else 19), 1.4, 700), at, 0.2, -0.1)
    # Mor-gen-rot, leise hinter der Stimme; am leeren Rahmen kommt der letzte Ton falsch
    for start, notes in ((8.6, (79, 76, 72)), (15.8, (79, 76, 72)), (19.6, (81, 77, 72)), (25.6, (79, 76, 72)), (31.6, (79, 77, 74)), (35.6, (79, 76, 70))):
        for i, m in enumerate(notes):
            lied_ton(L, m, start + i * 0.9, 3.6, 0.17, 0.25)
    L.room(1.6, 0.24, 3200)
    # Bis zum ersten Schnitt kommt alles aus dem kleinen Lautsprecher
    i8, n = int(8 * SR), int(0.12 * SR)
    klein = np.stack([filt(filt(L.x.mean(1), 420, 'highpass'), 3000)] * 2, 1) * 1.5
    w = np.ones(L.n)
    w[i8:i8 + n] = np.linspace(1, 0, n)
    w[i8 + n:] = 0
    L.x = klein * w[:, None] + L.x * (1 - w[:, None])
    # 37,5 bis 38,4: Der Motor bleibt stehen, die Musik sinkt weg
    a, e = int(37.5 * SR), int(38.7 * SR)
    lauf = a + np.cumsum(np.clip(1 - np.arange(e - a) / (e - a), 0, 1) ** 0.8)
    alt = L.x.copy()
    for c in (0, 1):
        L.x[a:e, c] = np.interp(lauf, np.arange(L.n), alt[:, c])
    L.x[a:e] *= np.linspace(1, 0.25, e - a)[:, None]
    cut(L, 38.7)
    L = lifted(L)
    # Fahrgeräusch unter der ersten Einstellung, die Taste, dann Titel
    F = Loop(54)
    m = int(8.1 * SR)
    t = np.arange(m) / SR
    motor = filt(rng.standard_normal(m), 210) * (0.7 + 0.12 * np.sin(2 * np.pi * 0.31 * t)) + 0.05 * np.sin(2 * np.pi * 47 * t + 2 * np.sin(2 * np.pi * 0.4 * t)) + 0.02 * filt(rng.standard_normal(m), 1800)
    motor *= np.minimum(1, t / 0.8) * np.minimum(1, (8.1 - t) / 0.12)
    F.x[:m] += (0.75 * motor)[:, None]
    lied_ton(F, 79, 40.0, 3, 0.4, 0.2)
    lied_ton(F, 76, 40.6, 3, 0.4, 0.2)
    lied_ton(F, 70, 41.2, 4, 0.5, 0.2)
    F.add(strings(33, 3.4, 380, 0.5, 1.4, 6), 39.5, 0.4)
    L.x += F.x
    return take(L, 43, 1.0)


# ---------------------------------------------------------------- Bausteine: Synthesizer um 1980

def saw(midi, seconds, start, end, attack=0.004, release=0.08, detune=8, res=0.0):
    """Sägezahn-Synthesizer, dessen Filter von `start` nach `end` Hz fällt oder steigt (blockweise überblendet)."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for c in (-detune, detune):
        s += 2 * ((hz(midi) * 2 ** (c / 1200) * t + rng.uniform()) % 1) - 1
    s += 0.5 * np.sign(np.sin(2 * np.pi * hz(midi - 12) * t))
    lo, hi = min(start, end), max(start, end)
    a, b = filt(s, lo), filt(s, hi)
    k = np.linspace(0, 1, n) ** (0.5 if start > end else 1.4)
    s = (b * (1 - k) + a * k) if start > end else (a * (1 - k) + b * k)
    if res:
        s += res * filt(s, [hi * 0.8, hi * 1.2], 'bandpass')
    return s * env(n, attack, min(release, seconds / 2))


def snare(g=1.0):
    """Trommel mit abgeschnittenem Hall, wie sie damals auf jeder Platte war."""
    n = int(0.34 * SR)
    t = np.arange(n) / SR
    gate = np.where(t < 0.26, 1, np.exp(-(t - 0.26) * 90))
    return g * (filt(rng.standard_normal(n), [700, 6500], 'bandpass') * (0.35 + 0.65 * np.exp(-t * 14)) * gate + np.sin(2 * np.pi * 185 * t) * np.exp(-t * 22))


def kick():
    return drum(52, 0.45, 3.2, 0.2)


def slam(L, at, g=1.0, low=33):
    """Einzelner Schlag: Pauke, Eisen, tiefer Doppelton."""
    L.add(drum(38, 3.0), at, 1.2 * g)
    L.add(snare(), at, 0.35 * g)
    L.add(metal(3, 210), at, 0.07 * g, 0.3)
    for m in (low, low + 1, low + 12):
        L.add(strings(m, 2.6, 900, 0.01, 2.0, 5), at, 0.22 * g)


def rise(L, a, b, notes, g=0.06):
    """Zitternde Halbtöne, die bis `b` anschwellen und dort abreißen."""
    for m in notes:
        L.add(strings(m, b - a, 3400, (b - a) * 0.97, 0.02, 5, 8), a, g, rng.uniform(-0.7, 0.7))


def arp(L, a, b, step, root, shape, g=0.1, bright=1500, pan=-0.35):
    """Laufendes Muster aus Sägezähnen über einem Grundton."""
    for k in range(int(round((b - a) / step))):
        L.add(saw(root + shape[k % len(shape)], step * 0.9, bright, 300, res=0.3), a + k * step, g * (1 if k % 4 == 0 else 0.7), pan)


def beat80(L, a, b, step=0.5, g=1.0):
    """Bass drum auf jeden Schlag, Snare auf zwei und vier, Achtel auf dem Becken."""
    for k in range(int(round((b - a) / step))):
        at = a + k * step
        L.add(kick(), at, 0.75 * g)
        if k % 2:
            L.add(snare(), at, 0.3 * g, 0.1)
        L.add(brush(0.07, 6000), at + step / 2, 0.07 * g, 0.4)
        L.add(brush(0.04, 7000), at, 0.04 * g, 0.4)


def cut(L, at):
    """Alles, was bis hier klingt, reißt ab. Danach Hinzugefügtes bleibt."""
    i, n = int(at * SR), int(0.02 * SR)
    L.x[i:i + n] *= np.linspace(1, 0, n)[:, None]
    L.x[i + n:] = 0


# ---------------------------------------------------------------- Endszenen

def morgen_akkorde(L, plan, g=0.1, bright=900):
    for at, d, ch in plan:
        for i, m in enumerate(ch):
            L.add(felt(m, min(6, d + 1.5)), at + 0.09 * i, 0.2, -0.3 + 0.12 * i)
            L.add(strings(m, d + 1.2, bright, min(1.2, d / 3), 1.2, 5), at, g * 0.7, rng.uniform(-0.6, 0.6))


def ende_a():
    """7 s kalter Akzent, ab 13 s Aufschwung, Schläge 17 / 18,5 / 20 / 21,5 s, 28 s großer Schlag, 29 s Schwarz."""
    L = Loop(42)
    morgen_akkorde(L, ((0, 3.4, (48, 55, 64, 67)), (3.5, 3.4, (41, 53, 60, 69))))
    for at, m in ((0.8, 79), (1.8, 76), (2.8, 72), (4.4, 79), (5.3, 76), (6.2, 72)):
        lied_ton(L, m, at, 3.2, 0.26, 0.2)
    # Hinter dem Glas
    for m in (88, 89, 94):
        L.add(strings(m, 4.5, 6000, 0.01, 4, 4), 7, 0.06, rng.uniform(-0.7, 0.7))
    L.add(metal(4.5, 610), 7, 0.08, 0.4)
    L.add(drum(36, 2.6), 7, 0.6)
    for m in (33, 34):
        L.add(strings(m, 7, 300, 1, 1.5, 6), 7, 0.3)
    for at, m in ((9, 67), (10.2, 64), (11.4, 58)):
        L.add(felt(m, 5), at, 0.28, 0.2)
    # Aufschwung
    arp(L, 13, 28, 0.25, 33, (0, 12, 7, 12, 0, 12, 8, 7), 0.12, 900)
    for i, m in enumerate((45, 52, 57, 60, 64, 65, 69, 70)):
        L.add(strings(m, 28 - (13 + i * 1.6), 700 + 260 * i, 2, 0.02, 5, 6 if i > 5 else 0), 13 + i * 1.6, 0.1, rng.uniform(-0.6, 0.6))
    for i, at in enumerate((17, 18.5, 20, 21.5)):
        slam(L, at, 0.75 + 0.1 * i, 33 + i)
    at, step = 23.0, 0.75
    while at < 27.9:
        L.add(drum(48, 0.8), at, 0.35 + 0.08 * (at - 23))
        at += step
        step = max(0.12, step * 0.85)
    rise(L, 22, 28, (76, 77, 82, 83), 0.06)
    L.room(2.6, 0.32, 3000)
    cut(L, 28)
    T = Loop(42)
    slam(T, 28, 1.7, 29)
    lied_ton(T, 76, 30, 3, 0.16, 0.2)
    T.room(2.6, 0.3, 2600)
    L.x += T.x
    return take(lifted(L), 32, 1.0)


def ende_a_hell():
    """Ohne Schläge, ab 13 s löst es sich auf, 28 s ins Weiß."""
    L = Loop(42)
    morgen_akkorde(L, ((0, 3.4, (48, 55, 64, 67)), (3.5, 3.4, (41, 53, 60, 69)), (7, 3, (45, 52, 60, 64)), (10, 3, (43, 55, 59, 65)),
                       (13, 3.7, (48, 55, 64, 72)), (16.75, 3.7, (41, 57, 65, 72)), (20.5, 3.7, (43, 59, 67, 74)), (24.25, 3.7, (45, 60, 64, 76)), (28, 5, (48, 55, 64, 79))), 0.12, 1300)
    for at, m in ((0.8, 79), (1.8, 76), (2.8, 72), (4.4, 79), (5.3, 76), (6.2, 72)):
        lied_ton(L, m, at, 3.2, 0.26, 0.2)
    for at, m, d in ((13, 79, 1.8), (14.9, 76, 1.7), (16.75, 72, 1.8), (18.6, 77, 1.8), (20.5, 79, 1.8), (22.4, 83, 1.7), (24.25, 84, 3.4), (28, 79, 3)):
        L.add(cello(m - 12, d + 0.4), at, 0.13, -0.3)
        L.add(strings(m, d + 0.6, 2600, 0.4, 0.7, 6), at, 0.08, 0.3)
    for m in (60, 64, 67, 72, 76):
        L.add(choir(m, 9, (600, 1050), 5, 3.5, 6), 22.5, 0.16, rng.uniform(-0.6, 0.6))
    L.room(3.2, 0.42, 3600)
    return take(L, 32, 2.6)


def ende_b():
    """4 bis 16 s Marsch, 16 s falsches Dur, 23 s Tür zu, 23 bis 35 s rasende Rückwärtsfahrt, 35 s Stille, 40 s letzter Schlag."""
    L = Loop(54)
    for m in (76, 77, 78):
        L.add(strings(m, 4.2, 2600, 3.6, 0.1, 5, 9), 0, 0.07, rng.uniform(-0.6, 0.6))
    for m in (33, 34):
        L.add(strings(m, 4.4, 320, 0.8, 0.3, 6), 0, 0.3)
    # Marsch im Schritt, starr
    for k in range(24):
        at = 4 + k * 0.5
        L.add(drum(46 if k % 2 == 0 else 58, 0.6), at, 0.9 if k % 2 == 0 else 0.5)
        L.add(snare(), at + 0.25, 0.07)
        L.add(snare(), at + 0.375, 0.07)
        r = (33, 33, 34, 32)[(k // 4) % 4]
        for m in (r, r + 12, r + 19):
            L.add(strings(m, 0.42, 1000 + 40 * k, 0.01, 0.12, 5), at, 0.2 if m == r else 0.12)
    for bar in range(3):
        for q, m in ((0, 67), (1, 64), (2, 58)):
            L.add(choir(m, 1.0 if q < 2 else 2, (420, 800), 0.05, 0.3, 6), 4 + bar * 4 + q, 0.3 + 0.12 * bar)
    # Strahlend und falsch: Jeder Akkord einen Hauch daneben
    for i, (r, ch) in enumerate(((48, (64, 67, 72, 76)), (53, (65, 69, 72, 77)), (55, (62, 67, 71, 79)), (48, (64, 67, 72, 84)))):
        at = 16 + i * 1.75
        for m in (r - 12, r, *ch):
            L.add(strings(m, 2.0, 3200, 0.04, 0.3, 6), at, 0.1, rng.uniform(-0.6, 0.6))
        for m in ch[1:]:
            L.add(choir(m, 1.9, (650, 1100), 0.06, 0.3, 6), at, 0.22)
            L.add(bell(m + 12, 2), at + 0.02 * (m % 5), 0.08, 0.4)
        L.add(drum(48, 1.4), at, 0.7)
        if i:
            L.add(strings(ch[0] + 13, 1.9, 4200, 0.9, 0.1, 4), at, 0.03 * i)
    L.add(whistle(79, .8), 16.2, 0.1), L.add(whistle(76, .8), 17.0, 0.1), L.add(whistle(72, 1.4), 17.8, 0.1)
    L.room(2.2, 0.3, 3000)
    cut(L, 23)
    F = Loop(54)
    slam(F, 23, 1.5, 28)
    at, step, k = 23.6, 0.42, 0
    while at < 34.95:  # immer schneller, immer höher
        p = (at - 23.6) / 11.4
        F.add(kick(), at, 0.6 + 0.3 * p)
        F.add(saw(33 + (0, 1, 6, 1)[k % 4] + int(p * 7), step * 0.95, 700 + 2600 * p, 300, res=0.4), at, 0.2)
        F.add(saw(57 + (0, 6, 1, 7)[k % 4] + int(p * 12), step * 0.8, 1200 + 3200 * p, 600), at + step / 2, 0.09, 0.5 if k % 2 else -0.5)
        at += step
        step = max(0.085, step * 0.955)
        k += 1
    for i in range(6):  # Schläge, die rückwärts laufen
        s = metal(2.2, 260 + 60 * i)[::-1]
        F.add(s * env(len(s), 0.4, 0.01), 24 + i * 1.8, 0.09, rng.uniform(-0.8, 0.8))
    rise(F, 25, 35, (70, 76, 77, 83, 88, 89), 0.06)
    F.room(1.4, 0.2, 3000)
    cut(F, 35)
    T = Loop(54)
    for at, m in ((36.2, 67), (37.4, 64), (38.6, 58)):
        T.add(felt(m, 4), at, 0.3, 0.2)
    slam(T, 40, 1.5, 28)
    T.room(3.0, 0.35, 2400)
    L.x += F.x + T.x
    return take(lifted(L), 44, 1.5)


def ende_c():
    """0 bis 9 s leise Akkorde, 9 s beginnt das Thema, 20 s ganz (Tür auf, Sonne), 34 bis 40 s ins Weiß."""
    L = Loop(52)
    morgen_akkorde(L, ((0, 4.4, (45, 52, 60)), (4.5, 4.4, (41, 53, 60)), (9, 2.7, (48, 55, 64)), (11.75, 2.7, (45, 52, 60)), (14.5, 2.7, (41, 53, 60)), (17.25, 2.7, (43, 55, 62))), 0.09, 800)
    for at, m, d in ((9, 79, 1.3), (10.4, 76, 1.3), (11.75, 72, 2.6), (14.5, 77, 1.3), (15.9, 76, 1.3), (17.25, 74, 2.6)):
        lied_ton(L, m, at, 4, 0.26, 0.2)
        L.add(cello(m - 12, d + 0.3), at, 0.11, -0.3)
    for m in (67, 71, 74, 79):
        L.add(strings(m, 2.6, 2400, 2.3, 0.15, 5), 17.5, 0.05, rng.uniform(-0.6, 0.6))
    q = 0.875  # vier Schläge je Akkord, vier Akkorde bis 34 s
    for i, (root, ch) in enumerate(((36, (60, 64, 67, 72)), (41, (60, 65, 69, 72)), (45, (60, 64, 69, 76)), (43, (59, 62, 67, 74)))):
        at = 20 + i * 4 * q
        grand(L, at, root + (0 if root > 40 else 0), ch, 4 * q + 0.8, 0.8 if i else 1.0, 2800)
        for k in range(8):
            L.add(felt((root + 12, *ch, *ch[::-1])[k % 9], 3), at + k * q / 2, 0.16, 0.3)
    for b, m, d in ((0, 79, 1), (1, 76, 1), (2, 72, 2), (4, 81, 1), (5, 77, 1), (6, 72, 2), (8, 79, 1), (9, 76, 1), (10, 84, 2), (12, 83, 1.5), (13.5, 81, .5), (14, 79, 2)):
        for o in (0, 12):
            L.add(strings(m - o, d * q + 0.25, 3200, 0.06, 0.3, 6), 20 + b * q, 0.12, 0.1)
        lied_ton(L, m, 20 + b * q, 3, 0.16, 0.35)
    for m in (48, 55, 60, 64, 67, 72, 76):
        L.add(strings(m, 7, 2200, 0.1, 5.5, 6), 34, 0.08, rng.uniform(-0.6, 0.6))
        L.add(choir(m, 7, (600, 1050), 0.2, 5.5, 5), 34, 0.1)
    for at, m in ((35, 79), (36.4, 76), (37.8, 72)):
        lied_ton(L, m, at, 4, 0.26, 0.2)
    L.room(3.2, 0.42, 3600)
    return take(L, 40, 2.4)


def ende_d():
    """Fast nichts, Schläge 6 / 10 / 13,5 / 16,5 / 19 / 21 / 22,5 s, 24 s Stille, dann tiefer endloser Chor, 34 s Schlag."""
    L = Loop(48)
    n = 23 * SR
    L.add(filt(rng.standard_normal(n), 400) * env(n, 3, 0.5), 0, 0.03)
    for m in (33, 40):
        L.add(strings(m, 23, 260, 6, 0.6, 5), 1, 0.12)
    for i, at in enumerate((6, 10, 13.5, 16.5, 19, 21, 22.5)):
        slam(L, at, 0.45 + 0.13 * i, 33 - (i % 2))
        L.add(strings(57 + i, 24 - at, 900 + 200 * i, 1.5, 0.05, 4), at, 0.05, rng.uniform(-0.6, 0.6))
    L.room(3.0, 0.4, 2000)
    cut(L, 24)
    T = Loop(48)
    for i, m in enumerate((33, 40, 45, 46, 52, 57)):
        T.add(choir(m + 12 if m < 40 else m, 9.6 - i * 0.7, (380, 720), 3.0, 0.05, 8), 24.3 + i * 0.7, 0.5, rng.uniform(-0.6, 0.6))
        T.add(strings(m - 12 if m > 40 else m, 9.6 - i * 0.7, 260, 3.0, 0.05, 5), 24.3 + i * 0.7, 0.16)
    T.room(4.0, 0.5, 1800)
    cut(T, 34)
    S = Loop(48)
    slam(S, 34, 1.7, 28)
    S.room(3.0, 0.35, 2400)
    L.x += T.x + S.x
    return take(lifted(L), 38, 1.8)


def hummed(notes, seconds):
    """Eine Frau summt mit geschlossenem Mund, nah am Mikrofon: `notes` als (Beginn, Ton, Dauer), Töne gleiten ineinander."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    midi, amp = np.zeros(n), np.zeros(n)
    last = notes[0][1]
    for at, m, d in notes:
        i, j = int(at * SR), min(n, int((at + d) * SR))
        k = np.arange(n - i) / SR
        midi[i:] = m + (last - m) * np.exp(-k / 0.045)
        w = np.arange(j - i) / SR
        amp[i:j] = np.minimum(1, w / 0.14) * np.minimum(1, (d - w) / 0.22) * (0.86 + 0.14 * np.sin(np.pi * w / d))
        last = m
    midi[:int(notes[0][0] * SR)] = notes[0][1]
    wobble = 0.16 * np.sin(2 * np.pi * 5.1 * t + 0.8 * np.sin(2 * np.pi * 0.37 * t)) + 0.05 * filt(rng.standard_normal(n), 3) * 30
    ph = 2 * np.pi * np.cumsum(440 * 2 ** ((midi + wobble - 69) / 12)) / SR
    s = sum(g * np.sin(k * ph + 0.4 * k) for k, g in ((1, 1), (2, 0.42), (3, 0.16), (4, 0.09), (5, 0.04)))
    breath = filt(rng.standard_normal(n), [1500, 5200], 'bandpass')
    air = np.zeros(n)
    for a, b in zip(notes, notes[1:]):  # Luft holen, wo Platz ist
        gap = b[0] - a[0] - a[2]
        if gap > 0.5:
            i, w = int((b[0] - 0.42) * SR), int(0.36 * SR)
            air[i:i + w] = np.sin(np.linspace(0, np.pi, w)) ** 2
    return s * amp + breath * (0.05 * amp + 0.16 * air)


def lied():
    """
    Junas Lied in ihrem Zimmer (act4.song): zum ersten Mal die ganze Strophe, vom Plattenspieler begleitet, stetig leiser.
    Bei 42 s reißt der falsche Absturz den Ton ab, genau vor dem Schlusston (service.ts, `fake.crash`). Ab 54 s kommt sie
    noch einmal wieder und bringt Mor-gen-rot zu Ende: Sol Mi Do, das Do bei 58 s, wo sie „Bis gleich“ sagt.
    """
    bar = 3.0
    L = Loop(72)
    tune = [(0, 67, 1.8), (2, 64, .9), (3, 67, 2.6), (6, 69, 1.8), (8, 67, 2.8), (12, 65, 1.8), (14, 62, .9), (15, 65, 2.6), (18, 64, 1.8), (20, 60, 2.8),
            (24, 67, 1.8), (26, 64, .9), (27, 67, 2.6), (30, 69, 1.8), (32, 72, .9), (33, 71, 2.6), (36, 69, 1.8), (38, 65, .9), (39, 62, 1.7), (41, 67, 1.0)]
    L.add(hummed([(at, m, d) for at, m, d in tune], 43), 0, 0.4, 0.05)
    chords = [(48, 64, 67), (48, 64, 67), (53, 60, 69), (48, 64, 67), (50, 65, 69), (55, 62, 65), (48, 64, 67), (55, 62, 67),
              (48, 64, 67), (45, 60, 64), (53, 60, 69), (55, 62, 67), (53, 65, 69), (55, 62, 65)]
    for b, (root, a, c) in enumerate(chords):
        at = b * bar
        L.add(felt(root, 5, 700), at, 0.3, -0.25)
        for q, m in ((1, a), (2, c)):
            L.add(felt(m, 4, 900), at + q + rng.normal(0, 0.012), 0.13, -0.1 + 0.2 * q)
        if b >= 4:
            for m in (root, a, c):
                L.add(strings(m, bar + 1.8, 750, 1.2, 1.6, 4), at - 0.3, 0.045, rng.uniform(-0.6, 0.6))
        if b >= 8:
            L.add(cello(root + 7, bar + 0.4), at, 0.05, 0.4)
    for at, m in ((8, 91), (20, 84), (32, 96), (39, 86)):
        L.add(bell(m, 3.4), at + 0.5, 0.06, 0.45)
    # Der Schluss, allein und leise
    L.add(hummed([(0.2, 67, 1.35), (1.8, 64, 1.5), (3.6, 60, 4.2)], 8.2), 54.4, 0.3, 0.05)
    L.add(felt(48, 7, 600), 58, 0.22, -0.2)
    L.add(felt(55, 7, 600), 58.03, 0.12, 0)
    L.wow(0.0012, 23)
    L.room(1.5, 0.28, 3000)
    n = L.n
    x = L.x
    t = np.arange(n) / SR
    x *= (10 ** (-np.minimum(t, 60) / 60 * 7 / 20))[:, None]
    # Rille: Knistern und das Rumpeln des Tellers
    crackle = filt(rng.standard_normal(n) * (rng.random(n) < 0.00035) * rng.exponential(1, n), 5200) * 1.6
    rumble = filt(rng.standard_normal(n), [30, 90], 'bandpass') * (1 + 0.5 * np.sin(2 * np.pi * t / 1.8))
    x += (0.35 * crackle + 0.012 * rumble)[:, None]
    L.x = x
    return take(L, 64, 3)


SCORES = {
    'mus_lied': lied,
    'mus_einleitung': einleitung,
    'mus_ende_a': ende_a, 'mus_ende_a_hell': ende_a_hell, 'mus_ende_b': ende_b, 'mus_ende_c': ende_c, 'mus_ende_d': ende_d,
}
