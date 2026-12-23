"""Ein Gesicht nach einem Bild: Falten, Schatten, Brauen und Zähne aus einer Vorlage (vorbild/*.jpg) auf die Haut der Figur legen.
Die Vorlage wird an Paaren aus Bildpunkt und Stelle am Kopf verzogen (PAARE). Übernommen wird nicht ihre Farbe, sondern wie viel heller, dunkler oder
röter eine Stelle ist als die Haut ringsum. Das Licht kommt weiter aus dem Spiel."""
import os
import numpy as np
from PIL import Image
from scipy.interpolate import RBFInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates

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
