"""Musik des Trailers, gerechnet wie die Musik im Spiel (tools/sound) und auf den Schnitt komponiert:
  python3 tools/steam/musik.py <datei.wav>
Zeiten sind Trailersekunden aus schnitt.mjs. Ab 31 s 120 bpm: Jeder Schnitt liegt auf einem Schlag (0,5 s).
0 Vorspiel, 22 Licht aus, 31 Einsatz, 39 großes Thema, 45 halbes Tempo, 47 vier Schläge (die Gäste rücken näher), 49 bis 54 Verfolgung, dann reißt alles ab.
Das Motiv ist die Schlussmusik des Spiels (tools/sound/nachsprechen.py): Eine tiefe Stimme sagt drei Töne vor, die Kopie spricht sie nach.
58,4 / 60,6 / 62,8 / 65,4 die Zahlen, 67,3 „Hier.“, 70,2 Titel.
"""
import os
import sys

import numpy as np
from scipy.io import wavfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../sound'))
from musik import SR, Loop, brush, choir, drum, env, metal, rng, strings, take  # noqa: E402
from nachsprechen import RUNDE, band, nach, silbe, titel, vor  # noqa: E402
from stuecke import arp, beat80, cut, rise, saw, slam, snare  # noqa: E402

LAENGE = 80
U = 0.5
PROG = [(root, klang) for root, klang, _ in RUNDE for _ in (0, 1)]  # je 2 s ein Eintrag
MOTIV = [toene for _, _, toene in RUNDE]


def umgekehrt(L, ende, seconds, g):
    """Eisen rückwärts: zieht in den Schnitt hinein."""
    s = metal(seconds, 240)[::-1]
    L.add(s * env(len(s), 0.2, 0.01), ende - seconds, g)


def satz(L, a, b, prog, up=0, gross=1.0, tempo=0.25):
    """Begleitung: Bass in Achteln, laufendes Muster, Streicher und Chor je Takt (2 s)."""
    for bar in range(int(np.ceil((b - a) / 2))):
        at = a + bar * 2
        d = min(2.0, b - at)
        root, ch = prog[bar % len(prog)]
        root += up
        arp(L, at, at + d, tempo, root + 12, (0, 0, 12, 0, 1, 0, 12, 6), 0.09 * gross, 1500 + 500 * gross)
        for e in range(int(d / 0.25)):
            L.add(saw(root, 0.22, 900, 200, 0.004, 0.05), at + e * 0.25, 0.24 * (1 if e % 2 == 0 else 0.6))
        for m in ch:
            L.add(strings(m + (12 if gross > 1 else 0) + up, d + 0.4, 1500 + 500 * gross, 0.05, 0.4, 5), at, 0.05 * gross, rng.uniform(-0.6, 0.6))
            L.add(choir(m + up, d + 0.3, (560, 1000), 0.08, 0.35, 6), at, 0.24 * gross, rng.uniform(-0.6, 0.6))


def trailer():
    L = Loop(LAENGE + 4)
    # 0 bis 2,6: Dunkel, ein einziger Ton, der anschwillt und reißt
    for m in (28, 29, 40):
        L.add(strings(m, 2.8, 500, 0.4, 0.05, 6), 0, 0.26)
    rise(L, 0.6, 2.6, (82, 83, 89), 0.05)
    cut(L, 2.58)
    # 22 bis 31: Licht aus. Herzschlag und ein liegender Ton, ganz vorn murmelt die Kopie
    B = Loop(LAENGE + 4)
    B.add(drum(38, 3), 22.1, 1.1)
    for m in (29, 30, 41):
        B.add(strings(m, 8.8, 420, 1.2, 0.1, 6), 22.2, 0.17)
    for k, at in enumerate(np.arange(23.4, 30.2, 1.25)):
        B.add(drum(44, 0.9), at, 0.4 + 0.05 * k)
        B.add(drum(44, 0.8), at + 0.3, 0.25 + 0.03 * k)
    for i, (at, m) in enumerate(((26.2, 57), (27.4, 58), (28.6, 51))):
        B.add(band(silbe(m, 1.1, i, rau=0.6), -28 - 20 * i), at, 0.2, 0.4)
    rise(B, 28.8, 30.9, (76, 77, 83), 0.05)
    umgekehrt(B, 30.9, 1.8, 0.16)
    cut(B, 30.9)
    L.x += 0.6 * B.x
    # 31: Sprich – mir – nach, riesengroß. Zwei Sekunden später spricht es nach
    M = Loop(LAENGE + 4)
    slam(M, 31, 1.3)
    M.add(metal(4, 420), 31, 0.06, 0.4)
    satz(M, 31, 39, PROG)
    beat80(M, 31, 39, U, 1.0)
    for k in range(2):
        vor(M, MOTIV[k], 31 + 4 * k, U, 0.62)
        nach(M, MOTIV[k], 33 + 4 * k, U, 0.6)
    for k in range(8):
        M.add(snare(), 38 + k / 8, 0.08 + 0.035 * k)
    # 39 bis 45: beide gleichzeitig, die Kopie einen Hauch daneben
    slam(M, 39, 1.2)
    M.add(metal(4, 480), 39, 0.06, -0.4)
    satz(M, 39, 45, PROG[4:], gross=1.35, tempo=0.125)
    beat80(M, 39, 45, U, 1.15)
    for k, toene in enumerate((MOTIV[2], MOTIV[2], MOTIV[3])):
        vor(M, toene, 39 + 2 * k, U, 0.6)
        nach(M, toene, 39.02 + 2 * k, U, 0.55, -45)
    # 45 bis 47: halbes Tempo, etwas kriecht
    for at, g in ((45, 0.7), (46, 0.6)):
        slam(M, at, g, 32)
    for m in (32, 33, 44):
        M.add(strings(m, 2, 700, 0.02, 0.05, 6), 45, 0.14)
    for k in range(16):
        M.add(brush(0.03, 7500), 45 + k * 0.125 + rng.normal(0, 0.01), 0.1, rng.uniform(-0.8, 0.8))
    rise(M, 45, 47, (75, 76, 82), 0.06)
    # 47 bis 49: je Schritt ein Schlag, jeder höher
    for k in range(4):
        slam(M, 47 + k * U, 0.5 + 0.09 * k, 33 + k)
        for m in (57, 58, 64):
            M.add(saw(m + k, 0.3, 3200, 500, 0.004, 0.1, 14), 47 + k * U, 0.08, rng.uniform(-0.5, 0.5))
    for k in range(6):
        M.add(snare(), 48.62 + k / 16, 0.12 + 0.05 * k)
    # 49 bis 54: Verfolgung, ab 51 einen Halbton höher
    satz(M, 49, 51, PROG[:1], gross=1.35, tempo=0.125)
    slam(M, 51, 1.3, 34)
    satz(M, 51, 54, PROG[1:3], up=1, gross=1.45, tempo=0.125)
    beat80(M, 49, 51, U, 1.2)
    beat80(M, 51, 54, U / 2, 0.85)
    for at, up, u in ((49, 0, U), (51, 1, U), (52.5, 2, U / 2), (53.25, 3, U / 2)):
        vor(M, [m + up for m in MOTIV[0]], at, u, 0.6)
        nach(M, [m + up for m in MOTIV[0]], at + 0.02, u, 0.55, -45)
    rise(M, 51, 54, (77, 78, 83, 84, 90), 0.05)
    for k in range(24):
        M.add(snare(), 52.5 + k / 16, 0.05 + 0.016 * k)
    M.room(1.8, 0.2, 3800)
    M.x[49 * SR:54 * SR] *= 1.25
    cut(M, 53.98)
    L.x += M.x
    # 54 bis 67: Inventur. Fast nichts, damit jede Zahl fällt
    I = Loop(LAENGE + 4)
    I.add(drum(36, 3.5), 54, 1.2)
    for m in (28, 29):
        I.add(strings(m, 13, 330, 2, 0.1, 6), 54.4, 0.15)
    for i, at in enumerate((58.4, 60.6, 62.8, 65.4)):
        I.add(drum(40 - i, 2.2), at, 0.8 + 0.1 * i)
        I.add(metal(2.2, 300 - 20 * i), at, 0.035, (-0.5, 0.5, 0, 0)[i])
    for k, at in enumerate(np.arange(63.4, 66.9, 0.7)):
        I.add(drum(46, 0.6), at, 0.3 + 0.05 * k)
        I.add(drum(46, 0.5), at + 0.22, 0.2 + 0.03 * k)
    rise(I, 63.0, 66.75, (88, 89, 95), 0.02)
    I.room(2.6, 0.3, 2600)
    cut(I, 66.75)
    L.x += 0.5 * I.x
    # 67,3: Hier. Danach wächst das Grinsen, bis es zuschnappt
    H = Loop(LAENGE + 4)
    slam(H, 67.35, 1.3, 30)
    for m in (70, 71, 76, 77, 82):
        H.add(strings(m, 1.5, 4200, 0.01, 0.2, 6, 10), 67.35, 0.07, rng.uniform(-0.7, 0.7))
    rise(H, 67.6, 69.55, (71, 72, 78, 84, 85, 91), 0.09)
    for k in range(10):
        H.add(drum(52, 0.4), 67.8 + 1.7 * (k / 10) ** 0.8, 0.4 + 0.07 * k)
    cut(H, 69.55)
    L.x += H.x
    # 70,2: Titel. Voller Einsatz, die Kopie spricht nach, Stille, ein letztes Wort
    t, i = titel(), int(70.2 * SR)
    L.x[i:i + len(t)] += t
    return take(L, LAENGE, 0.3)


if __name__ == '__main__':
    x = trailer()
    x = np.tanh(x * 10 ** (-13 / 20) / np.sqrt(np.mean(x[31 * SR:54 * SR] ** 2)))
    wavfile.write(sys.argv[1], SR, (x * 32000).astype(np.int16))
    for a, b in ((0, 2.6), (22, 31), (31, 39), (39, 45), (45, 49), (49, 54), (54, 67), (67.3, 69.5), (70.2, 78)):
        s = x[int(a * SR):int(b * SR)]
        print(f'{a:5} bis {b:5}: {20 * np.log10(np.sqrt(np.mean(s ** 2)) + 1e-9):6.1f} dB, Spitze {np.abs(s).max():.2f}')
