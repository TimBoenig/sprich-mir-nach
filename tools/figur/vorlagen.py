"""Wer gebaut wird: Körper, Kleidung, Frisur, Farben und Gesicht. Längen in Metern, Farben sRGB 0 bis 255."""


def beide(name, k):
    return {f'fu:{name}Left': k, f'fu:{name}Right': k}


GESICHT = {
    'zu': beide('eyeBlink', 1.0),
    'offen': {**beide('eyeWide', 1.6), 'fu:browInnerUp': 0.5},
    'laecheln': {**beide('mouthSmile', 0.75), **beide('cheekSquint', 0.35)},
    'schrei': {'fu:jawOpen': 1.0, **beide('eyeWide', 0.8), 'fu:mouthFunnel': 0.25},
}
GESICHT_LEER = {
    'zu': beide('eyeBlink', 1.0),
    'offen': {**beide('eyeWide', 2.6), 'fu:browInnerUp': 1.0},
    'laecheln': {**beide('mouthSmile', 1.9), **beide('mouthStretch', 0.9), **beide('mouthUpperUp', 0.7), **beide('mouthLowerDown', 0.7), **beide('eyeWide', 1.6)},
    'schrei': {'fu:jawOpen': 2.1, **beide('eyeWide', 1.4), 'fu:mouthFunnel': 0.35},
}


def seiten(name, k):
    return {f'{name.format("l")}': k, f'{name.format("r")}': k}


HAGER = {
    **seiten('cheek/{}-cheek-volume-decr', 1.0), **seiten('cheek/{}-cheek-inner-decr', 0.8), **seiten('cheek/{}-cheek-bones-incr', 0.6),
    'head/head-fat-decr': 0.9, **seiten('hands/{}-hand-fingers-length-incr', 1.0), **seiten('hands/{}-hand-fingers-diameter-decr', 0.8),
    **seiten('eyes/{}-eye-push1-in', 0.5), **seiten('eyes/{}-eye-bag-in', 0.6),
}

KURZ = dict(linie=[(0, .070), (20, .080), (38, .074), (56, .046), (70, .0), (82, -.018), (97, .012), (112, -.012), (135, -.05), (180, -.07)],
            dicke=[(0, .016), (40, .013), (80, .009), (120, .012), (180, .015)], scheitel=0.034, kante=0.05, rand=0.6, zacken=0.003)
WELLE = dict(linie=[(0, .058), (18, .062), (36, .045), (50, -.02), (64, -.105), (90, -.128), (135, -.135), (180, -.135)],
             dicke=[(0, .022), (36, .028), (70, .036), (110, .036), (180, .038)], scheitel=-0.02, kante=0.4, rand=0.85, halt=0.985, zacken=0.004, straehne=0.0022)
NASS = dict(linie=[(0, .075), (25, .07), (45, .0), (60, -.13), (90, -.2), (135, -.24), (180, -.25)],
            dicke=[(0, .008), (40, .010), (90, .013), (180, .014)], scheitel=0.004, kante=0.3, rand=0.8, halt=0.97, zacken=0.02, straehne=0.0035,
            straehnen=38, gesicht=5, laenge=(0.2, 0.46))
KAHL = dict(KURZ, dicke=[(0, .007), (40, .008), (80, .006), (180, .009)], zacken=0.01, straehne=0.003, straehnen=16, gesicht=7, laenge=(0.10, 0.2))

# Morgenroth: seit 1987 hat ihm niemand die Haare geschnitten. Hohe Stirn, weißes Haar bis über die Schultern
WEISS = dict(linie=[(0, .098), (25, .098), (45, .082), (60, .02), (74, -.12), (90, -.2), (135, -.27), (180, -.29)],
             dicke=[(0, .004), (40, .010), (90, .017), (180, .020)], scheitel=0.006, kante=0.25, rand=0.8, halt=0.985, zacken=0.024, straehne=0.0032,
             straehnen=34, frei=1.0, laenge=(0.26, 0.5))

HERR = dict(gender=1, age=.38, muscle=-.15, weight=-.05, size=1.80, kleid='anzug', saum=.775, reihen=3, wurf=.003, wurfzahl=5, weit=.016, glatt=10, beinzug=.55,
            faces=GESICHT, haar=KURZ, extra={}, haut=(196, 152, 124), haarfarbe=(52, 34, 22), stoff=(112, 76, 48), hose=(70, 62, 56), hemd=(226, 214, 186), schlips=(148, 62, 30), schuh=(44, 28, 18))
DAME = dict(gender=0, age=.32, muscle=-.25, weight=-.12, size=1.69, kleid='rock', kragen=.012, saum=.47, reihen=8, wurf=.012, wurfzahl=11, schwung=.045, weit=.007, glatt=7, aermel=.012, beinzug=.8,
            faces=GESICHT, haar=WELLE, extra={}, haut=(206, 160, 134), haarfarbe=(92, 54, 28), stoff=(52, 104, 108), hose=(176, 132, 104), hemd=(230, 218, 190), schlips=(200, 122, 40), schuh=(60, 34, 24), lippen=(170, 62, 54))
FIGUREN = {
    'herr': HERR,
    'dame': DAME,
    'herr_leer': dict(HERR, leer=True, weight=-.75, muscle=-.7, age=.7, extra=HAGER, faces=GESICHT_LEER, haar=KAHL, haut=(150, 144, 130), haarfarbe=(24, 17, 13), weit=.02, fetzen=.006, falten=.006),
    'dame_leer': dict(DAME, leer=True, weight=-.8, muscle=-.7, age=.45, extra=HAGER, faces=GESICHT_LEER, haar=NASS, haut=(156, 150, 138), haarfarbe=(18, 13, 11), weit=.011, saum=.4, fetzen=.016, falten=.006, schwung=.02),
    # Dr. Morgenroth im Archiv: dieselbe Strickjacke wie auf dem Titelbild (public/bilder/titel.webp), nur Jahrzehnte später. Ihn gibt es in einem Zustand
    'morgenroth': dict(HERR, alt=True, strick=True, age=1., weight=-.6, muscle=-.75, size=1.74, haar=WEISS, bart=dict(laenge=.33, breite=.085),
                       extra={'head/head-age-incr': 1.0, 'head/head-fat-decr': .6, **seiten('cheek/{}-cheek-volume-decr', .8), **seiten('cheek/{}-cheek-inner-decr', .5), **seiten('cheek/{}-cheek-bones-incr', .5),
                              **seiten('eyes/{}-eye-push1-in', .4), **seiten('hands/{}-hand-fingers-length-incr', .5), **seiten('hands/{}-hand-fingers-diameter-decr', .6)},
                       haut=(134, 110, 92), haarfarbe=(124, 119, 108), stoff=(36, 30, 27), hose=(58, 52, 48), hemd=(168, 156, 128), schlips=(74, 38, 24), schuh=(34, 24, 18), saum=.80, weit=.022, falten=.007, fetzen=.004),
}
