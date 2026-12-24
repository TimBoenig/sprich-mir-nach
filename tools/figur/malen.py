"""Malt die Oberfläche einer Figur: Jeder Bildpunkt kennt seine Lage am Körper, daraus entstehen Haut, Stoff, Falten und Schmutz."""
import numpy as np, trimesh
import stoffe, vorbild
from scipy.ndimage import map_coordinates
from haar import karten_malen
from PIL import Image, ImageFilter

S, H = 1024, 1280  # die Höhe setzt oberflaeche() je Figur
STOFF = ('rumpf', 'arm', 'saum', 'bein', 'schuh', 'x_')
_c = {}


def maske(d, name, vt):
    if name not in _c: _c[name] = np.asarray(Image.open(d + f'textures/mpfb_{name}.jpg').convert('L'), float) / 255
    a = _c[name]; h, w = a.shape
    return a[np.clip(((1 - vt[:, 1]) * h).astype(int), 0, h - 1), np.clip((vt[:, 0] * w).astype(int), 0, w - 1)]


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(p, f, seed=0):
    """Weiches Rauschen im Raum, -1 bis 1."""
    q = p * f + seed * 17.3; i = np.floor(q).astype(np.int64); t = q - i; t = t * t * (3 - 2 * t); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = ((i[:, 0] + a) * 73856093 ^ (i[:, 1] + b) * 19349663 ^ (i[:, 2] + c) * 83492791 ^ seed * 2654435) & 0xffffff
                h = (h * 1103515245 + 12345) & 0x7fffffff; h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff
                o = o + h / 0x7fffffff * (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
    return o * 2 - 1


def fbm(p, f, seed=0, n=4):
    return sum(noise(p, f * 2 ** k, seed + k) * 0.5 ** k for k in range(n)) / 1.6


def raster(uv, T, order):
    """Welcher Bildpunkt gehört zu welchem Dreieck, samt Lage darin. Mit Rand gegen Nähte."""
    tid = np.full((H, S), -1, int); bar = np.zeros((H, S, 3)); best = np.full((H, S), -1e9)
    for k in order:
        t = T[k]
        a, b, c = uv[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 2.5).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 2.5).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S - 1), min(y1, H - 1)
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; u = 1 - v - w
        m = np.minimum(np.minimum(u, v), w); e = np.sqrt(abs(d)) * 0.5
        sl = (slice(y0, y1 + 1), slice(x0, x1 + 1)); q = np.minimum(m, 0) * e
        ok = (q > -2.2) & ((q > best[sl]) | (q == 0))
        tid[sl][ok] = k; best[sl][ok] = q[ok]; bb = np.clip(np.stack([u, v, w], 2), 0, 1); bar[sl][ok] = (bb / bb.sum(2, keepdims=True))[ok]
    return tid, bar


def verdeckung(P, T, N, p, n, rays=40, reach=0.22):
    """Umgebungsverdeckung je Bildpunkt."""
    m = trimesh.Trimesh(P, T, process=False); rng = np.random.default_rng(1); o = np.zeros(len(p))
    for _ in range(rays):
        d = rng.normal(size=(len(p), 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); d = d + n * 1.05; d /= np.linalg.norm(d, axis=1, keepdims=True)
        loc, ri, _ = m.ray.intersects_location(p + n * 0.0015, d, multiple_hits=False)
        dist = np.linalg.norm(loc - p[ri], axis=1); o[ri] += 1 - np.clip(dist / reach, 0, 1)
    return 1 - o / rays


def mix(c, col, k):
    return c + (np.asarray(col, float) - c) * np.clip(k, 0, 1)[:, None]


def furche(c, d, w, k):
    """Falte: dunkler Grund, darüber ein heller Grat. Beides weich, sonst sieht sie aufgemalt aus."""
    return c * (1 - k * np.exp(-(d / w) ** 2) + .30 * k * np.exp(-((d - 2.1 * w) / (1.3 * w)) ** 2))[:, None]


def gesicht(fig, sp, c, q, n, front, leer, ex, ey, my, haut, lip, lid, ohr):
    """Ein Gesicht aus der Nähe: Farbzonen, Lider, Lippen, Falten, Haaransatz und was den Menschen eigen macht."""
    x, y = q[:, 0], q[:, 1]; ax = np.abs(x); alt = sp.get('alt'); hf = np.array(sp['haarfarbe'], float); G = lambda cx, cy, sx, sy: np.exp(-((ax - cx) / sx) ** 2 - ((y - cy) / sy) ** 2) * front
    ml = np.interp(x, *fig.mundlinie) if hasattr(fig, 'mundlinie') else my; fein = fbm(q, 90, 41, 3); grob = fbm(q, 24, 43); dunkelhaut = haut.mean() < 100; rot = np.array((1.06, .80, .74)) if not dunkelhaut else np.array((1.04, .82, .76)); st = .5 if leer else 1.
    # Farbzonen: Stirn gelblich, Mitte rötlich, um die Augen kühl
    c = mix(c, haut * (1.04, 1.02, .94), .5 * st * smooth(ey + .03, ey + .06, y) * front); zone = .55 * G(ex * 1.45, ey - .036, .024, .022) + .62 * G(0, ey - .042, .013, .014) + .30 * G(0, my - .034, .016, .012) + .5 * ohr + .25 * G(ex, ey + .013, .016, .006)
    c = mix(c, haut * rot, st * np.clip(zone * (.85 + .5 * grob), 0, .75) * (.6 if alt else .85)); c *= (1 + .045 * fein + .05 * grob)[:, None]
    c = mix(c, haut * (.74, .66, .70), (.55 if alt else .34) * (G(ex * .92, ey - .0125, .016, .0065) + .9 * G(ex * .62, ey + .003, .007, .010))); c = mix(c, haut * (.80, .72, .72), .30 * G(ex, ey + .0145, .020, .0045))
    # Nase und Mundwinkel
    c = mix(c, haut * (.52, .38, .34), .6 * G(.0065, ey - .0475, .0048, .0026)); c = furche(c, ax - .0135 - .10 * np.maximum(0, ey - .036 - y), .0022, .22 * smooth(ey - .032, ey - .038, y) * smooth(ey - .056, ey - .050, y) * front)
    nl = .0165 + .46 * np.maximum(0, ey - .042 - y); tiefe = (.34 if alt else .10 + .10 * sp['age']) * (1.5 if leer else 1); c = furche(c, (ax - nl) * .9, .0028, tiefe * smooth(ey - .040, ey - .048, y) * smooth(my - .012, my + .002, y) * front)
    c = mix(c, haut * (.70, .60, .58), .28 * G(0, my - .0155, .014, .0035)); c = mix(c, haut * (.80, .72, .70), .25 * G(0, my + .0125, .0035, .005))
    # Lippen: am Spalt dunkel, in der Mitte der Unterlippe hell, feine senkrechte Fältchen
    li = smooth(.25, .75, lip); lc = np.array(sp['lippen'], float) if 'lippen' in sp else haut * (.90, .66, .62); lc = np.array((70, 44, 40), float) if leer else lc; L = lc * (1 + .07 * np.sin(x * 2600 + 3 * noise(q, 200, 7)) - .26 * np.exp(-((y - ml) / .0024) ** 2) + .12 * np.exp(-((y - ml + .0065) / .0025) ** 2) - .10 * smooth(ml, ml + .006, y))[:, None]; c = c + (L - c) * (li * (.92 if 'lippen' in sp or leer else .72))[:, None]
    c = mix(c, haut * (.34, .22, .20), .75 * np.exp(-((y - ml ) / .0011) ** 2) * smooth(.027, .021, ax) * front); c = mix(c, haut * (.60, .46, .42), .4 * G(.0262, ml, .0035, .003))
    # Lider: Wimpernkranz, Lidfalte, feuchter unterer Rand
    if hasattr(fig, 'lid'):
        for s_, L_ in ((1, 'R'), (-1, 'L')):
            if L_ not in fig.lid: continue
            lx, yo, yu = fig.lid[L_]; o = np.argsort(lx); lx, yo, yu = lx[o], yo[o], yu[o]; m = (x * s_ > 0) * front; u = (x - lx[0]) / (lx[-1] - lx[0]); im = smooth(-.10, .02, u) * smooth(1.12, .98, u); o_, u_ = np.interp(x, lx, yo), np.interp(x, lx, yu); w = 1. if sp['gender'] < .5 else .62
            c = mix(c, haut * (.30, .22, .20), .85 * w * m * im * smooth(.0030, .0008, np.abs(y - o_ - .0006))); f = y - o_ - .0052 - .0016 * np.sin(np.clip(u, 0, 1) * np.pi); c = furche(c, f, .0015, (.42 if not alt else .55) * m * im); c = mix(c, haut * (.98, .70, .66), .55 * m * im * smooth(.0024, .0008, np.abs(y - u_ + .0004)))
            c = mix(c, haut * (.40, .30, .27), .34 * w * m * im * smooth(.0016, .0004, np.abs(y - u_ + .0021)) * (.6 + .4 * np.sin(x * 5200)))
    if alt:
        k = .30 * alt; w = .0035 * np.sin(x * 46 + 1) + .0022 * noise(q, 40, 31); br = .55 + .75 * noise(q * [1, .2, 1], 70, 33)
        for h, kk in ((.041, .7), (.0535, 1.), (.066, .8), (.079, .45)): c = furche(c, y - ey - h - w + 1.6 * x ** 2, .0019, k * kk * np.clip(br, 0, 1) * smooth(.054, .030, ax) * front)
        for sx in (.0055, -.0068): c = furche(c, x - sx, .0017, .9 * k * sp.get('zorn', 1.) * smooth(ey + .006, ey + .014, y) * smooth(ey + .036, ey + .022, y) * front)
        for dy, dx in ((.005, .42), (.0005, .12), (-.004, -.16), (-.009, -.42)): c = furche(c, y - ey - dy - dx * (ax - ex * 1.5), .0012, .95 * k * np.clip(br + .2, 0, 1) * smooth(ex + .016, ex + .021, ax) * smooth(ex + .040, ex + .026, ax))
        for dy, kk in ((-.0165, 1.15), (-.0235, .7)): c = furche(c, y - ey - dy - 24 * (ax - ex) ** 2, .0018, k * kk * smooth(.020, .012, np.abs(ax - ex)) * front)
        for j in range(7): sx = (j - 3) * .0056; c = furche(c, x - sx - .10 * sx / .01 * (y - ml), .0009, .30 * k * smooth(my + .005, my + .009, y) * smooth(my + .017, my + .012, y) * front)
        c = mix(c, haut * (.66, .50, .40), .22 * smooth(.42, .72, noise(q, 125, 17)) * smooth(ey - .02, ey + .04, y + .3 * ax)); c = c * (1 - .22 * k * smooth(.10, .0, np.abs(noise(q * np.array([1, 2.4, 1]), 48, 23))) * smooth(ey - .06, ey - .10, y))[:, None]
        c = mix(c, haut * (.82, .60, .60), .25 * smooth(.06, .0, np.abs(fbm(q, 60, 91, 3))) * (G(ex * 1.4, ey - .036, .018, .016) + G(0, ey - .042, .012, .012)))
    # Haaransatz: einzelne Haare statt einer Kante
    if hasattr(fig, 'haarlinie'):
        grad = np.degrees(np.arctan2(x, q[:, 2] - fig.cz)); L = np.where(y > ey - .11, np.interp(grad, *fig.haarlinie, period=360), 9); st_ = noise(np.stack([grad * 1.3, y * 30, 0 * y], 1), 1, 61) * .007 + noise(np.stack([grad * 3.1, y * 60, 0 * y], 1), 1, 62) * .004; dichte = sp['haar'].get('ansatz_', .9); glat = sp['haar'].get('glatze')
        if glat: k = smooth(48, 66, np.abs(grad)) * smooth(L - .004, L + .012, y + st_) * smooth(ey + glat + .018, ey + glat - .014, y + st_) * .5; c = mix(c, hf * .8, k); c = mix(c, haut * (1.10, 1.05, .98), .35 * smooth(fig.top - .04, fig.top, y))
        else: c = mix(c, hf * .55, dichte * (.28 * smooth(L - .016, L + .004, y + st_) + .72 * smooth(L - .003, L + .010, y + st_)))
    for name, g in [(p['name'], p) for p in fig.parts if p['name'][5:] in dict(sp.get('fell', ()))]: art = dict(sp['fell'])[name[5:]]['maske']; k = fig.bartform(art)(q); c = mix(c, hf * .75 + 8, .85 * smooth(.0, .22, k + .10 * noise(q, 380, 3)) * (k > .001))
    if 'bart_' in sp: c = mix(c, hf * .9 * (1 + .35 * noise(q * [1, .3, 1], 420, 5))[:, None], .92 * smooth(.05, .55, fig.bartform(sp['bart_'])(q) + .12 * noise(q, 380, 3)))
    if not leer:
        if 'sommersprossen' in sp: c = mix(c, haut * (.80, .60, .48), sp['sommersprossen'] * .8 * smooth(.38, .62, noise(q, 330, 71)) * smooth(ey - .075, ey - .03, y) * smooth(ey + .03, ey - .008, y) * front)
        if sp['gender'] > .5 and not dunkelhaut: c = mix(c, haut * (.74, .74, .76), (sp.get('bartschatten', .22) * 1.5) * smooth(ey - .048, ey - .07, y) * smooth(ey - .145, ey - .11, y) * (.75 + .5 * noise(q, 520, 4)) * smooth(-.01, .03, q[:, 2] - fig.cz) * (1 - li) * (1 - .8 * G(ex * 1.35, ey - .055, .014, .018)))
        if 'lidschatten' in sp: c = mix(c, sp['lidschatten'], .50 * G(ex * 1.02, ey + .0118, .017, .0060) * smooth(ey + .003, ey + .008, y))
        if 'rouge' in sp: c = mix(c, sp['rouge'], .30 * G(ex * 1.55, ey - .032, .022, .014))
        if 'rot' in sp: c = mix(c, haut * (1.02, .66, .58), sp['rot'] * (G(0, ey - .043, .014, .013) + .8 * G(ex * 1.5, ey - .038, .022, .018)) * (.7 + .8 * np.abs(noise(q, 120, 12))))
    for mx, my_, r in sp.get('male', ()): c = mix(c, haut * (.42, .32, .28), .9 * smooth(r, r * .6, np.hypot(x - mx, y - ey - my_)) * front)
    return c


def haende(fig, sp, c, q, n, leer):
    """Nägel, Knöchel, Fingerfalten, Sehnen und Handlinien."""
    haut = np.array(sp['haut'], float); rot = np.array((58, 40, 34) if leer else haut * (.93, .70, .66)); aussen = smooth(-.1, .35, -n[:, 0])
    J = fig.J; hl, fl = J['handL'], J['fingerL']; hoch = q[:, 1] - fl[1]
    if not leer: c = mix(c, haut * (1.04, .90, .84), .55 * smooth(.35, -.1, -n[:, 0]))   # Handfläche rosiger
    c = mix(c, haut * .72, .28 * aussen * smooth(.35, .8, np.cos((q[:, 2] - fl[2]) * 330)) * smooth(-.012, .012, hoch) * smooth(.075, .03, hoch))   # Sehnen
    c = mix(c, haut * (.70, .72, .82), .16 * aussen * smooth(.07, .0, np.abs(noise(q, 60, 77))) * smooth(.0, .03, hoch))   # Adern
    for k, (o, s) in enumerate(((.018, .3), (.034, -.25), (.030, .75))): c = mix(c, haut * .52, .55 * (1 - aussen) * smooth(.0017, .0006, np.abs(hoch - o - s * (q[:, 2] - fl[2]) - 9 * (q[:, 2] - fl[2]) ** 2)) * (np.abs(q[:, 2] - fl[2]) < .036))
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        sp_, d, o, a = fig.finger[f + 'L']; quer = np.cross(d, o); r = sp_ - q; l = r @ d; b = np.abs(r @ quer); nah = (b < .0095) & (np.abs(r @ o) < .016); oben = n @ o; br = .0052 if f not in ('thumb', 'pinky') else (.0066 if f == 'thumb' else .0044); lg = .0125 if f != 'thumb' else .015
        L = (sp_ - a) @ d
        for g, w in ((L * .62, .0011), (L * 1.32, .0015)): c = mix(c, rot, .55 * nah * smooth(w * 2, w * .5, np.abs(np.abs(l - g) - .0016)) * smooth(-.2, .5, oben)); c = mix(c, rot, .30 * nah * np.exp(-((l - g) / .005) ** 2) * smooth(0, .6, oben))
        c = mix(c, rot, .35 * nah * smooth(.012, .0, l))
        e = np.maximum(np.abs(b / br) ** 2.6 + np.abs((l - .0018 - lg / 2) / (lg / 2)) ** 3.2, 0); an = nah * (oben > .15); lack = sp.get('nagellack')
        c = mix(c, haut * .5 if not leer else (20, 14, 11), .8 * an * smooth(1.75, 1.15, e)); nagel = (np.array(lack, float) * (.6 if leer else 1.)) if lack else (np.array((66, 56, 44)) if leer else haut * (1.10, .98, .96))
        c = mix(c, nagel, an * smooth(1.1, .9, e))
        if not lack and not leer: c = mix(c, (236, 224, 204), .8 * an * smooth(1.1, .9, e) * smooth(.0040, .0032, l)); c = mix(c, (232, 206, 190), .5 * an * smooth(.0024, .0014, np.hypot(b, l - lg + .0002)))
        c = mix(c, nagel * 1.35 + 12, .5 * an * (e < .7) * smooth(.0016, .0006, np.abs(b - br * .35)))
        if leer and lack: c = mix(c, (30, 24, 20), an * smooth(.1, .3, noise(q, 700, 5)))
    return c


def fuesse(fig, sp, c, q, n):
    """Nackte Füße: rosige Zehen, Knöchel und Fersen, Sehnen, Nägel, die Sohle grau vom Boden."""
    haut = np.array(sp['haut'], float); rot = haut * (.98, .70, .64); lo, hi = q.min(0), q.max(0); f = (q[:, 2] - lo[2]) / (hi[2] - lo[2]); x = np.abs(q[:, 0]) - abs(fig.J['footL'][0]); oben = smooth(.2, .8, n[:, 1])
    c = mix(c, rot, .55 * smooth(.70, .92, f) + .35 * smooth(.16, .0, f) + .30 * smooth(.055, .075, q[:, 1]) * smooth(.105, .085, q[:, 1]))
    c = mix(c, haut * .72, .30 * oben * smooth(.4, .9, np.cos(x * 390 + .6)) * smooth(.35, .5, f) * smooth(.78, .68, f)); c = mix(c, haut * (.70, .74, .86), .30 * oben * smooth(.07, .0, np.abs(noise(q, 46, 77))) * smooth(.75, .5, f))
    c = mix(c, haut * (1.08, 1., .96), .5 * oben * smooth(.93, .95, f) * smooth(.012, .018, q[:, 1]))
    return mix(c, (96, 86, 76), .75 * smooth(-.2, -.7, n[:, 1]) * (.6 + .4 * noise(q, 60, 5)) + .4 * smooth(.012, .002, q[:, 1]))


def nach_vorbild(fig, sp, C, stufe, who, p, n, D, ao, ex, ey, my):
    """Die Kopie bekommt ihr Gesicht aus den beiden Vorlagen in vorbild/: '' ruhig wie der Spieler, sonst mit dunklen Augenhöhlen und den Falten des Grinsens.
    Gemalt wird auf dieselbe glatte Haut, damit es in jeder Stufe derselbe Mensch ist. D: Verschiebung jedes Punkts beim vollen Grinsen."""
    c = C.copy(); haut = who('kopf', 'hand', 'fuss'); m = who('kopf'); q, nn = p[m], n[m]; med = np.median(C[m & (n[:, 2] > .5) & (p[:, 1] > ey - .06)], 0)
    wie = {'': 0., '_blass': .55, '_halb': .9, '_voll': 1.}[stufe]; ruhig, _ = vorbild.abnehmen('kopie_ruhig', q, ey); grinst, grund = vorbild.abnehmen('kopie_grinst', q + D[m], ey)
    zug = np.exp(np.log(np.clip(ruhig, .03, 2)) * (1 - wie) + np.log(np.clip(grinst, .03, 2)) * wie); hell = zug.mean(1, keepdims=True)
    nase = np.exp(-(q[:, 0] / .021) ** 4 - ((q[:, 1] - ey + .024) / .024) ** 4)[:, None]   # die Nase hat schon Form, dort nur halbe Schatten
    hoehle = np.exp(-((np.abs(q[:, 0]) - ex) / .022) ** 4 - ((q[:, 1] - ey - .012) / .008) ** 4)[:, None]   # unter der Braue ebenso
    zug = hell ** (.98 - .45 * nase - .40 * hoehle) * (zug / hell) ** .75
    # Dunkle Höhlen rund ums Auge, damit sie auch im Taschenlicht und von weitem stehen
    zug = zug * (1 - wie * np.array((.44, .52, .54)) * np.exp(-(((np.abs(q[:, 0]) - ex) / .023) ** 2 + ((q[:, 1] - ey + .001) / .0165) ** 2) ** 1.4)[:, None])
    # Das Dunkle zwischen den Lippen gehört in den Mund, nicht auf die Lippen
    mund = np.exp(-(q[:, 0] / .040) ** 6 - ((q[:, 1] - my) / .016) ** 6)[:, None] * (1 if stufe else 0); zug = zug + (np.maximum(zug, .46 * np.array((1.08, .96, .95))) - zug) * mund
    glatt = med * (1 + .035 * fbm(q, 90, 41, 3) + .03 * noise(q, 420, 4))[:, None] * (.55 + .45 * ao[m])[:, None]
    # Scharfe Brauenhaare bleiben gemalt, die Vorlage ist dort zu grob
    braue = np.clip(C[m].mean(1) / med.mean(), .3, 1)[:, None] ** .7; band = (smooth(ey + .009, ey + .014, q[:, 1]) * smooth(ey + .032, ey + .027, q[:, 1]))[:, None]
    w = vorbild.maske(q, nn, ey)[:, None]; c[m] = C[m] + (glatt * zug * (1 + (braue - 1) * band) - C[m]) * w
    for L in ('L', 'R') if not stufe else ():   # Ruhig ist die Iris matter, erst die Kopie starrt
        e = fig.eye[0 if L == 'R' else 1]; a = who('auge' + L); c[a] *= (1 - .42 * smooth(.0066, .0056, np.hypot(p[a][:, 0] - e[0], p[a][:, 1] - e[1])))[:, None]
    if stufe:
        # Die Augen: Das Weiß versinkt zu den Lidern hin im Dunkeln, der Lidrand ist schwarz. So trifft die helle Iris den Spieler
        for s, L in ((1, 'R'), (-1, 'L')):
            e = fig.eye[0 if s > 0 else 1]; a = who('auge' + L); d = p[a] - e; am = smooth(.35, 1.05, np.hypot(d[:, 0] / .0125, d[:, 1] / .0078)); c[a] = c[a] * (1 - wie * am[:, None] * np.array((.52, .64, .68))) * (1 - .06 * wie)
            d = p - (e + [0, 0, .0017]); lid = m & (d[:, 2] > 0) & (np.hypot(d[:, 0], d[:, 1]) < .02); c = mix(c, (20, 12, 11), .9 * wie * lid * smooth(.0188, .0166, np.linalg.norm(d, axis=1)))
        z = who('helper'); bild, _ = vorbild.abnehmen('kopie_grinst', p[z] + D[z], ey, grund); c[z] = np.clip(med * bild * 1.15, 6, 235)
        blass = {'_blass': .62, '_halb': .38, '_voll': .12}[stufe]; g = c @ np.array([.3, .59, .11]); c[haut] = mix(c, g[:, None] * np.array((1.03, 1.02, .95)), blass * haut)[haut]
    return c


def nach_bild(fig, sp, c, q, n, leer, ex, ey, my, lip):
    """Gäste: Haut, Brauen, Falten und Lippen aus dem Bild ihres Gesichts (vorbild.py), Schminke darüber.
    Leer sind es dieselben Züge, nur ausgelaufen: kein Blut in der Haut, tiefe Höhlen, rohe Lidränder, aufgesprungene Lippen, aus Augen und Mund ist etwas Dunkles getrocknet."""
    haut = np.array(sp['haut'], float); farbe, w, _ = vorbild.haut_nach(sp['bild'], q, n, vorbild.am_kopf(fig.P), ey); li = smooth(.25, .75, lip); x, y = q[:, 0], q[:, 1]; ax = np.abs(x); vorn = smooth(0, .5, n[:, 2]); G = lambda cx, cy, sx, sy: np.exp(-((ax - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
    # Was im Bild zwischen den Lidern liegt, ist Auge. Auf der Figur ist dort das eingefaltete Lid, das man erst beim Blinzeln sieht: Es bekommt Haut
    decke = np.zeros(len(q))
    for s_, L in ((1, 'R'), (-1, 'L')):
        if L not in getattr(fig, 'lid', {}): continue
        lx, yo, yu = fig.lid[L]; o = np.argsort(lx); lx, yo, yu = lx[o], yo[o], yu[o]; o_, u_ = np.interp(x, lx, yo), np.interp(x, lx, yu); quer = smooth(lx[0] - .003, lx[0], x) * smooth(lx[-1] + .003, lx[-1], x) * (q[:, 2] > fig.eye[0][2])
        decke = np.maximum(decke, quer * smooth(u_ - .0012, u_ - .0002, y) * np.maximum(smooth(o_ + .0010, o_ + .0002, y), smooth(o_ + .0085, o_ + .0070, y) * smooth(.60, .35, n[:, 2])))
    c = mix(c, haut * (.92, .80, .75), decke); w = w * (1 - decke); farbe = np.clip(farbe, .04, 1.7); hell = farbe.mean(1, keepdims=True)
    if not leer:
        b = haut * farbe
        if 'lidschatten' in sp: b = mix(b, np.array(sp['lidschatten'], float) * hell, .42 * G(ex * 1.02, ey + .0125, .017, .0065) * smooth(ey + .003, ey + .008, y))
        if 'rouge' in sp: b = mix(b, np.array(sp['rouge'], float) * hell, .22 * G(ex * 1.55, ey - .032, .022, .014))
        if 'lippen' in sp: b = mix(b, np.array(sp['lippen'], float) * hell ** .8 * 1.25, .62 * li)
        return c + (b - c) * w[:, None], decke
    grau = mix(haut[None], haut.mean() * np.array((1.02, 1.0, .93)), np.array([.55]))[0]; c = c * (grau / haut); b = grau * np.clip(hell ** 1.45, .05, 1.25) * (farbe / hell) ** .35; b = c + (b - c) * w[:, None]
    ader = smooth(.055, .0, np.abs(fbm(q, 21, 9, 3))) * smooth(-.15, .3, fbm(q, 8, 12)); b = mix(b, haut * (.60, .64, .74), .28 * ader * vorn * (1 - G(0, my, .03, .03)))
    b = b * (1 - np.array((.62, .70, .72)) * np.exp(-(((ax - ex) / .0225) ** 2 + ((y - ey + .003) / .0155) ** 2) ** 1.3)[:, None] * vorn[:, None])   # Augenhöhlen
    b = mix(b, haut * (.62, .56, .54), .55 * G(ex * 1.40, ey - .056, .011, .024) * vorn)   # eingefallene Wangen
    for s_, L in ((1, 'R'), (-1, 'L')):
        if L not in getattr(fig, 'lid', {}): continue
        lx, yo, yu = fig.lid[L]; o = np.argsort(lx); u = (x - lx[o][0]) / np.ptp(lx); im = smooth(-.12, .02, u) * smooth(1.14, .98, u) * (x * s_ > 0) * vorn; b = mix(b, (104, 34, 28), .75 * im * smooth(.0030, .0008, np.abs(y - np.interp(x, lx[o], yu[o]) + .0010))); b = mix(b, (30, 14, 12), .85 * im * smooth(.0024, .0006, np.abs(y - np.interp(x, lx[o], yo[o]) - .0004)))
    ml = np.interp(x, *fig.mundlinie) if hasattr(fig, 'mundlinie') else my; riss = smooth(.35, .75, noise(np.stack([x * 520, y * 60, 0 * x], 1), 1, 7))
    b = mix(b, haut * (.60, .50, .50), .60 * li); b = mix(b, (48, 18, 15), .75 * li * riss); b = mix(b, (14, 7, 6), .92 * np.exp(-((y - ml) / .0015) ** 2) * smooth(.029, .023, ax) * vorn)
    rng = np.random.default_rng(sp.get('zufall', 1)); dunkel = (22, 13, 10); lauf = np.zeros(len(q))
    satt = .55 + .65 * noise(q * [1, .35, 1], 70, 51) + .25 * noise(q, 300, 52)   # die Spur reißt ab, wo sie abgeplatzt ist
    def spur(x0, y0, l, br, driftet, ph): t = (y0 - y) / l; k = np.clip(t, 0, 1); return np.exp(-((x - x0 - .0020 * noise(np.stack([0 * y, y * 70, 0 * y + ph], 1), 1, 53) - driftet * k) / (br * (1.25 - .75 * k))) ** 2) * smooth(0, .03, t) * smooth(1., .6, t)
    for s_ in rng.permutation([-1, 1]):   # aus den Augen ein bis zwei Spuren, jede an anderer Stelle
        for k in range(rng.integers(1, 3)): lauf = np.maximum(lauf, spur(s_ * ex + rng.uniform(-.009, .010), ey - .007, rng.uniform(.018, .085), rng.uniform(.0007, .0013), s_ * rng.uniform(0, .007), 3 * k + s_))
    for k in range(rng.integers(1, 3)): lauf = np.maximum(lauf, spur(rng.choice([-1, 1]) * rng.uniform(.010, .025), my + .002, rng.uniform(.025, .065), rng.uniform(.0011, .0019), 0, 20 + k))
    lauf = lauf * np.clip(satt + .35, .15, 1)
    b = mix(b, dunkel, .30 * smooth(.02, .35, lauf) * vorn); return mix(b, dunkel, .80 * smooth(.25, .75, lauf) * vorn), decke


def tapezieren(fig, sp, C, p, n, ao, who, ex, ey, my):
    """Der Mann aus der Tapete: dasselbe Muster wie an den Wänden (src/world/style/textures.ts, wallpaper), über Kleidung, Hände und Gesicht geklebt."""
    U = sp['tapete']; u = p[:, 0] + .75 * p[:, 2] * np.sign(p[:, 0]) * (np.abs(p[:, 0]) > .06); y = p[:, 1] + .004 * noise(p, 14, 3); u = u + .004 * noise(p, 14, 5)
    j = np.floor(y / U); fx = (u / U + .5 * (j % 2) + .5) % 1 - .5; fy = y / U - j - .5; grund, orange, braun = (np.array(f, float) for f in ((196, 178, 134), (168, 82, 30), (96, 50, 22)))
    def qd(k): r = k * .55; dx, dy = np.abs(fx) - k + r, np.abs(fy) - k + r; return np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - r
    c = np.tile(grund, (len(p), 1))
    for k, f in ((.42, orange), (.30, grund), (.20, braun), (.09, grund * .92)): d = qd(k); c = mix(c, f, smooth(.012, -.012, d)); c = mix(c, (52, 26, 12), .4 * smooth(.022, .004, np.abs(d)))
    c *= (1 + .05 * np.sin(y * 900) + .06 * fbm(p, 30, 2))[:, None]
    # Was darunter ein Gesicht und Kleider waren, drückt sich nur als Schatten durch
    hell = C.mean(1) / np.maximum(1, np.median(C.mean(1))); kopf = who('kopf', 'auge', 'helper'); c *= np.where(kopf, 1, np.clip(.55 + .45 * hell, .55, 1.12))[:, None]
    # Nähte der Bahnen, Kleisterflecken, Risse, unter denen es schwarz ist
    bahn = np.abs((u / .17 + .27) % 1 - .5) * .17; c = mix(c, (50, 34, 22), .8 * smooth(.0024, .0006, bahn)); c = mix(c, (232, 222, 196), .5 * smooth(.0060, .0030, bahn) * smooth(.0024, .0034, bahn))
    c = mix(c, (112, 84, 50), .5 * smooth(.1, .5, fbm(p, 7, 21))); f = fbm(p, 11, 33); ri = np.abs(f - .30) ; loch = smooth(.40, .43, f + .06 * noise(p, 90, 6)); c = mix(c, (226, 216, 190), .9 * smooth(.36, .385, f + .06 * noise(p, 90, 6))); c = mix(c, (20, 14, 11), loch)
    x = np.abs(p[:, 0]); vorn = kopf & (p[:, 2] > fig.cz + .02); zack = .10 * noise(p, 210, 9) + .06 * noise(p, 480, 10)
    for d in (np.hypot((x - ex) / .0185, (p[:, 1] - ey) / .0115) + zack, np.hypot(p[:, 0] / .036, (p[:, 1] - my) / .0085) + zack): c = mix(c, (228, 218, 192), vorn * smooth(1.35, 1.22, d)); c = mix(c, (12, 8, 7), vorn * smooth(1.10, 1.02, d))
    au = who('auge'); c = np.where(au[:, None], C * .9, c); in_ = who('rachen', 'helper', 'stulpe'); c = np.where(in_[:, None], C, c)
    return c * (.45 + .55 * ao)[:, None] * .74


def oberflaeche(fig, P, T, N, sp):
    global H
    H = 1536 if 'tracht' in sp and sp['kleid'] == 'rock' else 1280
    leer = sp.get('leer', False)
    uv = np.concatenate([p['uv'] for p in fig.parts])
    part = np.concatenate([np.full(len(p['T']), i) for i, p in enumerate(fig.parts)]); names = [p['name'] for p in fig.parts]
    # Von innen nach außen, damit Lidinnenseiten und Nasenlöcher nicht auf der Wange landen
    mid = P[T].mean(1); order = np.argsort(np.hypot(mid[:, 0], mid[:, 2] - fig.cz) * (N[T].mean(1)[:, 2] > -.3))
    # Rechts und links teilen sich ein Feld, gemalt wird nur links
    order = [k for k in order if not names[part[k]].rstrip('01').endswith('R') and not names[part[k]].startswith(('haar_k', 'haar_b', 'haar_l', 'haar_w', 'haar_a'))]
    karte = np.array([x.startswith('haar_') for x in names])[part]; Tv = T[~karte]; partv = part[~karte]
    tid, bar = raster(uv, T, order)
    ys, xs = np.where(tid >= 0); t = tid[ys, xs]; b = bar[ys, xs]
    p = (P[T[t]] * b[:, :, None]).sum(1); n = (N[T[t]] * b[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    pt = part[t]
    # Verdeckung auf einem Viertel der Punkte rechnen und vergrößern
    ao = np.ones((H, S)); sel = (ys % 2 == 0) & (xs % 2 == 0); a = np.ones((H // 2, S // 2)); full = np.zeros((H // 2, S // 2))
    if 'tracht' in sp:
        # Arme bewegen sich, darum werfen sie keinen festen Schatten auf den Körper und umgekehrt
        lose = np.array([x.startswith(('arm', 'hand', 'stulpe')) for x in names]); o = np.zeros(sel.sum()); w = lose[pt[sel]]
        for g in (False, True): o[w == g] = verdeckung(P, Tv[lose[partv] == g], N, p[sel][w == g], n[sel][w == g])
        a[ys[sel] // 2, xs[sel] // 2] = o
    else: a[ys[sel] // 2, xs[sel] // 2] = verdeckung(P, Tv, N, p[sel], n[sel])
    full[ys[sel] // 2, xs[sel] // 2] = 1
    im = lambda z: np.asarray(Image.fromarray((z * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)).resize((S, H), Image.BILINEAR), float) / 255
    ao = np.clip(im(a * full) / np.maximum(im(full), 0.05), 0, 1)[ys, xs]
    C = np.zeros((len(p), 3)); C[:] = (90, 80, 70)
    who = lambda *w: np.isin(pt, [i for i, x in enumerate(names) if x.startswith(w)])
    ex, ey, ez = abs(fig.eye[0][0]), fig.eye[0][1], fig.eye[0][2]
    dreck = np.clip(fbm(p + sp.get('zufall', 0) * 3.7, 6, 3) * 0.9 + 0.25, 0, 1)

    # ------------------------------------------------ Haut
    def haut(m, k=1.0):
        q = p[m]; c = np.tile(np.array(sp['haut'], float), (len(q), 1))
        c *= (1 + 0.06 * fbm(q, 26, 1) + 0.03 * noise(q, 260, 2))[:, None]
        if leer:
            # Wachs mit durchscheinenden Adern und Flecken
            c = mix(c, (98, 92, 82), np.clip(fbm(q, 14, 5) * 1.1, 0, .6))
            v = np.abs(fbm(q, 17, 9, 3)); c = mix(c, (86, 88, 96), (0.55 if 'tracht' not in sp else .22) * smooth(0.05, 0.0, v) * smooth(-.2, .3, fbm(q, 7, 12)))
        return c

    m = who('hand'); C[m] = haut(m)
    if sp.get('alt'): q = p[m]; hh = np.array(sp['haut'], float); C[m] = mix(mix(C[m], hh * (.66, .50, .40), .34 * smooth(.42, .64, noise(q, 95, 17))), hh * (.74, .70, .80), .22 * smooth(.06, .0, np.abs(fbm(q, 22, 9, 3))))
    for l in ('L', 'R'):
        q = p[m]; tip = smooth(fig.J['tip' + l][1], fig.J['tip' + l][1] - 0.05, q[:, 1])
        C[m] = mix(C[m], (52, 40, 34) if leer else (206, 140, 116), tip * (0.75 if leer else 0.3) * ((q[:, 0] > 0) == (l == 'R')))
    if 'handschuh' not in sp: C[who('hand')] = haende(fig, sp, C[who('hand')], p[who('hand')], n[who('hand')], leer)
    if who('fuss').any(): m = who('fuss'); C[m] = fuesse(fig, sp, haut(m), p[m], n[m])
    m = who('kopf'); q = p[m]; c = haut(m); nn = n[m]
    k = fig.parts[names.index('kopf')]
    vor = lambda name: sum(len(x['P']) for x in fig.parts[:names.index(name)])
    off = vor('kopf')
    mh = np.concatenate([k['attr']['mhuv'], np.zeros((1, 2))]); tt = T[t[m]] - off; vt = (mh[tt] * b[m][:, :, None]).sum(1)
    d = fig.mh.d; lip = maske(d, 'lips', vt); lid = maske(d, 'eyelids', vt); ohr = maske(d, 'ears', vt)
    front = smooth(0, .5, nn[:, 2]); x, y = q[:, 0], q[:, 1]
    mouth = np.array(fig.parts[names.index('helper-upper-teeth')]['P']).mean(0); my = mouth[1] - 0.004
    G = lambda cx, cy, sx, sy: np.exp(-((np.abs(x) - cx) / sx) ** 2 - ((y - cy) / sy) ** 2) * front
    c = gesicht(fig, sp, c, q, nn, front, leer, ex, ey, my, np.array(sp['haut'], float), lip, lid, ohr)
    if 'bild' in sp: c, decke = nach_bild(fig, sp, c, q, nn, leer, ex, ey, my, lip)
    elif leer:
        c = mix(c, (44, 36, 34), .92 * G(ex, ey - .002, .019, .015)); c = mix(c, (70, 54, 48), .6 * G(ex * .95, ey - .018, .016, .013))
        c = mix(c, (74, 66, 58), .5 * G(ex * 1.45, ey - .055, .012, .026)); c = mix(c, (70, 44, 40), .75 * smooth(.3, .7, lip))
        c = mix(c, (52, 32, 28), .7 * G(0, my - .002, .034, .012))
        # Aus Augen und Mund gelaufen und getrocknet
        for dx, ln, w in ((-.004, .07, .0016), (.003, .045, .0011), (.008, .1, .0013)):
            for s in (-1, 1): c = mix(c, (24, 15, 12), .85 * np.exp(-((x - s * ex - dx + .0015 * np.sin(y * 160 + s)) / w) ** 2) * smooth(ey - .006, ey - .012, y) * smooth(ey - ln * (1 if s > 0 else .7), ey - ln * .3, y) * front)
        for dx, ln in ((-.021, .05), (-.008, .09), (.006, .04), (.019, .075)): c = mix(c, (22, 13, 11), .8 * np.exp(-((x - dx - .002 * np.sin(y * 120)) / .002) ** 2) * smooth(my + .002, my - .004, y) * smooth(my - ln, my - ln * .3, y))
        c = mix(c, (50, 42, 36), .55 * smooth(fig.J['neck'][1] + .07, fig.J['neck'][1], y))
    # Unter den Brauen ein Schatten, darüber einzelne Haare aus haar.py
    felder = karten_malen(sp); br = felder.pop('braue')
    bd, bh, bb, bl = sp.get('braue', (1., 0., 1., 1.)); bx = (np.abs(x) - ex * 1.05) / (.022 * bl); by = ey + .0215 + bh + .003 * bb * (1 - bx ** 2) - (.002 if 'tracht' not in sp else -.0012) * bx
    c = mix(c, np.array(sp.get('brauenfarbe', sp['haarfarbe'])) * .9, (0. if 'bild' in sp else .30 if 'zugewachsen' not in sp else .7) * smooth(1.10, .6, np.abs(bx)) * smooth(.0050 * bd, .0012 * bd, np.abs(y - by) * (1 + .5 * np.maximum(0, bx))) * front)
    if 'zugewachsen' not in sp and 'bild' not in sp:
        bu, bv = (bx / 1.12 + 1) / 2 * (br.shape[1] - 1), (.5 - (y - by) / (.0150 * max(.8, bd ** .5))) * (br.shape[0] - 1); im = (bu > 0) & (bu < br.shape[1] - 1) & (bv > 0) & (bv < br.shape[0] - 1); b_ = np.stack([map_coordinates(br[..., i], [bv, bu], order=1, mode='nearest') for i in range(4)], 1); c = c + (b_[:, :3] - c) * (b_[:, 3] * im * front * (.80 if not leer else .5))[:, None]
    C[m] = c
    if 'glatt' in names:
        # Zugewachsene Haut: gespannt, dünn, am Rand Gips von der Maske. Nur ein halber Mund ist übrig
        m = who('glatt'); q = p[m]; c = haut(m); x, y = q[:, 0], q[:, 1]; g = fig.parts[names.index('glatt')]; tt = T[t[m]] - vor('glatt')
        rand, halb = ((g['attr'][a][tt] * b[m]).sum(1) for a in ('rand', 'halb')); G = lambda cx, cy, sx, sy: np.exp(-((np.abs(x) - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
        c = mix(c, (76, 62, 60), .75 * G(ex, ey, .019, .012) + .35 * G(ex, ey - .012, .015, .012))
        ad = np.abs(fbm(q, 24, 19, 3)); c = mix(c, (92, 74, 84), .6 * smooth(.045, .0, ad) * smooth(1., .5, rand))
        if sp['zugewachsen'].get('mund'):
            c = mix(c, (84, 58, 54), .4 * G(0, ey - .046, .012, .004))
            r = np.hypot((x - .009) / .024, (y - my) / np.where(y > my, .0085, .0105)); c = mix(c, (128, 62, 56), .85 * smooth(1.05, .8, r) * halb)
            c = mix(c, (18, 8, 8), .95 * smooth(.0022, .0010, np.abs(y - my - .0010 * np.sin(x * 160))) * smooth(.034, .029, x) * halb)
            c = mix(c, (96, 78, 72), .5 * smooth(.0030, .0010, np.abs(y - my)) * smooth(-.030, -.020, x) * (1 - halb))
            gips = smooth(.80, .93, rand + .10 * fbm(q, 40, 27)) * smooth(-.1, .25, fbm(q, 60, 28)); c = mix(c, (206, 200, 184), .85 * gips)
            c = mix(c, (40, 28, 26), .75 * smooth(.02, .0, np.abs(rand - .97 + .02 * fbm(q, 90, 29))))
        C[m] = c

    if 'tuer' in names:
        # Der Pförtner: Das Gesicht ist ein Türblatt aus Haut, Rahmen und Füllungen drücken sich durch, um das Schlüsselloch ist es abgegriffen
        for nam in ('tuer', 'innen'):
            m = who(nam); g = fig.parts[names.index(nam)]; tt = T[t[m]] - vor(nam); u, v, l = ((g['attr'][a][tt] * b[m]).sum(1) for a in ('tu', 'tv', 'tl')); q = p[m]; F = (52, 34, 30)
            if nam == 'innen': C[m] = mix(np.tile(np.array((92, 46, 44), float), (len(q), 1)) * (1 + .3 * fbm(q, 60, 3))[:, None], (30, 12, 12), smooth(.6, 1, np.maximum(np.abs(u), np.abs(v)))); continue
            c = haut(m); ln = lambda d, w: smooth(w, w * .35, np.abs(d)); fu = np.maximum(np.maximum(np.abs(u) / .82, (np.abs(v) + .12 * u * u) / .84), 1 + (.33 - np.abs(v + .02)) * 1.2)
            c = mix(c, F, .85 * ln(fu - 1, .055)); c = mix(c, (214, 200, 178), .5 * ln(fu - 1.10, .05)); c = mix(c, F, .55 * smooth(.99, .90, fu) * smooth(.80, .95, fu))
            c = mix(c, F, .8 * smooth(.90, 1., np.maximum(np.abs(u), np.where(v > .35, np.hypot(u, (v - .35) / .65), np.abs(v))))); c = mix(c, (96, 60, 50), .75 * smooth(4.2, 1.2, l)); ad = np.abs(fbm(q, 24, 19, 3)); c = mix(c, (92, 70, 84), .5 * smooth(.045, .0, ad))
            C[m] = c
        m = who('glatt'); q = p[m]; C[m] = mix(C[m], (54, 34, 30), .85 * smooth(.012, .0, np.abs(np.hypot(q[:, 0], 0) - np.sin(sp['tuer']['breite']) * np.hypot(q[:, 0], q[:, 2] - fig.cz))) * (q[:, 1] < ey + sp['tuer']['oben']) * (q[:, 1] > ey + sp['tuer']['unten']))

    # ------------------------------------------------ Augen und Mund
    for s, L in ((1, 'R'), (-1, 'L')):
        m = who('auge' + L); q = p[m]; e = fig.eye[0 if s > 0 else 1]; r = np.hypot(q[:, 0] - e[0], q[:, 1] - e[1]) / sp.get('irisgross', 1.); fr = q[:, 2] > e[2]
        c = np.tile(np.array((222, 210, 198) if not leer else (205, 200, 186), float), (len(q), 1)); dx, dy = q[:, 0] - e[0], q[:, 1] - e[1]; w = np.arctan2(dy, dx)
        if leer:
            c = mix(c, (128, 60, 50), .6 * smooth(.006, .012, r) * smooth(-.1, .3, noise(q, 420, 8)))
            trueb = (150, 150, 140) if 'bild' not in sp else .42 * np.array(sp['iris'], float) + (104, 104, 98)   # die eigene Augenfarbe, wie beschlagen
            c = mix(c, trueb, smooth(.0062, .0052, r) * fr); c = mix(c, (40, 34, 30), .7 * ('bild' in sp) * smooth(.0011, .0003, np.abs(r - .0058)) * fr); c = mix(c, (8, 7, 6), smooth(.0019, .0013, r) * fr)
        else:
            ir = np.array(sp.get('iris', (74, 52, 34)), float); c = mix(c, (196, 120, 104), .5 * smooth(.0085, .0125, np.abs(dx)) + .30 * smooth(.35, .6, fbm(np.stack([w * 2.2, r * 30, 0 * r], 1), 2, 8)) * smooth(.007, .011, r)); c = mix(c, (190, 104, 92), .8 * smooth(.0118, .0135, -s * dx))
            i_ = ir[None] * (1.18 - .55 * smooth(.0040, .0061, r) + .30 * np.sin(w * 23 + 4 * noise(q, 900, 5)) * smooth(.0024, .004, r))[:, None]; i_ = i_ * (1 + .35 * smooth(0, -.004, dy))[:, None]; i_ = mix(i_, ir * (1.3, 1.0, .7), .45 * np.exp(-((r - .0032) / .0008) ** 2))
            c = c + (i_ - c) * (smooth(.0063, .0056, r) * fr)[:, None]; c = mix(c, (12, 9, 9), smooth(.0027, .0021, r) * fr)
            if sp.get('starr'):
                # Starrer Blick: helle Iris mit dunklem Ring und enger Pupille
                i_ = ir * (1.05 - .30 * smooth(.0016, .0050, r) + .22 * np.sin(w * 31 + 5 * noise(q, 900, 5)) * smooth(.0018, .003, r))[:, None]; i_ = i_ * (1 + .25 * smooth(.001, -.004, dy))[:, None]; i_ = mix(i_, ir * .16, .92 * smooth(.0044, .0055, r)); i_ = mix(i_, (7, 6, 6), smooth(.0021, .0016, r)); c = c + (i_ - c) * (smooth(.0064, .0057, r) * fr)[:, None]
            # Schatten des Oberlids, sonst starrt das Auge
            c *= (1 - (.30 if sp.get('starr') else .55) * smooth(.0005, .0068, dy))[:, None]
        c = mix(c, (250, 246, 232), smooth(.0011, .0006, np.hypot(dx + (.0014 if sp.get('starr') else .0018), dy - (.0016 if sp.get('starr') else .0021))) * fr * (.75 if not leer else .4)); C[m] = c
    m = who('rachen', 'stulpe'); C[m] = sp.get('rachen', (16, 7, 6))
    m = who('helper-'); q = p[m]; z = np.abs(np.sin(q[:, 0] * 420)); c = np.tile(np.array((222, 210, 180) if not leer else (142, 122, 84), float), (len(q), 1)); C[m] = mix(c, (60, 34, 24), .8 * smooth(.25, .0, z))

    # ------------------------------------------------ Stoff
    def stoff(m, col, streifen=0):
        q = p[m]; g = (n[m]); c = np.tile(np.array(col, float), (len(q), 1)); web = noise(q, 420, 3) * .06 + fbm(q, 9, 7) * .07
        # gemalte Falten: das Taschenlicht macht echtes Relief flach
        f = fbm(q * np.array([1, .35, 1]) + .06 * noise(q, 5, 21)[:, None], 13, 11, 3); web = web + .3 *( -.55 * smooth(.05, -.45, f) + .4 * smooth(.05, .5, f))
        c *= (1 + web)[:, None]
        if streifen: c *= (1 - streifen * smooth(.8, .97, np.cos(q[:, 0] * 420)))[:, None]
        return c
    rock = sp['kleid'] == 'rock'
    alt_ = 'tracht' not in sp
    m = who('rumpf', 'arm', 'saum'); c = stoff(m, sp['stoff'], 0 if rock else .12); q = p[m]; x, y, z = q.T; fr = n[m][:, 2] > -.1; fr = fr & (z > 0) & (np.abs(x) < .16) & ~np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')])
    ny = fig.J['neck'][1]; ln = lambda d, w: smooth(w, w * .4, np.abs(d))
    if rock:
        # Kragen, Knopfleiste, Gürtel, Schleife
        kr = fr & (y > ny - .075) & (np.abs(x) < .03 + (y - ny + .075) * .75) & (np.abs(x) > (y - ny + .062) * -1.0 + .0); c = mix(c, sp['hemd'], kr * 1.0)
        rk = smooth(.0, .008, y - (ny - .078)) * ln(np.abs(x) - (.03 + (y - ny + .075) * .75), .005) * fr; c = mix(c, (24, 40, 42), rk * .8)
        c = mix(c, (20, 40, 42), .8 * ln(x - .012, .0025) * fr * (y < ny - .06) * (y > fig.saumlage[1]))
        for i in range(7): r = np.hypot(x, y - (ny - .11 - i * .062)); c = mix(c, (20, 30, 30), smooth(.0085, .006, r) * fr); c = mix(c, sp['hemd'], smooth(.0065, .005, r) * fr)
        gy = fig.J['spine'][1] + .01; c = mix(c, (92, 52, 28), smooth(.021, .019, np.abs(y - gy)) * ~np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]))
        c = mix(c, (196, 160, 80), fr * (np.abs(np.maximum(np.abs(x) / .024, np.abs(y - gy) / .018) - 1) < .16) * 1.)
        for sx in (-1, 1): r = np.hypot((x - sx * .017) / .02, (y - ny + .064 + .35 * (np.abs(x) - .017)) / .011); c = mix(c, sp['schlips'], smooth(1.05, .9, r) * fr)
        for sx in (-1, 1): c = mix(c, sp['schlips'], fr * smooth(.009, .007, np.abs(x - sx * (.006 + (ny - .064 - y) * .22))) * (y < ny - .064) * (y > ny - .15))
        c = mix(c, sp['hemd'], .9 * smooth(fig.J['handL'][1] + .043, fig.J['handL'][1] + .04, y) * np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]))
    else:
        tief = ny - .27; hoch = ny - .005; w = np.clip((y - tief) / (hoch - tief), 0, 1.3) * .058
        v = fr & (y > tief) & (np.abs(x) < w); c = mix(c, np.array(sp['hemd']) * (1 + .04 * noise(q, 60, 3))[:, None], v * 1.)
        tw = .012 + np.clip((ny - .03 - y) / .24, 0, 1) * .022; c = mix(c, np.array(sp['schlips']) * (1 + .3 * (np.sin((x + y) * 330) > .55))[:, None], v & (np.abs(x) < tw) & (y < ny - .02)); c = mix(c, np.array(sp['schlips']) * .75, v & (np.hypot(x / .017, (y - ny + .022) / .014) < 1))
        c = mix(c, np.array(sp['hemd']) * .55, v * ln(np.abs(x) - tw, .004) * .8)
        if sp.get('strick'):
            # Strickjacke: Rippen, breite Blende mit Knöpfen, statt Revers und Taschenklappen
            am = np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]); rp = np.where(am, np.arctan2(z, np.abs(x) - .2) * .05, np.arctan2(x, z + .02) * .14)
            hemd = v & (y > tief); c = mix(c, np.array(sp['stoff']) * .45, .75 * smooth(.1, .8, np.cos(rp * 1150)) * ~hemd); c = mix(c, np.array(sp['stoff']) * 1.4, .4 * smooth(.55, 1, -np.cos(rp * 1150)) * ~hemd)
            bl = fr & (np.abs(np.abs(x) - np.where(y > tief, w + .009, 0)) < .011); c = mix(c, np.array(sp['stoff']) * 1.25 * (1 + .25 * np.sin(y * 900))[:, None], bl * .9)
            c = mix(c, np.array(sp['stoff']) * .25, .9 * fr * (y > tief) * ln(np.abs(x) - w - .021, .003))
            for i in range(6): r = np.hypot(x, y - (tief - .03 - i * .062)); c = mix(c, (18, 14, 12), smooth(.0095, .008, r) * fr); c = mix(c, (92, 70, 48), smooth(.0075, .006, r) * fr)
            # Staub und Mottenlöcher
            c = mix(c, (96, 86, 74), .22 * smooth(.0, .5, fbm(q, 7, 41)) + .25 * smooth(.5, 1, n[m][:, 1])); c = mix(c, (12, 9, 8), smooth(.66, .7, noise(q, 62, 44)) * ~hemd * .9)
        else:
            lw = w + .012 + .042 * smooth(tief, ny - .1, y) * smooth(ny + .02, ny - .085, y); rev = fr & (y > tief) & (np.abs(x) >= w) & (np.abs(x) < lw)
            c = mix(c, np.array(sp['stoff']) * 1.13, rev * .8); c = mix(c, np.array(sp['stoff']) * .3, .9 * fr * (y > tief) * (ln(np.abs(x) - lw, .0035) + ln(np.abs(x) - w, .0035)))
            c = mix(c, np.array(sp['stoff']) * .3, .9 * fr * ln(x + .006 + (tief - y) * .06, .003) * (y < tief)); c = mix(c, np.array(sp['stoff']) * .3, .8 * fr * ln(y - (ny - .115) - (np.abs(x) - .06) * .5, .0025) * (np.abs(x) > w + .015) * (np.abs(x) < lw))
            for i in range(2): r = np.hypot(x - .004, y - tief + .02 + i * .095); c = mix(c, (30, 18, 12), smooth(.0115, .008, r) * fr); c = mix(c, (120, 86, 50), smooth(.008, .006, r) * fr)
            for sx in (-1, 1): c = mix(c, np.array(sp['stoff']) * .35, .9 * (z > 0) * ln(y - (fig.saumlage[0] - .01) - .02 * (np.abs(x) - .1), .004) * (np.abs(np.abs(x) - .115) < .05)); c = mix(c, sp['hemd'], .9 * fr * (np.abs(x - .098) < .026) * (np.abs(y - (ny - .165) - .012 * np.sin(x * 120)) < .009))
        c = mix(c, np.array(sp['hemd']), 1. * smooth(fig.J['handL'][1] + .026, fig.J['handL'][1] + .023, y) * np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]))
    if 'rock' in sp:
        # Strickjacke offen über der Bluse, dazu ein karierter Rock
        am = np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]); sa = np.isin(pt[m], [names.index('saum')]); a = np.arctan2(x, z); gy = fig.J['spine'][1] - .05
        c = mix(stoff(m, sp['stoff']), np.array(sp['stoff']) * .55, .6 * smooth(.1, .8, np.cos(np.where(am, np.arctan2(z, np.abs(x) - .2) * .05, a * .14) * 1100)))
        auf = .030 + .030 * smooth(ny - .02, ny - .30, y) + .008 * np.sin(y * 22); off_ = fr & (np.abs(x) < auf); c = mix(c, np.array(sp['hemd']) * (1 + .05 * noise(q, 40, 3))[:, None], off_ * 1.)
        c = mix(c, np.array(sp['hemd']) * .5, off_ * .7 * ln(x, .0022)); c = mix(c, np.array(sp['hemd']) * .4, off_ * smooth(.0055, .004, np.hypot(x - .006, (y - ny + .06) % .05 - .025)))
        c = mix(c, np.array(sp['stoff']) * 1.3, .8 * fr * (np.abs(np.abs(x) - auf - .009) < .009)); c = mix(c, np.array(sp['stoff']) * .25, .9 * fr * ln(np.abs(x) - auf, .003))
        for sx in (-1, 1): c = mix(c, np.array(sp['hemd']) * 1.03, fr * (y > ny - .055) * (np.abs(x - sx * .030) < .024 * smooth(ny - .062, ny - .02, y))); c = mix(c, np.array(sp['hemd']) * .4, .7 * fr * ln(np.abs(x) - .008 - (ny - y) * .5, .002) * (y > ny - .055))
        r = np.hypot(x, (y - ny + .012) / 1.25); c = mix(c, (150, 116, 58), smooth(.0125, .011, r) * fr); c = mix(c, (52, 74, 82), smooth(.0085, .007, r) * fr)
        kr = np.array(sp['rock'], float); u = a * .17; muster = (.75 + .5 * (np.sin(u * 105) > .55) * 1.)[:, None] * (.8 + .4 * (np.sin(y * 105) > .55))[:, None]; rc = kr * muster * (1 + .10 * noise(q, 330, 5))[:, None]; rc = mix(rc, (176, 120, 58), .55 * np.maximum(np.sin(u * 105 + 1.2) > .985, np.sin(y * 105 + 1.2) > .985))
        c = np.where((sa & (y < fig.saumlage[0] - .11))[:, None], rc * (1 - .35 * smooth(.2, .9, np.sin(a * 11 + 1.3 * np.sin(2 * a))))[:, None], c); c = mix(c, np.array(sp['stoff']) * .3, .9 * sa * ln(y - fig.saumlage[0] + .11, .006))
        c = mix(c, sp['hemd'], .9 * am * smooth(fig.J['handL'][1] + .032, fig.J['handL'][1] + .029, y))
    C[m] = c
    if not alt_: stoffe.malen(fig, sp, C, p, n, pt, T, t, b, names, who, fbm, noise)
    m = who('bein') if alt_ else pt < 0; C[m] = stoff(m, sp['hose'], 0) if not rock else haut(m) * .0 + np.array(sp['hose'], float) * (1 + .05 * noise(p[m], 300, 2))[:, None]
    if not rock: q = p[m]; C[m] = mix(C[m], np.array(sp['hose']) * 1.35, .5 * ln(np.abs(q[:, 0]) - fig.J['kneeR'][0], .004) * (n[m][:, 2] > .3))
    m = who('schuh') if alt_ else pt < 0; C[m] = np.array(sp['schuh'], float) * (1 + .15 * fbm(p[m], 30, 4))[:, None]; C[m] = mix(C[m], (16, 11, 8), smooth(.02, .014, p[m][:, 1]))

    # ------------------------------------------------ Haar
    m = who('haar', 'str', 'bart'); q = p[m] if m.any() else np.zeros((0, 3)); a = np.arctan2(q[:, 0], q[:, 2] - fig.cz); s = np.sin(a * 60 + 6 * noise(q, 12, 4)) * .5 + np.sin(a * 151 + 4 * noise(q, 20, 5)) * .5 + noise(np.stack([a * 40, q[:, 1] * 2, a * 0], 1), 3, 6)
    C[m] = np.array(sp['haarfarbe'], float) * np.clip(1 + .3 * s, .3, 2)[:, None] * np.where(who('bart')[m], 1., .8)[:, None]
    if m.any():
        # Strähnen in mehreren Tönen, Glanzband, dunkle Täler zwischen den Locken
        h = np.array(sp['haarfarbe'], float); f = noise(np.stack([a * 30, q[:, 1] * 3, a * 0], 1), 1, 14); c = mix(C[m], h * sp.get('straehne', (1.35, 1.28, 1.15)), .5 * smooth(.1, .6, f)); c = mix(c, h * .62, .45 * smooth(-.15, -.6, f)); r = np.hypot(q[:, 0], q[:, 2] - fig.cz)
        if not leer: c = mix(c, h * 1.5 + 14, .38 * np.exp(-((q[:, 1] - ey - .085 - .008 * np.sin(a * 9)) / .012) ** 2) * (.5 + .5 * f) * (0 if sp['haar'].get('locken') else 1))
        if 'bild' in sp and 'rollen' not in sp['haar'] and 'kraus_' not in sp['haar']: c = h * .80 * (1 + .22 * noise(np.stack([a * 90, q[:, 1] * 5, a * 0], 1), 1, 24) + .22 * noise(np.stack([a * 210, q[:, 1] * 9, a * 0], 1), 1, 25))[:, None]   # nur der dunkle Grund zwischen den Karten
        off = 0; tal = np.zeros(len(p))
        for i, g in enumerate(fig.parts):
            k = pt == i
            if 'tal' in g['attr'] and k.any(): tal[k] = (g['attr']['tal'][T[t[k]] - off] * b[k]).sum(1)
            off += len(g['P'])
        if sp['haar'].get('locken'): c = np.where(who('bart')[m][:, None], c, (h + 6) * ((1.12 if 'kraus_' in sp['haar'] else .78) * (1 - .62 * tal[m]) * (1 + .55 * noise(q, 260, 8) + .30 * noise(q, 130, 9)))[:, None])
        C[m] = c
    if 'bild' in sp and who('bart').any():
        m = who('bart'); farbe, w, _ = vorbild.haut_nach(sp['bild'], p[m], n[m], vorbild.am_kopf(fig.P), ey); C[m] = mix(C[m], np.array(sp['haut'], float) * np.clip(farbe, .04, 1.2), w)

    # ------------------------------------------------ Verfall
    if leer:
        y = p[:, 1]; st = who(*STOFF)
        g = C @ np.array([.3, .59, .11]); C[st] = mix(C[st], g[st][:, None] * np.array([.95, .9, .8]), np.full(st.sum(), .55)); C[st] *= .62
        C[st] = mix(C[st], (22, 17, 12), (.85 * smooth(.1, .75, dreck) + .5 * smooth(.6, .1, y))[st])
        lauf = np.clip(fbm(p * np.array([5, .5, 5]), 9, 31), 0, 1); C[st] = mix(C[st], (14, 9, 7), (.9 * smooth(.12, .4, lauf) * smooth(fig.J['neck'][1] - .4, fig.J['neck'][1], y))[st])
        m = who('hand'); C[m] = mix(C[m], (40, 32, 26), .5 * dreck[m])
    dark = np.array([.42, .34, .30]) if not leer else np.array([.2, .17, .15]); k = np.clip((1 - ao) * (1.25 if not leer else 1.6), 0, 1)[:, None]; k[who('auge')] *= .35
    k[who('haar')] *= .45
    k[who('glatt')] *= .3
    if hasattr(fig, 'dekollete'): k[fig.dekollete] *= .35; hm = who('kopf'); k[hm] *= (.3 + .7 * smooth(fig.J['neck'][1] + .01, fig.J['neck'][1] + .05, p[hm, 1]))[:, None]
    if 'bild' in sp: k[who('kopf')] *= 1 - .85 * decke[:, None]
    C *= 1 - k * (1 - dark)
    # Das Taschenlicht kommt von vorn und brennt helle Flächen aus, darum ist die leere Haut viel dunkler, als sie wirkt.
    bild = 'bild' in sp   # Leere Gäste bleiben heller, damit man sie wiedererkennt
    if leer: hb = who('kopf', 'hand', 'glatt', 'tuer'); C[hb] = 128 * (C[hb] / 156) ** 1.45 if bild else 136 * (C[hb] / 156) ** 1.9; C[who('auge')] *= .75; C[who(*STOFF)] *= .66; C[who('haar', 'str', 'bart')] *= .8 if bild else .4 if sum(sp['haarfarbe']) < 240 else .58
    else: C[:] = 255 * (C / 255) ** .86
    if 'handschuh' in sp: m = who('hand'); C[m] = np.array(sp['handschuh'], float) * (1 + .10 * fbm(p[m], 40, 3) - .5 * smooth(-.1, .5, fbm(p[m], 22, 8)) * smooth(fig.J['fingerL'][1], fig.J['tipL'][1] - .03, p[m][:, 1]))[:, None]
    if 'tapete' in sp: C = tapezieren(fig, sp, C, p, n, ao, who, ex, ey, my)
    # Alphakanal: unter 0,25 Loch, 0,58 Haar, darüber wie stumpf die Stelle ist (figurShader.ts). Haut liegt um 0,83
    A = np.ones(len(p)); m = who('kopf', 'hand', 'fuss', 'glatt', 'tuer'); A[m] = .838 + .005 * noise(p[m], 60, 88); fk = who('kopf') & (p[:, 2] > fig.cz)
    A[m & fk] -= (.018 * np.exp(-((np.abs(p[:, 0]) / .016) ** 2 + ((p[:, 1] - ey + .036) / .016) ** 2)) + .005 * smooth(ey + .03, ey + .055, p[:, 1]))[m & fk]
    if hasattr(fig, 'dekollete'): A[fig.dekollete] = .838
    lp = np.zeros(len(p)); lp[who('kopf')] = lip; A = np.where(lp > .5, .77 if 'lippen' in sp or leer else .785, A)
    A[who('auge')] = .66 if sp.get('starr') else .70; A[who('helper')] = .75; A[who('rachen')] = .77; A[who('schuh')] = .875; A[who('haar', 'str', 'bart')] = .58
    for i, x in enumerate(names):
        if x.startswith('x_') and fig.anstrich[x[2:]][0] in ('metall', 'horn', 'leder', 'perle', 'knopf'): A[pt == i] = {'metall': .765, 'horn': .77, 'leder': .90, 'perle': .77, 'knopf': .88}[fig.anstrich[x[2:]][0]]
    def fertig(C):
        out = np.zeros((H, S, 4)); out[:] = (60, 50, 42, 255); out[ys, xs, :3] = np.clip(C, 0, 255); out[ys, xs, 3] = A * 255
        out[340:356, 740:760, :3] = sp.get('rachen', (14, 6, 5))  # Rachen und Ärmelinneres
        for (x0, y0, w, h), k in felder.items():
            out[y0 - 4:y0 + h + 7, x0 - 6:x0 + w + 6] = (*(k[..., :3].mean((0, 1)) * (.85 if 'bild' in sp else .5)), 0)   # Rand leer, sonst zieht die Texturfilterung Striche hinein
            if k.shape[1] < 200 and h < 60: out[y0 + h:y0 + h + 5, x0 - 6:x0 + w + 6, 3] = 148
            f = k[..., :3].copy()
            f = f * (.8 if 'bild' in sp else .4 if sum(sp['haarfarbe']) < 240 else .58) if leer else 255 * (np.clip(f, 0, 255) / 255) ** .86; out[y0:y0 + h, x0:x0 + w, :3] = np.clip(f, 0, 255); out[y0:y0 + h, x0:x0 + w, 3] = np.clip(k[..., 3], 0, 1) * .58 * 255
        return Image.fromarray(out.astype('uint8'), 'RGBA')
    if 'stufen' not in sp: return fertig(C)
    D = np.concatenate([x['morph']['laecheln'] for x in fig.parts]); D = (D[T[t]] * b[:, :, None]).sum(1)
    return {st: fertig(nach_vorbild(fig, sp, C, st, who, p, n, D, ao, ex, ey, my)) for st in sp['stufen']}
