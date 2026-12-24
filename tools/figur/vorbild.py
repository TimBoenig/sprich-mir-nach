"""Ein Gesicht nach einem Bild: Falten, Schatten, Brauen und Zähne aus einer Vorlage (vorbild/*.jpg) auf die Haut der Figur legen.
Die Vorlage wird an Paaren aus Bildpunkt und Stelle am Kopf verzogen (PAARE). Übernommen wird nicht ihre Farbe, sondern wie viel heller, dunkler oder
röter eine Stelle ist als die Haut ringsum. Das Licht kommt weiter aus dem Spiel."""
import json, os
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import ConvexHull, Delaunay, cKDTree

HIER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vorbild')
# Je Bild: (x, y) im Bild, (x, y) am Kopf in Metern, y ab Augenhöhe. Beim Grinsen gilt die Stelle bei voll ausgeschlagener Miene
PAARE = {
    'kopie_ruhig': [((73, 151), (-.0295, 0)), ((148, 152), (.0295, 0)), ((91, 156), (-.0195, -.002)), ((131, 156), (.0195, -.002)), ((57, 153), (-.0415, -.001)), ((166, 153), (.0415, -.001)),
                    ((70, 128), (-.031, .019)), ((150, 128), (.031, .019)), ((97, 132), (-.012, .015)), ((123, 132), (.012, .015)), ((88, 204), (-.017, -.047)), ((133, 204), (.017, -.047)), ((110, 218), (0, -.0565)),
                    ((79, 246), (-.0225, -.0765)), ((141, 246), (.0225, -.0765)), ((110, 243), (0, -.0755)), ((110, 251), (0, -.0835)), ((112, 297), (0, -.116)), ((45, 243), (-.0587, -.0765)), ((181, 243), (.0587, -.0765)),
                    ((60, 272), (-.050, -.098)), ((163, 272), (.050, -.098)), ((30, 152), (-.066, 0)), ((190, 152), (.066, 0)), ((40, 90), (-.056, .050)), ((183, 90), (.056, .050)), ((110, 92), (0, .048))],
    'kopie_grinst': [((73, 157), (-.0295, 0)), ((153, 158), (.0295, 0)), ((92, 161), (-.0195, -.002)), ((135, 161), (.0195, -.002)), ((57, 158), (-.0415, -.001)), ((172, 159), (.0415, -.001)), ((73, 146), (-.0295, .0068)), ((153, 147), (.0295, .0068)), ((73, 166), (-.0295, -.0068)), ((153, 167), (.0295, -.0068)),
                     ((73, 128), (-.031, .021)), ((153, 130), (.031, .021)), ((102, 133), (-.011, .017)), ((128, 134), (.011, .017)), ((86, 212), (-.0196, -.047)), ((139, 212), (.0196, -.047)), ((113, 231), (0, -.0595)),
                     ((62, 239), (-.0366, -.0585)), ((158, 243), (.0366, -.0585)), ((111, 245), (0, -.0640)), ((113, 268), (0, -.0775)), ((113, 278), (0, -.0840)), ((115, 323), (0, -.118)), ((47, 247), (-.058, -.066)), ((187, 247), (.058, -.066)),
                     ((60, 290), (-.048, -.098)), ((172, 290), (.048, -.098)), ((28, 157), (-.066, 0)), ((200, 157), (.066, 0)), ((38, 90), (-.056, .050)), ((193, 90), (.056, .050)), ((113, 92), (0, .048))],
}
# Weiße Störstreifen der Videokassette, die nicht auf die Haut gehören
STREIFEN = {'kopie_ruhig': [(89, 97)], 'kopie_grinst': [(170, 177)]}


def lies(name):
    im = np.asarray(Image.open(os.path.join(HIER, name + '.jpg')).convert('RGB'), float)
    for a, b in STREIFEN.get(name, ()):
        t = (np.arange(a, b) - a + 1)[:, None, None] / (b - a + 1); im[a:b] = im[a - 1] * (1 - t) + im[b] * t
    return gaussian_filter(im, (.7, .35, 0))


def abnehmen(name, p, ey, grund=None):
    """Farbe der Vorlage an den Punkten p (x, y in Metern), geteilt durch ihre freie Haut (`grund`), und dieser Grund."""
    paare = PAARE[name]; ziel = np.array([a for a, _ in paare], float); quelle = np.array([b for _, b in paare], float) * 100
    f = RBFInterpolator(quelle, ziel, kernel='thin_plate_spline', smoothing=.02); im = lies(name); xy = f(np.stack([p[:, 0], p[:, 1] - ey], 1) * 100)
    lese = lambda b: np.stack([map_coordinates(b[..., i], [xy[:, 1], xy[:, 0]], order=3 if b is im else 1, mode='nearest') for i in range(3)], 1)
    # Helligkeit der freien Haut: Stirn und Wangen
    x, y = p[:, 0], p[:, 1] - ey; frei = ((np.abs(x) < .03) & (y > .028) & (y < .045)) | ((np.abs(np.abs(x) - .034) < .008) & (np.abs(y + .035) < .008))
    farbe = np.clip(lese(im), 1, 255); grund = np.median(farbe[frei], 0) if grund is None else grund; return farbe / grund, grund


def maske(p, n, ey):
    """Wo die Vorlage gilt: vorn im Gesicht, weich auslaufend zu Schläfen, Haaransatz und Hals."""
    s = lambda a, b, t: np.clip((t - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((t - a) / (b - a), 0, 1)); x, y = np.abs(p[:, 0]), p[:, 1] - ey
    breit = np.interp(y, (-.116, -.098, -.0765, -.047, 0, .05), (.024, .035, .042, .050, .058, .054))   # Umriss der Vorlage, daneben ist nur noch Flur
    return s(1.02, .84, x / breit) * s(.052, .040, y) * s(-.119, -.108, y) * s(.05, .40, n[:, 2])


# ------------------------------------------------------------------ Gäste
# Zehn erfundene Leute (vorbild/<name>.jpg, mit Bild-KI erzeugt, niemand davon lebt). Anders als bei der Kopie gibt das Bild auch die Form des Gesichts vor.
# punkte.json: 468 Gesichtspunkte je Bild (MediaPipe, zuletzt die Mitte der Iris) und unter `kopf` dieselben Punkte auf der Grundform: drei Ecken und zwei Anteile.
_punkte = {}


def punkte():
    if not _punkte: _punkte.update({k: np.array(v, float) for k, v in json.load(open(os.path.join(HIER, 'punkte.json'))).items()})
    return _punkte


def weich(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def am_kopf(P):
    """Die Gesichtspunkte auf der Figur, in Metern."""
    k = punkte()['kopf']; i = k[:, :3].astype(int); g = np.stack([k[:, 3], k[:, 4], 1 - k[:, 3] - k[:, 4]], 1); return (P[i] * g[:, :, None]).sum(1)


def formen(P, augen, name, ez, stark=.9):
    """Zieht das Gesicht seitlich und in der Höhe auf die Maße des Bildes: Kiefer, Nase, Mund, Brauen. Augäpfel bleiben, wo sie sind, die Tiefe bleibt die der Grundform."""
    b = punkte()[name]; r, l = b[468], b[473]; e = sorted(augen, key=lambda a: a[0]); a0, a1 = np.array(e[0][:2]), np.array(e[1][:2]); v = l - r; f = (a1[0] - a0[0]) / np.hypot(*v); c, s = v / np.hypot(*v)
    d = b[:468] - (r + l) / 2; ziel = np.stack([(d[:, 0] * c + d[:, 1] * s) * f, -(-d[:, 0] * s + d[:, 1] * c) * f], 1) + (a0 + a1) / 2; ist = am_kopf(P); weg = (ziel - ist[:, :2]) * stark
    ey = a0[1]; nah = np.where((P[:, 1] > ey - .20) & (P[:, 1] < ey + .16) & (np.abs(P[:, 0]) < .12) & (P[:, 2] > ez - .16))[0]; q = P[nah]
    u, i = np.unique(np.round(ist[:, :2] * 2e4).astype(int), axis=0, return_index=True); g = RBFInterpolator(ist[i, :2] * 100, weg[i], kernel='linear', smoothing=.15)(q[:, :2] * 100)
    ab = cKDTree(ist[:, :2]).query(q[:, :2])[0]; w = np.exp(-(ab / .026) ** 2) * weich(ez - .115, ez - .045, q[:, 2]); neu = q.copy(); neu[:, :2] += g * w[:, None]
    # Lider gleiten auf dem Augapfel, statt ihn zu durchstoßen
    for a in e:
        a = np.array(a); r0 = np.linalg.norm(q - a, axis=1); m = (r0 < .021) & (q[:, 2] > a[2] - .002); xy = neu[m, :2] - a[:2]; k = weich(.021, .0165, r0[m]); neu[m, 2] = neu[m, 2] * (1 - k) + k * (a[2] + np.sqrt(np.maximum(r0[m] ** 2 - (xy ** 2).sum(1), 1e-6)))
    Q = P.copy(); Q[nah] = neu; return Q


def haut_nach(name, p, n, ist, ey):
    """Farbe des Bildes an den Punkten p, geteilt durch seine freie Haut, und wie sehr es dort gilt. Das weiche Licht des Fotos ist herausgerechnet."""
    b = punkte()[name][:468]; u, i = np.unique(np.round(ist[:, :2] * 2e4).astype(int), axis=0, return_index=True); f = RBFInterpolator(ist[i, :2] * 100, b[i], kernel='thin_plate_spline', smoothing=.002, neighbors=40)
    im = np.asarray(Image.open(os.path.join(HIER, name + '.jpg')).convert('RGB'), float); xy = f(p[:, :2] * 100); h, w = im.shape[:2]
    # Licht des Fotos: eine sanfte Fläche durch die Helligkeit der Haut, nur ihr Verlauf wird abgezogen
    X, Y = np.meshgrid(np.arange(0, w, 3), np.arange(0, h, 3)); q = np.stack([X.ravel(), Y.ravel()], 1); innen = Delaunay(b).find_simplex(q) >= 0; q = q[innen]; L = gaussian_filter(im.mean(2), 4)[q[:, 1], q[:, 0]]; med = np.median(L); haut = np.abs(np.log(np.maximum(L, 1) / med)) < .38
    s = lambda a: (a - [w / 2, h / 2]) / (w / 2); poly = lambda a: np.stack([np.ones(len(a)), a[:, 0], a[:, 1], a[:, 0] ** 2, a[:, 1] ** 2, a[:, 0] * a[:, 1]], 1); k = np.linalg.lstsq(poly(s(q[haut])), np.log(L[haut] / med), rcond=None)[0]; licht = np.exp(np.clip(poly(s(xy)) @ k, -.5, .4) * .8)
    grund = np.median(im[q[haut][:, 1], q[haut][:, 0]], 0); farbe = np.stack([map_coordinates(im[..., c], [xy[:, 1], xy[:, 0]], order=1, mode='nearest') for c in range(3)], 1) / grund / licht[:, None]
    # Gilt innerhalb des Gesichtsumrisses, oben bis kurz vor den Haaransatz
    rand = ConvexHull(b); ab = (rand.equations[:, :2] @ xy.T + rand.equations[:, 2:3]).max(0); return farbe, weich(6, -16, ab) * weich(.12, .42, n[:, 2]), grund
