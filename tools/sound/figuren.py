"""Geräusche der Figuren, komplett gerechnet: Jede wichtige Figur ist mit geschlossenen Augen zu erkennen (src/audio/figuren.ts).

Jede Funktion liefert eine Liste von Varianten (mono). Das Wesentliche liegt über 250 Hz und nicht in der Richtung,
damit es auch aus kleinen Lautsprechern ankommt. Wird von build.py eingebunden; einzeln: build.py --nur fig_kopie_atem
"""
import numpy as np

from musik import SR, env, filt, metal
from raeume import tick

rng = np.random.default_rng(616)


def leer(seconds):
    return np.zeros(int(seconds * SR))


def dazu(x, sig, at, gain=1.0):
    i = int(at * SR)
    n = min(len(sig), len(x) - i)
    if n > 0:
        x[i:i + n] += sig[:n] * gain
    return x


def raum(x, seconds=0.25, wet=0.25, tone=3500):
    """Ein Hauch Raum, damit es nicht nach Rechner klingt. Den richtigen Hall gibt das Spiel dazu."""
    m = int(seconds * SR)
    ir = filt(rng.standard_normal(m), tone) * np.exp(-5 * np.arange(m) / m)
    ir /= np.sqrt(np.sum(ir ** 2))
    n = len(x) + m
    return np.concatenate([x, np.zeros(m)]) + wet * np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)


def rauschen(n, baender):
    """Luft durch einen Mund: Rauschen mit Resonanzen (Mitte, Breite, Pegel)."""
    r = rng.standard_normal(n)
    s = sum(g * filt(r, [f - b / 2, f + b / 2], 'bandpass') for f, b, g in baender)
    return s / (np.sqrt(np.mean(s ** 2)) + 1e-9)


def gleiten(a, b, w):
    return a * (1 - w) + b * w


def huelle(n, punkte):
    """Hüllkurve aus (Zeitanteil, Pegel)."""
    t, v = zip(*punkte)
    return np.interp(np.linspace(0, 1, n), t, v)


def koernig(n, rate, lo, hi):
    """Viele winzige Risse: Papier, trockene Haut, Gips. `rate`: Risse je Sekunde, Zahl oder Verlauf."""
    p = np.broadcast_to(np.asarray(rate, float) / SR, (n,))
    x = (rng.random(n) < p) * rng.standard_normal(n) * rng.exponential(1, n)
    return filt(x, [lo, hi], 'bandpass')


def norm(x):
    return x / (np.abs(x).max() + 1e-9)


# ---------------------------------------------------------------- Die Kopie

def kopie_atem():
    """Sie atmet nur ein. Es hört einfach auf, und das Ausatmen kommt nie."""
    out = []
    for d in (1.9, 2.4, 1.6, 2.1):
        n = int(d * SR)
        w = np.linspace(0, 1, n) ** 1.3
        eng = rauschen(n, ((900, 500, 1), (1900, 700, .9), (3300, 900, .6)))
        weit = rauschen(n, ((520, 300, 1), (1350, 500, .7), (2700, 900, .35)))
        s = gleiten(weit, eng, w) * huelle(n, ((0, 0), (.12, .16), (.55, .42), (.93, 1), (.985, .9), (1, 0)))
        # Die Luft zittert ganz leicht, wie bei einem, der die Zähne nicht auseinander nimmt
        s *= 1 + 0.22 * np.sin(2 * np.pi * np.cumsum(np.linspace(9, 17, n)) / SR) * w
        x = np.concatenate([s, leer(0.25)])
        dazu(x, tick(900, 0.012, 120), d - 0.004, 0.7)  # der Kehlkopf macht zu
        out.append(raum(x, 0.2, 0.15))
    return out


def kopie_zaehne():
    """Das Grinsen geht auf: Zahn schabt auf Zahn, dann rastet der Kiefer ein."""
    out = []
    for d in (0.9, 1.25, 1.05):
        n = int(d * SR)
        t = np.arange(n) / SR
        takt = np.cumsum(np.interp(t, [0, d * .6, d], [46, 88, 34]) * (1 + 0.12 * filt(rng.standard_normal(n), 9) * 40)) / SR
        ruck = np.diff(np.floor(takt), prepend=0) > 0
        stoss = ruck * rng.uniform(0.4, 1, n)
        s = sum(g * filt(stoss, [f * 0.93, f * 1.07], 'bandpass') for f, g in ((1450, 1), (2350, .9), (3650, .7), (820, .5)))
        s = norm(s) + 0.05 * filt(rng.standard_normal(n), [2500, 7000], 'bandpass')
        s *= huelle(n, ((0, 0), (.15, .5), (.6, 1), (.9, .6), (1, 0)))
        x = np.concatenate([s, leer(0.3)])
        for k, f in enumerate((620, 1150)):
            dazu(x, tick(f, 0.03, 50), d + 0.02 + 0.03 * k, 0.8)
        out.append(raum(x, 0.12, 0.15))
    return out


# ---------------------------------------------------------------- Die Erscheinungen

def schluessel():
    """Pförtner: Bei jedem Schritt schlägt der große Bund gegen den Mantel."""
    out = []
    for _ in range(5):
        x = leer(0.6)
        for _ in range(int(rng.integers(5, 10))):
            dazu(x, norm(metal(0.35, rng.uniform(1500, 2700))) * np.exp(-np.arange(int(.35 * SR)) / SR * rng.uniform(16, 34)), rng.exponential(0.045), rng.uniform(0.15, 0.8))
        dazu(x, filt(rng.standard_normal(int(.09 * SR)), [250, 900], 'bandpass') * np.exp(-np.arange(int(.09 * SR)) / SR * 45), 0.0, 3)
        out.append(raum(x, 0.2, 0.2, 5000))
    return out


def schloss():
    """Pförtner, wenn er stillsteht: In seinem Türgesicht dreht sich der Schlüssel, zwei Zuhaltungen, dann ein Riegel."""
    out = []
    for lang in (1.1, 1.4, 0.95):
        x = leer(lang + 0.5)
        n = int(lang * SR)
        dreh = koernig(n, np.interp(np.arange(n) / n, [0, .5, 1], [120, 420, 160]), 900, 4200)
        dazu(x, norm(dreh) * env(n, .1, .2), 0, 0.3)
        for at, f, g in ((lang * .35, 1900, .6), (lang * .68, 1650, .7), (lang, 780, 1)):
            dazu(x, tick(f, 0.05, 28), at, g)
            dazu(x, norm(metal(0.4, f * 0.6)) * np.exp(-np.arange(int(.4 * SR)) / SR * 22), at, g * 0.35)
        out.append(raum(x, 0.3, 0.3))
    return out


def stativ():
    """Kameramann: Eine Stativspitze setzt auf, ein Gelenk rastet, der Motor zieht kurz nach."""
    out = []
    for _ in range(5):
        x = leer(0.5)
        dazu(x, tick(rng.uniform(1900, 2600), 0.03, 70), 0, 1)
        dazu(x, norm(metal(0.25, rng.uniform(700, 950))) * np.exp(-np.arange(int(.25 * SR)) / SR * 38), 0.002, 0.7)
        d = rng.uniform(0.1, 0.2)
        n = int(d * SR)
        f = np.cumsum(np.interp(np.arange(n) / n, [0, .3, 1], [260, 640, 520]) * rng.uniform(.9, 1.1)) / SR
        dazu(x, filt(2 * (f % 1) - 1, [500, 3500], 'bandpass') * env(n, .02, .05), 0.09, 0.5)
        dazu(x, tick(1300, 0.02, 90), 0.09 + d, 0.6)
        out.append(raum(x, 0.12, 0.15))
    return out


def filmlauf():
    """Kameramann: Er dreht. Der Film rattert durch, die Schärfe fährt nach."""
    out = []
    for d in (2.2, 2.8, 1.8):
        n = int(d * SR)
        x = leer(d + 0.2)
        tempo = 18
        for k in range(int(d * tempo)):
            at = k / tempo + rng.normal(0, 0.0015) + 0.002
            p = min(1, k / 5) * min(1, (d * tempo - k) / 4)
            dazu(x, tick(1500, 0.016, 95), max(0, at), 0.55 * p)
            dazu(x, tick(2700, 0.01, 140), max(0, at) + 0.021, 0.35 * p)
        f = np.cumsum(np.full(n, 178.0) * (1 + 0.01 * np.sin(2 * np.pi * 3 * np.arange(n) / SR))) / SR
        dazu(x, filt(2 * (f % 1) - 1, [300, 2200], 'bandpass') * env(n, .25, .2), 0, 0.12)
        m = int(0.5 * SR)
        g = np.cumsum(np.interp(np.arange(m) / m, [0, .5, 1], [420, 900, 700])) / SR
        dazu(x, np.sin(2 * np.pi * g) * env(m, .08, .1), d * 0.45, 0.16)
        out.append(raum(x, 0.15, 0.15))
    return out


def papier():
    """Mann aus der Tapete: Ein Schritt ist ein Bogen Papier, der sich von der Wand löst."""
    out = []
    for d in (0.42, 0.55, 0.36, 0.5):
        n = int(d * SR)
        verlauf = huelle(n, ((0, 200), (.2, 2600), (.45, 900), (.65, 2200), (1, 60)))
        s = norm(koernig(n, verlauf, 1100, 7500)) + 0.35 * norm(koernig(n, verlauf * .3, 350, 1400))
        s += 0.10 * filt(rng.standard_normal(n), [1500, 6000], 'bandpass') * huelle(n, ((0, 0), (.2, 1), (1, 0)))
        out.append(raum(s * env(n, .02, .12), 0.08, 0.12, 6000))
    return out


def riss():
    """Mann aus der Tapete, wenn er stillsteht: Irgendwo reißt eine Bahn langsam weiter, der Kleister zieht Fäden."""
    out = []
    for d in (1.7, 2.3, 1.4):
        n = int(d * SR)
        stoss = np.clip(np.interp(np.arange(n), np.arange(0, n, 2200), rng.uniform(-.3, 1, len(range(0, n, 2200)))), 0, 1)
        s = norm(koernig(n, 300 + 3800 * stoss, 900, 6500)) * (0.25 + 0.75 * stoss)
        zug = np.cumsum(170 + 130 * stoss + np.linspace(0, 120, n)) / SR
        s += 0.16 * filt(2 * (zug % 1) - 1, [600, 2200], 'bandpass') * stoss
        out.append(raum(s * env(n, .1, .25), 0.15, 0.15, 6000))
    return out


def summen_hand():
    """Blinde Kuh: Sie zählt hinter den Händen, auf zwei Tönen wie Kinder beim Verstecken, ohne ein Wort."""
    out = []
    for toene in ((1, 1, .841), (1, .841, 1, .841), (1, 1, 1, .8)):
        x = leer(len(toene) * 0.5 + 0.5)
        for k, r in enumerate(toene):
            d = 0.42 if k < len(toene) - 1 else 0.75
            n = int(d * SR)
            t = np.arange(n) / SR
            f = 294 * r * (1 + 0.012 * np.sin(2 * np.pi * 5.1 * t) + 0.05 * np.exp(-t * 22)) * (1 - 0.03 * t / d)
            s = 2 * ((np.cumsum(f) / SR) % 1) - 1
            s = filt(s, [230, 420], 'bandpass') + 0.55 * filt(s, [800, 1300], 'bandpass') + 0.12 * filt(rng.standard_normal(n), [900, 2400], 'bandpass')
            dazu(x, s * env(n, .06, .14), k * 0.5, 0.8)
        # Finger bewegen sich auf der Haut
        n = len(x)
        x += 0.18 * norm(koernig(n, 260 * (1 + np.sin(2 * np.pi * 1.3 * np.arange(n) / SR)), 1200, 4500))
        out.append(raum(x, 0.15, 0.15, 2500))
    return out


def tasten():
    """Blinde Kuh, in Bewegung: Flache Hände tasten über die Wand."""
    out = []
    for _ in range(4):
        x = leer(0.45)
        n = int(0.32 * SR)
        dazu(x, filt(rng.standard_normal(int(.05 * SR)), [300, 1500], 'bandpass') * np.exp(-np.arange(int(.05 * SR)) / SR * 80), 0, 2.2)
        s = filt(rng.standard_normal(n), [900, 3800], 'bandpass') * huelle(n, ((0, 0), (.2, 1), (.7, .5), (1, 0)))
        dazu(x, s * (0.7 + 0.3 * np.sin(2 * np.pi * 37 * np.arange(n) / SR)), 0.05, 0.5)
        out.append(raum(x, 0.12, 0.2))
    return out


def schluchzen():
    """Kauernde: Drei, vier kurze Stöße Luft ohne Stimme. Sie hat lange keine mehr. Dann tropft es aus dem Haar."""
    out = []
    for zahl in (3, 4, 3):
        x = leer(zahl * 0.27 + 1.5)
        at = 0.0
        for k in range(zahl):
            n = int(rng.uniform(0.13, 0.19) * SR)
            s = rauschen(n, ((620, 260, 1), (1650, 500, .7), (2900, 800, .4)))
            f = np.cumsum(np.linspace(430, 350, n) * (1 + 0.06 * filt(rng.standard_normal(n), 60) * 12)) / SR
            s += 0.5 * filt(2 * (f % 1) - 1, [500, 2200], 'bandpass')
            dazu(x, s * env(n, .02, .09), at, 0.42 - 0.05 * k)
            at += rng.uniform(0.22, 0.3)
        n = int(0.8 * SR)
        dazu(x, rauschen(n, ((780, 400, 1), (2000, 700, .8))) * huelle(n, ((0, 0), (.8, 1), (1, 0))), at + 0.08, 0.2)
        dazu(x, tropfen_eins(rng.uniform(900, 1300)), at + 1.05, 0.8)
        out.append(raum(x, 0.4, 0.3, 3000))
    return out


def tropfen_eins(f):
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * t / 0.12)) / SR) * np.exp(-t * 48) * np.minimum(1, t / 0.002)


def nass():
    """Kauernde, in Bewegung: nasses Haar schleift nach, zwei Tropfen fallen."""
    out = []
    for _ in range(4):
        x = leer(0.6)
        n = int(0.3 * SR)
        dazu(x, filt(rng.standard_normal(n), [350, 1900], 'bandpass') * huelle(n, ((0, 0), (.1, 1), (.5, .3), (1, 0))), 0, 1)
        for at in rng.uniform(0.14, 0.45, 2):
            dazu(x, tropfen_eins(rng.uniform(800, 1700)), at, rng.uniform(.3, .6))
        out.append(raum(x, 0.25, 0.3))
    return out


# ---------------------------------------------------------------- Lauscher, Nachhall, Margit, der Vater, leere Gäste

def messing():
    """Lauscher: Die Hörtrichter drehen sich. Trockenes Messinggelenk, dazu ein Hauch Rückkopplung."""
    out = []
    for d in (0.8, 1.1, 0.65, 0.95):
        n = int(d * SR)
        t = np.arange(n) / SR
        f = np.cumsum(np.interp(t, [0, d * .4, d], rng.uniform(.9, 1.1) * np.array([560, 830, 690])) * (1 + 0.03 * filt(rng.standard_normal(n), 30) * 20)) / SR
        s = sum(g * np.sin(2 * np.pi * f * k) for k, g in ((1, 1), (2.02, .5), (3.05, .35), (4.4, .2)))
        s *= 0.5 + 0.5 * np.clip(np.sin(2 * np.pi * np.cumsum(np.linspace(24, 11, n)) / SR) * 3, -1, 1)
        s = s * huelle(n, ((0, 0), (.1, .7), (.5, 1), (.85, .5), (1, 0)))
        x = np.concatenate([s, leer(0.5)])
        m = int(0.7 * SR)
        dazu(x, np.sin(2 * np.pi * 1870 * np.arange(m) / SR) * env(m, .4, .25), d - 0.25, 0.10)
        out.append(raum(x, 0.3, 0.35, 2600))
    return out


def horchen():
    """Lauscher, wenn er stillsteht: Der Raum klingt plötzlich wie in einer Muschel, denn er hört zu."""
    out = []
    for d in (2.2, 2.8, 1.9):
        n = int(d * SR)
        s = rauschen(n, ((410, 60, 1), (820, 70, .8), (1240, 90, .6), (1660, 110, .4)))
        out.append(s * huelle(n, ((0, 0), (.35, .7), (.8, 1), (.9, .9), (1, 0))))
    return out


def muender():
    """Nachhall: Viele Münder fangen dasselbe Wort an, und keiner bringt es zu Ende. Darunter läuft Band."""
    out = []
    for d in (1.5, 2.0, 1.3):
        n = int(d * SR)
        x = leer(d + 0.2)
        for _ in range(9):
            m = int(rng.uniform(0.16, 0.42) * SR)
            f0 = rng.choice([110, 131, 165, 196, 233, 262]) * rng.uniform(.97, 1.03)
            f = np.cumsum(np.linspace(f0, f0 * rng.uniform(1.03, 1.2), m)) / SR
            q = 2 * (f % 1) - 1
            v1, v2 = ((700, 1150), (400, 1700), (450, 820), (320, 2100))[rng.integers(0, 4)]
            s = filt(q, [v1 * .85, v1 * 1.2], 'bandpass') + .6 * filt(q, [v2 * .9, v2 * 1.12], 'bandpass')
            at = rng.uniform(0, d - 0.5)
            dazu(x, s * huelle(m, ((0, 0), (.25, .7), (.96, 1), (1, 0))), at, rng.uniform(.3, .8))
            dazu(x, tick(1100, .01, 150), at + m / SR, .12)
        x[:n] += 0.12 * rauschen(n, ((2400, 1200, 1), (900, 400, .4))) * (0.5 + 0.5 * np.sin(2 * np.pi * 4.6 * np.arange(n) / SR)) * env(n, .1, .2)
        out.append(raum(x, 0.5, 0.4, 2800))
    return out


def bandschritt():
    """Nachhall, in Bewegung: Loses Band raschelt über den Boden, ein Mund schmatzt dazwischen."""
    out = []
    for _ in range(4):
        n = int(rng.uniform(.4, .55) * SR)
        s = norm(koernig(n, huelle(n, ((0, 300), (.3, 3200), (1, 100))), 2000, 8000)) * env(n, .03, .15)
        s += .3 * filt(rng.standard_normal(n), [500, 1600], 'bandpass') * huelle(n, ((0, 0), (.15, 1), (.4, 0), (1, 0)))
        out.append(raum(s, 0.1, 0.15))
    return out


def haut():
    """Margit ohne Gesicht: Sie will etwas sagen. Es kommt nur gegen die Haut, dann klickt die Brillenkette."""
    out = []
    for silben in (3, 4, 2, 3):
        x = leer(silben * 0.3 + 0.9)
        for k in range(silben):
            n = int(rng.uniform(.2, .3) * SR)
            f = np.cumsum(np.linspace(225, 205, n) * rng.uniform(.93, 1.1) * (1 + .015 * np.sin(2 * np.pi * 6 * np.arange(n) / SR))) / SR
            q = 2 * (f % 1) - 1
            s = filt(q, [220, 480], 'bandpass') + .22 * filt(q, [900, 1300], 'bandpass')
            dazu(x, s * env(n, .05, .09), k * .3, .9 if k % 2 == 0 else .6)
            dazu(x, filt(rng.standard_normal(int(.04 * SR)), [200, 700], 'bandpass') * env(int(.04 * SR), .005, .03), k * .3, .7)
        for at in np.sort(rng.uniform(0, .3, 4)):
            dazu(x, tick(rng.uniform(3000, 4300), .03, 40), silben * .3 + .1 + at, rng.uniform(.12, .3))
        out.append(raum(x, 0.12, 0.12, 3000))
    return out


def kette():
    """Margit, in Bewegung: die Glieder ihrer Brillenkette."""
    out = []
    for _ in range(4):
        x = leer(0.4)
        for at in np.sort(rng.exponential(.06, 7)):
            dazu(x, tick(rng.uniform(2600, 4600), .04, 32), min(at, .34), rng.uniform(.15, .6))
        out.append(raum(x, 0.08, 0.1, 7000))
    return out


def pfeifatem():
    """Morgenroth: ein alter Mann. Es pfeift in der Brust, einmal hinein, lange heraus, und am Ende rasselt es."""
    out = []
    for d in (3.0, 3.4, 2.7):
        n = int(d * SR)
        t = np.arange(n) / n
        ein = huelle(n, ((0, 0), (.1, .5), (.3, .8), (.36, 0), (1, 0)))
        aus = huelle(n, ((0, 0), (.4, 0), (.48, 1), (.7, .6), (1, 0)))
        s = rauschen(n, ((560, 300, 1), (1500, 500, .5))) * aus + rauschen(n, ((850, 400, 1), (2200, 700, .6))) * ein * .8
        for f0, h, g in ((930, ein, .32), (640, aus, .28), (1010, aus, .12)):
            f = np.cumsum(f0 * (1 + .05 * np.sin(2 * np.pi * 1.7 * t + f0) - .08 * t)) / SR
            s += g * np.sin(2 * np.pi * f) * h
        s += .5 * norm(koernig(n, 90 * huelle(n, ((0, 0), (.6, 0), (.8, 1), (1, .2))), 350, 1600)) * aus
        out.append(raum(s, 0.2, 0.15, 2500))
    return out


def nachziehen():
    """Leerer Gast: Nach dem nackten Fuß wird der andere nachgezogen."""
    out = []
    for _ in range(5):
        n = int(rng.uniform(.36, .5) * SR)
        r = filt(rng.standard_normal(n), [450, 2600], 'bandpass') * huelle(n, ((0, 0), (.15, .8), (.7, 1), (.92, .3), (1, 0)))
        r *= .75 + .25 * np.sign(np.sin(2 * np.pi * np.cumsum(np.linspace(34, 21, n)) / SR))
        out.append(raum(r, 0.12, 0.2, 3500))
    return out


FIGUREN = {'fig_kopie_atem': kopie_atem, 'fig_kopie_zaehne': kopie_zaehne, 'fig_schluessel': schluessel, 'fig_schloss': schloss, 'fig_stativ': stativ,
           'fig_filmlauf': filmlauf, 'fig_papier': papier, 'fig_riss': riss, 'fig_summen': summen_hand, 'fig_tasten': tasten, 'fig_schluchzen': schluchzen,
           'fig_nass': nass, 'fig_messing': messing, 'fig_horchen': horchen, 'fig_muender': muender, 'fig_bandschritt': bandschritt, 'fig_haut': haut,
           'fig_kette': kette, 'fig_pfeifatem': pfeifatem, 'fig_nachziehen': nachziehen}
