"""Schlussmusik von Demo und Abspann: „Sprich mir nach“ als Musik, komplett gerechnet.

Eine tiefe Stimme sagt drei Töne vor (links von der Mitte), ihre Kopie vom Tonband spricht sie nach (rechts, verstimmt).
Mit jeder Runde wartet die Kopie kürzer, am Ende ist sie gleichzeitig da. Bewusst ohne Glocken, ohne Spieluhr, ohne
fallenden Dreiklang und nie höher als die Sprechlage: Die alte Fassung (Sol Mi Do mit Glöckchen) klang nach Weihnachten.
Der Trailer (tools/steam/musik.py) benutzt dieselben Bausteine: RUNDE, vor, nach, puls, titel. `python3 tools/sound/nachsprechen.py <datei.wav>` schreibt die Titelfassung für den Trailer.
"""
import sys

import numpy as np
from scipy.io import wavfile

from musik import SR, Loop, choir, drum, env, felt, filt, hz, metal, rng, strings, take
from stuecke import arp, beat80, cut, hummed, kick, rise, saw, slam, snare

# Vokale von „Sprich mir nach“: i, i, a (Formanten in Hz)
VOKALE = ((330, 1900, 2500), (320, 1750, 2400), (720, 1180, 2450))
# Je Eintrag 4 s: Bass, Klang, drei Töne. Halbton hinauf, dann der Sturz in den Tritonus: kein Dreiklang, kein Dur
RUNDE = [(33, (57, 60, 64), (57, 58, 52)), (34, (58, 62, 65), (58, 60, 53)), (33, (57, 60, 63), (60, 63, 57)), (28, (56, 59, 65), (59, 56, 52))]
# Versöhnlich: dieselben drei Schläge, aber die Stimme steigt und kommt an
RUNDE_HELL = [(36, (55, 62, 64), (52, 53, 55)), (33, (57, 60, 67), (52, 55, 57)), (29, (57, 60, 67), (53, 55, 57)), (31, (55, 60, 62), (55, 57, 50))]
LAENGEN = (0.92, 0.92, 1.9)  # in Schlägen; Beginn auf Schlag 0, 1, 2


def silbe(midi, seconds, vokal, von=None, rau=0.0):
    """Eine gesungene Silbe aus dem Synthesizer: Sägezahn durch drei Formanten, gleitet vom vorigen Ton herüber."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    m = midi + ((von if von is not None else midi - 1) - midi) * np.exp(-t / 0.035) + 0.12 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t / 0.5 - 0.5, 0, 1)
    s = np.zeros(n)
    for c in (-7, 0, 8):
        s += 2 * ((np.cumsum(hz(m + c / 100)) / SR + rng.uniform()) % 1) - 1
    body = filt(s, 420)
    mouth = sum(g * filt(s, [f * 0.86, f * 1.16], 'bandpass') for f, g in zip(VOKALE[vokal], (1.0, 0.75, 0.4)))
    x = np.tanh((0.5 * body + mouth) * (0.8 + rau)) / (0.8 + rau)
    return x * env(n, 0.018, min(0.14, seconds / 3))


def hauch(seconds, von, bis):
    """Zischlaut: „spr“ davor, „ch“ danach."""
    n = int(seconds * SR)
    return filt(rng.standard_normal(n), [von, bis], 'bandpass') * np.sin(np.linspace(0, np.pi, n)) ** 1.5


def spruch(toene, u=0.5, rau=0.0):
    """Die drei Silben hintereinander als ein Signal."""
    x = np.zeros(int((3 + 1.3) * u * SR))
    def dazu(s, at, g):
        i = max(0, int(at * SR))
        x[i:i + len(s)] += g * s[:len(x) - i]
    last = None
    for k, m in enumerate(toene):
        dazu(silbe(m, LAENGEN[k] * u, k, last, rau), k * u, 1.0)
        last = m
    dazu(hauch(0.09, 2600, 6500), 0, 0.22)
    dazu(hauch(0.16, 1800, 4800), 3.72 * u, 0.13)
    return x


def band(x, cent=-28, leiern=0.0016):
    """Dasselbe vom Tonband: enger, übersteuert, zu tief und leiernd. Das ist die Stimme der Kopie."""
    n = len(x)
    t = np.arange(n) / SR
    wo = t * SR * 2 ** (cent / 1200) + leiern * SR * np.sin(2 * np.pi * 0.9 * t + rng.uniform(0, 6))
    y = np.interp(np.clip(wo, 0, n - 1), np.arange(n), x)
    y = filt(filt(np.tanh(2.6 * y) / 1.7, 260, 'highpass'), 2700)
    return y + 0.02 * filt(rng.standard_normal(n), 3500) * env(n, 0.05, 0.2)


def vor(L, toene, at, u=0.5, g=0.34, tief=True):
    """Vorsprecher. `tief`: ein Synthesizer eine Oktave darunter gibt der Stimme Gewicht."""
    L.add(spruch(toene, u), at, g, -0.22)
    if tief:
        for k, m in enumerate(toene):
            L.add(saw(m - 12, LAENGEN[k] * u, 1500, 350, 0.008, 0.1, 9), at + k * u, g * 0.36, -0.1)


def nach(L, toene, at, u=0.5, g=0.34, cent=-28):
    """Nachsprecher: die Kopie."""
    L.add(band(spruch(toene, u, 0.6), cent), at, g, 0.45)


def puls(L, a, b, root, g=0.26, bright=900):
    """Bass in Achteln auf einem Ton, wie ein laufendes Bandgerät."""
    for e in range(int(round((b - a) / 0.25))):
        L.add(saw(root, 0.23, bright, 190, 0.004, 0.05), a + e * 0.25, g * (1 if e % 4 == 0 else 0.62 if e % 2 == 0 else 0.45))


def flaeche(L, at, d, klang, g, bright, stimmen=False):
    for m in klang:
        L.add(strings(m, d + 0.5, bright, 0.15, 0.5, 5), at, g, rng.uniform(-0.6, 0.6))
        if stimmen:
            L.add(choir(m - 12 if m > 60 else m, d + 0.4, (420, 780), 0.15, 0.45, 6), at, g * 4, rng.uniform(-0.6, 0.6))


def abspann_satz(hell):
    """72 s, 120 bpm: Wörter auf 4 / 5 / 6, Einsatz 8, ruhig 40 bis 48, am größten bis 64, danach nur noch die Stimme (67 / 68,5 / 70)."""
    L, u = Loop(84), 0.5
    runde = RUNDE_HELL if hell else RUNDE
    erste = runde[0][2]
    # 0 bis 8: das Band läuft an, je Wort ein Schlag und eine Silbe, einen halben Schlag später die Kopie
    puls(L, 0, 8, runde[0][0], 0.2, 600)
    for k in range(16):
        L.add(kick(), k * u, 0.3 + 0.02 * k)
    for i, at in enumerate((4, 5, 6)):
        if hell:
            L.add(drum(44, 1.6), at, 0.7)
            flaeche(L, at, 0.7, runde[0][1], 0.05 + 0.015 * i, 1400)
        else:
            slam(L, at, 0.6 + 0.12 * i)
        wort = silbe(erste[i], 0.62 if i < 2 else 1.2, i)
        L.add(wort, at, 0.42, -0.2)
        L.add(saw(erste[i] - 12, 0.6 if i < 2 else 1.1, 1700, 350, 0.006, 0.2), at, 0.14)
        L.add(band(wort), at + 0.5, 0.24, 0.5)
    if not hell:
        rise(L, 6, 8, (63, 64, 70), 0.05)
    for k in range(8):
        L.add(snare(), 7 + k / 8, 0.06 + 0.025 * k)
    # 8 bis 40 zwei Runden, 48 bis 64 eine große
    for a, b, gross in ((8, 40, 0), (48, 64, 1)):
        beat80(L, a, b, u, (0.8 if hell else 1) + 0.15 * gross)
        for k in range(int((b - a) / 4)):
            at, (root, klang, toene), zweite = a + 4 * k, runde[k % 4], k >= 4
            puls(L, at, at + 4, root, 0.26)
            arp(L, at, at + 4, 0.125 if gross else 0.25, root + 12, (0, 12, 7, 12, 0, 12, 7, 5) if hell else (0, 0, 12, 0, 1, 0, 12, 6), 0.055 + 0.02 * gross, 900 + 700 * gross + 60 * k)
            flaeche(L, at, 4, klang, 0.045 + 0.02 * gross, 1100 + 500 * gross, gross or zweite)
            if gross:  # gleichzeitig: die Kopie ist eingeholt und einen Hauch daneben
                for t0 in (0, 2):
                    vor(L, toene, at + t0, u, 0.36)
                    nach(L, [m + (0 if hell else -12 if t0 else 0) for m in toene], at + t0 + 0.02, u, 0.34, -10 if hell else -45)
            else:
                vor(L, toene, at, u, 0.42)
                nach(L, toene, at + (1.5 if zweite else 2), u, 0.38)
                if zweite:
                    nach(L, toene, at + 2.5, u, 0.16, -60)
    slam(L, 8, 0.8 if hell else 1.15, 36 if hell else 33)
    slam(L, 48, 0.7 if hell else 1.1, 36 if hell else 33)
    # 40 bis 48 ruhig: Klavier tief und die Kopie allein, ganz nah
    for i, (root, klang, toene) in enumerate(runde[:2]):
        at = 40 + 4 * i
        for k, m in enumerate((root + 12, klang[0], klang[1], klang[2], klang[1], klang[0], root + 19, klang[0])):
            L.add(felt(m, 4, 700), at + k * u, 0.26, -0.3 + 0.08 * k)
        for m in (root, root + 12):
            L.add(strings(m, 4.6, 420, 0.6, 0.6, 5), at, 0.16)
        nach(L, toene, at + 1, u, 0.36)
    rise(L, 45, 48, (67, 72) if hell else (64, 65, 70), 0.045)
    for k in range(12):
        L.add(snare(), 46.5 + k / 8, 0.05 + 0.025 * k)
    # 64 letzter Schlag
    if hell:
        for m in (36, 43, 48, 52, 55, 62):
            L.add(strings(m, 7, 1300, 0.03, 5, 6), 64, 0.09, rng.uniform(-0.6, 0.6))
        L.add(drum(42, 3), 64, 1.1)
        # Juna summt die ersten zwei Töne ihres Lieds. Den dritten summt der Spieler
        L.add(hummed([(0.1, 67, 1.3), (1.6, 64, 1.9)], 4.2), 66.9, 0.34, 0.1)
    else:
        slam(L, 64, 1.25)
    L.wow(0.0006, 9)
    L.room(1.8, 0.22, 3200)
    if not hell:  # Der Hall reißt ab. Die Kopie spricht allein weiter, das letzte Wort zu tief
        cut(L, 66.6)
        E = Loop(84)
        for i, (at, m) in enumerate(((67, 57), (68.5, 58), (70, 51))):
            E.add(band(silbe(m, 0.9 if i < 2 else 1.5, i, rau=0.6), -28 - 20 * i), at, 0.4, 0.1)
        E.room(0.5, 0.12, 2500)
        L.x += E.x
    return take(L, 72, 0.5)


def abspann():
    return abspann_satz(False)


def abspann_hell():
    return abspann_satz(True)


def titel():
    """8 s für die Titeltafel des Trailers: Schlag bei 0, die Stimme sagt vor (1,2 / 1,7 / 2,2), die Kopie spricht nach (3,7 / 4,2 / 4,7), Schlag und Stille bei 6,2, letztes Wort allein bei 6,8."""
    L = Loop(14)
    slam(L, 0, 1.4)
    L.add(metal(3.5, 330), 0, 0.05, 0.4)
    for m in (33, 45, 52, 57, 58):
        L.add(strings(m, 6.1, 420 if m < 50 else 1500, 0.02, 0.05, 6), 0, 0.2 if m < 50 else 0.06, rng.uniform(-0.6, 0.6))
        if m > 40:
            L.add(choir(m, 6.1, (420, 780), 0.05, 0.05, 6), 0, 0.22, rng.uniform(-0.6, 0.6))
    puls(L, 1, 6, 33, 0.2, 700)
    vor(L, RUNDE[0][2], 1.2, 0.5, 0.5)
    nach(L, RUNDE[0][2], 3.7, 0.5, 0.5)
    rise(L, 4.6, 6.2, (63, 64, 70), 0.06)
    L.room(2.0, 0.28, 2800)
    cut(L, 6.2)
    E = Loop(14)
    E.add(drum(38, 1.5), 6.2, 0.8)
    E.add(band(silbe(51, 1.1, 2, rau=0.6), -60), 6.8, 0.5, 0.1)
    E.room(0.5, 0.12, 2500)
    L.x += E.x
    return take(L, 8, 0.1)


SCHLUSS = {'mus_abspann': abspann, 'mus_abspann_hell': abspann_hell}


if __name__ == '__main__':
    x = titel()
    wavfile.write(sys.argv[1], SR, (np.tanh(x * 10 ** (-15 / 20) / np.sqrt(np.mean(x[:6 * SR] ** 2))) * 32000).astype(np.int16))
