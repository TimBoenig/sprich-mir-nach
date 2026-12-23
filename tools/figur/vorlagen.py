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

# Morgenroth: seit 1987 hat ihm niemand die Haare geschnitten. Hohe Stirn, dünnes weißes Haar bis über die Schultern
WEISS = dict(linie=[(0, .086), (14, .088), (27, .086), (40, .062), (52, -.01), (66, -.13), (90, -.185), (135, -.21), (180, -.22)], dicke=[(0, .006), (40, .009), (90, .014), (180, .016)], scheitel=.006, kante=.15, rand=.6, halt=.985, zacken=.001, kuppe=-.010, hoch=-.004, ueber=.075, fluss='seite', vor=.02, nach=.45,
             karten=360, lang=.50, breit=.78, wirr=.12, lagen=.006, glieder=7, straehnen=24, frei=.95, laenge=(.10, .24), abstand=.5)

HERR = dict(gender=1, age=.38, muscle=-.15, weight=-.05, size=1.80, kleid='anzug', saum=.775, reihen=3, wurf=.003, wurfzahl=5, weit=.016, glatt=10, beinzug=.55,
            faces=GESICHT, haar=KURZ, extra={}, haut=(196, 152, 124), haarfarbe=(52, 34, 22), stoff=(112, 76, 48), hose=(70, 62, 56), hemd=(226, 214, 186), schlips=(148, 62, 30), schuh=(44, 28, 18))
DAME = dict(gender=0, age=.32, muscle=-.25, weight=-.12, size=1.69, kleid='rock', kragen=.012, saum=.47, reihen=8, wurf=.012, wurfzahl=11, schwung=.045, weit=.007, glatt=7, aermel=.012, beinzug=.8,
            faces=GESICHT, haar=WELLE, extra={}, haut=(206, 160, 134), haarfarbe=(92, 54, 28), stoff=(52, 104, 108), hose=(176, 132, 104), hemd=(230, 218, 190), schlips=(200, 122, 40), schuh=(60, 34, 24), lippen=(170, 62, 54))
ALT = {'head/head-age-incr': .8, **seiten('eyes/{}-eye-bag-in', .3)}
KNOTEN = dict(linie=[(0, .082), (14, .081), (28, .074), (42, .056), (54, .030), (66, .010), (78, .004), (90, .010), (104, -.020), (135, -.060), (180, -.072)], dicke=[(0, .010), (40, .013), (70, .012), (100, .009), (180, .012)], kante=.10, rand=.6, straehne=.0012, zacken=.001, kuppe=-.008, ohren_frei=True, fluss='knoten', ziel=.034, ueber=.002, karten=430, lang=.30, wirr=.045, lagen=.0045, breit=.80, abstand=.5, glieder=6,
              pony=[(-44, .050, -34), (-38, .034, -46), (40, .046, 36), (47, .060, 24)])
GESICHT_KOPIE = dict(GESICHT, offen={**beide('eyeWide', 2.2), 'fu:browInnerUp': .5}, laecheln={**beide('mouthSmile', 1.2), **beide('mouthUpperUp', 1.4), **beide('mouthLowerDown', 1.9), **beide('cheekSquint', .3), **beide('eyeWide', 1.4)}, schrei=GESICHT_LEER['schrei'])
MARGIT = dict(DAME, alt=.8, age=.78, weight=.22, muscle=-.35, size=1.66, zorn=.25,
              extra={**ALT, 'mouth/mouth-angles-up': .75, 'eyebrows/eyebrows-angle-down': .5, 'eyebrows/eyebrows-trans-up': .35, 'mouth/mouth-lowerlip-middle-up': .35, **seiten('eyes/{}-eye-corner2-up', .25), **seiten('cheek/{}-cheek-volume-incr', .3), 'head/head-oval': .4}, haar=KNOTEN, dutt=dict(hoch=.030, radius=.044), haut=(178, 134, 110), haarfarbe=(172, 168, 160), stoff=(134, 96, 38), rock=(84, 74, 66), hose=(150, 116, 94), hemd=(148, 141, 126),
              schuh=(58, 40, 30), lippen=(158, 82, 70), rouge=(200, 116, 96), saum=.50, wurf=.008, brauenfarbe=(140, 128, 114), braue=(.6, .001, 1.3, .95), iris=(86, 98, 92),
              tracht=dict(oben=('strick', (164, 112, 40)), v=(.250, .060), hemd=('uni', (214, 204, 180)), taille=.33, rock=('tweed', (92, 78, 66), (66, 54, 46), (140, 118, 94)), falten=.26, manschette=(214, 204, 180)),
              teile=[('kragen', dict(name='kragen', anstrich=('uni', (222, 212, 190)), luecke=.16, breite=.040, spitze=.034, hoch=.012, ab=.007)), ('blende', dict(name='vrand', xy=[(-.078, .010), (-.064, .070), (-.040, .150), (-.014, .225), (-.002, .255)], breit=.020, anstrich=('strick', (126, 82, 30)), paar=True)),
                     ('knoepfe', dict(anstrich=('knopf', (92, 58, 30)), xs=.006, ys=[.275, .315], r=.0095))])
# ------------------------------------------------------------------ Gäste
# Zehn Leute von 1979, jeder mit eigenem Gesicht, Körper, Haar und Stoff. `tracht` sind gemalte Stoffe (Muster in stoffe.py), `teile` aufgelegte Formen (teile.py).
# Maße in `teile` und `tracht` zählen vom Halsgelenk nach unten.
def lr(name, k):
    return seiten(name, k)


BRAUN, SENF, ROST, CREME, PETROL, OLIV = (112, 76, 48), (176, 126, 44), (158, 74, 34), (226, 214, 186), (46, 100, 106), (92, 88, 52)
HORN, GOLD, SILBER, PERLE = (46, 28, 18), (178, 140, 66), (150, 146, 138), (222, 212, 192)
# Mittelscheitel, glatt bis über die Schultern
GLATT = dict(linie=[(0, .074), (12, .072), (24, .058), (36, .022), (48, -.050), (62, -.150), (90, -.200), (135, -.225), (180, -.235)], dicke=[(0, .008), (40, .010), (90, .012), (180, .014)], scheitel=0., kante=.30, rand=.7, halt=.985, zacken=.008, ueber=.03, fluss='seite', vor=.05, nach=.0, kuppe=-.004, abstand=.6, karten=360, breit=.76, fern=6, lang=.36, wirr=.05, lagen=.006)

GAST = {
    'herr': dict(HERR, herkunft=(.8, .05, .15), muscle=.0, weit=.011, saum=.80, schlag=.012, zufall=1, braue=(1.15, -.001, .8, 1.05), bartschatten=.30, iris=(74, 62, 44),
                 extra={'chin/chin-width-incr': .4, 'chin/chin-jaw-drop-incr': .2, 'nose/nose-scale-vert-incr': .3, 'mouth/mouth-scale-horiz-incr': .2, 'torso/torso-vshape-incr': .3},
                 haar=dict(linie=[(0, .070), (14, .076), (28, .076), (42, .064), (50, .044), (58, .008), (64, -.022), (74, -.026), (84, -.004), (95, .012), (112, -.012), (140, -.056), (180, -.072)], linie_l=[(0, .068), (14, .064), (28, .066), (42, .060), (50, .042), (58, .008), (64, -.022), (74, -.026), (84, -.004), (95, .012), (112, -.012), (140, -.056), (180, -.072)], dicke=[(0, .016), (30, .015), (60, .008), (100, .008), (180, .011)], scheitel=.030, kante=.14, rand=.5, ohren_frei=True, kuppe=-.004, abstand=.6, ueber=.010, breit=.60, zug=.12, fluss='seite', vor=.30, karten=310, lang=.15, lagen=.0045, wirr=.10, fern=6),
                 tracht=dict(oben=('nadel', BRAUN, (160, 116, 74)), v=(.255, .062), hemd=('uni', CREME), naht=-.006, manschette=CREME, hose=('nadel', (104, 70, 44), (146, 106, 68))),
                 teile=[('kragen', dict(name='hemdkragen', anstrich=('uni', CREME), luecke=.09, breite=.030, spitze=.044, hoch=.016, ab=.005)), ('krawatte', dict(anstrich=('diagonal', ROST, (196, 112, 44), (232, 200, 140)), ende=.262)),
                        ('revers', dict(anstrich=('nadel', (120, 82, 52), (166, 120, 78)), tief=.262, breit=.062, auge=.066)), ('kragen', dict(name='jackenkragen', anstrich=('nadel', (120, 82, 52), (166, 120, 78)), luecke=.98, breite=.050, spitze=.018, hoch=.022, ab=.012, dick=.004)),
                        ('tasche', dict(name='klappe', x=.105, y=.475, b=.115, h=.046, anstrich=('nadel', (118, 80, 50), (166, 120, 78)), schraeg=.08)), ('tasche', dict(name='tuch', x=-.092, y=.150, b=.056, h=-.022, spitz=-.012, anstrich=('uni', ROST), d=.002, paar=False)), ('tasche', dict(name='leiste', x=-.092, y=.152, b=.074, h=.014, anstrich=('nadel', (118, 80, 50), (166, 120, 78)), paar=False)),
                        ('knoepfe', dict(anstrich=('knopf', (66, 40, 24)), xs=.008, ys=[.285, .385], r=.0105))]),
    'dame': dict(DAME, herkunft=(.9, .0, .1), kragen=.008, wurf=.014, zufall=2, braue=(.62, .003, 1.9, .95), iris=(74, 86, 74), lidschatten=(74, 128, 128), rouge=(206, 104, 86), nagellack=(150, 44, 34), male=[(.024, -.058, .0013)],
                 extra={'head/head-oval': .6, 'mouth/mouth-scale-vert-incr': .35, 'nose/nose-scale-horiz-decr': .4, 'nose/nose-point-up': .3, **lr('eyes/{}-eye-scale-incr', .35)},
                 haar=dict(linie=[(0, .064), (14, .062), (26, .050), (38, .020), (50, -.040), (64, -.092), (90, -.122), (135, -.132), (180, -.134)], dicke=[(0, .011), (30, .012), (60, .011), (90, .012), (180, .016)], scheitel=-.024, kante=.3, rand=.75, halt=.985, zacken=.006, welle=.003, kuppe=-.004, abstand=.6, ueber=.022, breit=.72, karten=370, lang=.30, kringel=(.0042, .085), innen_dreh=.3, wirr=.08, lagen=.006), straehne=(1.30, 1.26, 1.20),
                 tracht=dict(oben=('punkte', PETROL, (132, 160, 144)), naht=.012, taille=.30, rock=('punkte', PETROL, (132, 160, 144)), v=(.070, .052), hemd=('uni', CREME), falten=.24, manschette=CREME),
                 teile=[('kragen', dict(name='kragen', anstrich=('uni', CREME), luecke=.20, breite=.052, spitze=.040, hoch=.012, ab=.007)), ('schluppe', dict(anstrich=('uni', (190, 108, 34)))), ('guertel', dict(anstrich=('leder', (92, 50, 28)), y=.325, breit=.040, schnalle=('metall', GOLD))), ('knoepfe', dict(anstrich=('knopf', CREME), xs=.012, ys=[.13, .19, .25, .40, .46], r=.0075))]),
    # Rentner, der sich die Kur verdient hat
    'opa': dict(HERR, herkunft=(1, 0, 0), alt=True, age=1., weight=.15, muscle=-.5, size=1.71, zufall=3, weit=.009, saum=.835, haut=(206, 160, 134), haarfarbe=(168, 164, 156), brauenfarbe=(150, 146, 138), braue=(1.7, .001, .6, 1.1), iris=(84, 98, 104), rot=.30,
                extra={'head/head-age-incr': .9, 'nose/nose-scale-vert-incr': .5, 'nose/nose-volume-incr': .6, 'nose/nose-hump-incr': .4, **lr('ears/{}-ear-scale-incr', .7), **lr('ears/{}-ear-wing-incr', .4), 'neck/neck-double-incr': .4, 'mouth/mouth-scale-vert-decr': .5, 'stomach/stomach-pregnant-incr': .25},
                haar=dict(linie=[(0, .030), (44, .034), (56, .012), (68, -.012), (84, -.004), (96, .002), (112, -.026), (140, -.066), (180, -.080)], dicke=[(0, .000), (44, .000), (52, .002), (66, .007), (90, .011), (180, .012)], glatze=.070, kante=.2, rand=.5, ueber=.010, breit=.7, fluss='zurueck', karten=150, lang=.075, lagen=.005, wirr=.18, nackt=True),
                tracht=dict(oben=('rauten', (136, 98, 44), (92, 56, 34), CREME), aermel=('uni', (206, 200, 182)), v=(.165, .062), hemd=('uni', (206, 200, 182)), hose=('tweed', (88, 82, 74), (62, 58, 54), (120, 112, 100)), manschette=(214, 208, 190)),
                teile=[('kragen', dict(name='hemdkragen', anstrich=('uni', (212, 206, 188)), luecke=.09, breite=.028, spitze=.030, hoch=.016, ab=.005)), ('krawatte', dict(anstrich=('uni', (84, 34, 32)), ende=.178, breit=.026)),
                       ('blende', dict(name='vrand', xy=[(-.070, .012), (-.056, .055), (-.036, .105), (-.014, .150), (-.002, .172)], breit=.018, anstrich=('strick', (92, 56, 34)), paar=True)), ('brille', dict(anstrich=('horn', HORN), breit=.026, hoch=.019, r=.0026, eckig=2.4))]),
    # Austauschstudent aus Accra, Ringelpullover und Schlaghose
    'student': dict(HERR, herkunft=(.1, .9, .0), age=.10, weight=-.25, muscle=.1, size=1.79, zufall=4, kragen=.010, weit=.007, saum=.855, schlag=.052, haut=(112, 74, 54), haarfarbe=(36, 27, 21), straehne=(1.7, 1.6, 1.5), braue=(1.2, .0, 1.1, 1.), iris=(48, 30, 20),
                    extra={'head/head-oval': .5, 'mouth/mouth-scale-horiz-incr': .2, **lr('cheek/{}-cheek-bones-incr', .4)},
                    haar=dict(linie=[(0, .066), (30, .066), (46, .046), (56, .010), (66, -.006), (78, .010), (92, .016), (110, -.012), (140, -.046), (180, -.060)], dicke=[(0, .010), (40, .013), (90, .014), (180, .017)], kante=.05, rand=.15, hoch=.003, turm=.8, kuppe=.0, locken=(.0095, .0025), kraus_=(.0088, 600), fern=6),
                    tracht=dict(oben=('baender', (92, 46, 28), (186, 100, 36), CREME), bund=(92, 46, 28), hose=('jeans', (52, 72, 96)), buegelfalte=False), teile=[('rollkragen', dict(anstrich=('strick', (92, 46, 28)), hoch=.050, dick=.009))]),
    # Handelsreisender mit Musterkoffer
    'vertreter': dict(HERR, herkunft=(1, 0, 0), age=.5, weight=.85, muscle=-.3, size=1.74, zufall=5, weit=.012, saum=.80, schlag=.014, haut=(206, 150, 124), haarfarbe=(92, 70, 50), braue=(1.35, -.002, .7, 1.1), iris=(78, 90, 92), rot=.42, bartschatten=.34,
                      extra={'head/head-fat-incr': .6, 'head/head-square': .4, 'neck/neck-double-incr': .7, 'nose/nose-width3-incr': .6, 'nose/nose-volume-incr': .4, **lr('eyes/{}-eye-bag-incr', .5)},
                      haar=dict(linie=[(0, .092), (14, .094), (30, .096), (44, .068), (58, .024), (70, -.026), (84, -.026), (96, .004), (112, -.026), (140, -.066), (180, -.080)], dicke=[(0, .0022), (30, .003), (50, .008), (80, .011), (180, .012)], kuppe=-.006, scheitel=.050, kante=.3, rand=.5, ueber=.010, breit=.6, zug=-.2, fluss='zurueck', karten=170, lang=.13, wirr=.12, lagen=.004),
                      fell=[('schnauzer', dict(maske='walross', dick=.0065, rauh=.0016))],
                      tracht=dict(oben=('karo', (172, 142, 98), (132, 100, 64), (118, 44, 34), (74, 64, 48)), v=(.27, .064), hemd=('uni', (206, 178, 120)), naht=-.006, manschette=(206, 178, 120), hose=('uni', (92, 60, 42))),
                      teile=[('kragen', dict(name='hemdkragen', anstrich=('uni', (212, 184, 126)), luecke=.10, breite=.032, spitze=.050, hoch=.016, ab=.005)), ('krawatte', dict(anstrich=('kreise', (112, 38, 32), (196, 120, 44), (60, 26, 24), CREME), ende=.285, breit=.050, knoten=.024)),
                             ('revers', dict(anstrich=('karo', (176, 146, 102), (136, 104, 68), (118, 44, 34), (74, 64, 48)), tief=.278, breit=.066, auge=.068)), ('kragen', dict(name='jackenkragen', anstrich=('karo', (176, 146, 102), (136, 104, 68), (118, 44, 34), (74, 64, 48)), luecke=.98, breite=.050, spitze=.018, hoch=.022, ab=.012, dick=.004)),
                             ('tasche', dict(name='klappe', x=.120, y=.470, b=.120, h=.048, anstrich=('karo', (176, 146, 102), (136, 104, 68), (118, 44, 34), (74, 64, 48)))), ('knoepfe', dict(anstrich=('knopf', (70, 44, 28)), xs=.008, ys=[.300, .400], r=.0105))]),
    # Lehrer im Cordsakko, Vollbart und Rollkragen
    'lehrer': dict(HERR, herkunft=(.9, 0, .1), age=.45, weight=-.35, muscle=-.3, size=1.85, zufall=6, weit=.012, saum=.79, schlag=.024, haut=(198, 150, 122), haarfarbe=(74, 52, 37), braue=(1.3, -.001, .8, 1.), iris=(92, 88, 62),
                   extra={'head/head-rectangular': .6, 'nose/nose-hump-incr': .6, 'nose/nose-scale-vert-incr': .5, 'nose/nose-width3-decr': .4, **lr('cheek/{}-cheek-volume-decr', .5), 'forehead/forehead-scale-vert-incr': .4},
                   haar=dict(linie=[(0, .080), (16, .084), (32, .086), (46, .058), (58, .016), (72, -.016), (90, -.012), (108, -.040), (140, -.080), (180, -.092)], dicke=[(0, .012), (40, .014), (70, .014), (110, .016), (180, .018)], kante=.35, rand=.45, kuppe=-.004, abstand=.6, ueber=.016, fluss='zurueck', karten=350, breit=.72, lang=.13, kringel=(.0034, .050), wirr=.20, lagen=.0055),
                   bart_='vollbart', tracht=dict(oben=('cord', OLIV), naht=-.006, v=(.30, .070), hemd=('strick', (168, 114, 40)), flicken=(96, 58, 34), hose=('cord', (84, 62, 44))),
                   teile=[('rollkragen', dict(anstrich=('strick', (176, 120, 44)), hoch=.036)), ('revers', dict(anstrich=('cord', (100, 96, 58)), tief=.305, breit=.060, auge=.074)), ('kragen', dict(name='jackenkragen', anstrich=('cord', (100, 96, 58)), luecke=.98, breite=.050, spitze=.018, hoch=.012, ab=.016, dick=.004)),
                          ('tasche', dict(name='aufgesetzt', x=.108, y=.455, b=.125, h=.125, anstrich=('cord', (98, 94, 56)))), ('knoepfe', dict(anstrich=('knopf', (84, 50, 30)), xs=.008, ys=[.325, .420], r=.0105)), ('brille', dict(anstrich=('metall', GOLD), breit=.025, hoch=.023, r=.0015, eckig=1.05, vor=.018))]),
    # Oma im Blumenkleid, frische Dauerwelle
    'oma': dict(DAME, herkunft=(1, 0, 0), alt=True, age=1., weight=.55, muscle=-.5, size=1.60, zufall=7, kragen=.010, saum=.44, wurf=.010, schwung=.030, hose=(150, 116, 94), haut=(210, 166, 142), haarfarbe=(140, 137, 138), brauenfarbe=(150, 140, 130), straehne=(1.18, 1.18, 1.22), braue=(.55, .002, 1.4, .9), iris=(92, 104, 110), lippen=(172, 84, 76), rouge=(214, 124, 108), schuh=(50, 36, 30),
                extra={'head/head-age-incr': .8, 'head/head-round': .5, **lr('cheek/{}-cheek-volume-incr', .4), 'neck/neck-double-incr': .6, 'nose/nose-point-down': .4, 'nose/nose-volume-incr': .3, 'mouth/mouth-scale-vert-decr': .3},
                haar=dict(linie=[(0, .064), (30, .064), (48, .042), (62, .004), (78, -.012), (100, -.018), (140, -.056), (180, -.070)], dicke=[(0, .012), (40, .015), (90, .015), (180, .016)], kante=.5, rand=.35, hoch=.004, turm=.8, kuppe=.0, locken=(.0145, .006), rollen=(.0085, 400), fern=6),
                tracht=dict(oben=('blumen', (92, 74, 110), (208, 158, 176), (226, 196, 120), (238, 226, 200)), v=(.085, .040), hemd=('uni', (176, 134, 112)), dekollete=True, falten=.26), nagellack=None,
                teile=[('kragen', dict(name='kragen', anstrich=('uni', (222, 212, 192)), luecke=.30, breite=.044, spitze=.022, hoch=.008, ab=.007, schmal=.7)), ('kette', dict(anstrich=('perle', PERLE))), ('knoepfe', dict(anstrich=('knopf', (214, 204, 184)), xs=0., ys=[.12, .18, .24, .30], r=.0075)), ('guertel', dict(anstrich=('blumen', (80, 62, 98), (208, 158, 176), (226, 196, 120), (238, 226, 200)), y=.335, breit=.030)),
                       ('brille', dict(anstrich=('horn', (120, 72, 50)), breit=.026, hoch=.019, r=.0021, eckig=1.3, katze=.005))]),
    # Neunzehn, zum ersten Mal ohne Eltern verreist
    'maedel': dict(DAME, herkunft=(.95, 0, .05), age=.0, weight=-.35, muscle=-.2, size=1.70, zufall=8, kleid='hose', kragen=.02, saum=.815, reihen=3, wurf=.002, wurfzahl=5, schwung=0., weit=.007, beinzug=.55, schlag=.050, haut=(214, 170, 144), haarfarbe=(168, 122, 66), brauenfarbe=(120, 84, 46), straehne=(1.3, 1.26, 1.15), braue=(.7, .001, 1.1, .95), iris=(84, 106, 116), lippen=(196, 108, 94), sommersprossen=.55, rouge=(222, 130, 106),
                   extra={'head/head-round': .3, 'nose/nose-point-up': .6, 'nose/nose-scale-vert-decr': .3, **lr('eyes/{}-eye-scale-incr', .6), 'mouth/mouth-scale-horiz-decr': .2, 'chin/chin-width-decr': .3}, haar=GLATT,
                   tracht=dict(oben=('strick', (196, 104, 34)), bund=(150, 74, 26), hose=('cord', (96, 62, 38)), buegelfalte=False), teile=[('rollkragen', dict(anstrich=('strick', (190, 98, 32)), hoch=.066, dick=.009)), ('guertel', dict(anstrich=('leder', (74, 42, 26)), y=.42, breit=.046, schnalle=('metall', GOLD)))]),
    # Chefsekretärin mit Hochfrisur
    'sekretaerin': dict(DAME, herkunft=(.75, 0, .25), age=.40, weight=-.30, size=1.67, zufall=9, saum=.50, wurf=.003, schwung=.004, weit=.006, haut=(208, 164, 140), haarfarbe=(38, 24, 20), straehne=(1.7, 1.5, 1.4), braue=(.75, .004, 2.4, 1.), iris=(56, 40, 28), lidschatten=(108, 120, 164), lippen=(168, 42, 48), nagellack=(158, 34, 40), rouge=(200, 100, 92), schuh=(40, 26, 24), hose=(120, 92, 78),
                        extra={'head/head-invertedtriangular': .5, **lr('cheek/{}-cheek-bones-incr', .7), 'nose/nose-width3-decr': .5, 'nose/nose-scale-vert-incr': .25, 'mouth/mouth-scale-horiz-decr': .25, 'chin/chin-prominent-incr': .4},
                        haar=dict(linie=[(0, .070), (24, .072), (44, .048), (58, .008), (70, -.010), (84, -.002), (98, .000), (118, -.030), (140, -.056), (180, -.070)], dicke=[(0, .012), (40, .014), (90, .012), (180, .020)], kante=.4, rand=.45, hoch=.024, turm=.80, kuppe=-.002, ueber=.004, breit=.75, zug=.5, fluss='turm', karten=320, lang=.17, wirr=.07, lagen=.004),
                        tracht=dict(oben=('kreise', (222, 206, 170), (176, 92, 36), (84, 46, 30), (222, 206, 170)), taille=.315, rock=('tweed', (150, 98, 36), (112, 70, 28), (206, 160, 84)), v=(.12, .044), hemd=('uni', (186, 144, 122)), dekollete=True, manschette=(222, 206, 170), naht=.0),
                        teile=[('kragen', dict(name='kragen', anstrich=('kreise', (222, 206, 170), (176, 92, 36), (84, 46, 30), (222, 206, 170)), luecke=.34, breite=.050, spitze=.060, hoch=.016, ab=.007)), ('knoepfe', dict(anstrich=('knopf', (84, 46, 30)), xs=0., ys=[.14, .20, .26], r=.0065)), ('guertel', dict(anstrich=('leder', (62, 34, 24)), y=.325, breit=.030, schnalle=('metall', GOLD))), ('brille', dict(anstrich=('horn', (96, 40, 30)), breit=.030, hoch=.025, r=.0026, eckig=1.6, katze=.003, vor=.015))]),
    # Mutter von dreien, deren Kinder nicht mitdurften
    'mutter': dict(DAME, herkunft=(.45, .25, .30), age=.35, weight=.30, muscle=-.2, size=1.64, zufall=10, kragen=.004, saum=.16, reihen=12, wurf=.022, wurfzahl=13, schwung=.065, weit=.008, haut=(166, 116, 88), haarfarbe=(56, 37, 28), straehne=(1.7, 1.5, 1.35), braue=(1.25, .001, 1.5, 1.1), iris=(52, 34, 22), lippen=(142, 58, 52), hose=(132, 92, 72),
                   extra={'nose/nose-hump-incr': .6, 'nose/nose-scale-vert-incr': .3, **lr('eyes/{}-eye-scale-incr', .25), 'mouth/mouth-scale-vert-incr': .5, 'head/head-oval': .4, **lr('cheek/{}-cheek-volume-incr', .3)},
                   haar=dict(linie=[(0, .064), (18, .066), (34, .046), (46, .000), (58, -.070), (72, -.118), (90, -.138), (135, -.150), (180, -.155)], dicke=[(0, .014), (40, .018), (70, .021), (110, .023), (180, .024)], scheitel=.012, kante=.4, rand=.5, halt=.985, kuppe=-.004, abstand=.6, ueber=.020, karten=380, breit=.90, fern=6, lang=.26, kringel=(.0050, .052), wirr=.16, lagen=.0065),
                   tracht=dict(oben=('blumen', (112, 34, 38), (206, 130, 50), (58, 84, 74), (232, 206, 150)), v=(.105, .058), hemd=('uni', (166, 116, 88)), dekollete=True, falten=.34),
                   teile=[('blende', dict(name='borte', xy=[(-.066, .006), (-.050, .046), (-.026, .088), (-.002, .114)], breit=.020, anstrich=('diagonal', (198, 126, 48), (112, 34, 38), CREME), paar=True)), ('guertel', dict(anstrich=('diagonal', (198, 126, 48), (112, 34, 38), CREME), y=.300, breit=.048))]),
}


def leeren(g, **mehr):
    """Derselbe Gast danach: hager, wachsbleich, das Haar nass und in Strähnen, die Kleidung zu groß. Was ihn erkennbar macht, bleibt."""
    h = g['haar']; grau = tuple(int(.45 * a + .55 * b) for a, b in zip((156, 150, 136), g['haut'])); s = sum(g['haarfarbe']) / 3
    haar = {**h, 'dicke': [(w, d * .62) for w, d in h['dicke']], 'straehne': .003, 'zacken': .014, 'ueber': h.get('ueber', .01) * 1.6 + .02, 'hoch': h.get('hoch', 0) * .55, 'straehnen': 22, 'frei': .9, 'laenge': (.12, .28), 'gesicht': 3}
    d = {k: v for k, v in g.items() if k not in ('rouge', 'lidschatten', 'rot', 'sommersprossen', 'bartschatten')}
    return {**d, 'leer': True, 'weight': g['weight'] - .6, 'muscle': max(-1, g['muscle'] - .5), 'extra': {**HAGER, **{k: v for k, v in g['extra'].items() if 'angles-up' not in k and 'corner2' not in k}}, 'faces': GESICHT_LEER, 'haar': {**haar, **mehr.pop('haar', {})}, 'haut': grau, 'haarfarbe': tuple(int(.62 * (.55 * c + .45 * s)) for c in g['haarfarbe']),
            'weit': g['weit'] + .005, 'falten': .007, 'fetzen': .016 if g['kleid'] == 'rock' else .006, **mehr}


for _n, _g in GAST.items():
    _g['bild'] = _n   # Gesicht nach vorbild/<name>.jpg
    # Freundlich, nicht müde: Mundwinkel und äußere Lidwinkel etwas höher
    _g['extra'] = {'mouth/mouth-angles-up': .55, **lr('eyes/{}-eye-corner2-up', .45), **_g['extra']}

LEER = {
    'herr': dict(haar=dict(gesicht=7, laenge=(.10, .22))), 'dame': dict(haar=dict(straehnen=36, gesicht=5, laenge=(.22, .46), innen=0., ab=0.)),
    'opa': dict(haar=dict(straehnen=0, ueber=.05, bueschel=60)), 'student': dict(haar=dict(straehnen=0, locken=(.0145, .010))),
    'vertreter': dict(haar=dict(straehnen=18, gesicht=6, laenge=(.10, .19))), 'lehrer': dict(haar=dict(straehnen=26, gesicht=4, laenge=(.16, .30))),
    'oma': dict(haar=dict(straehnen=16, gesicht=2, laenge=(.10, .2), kraus=.05, locken=(.0165, .006))), 'maedel': dict(haar=dict(straehnen=40, gesicht=16, wo=(-1.1, .9), laenge=(.34, .55))),
    'sekretaerin': dict(haar=dict(straehnen=30, gesicht=4, laenge=(.16, .42), kraus=.02)), 'mutter': dict(haar=dict(straehnen=30, gesicht=6, laenge=(.24, .42), kraus=.05)),
}
GAESTE = {**GAST, **{f'{n}_leer': leeren(g, **LEER[n]) for n, g in GAST.items()}}

GESICHTSTUER = ('zu', 'offen', 'laecheln', 'schrei')
_LANG = {**seiten('hands/{}-hand-fingers-length-incr', 1.), **seiten('hands/{}-hand-fingers-diameter-decr', .7)}
LIVREE, LITZE = (232, 46, 38), (255, 204, 92)
_glatt = dict(oben=.070, unten=-.108, breite=1.10)
WESEN = {
    # Der Pförtner geht dem Spieler nach, klopft und öffnet. Statt eines Gesichts hat er eine Tür (gesichtstuer in bauen.py)
    'pfoertner': dict(GAST['herr'], leer=True, faces=GESICHT_LEER, weight=-.95, muscle=-.7, size=1.80, extra={**HAGER, **_LANG, 'neck/neck-scale-vert-incr': 1., 'head/head-oval': .6}, haut=(172, 158, 140), haarfarbe=(40, 26, 20),
                      zugewachsen=_glatt, tuer=dict(breite=.66, oben=.056, unten=-.088), handschuh=(150, 144, 130), saum=.56, reihen=7, wurf=.010, wurfzahl=7, schwung=.035, weit=.012, schlag=0., fetzen=.004,
                      tracht=dict(oben=('uni', LIVREE), naht=0., manschette=LITZE, hose=('uni', (62, 40, 40)), falten=.34), haar=dict(GAST['herr']['haar'], dicke=[(0, .003), (60, .003), (180, .005)], hoch=0., ueber=.004, zacken=.002),
                      teile=[('rollkragen', dict(anstrich=('uni', (206, 40, 34)), hoch=.050, dick=.007)), ('knoepfe', dict(anstrich=('knopf', LITZE), xs=.050, ys=[.07, .13, .19, .25, .31], r=.0115)), ('guertel', dict(anstrich=('leder', (40, 26, 20)), y=.345, breit=.046, schnalle=('metall', LITZE))),
                             ('blende', dict(name='litze', xy=[(-.076, .040), (-.073, .13), (-.070, .22), (-.066, .33)], breit=.012, anstrich=('diagonal', LITZE, (190, 130, 44), (255, 230, 150)), paar=True))]),
    # Der Kameramann filmt. Kopf und Beinstativ baut src/world/style/wesenteile.ts an
    'kameramann': dict(GAST['herr'], leer=True, faces=GESICHT_LEER, weight=-1., muscle=-.55, size=1.80, extra={**HAGER, **_LANG}, haut=(150, 142, 128), saum=.80, weit=.010, schlag=0., fetzen=.006,
                       tracht=dict(oben=('jeans', (92, 98, 92)), naht=0., bund=(70, 74, 70), hose=('jeans', (84, 90, 86)), buegelfalte=False, falten=.4), teile=[('guertel', dict(anstrich=('leder', (60, 38, 26)), y=.40, breit=.050, schnalle=('metall', (150, 146, 138)))), ('tasche', dict(name='aufgesetzt', x=.080, y=.185, b=.090, h=.100, anstrich=('jeans', (100, 106, 98))))]),
    # Der Mann aus der Tapete steht fern im Raum und sieht um Ecken
    'tapetenmann': dict(HERR, leer=True, faces=GESICHT_LEER, weight=-.8, muscle=-.6, size=1.80, extra={**HAGER, **_LANG, 'neck/neck-scale-vert-incr': .7}, haar=dict(KURZ, zacken=.0), haut=(150, 150, 150), haarfarbe=(120, 120, 120), stoff=(150, 150, 150), hose=(150, 150, 150), hemd=(176, 176, 176), schlips=(110, 110, 110), schuh=(120, 120, 120),
                        saum=.76, weit=.016, tapete=.25),
    # Blinde Kuh kommt, wenn die Augen zu sind. Fremde Hände halten ihr das Gesicht zu
    'blindekuh': leeren(dict(GAST['dame'], tracht=dict(oben=('uni', (255, 246, 222)), taille=.30, rock=('uni', (255, 246, 222)), naht=None, falten=.42, manschette=(255, 250, 235)), nagellack=None, haarfarbe=(60, 38, 26), weight=-.2, extra={**GAST['dame']['extra'], **seiten('eyes/{}-eye-scale-incr', 1.6)}, saum=.34, reihen=10, schwung=.07, wurf=.018,
                        rachen=(2, 1, 1), teile=[('guertel', dict(anstrich=('uni', (226, 40, 34)), y=.315, breit=.062))]),
                        haar=dict(straehnen=40, gesicht=0, laenge=(.30, .55), innen=0., ab=0.),
                        faces={**GESICHT_LEER, 'schrei': {**GESICHT_LEER['schrei'], 'fu:jawOpen': 1.7, **beide('mouthStretch', .6)}}),
    # Die Kauernde sitzt in der Ecke. Ihr Haar reicht bis auf den Boden (wesenteile.ts)
    'kauernde': dict(leeren(dict(GAST['maedel'], kleid='rock', saum=.24, reihen=11, wurf=.016, wurfzahl=9, schwung=.05, beinzug=.8, schlag=0., tracht=dict(oben=('uni', (226, 220, 204)), rock=('uni', (226, 220, 204)), taille=.28, falten=.46), teile=[], haarfarbe=(34, 24, 20)),
                          haar=dict(straehnen=44, gesicht=8, laenge=(.35, .60))), schuh=(120, 112, 100), hose=(120, 112, 100), zugewachsen=dict(oben=.058, unten=-.028, breite=1.12),
                     faces={**GESICHT_LEER, 'offen': {**beide('mouthSmile', 1.4), 'fu:jawOpen': .5, **beide('mouthStretch', 1.2), **beide('mouthUpperUp', 1.2), **beide('mouthLowerDown', 1.2)}}),
}

for _g in WESEN.values(): _g.pop('bild', None)   # Erscheinungen haben kein Gesicht oder ein eigenes
FIGUREN = {
    **GAESTE, **WESEN,
    # Dr. Morgenroth im Archiv: dieselbe Strickjacke wie auf dem Titelbild (public/bilder/titel.webp), nur Jahrzehnte später. Ihn gibt es in einem Zustand
    'morgenroth': dict(HERR, herkunft=(1, 0, 0), alt=1.2, age=1., weight=-.6, muscle=-.75, size=1.74, zufall=11, zorn=.5, weit=.020, wurf=.003, saum=.80, schlag=.010, falten=.008, haut=(158, 128, 108), haarfarbe=(150, 146, 137), brauenfarbe=(206, 200, 188), braue=(2.1, .0005, .5, 1.15), iris=(104, 126, 136), schuh=(40, 28, 22),
                       extra={'head/head-age-incr': 1.0, 'head/head-fat-decr': .6, **seiten('cheek/{}-cheek-volume-decr', .8), **seiten('cheek/{}-cheek-inner-decr', .5), **seiten('cheek/{}-cheek-bones-incr', .5),
                              **seiten('eyes/{}-eye-push1-in', .4), 'nose/nose-scale-vert-incr': .3, 'eyebrows/eyebrows-angle-down': .5, **seiten('hands/{}-hand-fingers-length-incr', .5), **seiten('hands/{}-hand-fingers-diameter-decr', .6)},
                       haar=WEISS, fell=[('voll', dict(maske='greis', dick=.0070, rauh=.0014))], langbart=dict(zahl=300, lang=.33),
                       tracht=dict(oben=('strick', (62, 56, 52)), v=(.235, .060), hemd=('uni', (176, 164, 138)), bund=(50, 44, 41), manschette=(176, 164, 138), hose=('uni', (66, 60, 55)), falten=.42, loecher=.6),
                       teile=[('kragen', dict(name='hemdkragen', anstrich=('uni', (182, 170, 144)), luecke=.10, breite=.028, spitze=.040, hoch=.014, ab=.005)), ('blende', dict(name='vrand', xy=[(-.074, .010), (-.060, .070), (-.036, .140), (-.012, .205), (-.002, .240)], breit=.022, anstrich=('strick', (50, 44, 41)), paar=True)),
                              ('knoepfe', dict(anstrich=('knopf', (58, 38, 26)), xs=.007, ys=[.262, .330, .398], r=.0100))]),
    # Margit Sander, 0416, einunddreißig Jahre Lehrerin. Leer heißt bei ihr: Das Gesicht hängt als Gipsmaske in der Maske
    'margit': MARGIT,
    'margit_leer': dict(MARGIT, leer=True, weight=.05, muscle=-.6, extra={**ALT, **seiten('hands/{}-hand-fingers-length-incr', .8), **seiten('hands/{}-hand-fingers-diameter-decr', .5)}, faces=GESICHT_LEER,
                        haar=dict({k: v for k, v in KNOTEN.items() if k != 'pony'}, straehnen=26, frei=1.1, laenge=(.10, .26), zacken=.006, straehne=.002, wirr=.12), haut=(160, 152, 138), haarfarbe=(150, 146, 138), fetzen=.008, falten=.007, zugewachsen=dict(oben=.062, unten=-.098, breite=1.02, mund=True)),
    # Die Kopie des Spielers: ein hagerer Mann von heute, der sich entwickelt wie ein Foto. Barfuß, im grauen Pullover.
    # Dieselbe Form in vier Stufen (malen.py, nach_vorbild): '' ruhig wie der Spieler (Spiegel, Enden), sonst blass mit dunklen Augenhöhlen
    'kopie': dict({k: v for k, v in GAST['maedel'].items() if k not in ('rouge', 'bild')}, herkunft=(.9, .05, .05), gender=1, age=.36, weight=-.85, muscle=-.45, size=1.79, zufall=14, kragen=-.004, ausschnitt=-.035, saum=.86, weit=.018, wurf=.004, schlag=.012, aermel=.004, falten=.008, barfuss=True, hosensaum=.088,
                  haut=(200, 172, 150), haarfarbe=(33, 29, 27), straehne=(1.9, 1.8, 1.7), brauenfarbe=(62, 50, 42), braue=(1.3, -.003, .6, 1.1), iris=(124, 130, 114), starr=True, lippen=(160, 104, 98), sommersprossen=0., bartschatten=.2, faces=GESICHT_KOPIE, irisgross=.84, zaehne=True, grinsen=.27,
                  extra={**HAGER, 'head/head-rectangular': .45, 'head/head-age-incr': .45, 'head/head-scale-vert-incr': .3, 'head/head-scale-horiz-incr': .35, 'chin/chin-bones-incr': .3, 'chin/chin-prominent-incr': .3, 'chin/chin-width-decr': .25, 'forehead/forehead-temple-decr': .5, 'eyebrows/eyebrows-trans-forward': .3, 'eyebrows/eyebrows-trans-down': .2, 'nose/nose-scale-vert-decr': .35, 'nose/nose-scale-depth-decr': .55, 'nose/nose-point-up': .45, 'nose/nose-volume-decr': .3, 'nose/nose-point-width-decr': .4, 'neck/neck-scale-vert-incr': .6, 'mouth/mouth-scale-horiz-decr': .35, **lr('eyes/{}-eye-scale-incr', .15), **lr('eyes/{}-eye-push1-in', .45)},
                  # Kurz und dunkel, nach einer Seite gekämmt, hohe Stirn, ein paar Strähnen fallen hinein
                  haar=dict(linie_l=[(0, .088), (14, .084), (26, .078), (38, .068), (46, .054), (52, .034), (57, .008), (64, -.014), (74, -.019), (84, -.004), (95, .012), (112, -.012), (140, -.056), (180, -.070)], linie=[(0, .090), (14, .094), (28, .091), (40, .078), (48, .054), (57, .008), (64, -.014), (74, -.019), (84, -.004), (95, .012), (112, -.012), (140, -.056), (180, -.070)], dicke=[(0, .007), (30, .007), (60, .004), (100, .005), (180, .008)], scheitel=.018, kante=.10, rand=.5, ohren_frei=True, kuppe=-.004, ueber=.006, breit=.55, zug=.12, fluss='seite', vor=.30, karten=300, lang=.13, abstand=.6, lagen=.0035, wirr=.10, pony=[(-36, .026, -9), (-30, .040, -14), (-24, .028, -22), (-20, .046, -16), (-14, .042, -20), (-10, .032, -30), (-5, .036, -26), (1, .024, -34)]),
                  tracht=dict(oben=('feinstrick', (120, 118, 109)), bund=(116, 114, 105), hose=('uni', (74, 80, 88)), buegelfalte=False, falten=.38),
                  teile=[('rundkragen', dict(anstrich=('uni', (122, 120, 111))))],
                  stufen=('', '_voll', '_halb', '_blass')),
    # Der Lauscher: „Er hat keine Augen mehr gebraucht, also hat das Haus sie weggelassen.“ Die Hörtrichter baut src/world/props/lauscher.ts an
    'lauscher': dict(HERR, leer=True, age=.6, weight=-.95, muscle=-.8, size=1.80, saum=.50, reihen=7, wurf=.006, weit=.020, fetzen=.006, falten=.006, faces=GESICHT_LEER, haut=(166, 156, 142), haarfarbe=(30, 26, 22), stoff=(150, 152, 140), hose=(52, 50, 48), schlips=(40, 40, 40),
                     extra={**HAGER, 'neck/neck-scale-vert-incr': 1.0, 'head/head-scale-vert-incr': .5}, haar=dict(KAHL, gesicht=0, frei=1.2, straehnen=9, dicke=[(0, .001), (180, .003)], kante=.1), zugewachsen=dict(oben=.058, unten=-.028, breite=1.12)),
}
