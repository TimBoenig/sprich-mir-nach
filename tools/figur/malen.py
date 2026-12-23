"""Malt die Oberfläche einer Figur: Jeder Bildpunkt kennt seine Lage am Körper, daraus entstehen Haut, Stoff, Falten und Schmutz."""
import numpy as np, trimesh
import stoffe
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


def gesicht(fig, sp, c, q, n, front, leer, ex, ey, my, haut):
    """Was ein Gesicht eigen macht: Haaransatz, Bartschatten, Sommersprossen, Muttermale, Schminke."""
    x, y = q[:, 0], q[:, 1]; hf = np.array(sp['haarfarbe'], float); G = lambda cx, cy, sx, sy: np.exp(-((np.abs(x) - cx) / sx) ** 2 - ((y - cy) / sy) ** 2) * front
    grad = np.degrees(np.arctan2(x, q[:, 2] - fig.cz)); L = np.where(y > ey - .11, np.interp(grad, *fig.haarlinie, period=360), 9); st = noise(np.stack([grad * .9, y * 30, 0 * y], 1), 1, 61) * .006
    if 'glatze' in sp['haar']: k = smooth(50, 62, np.abs(grad)) * smooth(L - .002, L + .010, y + st) * smooth(ey + sp['haar']['glatze'] + .012, ey + sp['haar']['glatze'] - .012, y + st) * .6; c = mix(c, hf * .8, k); c = mix(c, haut * 1.10, .35 * smooth(fig.top - .03, fig.top, y)); c = mix(c, haut * (.66, .54, .46), .22 * smooth(.30, .6, fbm(q, 45, 17)) * smooth(ey + .04, ey + .07, y))
    else: c = mix(c, hf * .62, .92 * smooth(L - .006, L + .003, y + st))
    if not leer:
        if 'sommersprossen' in sp: c = mix(c, haut * (.74, .56, .44), sp['sommersprossen'] * smooth(.42, .56, noise(q, 260, 71)) * smooth(ey - .075, ey - .03, y) * smooth(ey + .03, ey - .008, y) * front)
        if 'bartschatten' in sp: c = mix(c, haut * .5 + 22, sp['bartschatten'] * smooth(ey - .048, ey - .07, y) * smooth(ey - .14, ey - .11, y) * (.75 + .5 * noise(q, 520, 4)) * smooth(-.01, .03, q[:, 2] - fig.cz))
        if 'lidschatten' in sp: c = mix(c, sp['lidschatten'], .62 * G(ex * 1.02, ey + .0115, .017, .0065) * smooth(ey + .003, ey + .008, y))
        if 'rouge' in sp: c = mix(c, sp['rouge'], .42 * G(ex * 1.5, ey - .034, .018, .014))
        if 'rot' in sp: c = mix(c, (190, 84, 66), sp['rot'] * (G(0, ey - .043, .014, .013) + .8 * G(ex * 1.5, ey - .038, .022, .018)) * (.8 + .5 * np.abs(noise(q, 200, 12))))
    for mx, my_, r in sp.get('male', ()): c = mix(c, haut * (.38, .28, .24), .9 * smooth(r, r * .6, np.hypot(x - mx, y - ey - my_)) * front)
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
    order = [k for k in order if not names[part[k]].rstrip('01').endswith('R')]
    tid, bar = raster(uv, T, order)
    ys, xs = np.where(tid >= 0); t = tid[ys, xs]; b = bar[ys, xs]
    p = (P[T[t]] * b[:, :, None]).sum(1); n = (N[T[t]] * b[:, :, None]).sum(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    pt = part[t]
    # Verdeckung auf einem Viertel der Punkte rechnen und vergrößern
    ao = np.ones((H, S)); sel = (ys % 2 == 0) & (xs % 2 == 0); a = np.ones((H // 2, S // 2)); full = np.zeros((H // 2, S // 2))
    if 'tracht' in sp:
        # Arme bewegen sich, darum werfen sie keinen festen Schatten auf den Körper und umgekehrt
        lose = np.array([x.startswith(('arm', 'hand', 'stulpe')) for x in names]); o = np.zeros(sel.sum()); w = lose[pt[sel]]
        for g in (False, True): o[w == g] = verdeckung(P, T[lose[part] == g], N, p[sel][w == g], n[sel][w == g])
        a[ys[sel] // 2, xs[sel] // 2] = o
    else: a[ys[sel] // 2, xs[sel] // 2] = verdeckung(P, T, N, p[sel], n[sel])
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
    if sp.get('alt'): q = p[m]; C[m] = mix(mix(C[m], (96, 66, 46), .55 * smooth(.25, .4, fbm(q, 55, 17))), (74, 62, 74), .4 * smooth(.05, .0, np.abs(fbm(q, 22, 9, 3))))
    for l in ('L', 'R'):
        q = p[m]; tip = smooth(fig.J['tip' + l][1], fig.J['tip' + l][1] - 0.05, q[:, 1])
        C[m] = mix(C[m], (52, 40, 34) if leer else (206, 140, 116), tip * (0.75 if leer else 0.3) * ((q[:, 0] > 0) == (l == 'R')))
    if 'tracht' in sp: C[who('hand')] = haende(fig, sp, C[who('hand')], p[who('hand')], n[who('hand')], leer)
    m = who('kopf'); q = p[m]; c = haut(m); nn = n[m]
    k = fig.parts[names.index('kopf')]
    vor = lambda name: sum(len(x['P']) for x in fig.parts[:names.index(name)])
    off = vor('kopf')
    mh = np.concatenate([k['attr']['mhuv'], np.zeros((1, 2))]); tt = T[t[m]] - off; vt = (mh[tt] * b[m][:, :, None]).sum(1)
    d = fig.mh.d; lip = maske(d, 'lips', vt); lid = maske(d, 'eyelids', vt); ohr = maske(d, 'ears', vt)
    front = smooth(0, .5, nn[:, 2]); x, y = q[:, 0], q[:, 1]
    mouth = np.array(fig.parts[names.index('helper-upper-teeth')]['P']).mean(0); my = mouth[1] - 0.004
    G = lambda cx, cy, sx, sy: np.exp(-((np.abs(x) - cx) / sx) ** 2 - ((y - cy) / sy) ** 2) * front
    if sp.get('alt'):
        # Alte Haut: Furchen in Stirn, Wange und Augenwinkel, Tränensäcke, Altersflecken. Gemalt, weil das Taschenlicht echtes Relief flach macht
        w = .0022 * np.sin(x * 60 + 1) + .0015 * noise(q, 40, 31); F = (70, 48, 38)
        for h, k in ((.040, .55), (.052, .7), (.064, .6), (.077, .4)): c = mix(c, F, k * np.exp(-((y - ey - h - w + 1.2 * x ** 2) / .0013) ** 2) * smooth(.052, .035, np.abs(x)) * front)
        for sx in (.006, -.007): c = mix(c, F, .6 * np.exp(-((x - sx) / .0012) ** 2) * smooth(ey + .004, ey + .012, y) * smooth(ey + .034, ey + .024, y) * front)
        for k, (dy, dx) in enumerate(((.004, .5), (-.002, .1), (-.008, -.35))): c = mix(c, F, .55 * np.exp(-((y - ey - dy - dx * (np.abs(x) - ex * 1.5)) / .0011) ** 2) * smooth(ex + .017, ex + .022, np.abs(x)) * smooth(ex + .040, ex + .030, np.abs(x)))
        for dy, k in ((-.017, .8), (-.024, .5)): c = mix(c, F, k * np.exp(-((y - ey - dy - 26 * (np.abs(x) - ex) ** 2) / .0016) ** 2) * smooth(.019, .013, np.abs(np.abs(x) - ex)) * front)
        c = mix(c, (92, 62, 56), .55 * G(ex, ey - .011, .017, .008) + .4 * G(ex * .7, ey + .004, .010, .010))
        c = mix(c, (84, 60, 48), .55 * G(ex * 1.5, ey - .052, .011, .022))
        c = mix(c, (104, 70, 46), .5 * smooth(.28, .42, fbm(q, 60, 17)) * smooth(ey - .01, ey + .05, y))
        c = mix(c, F, (.5 if 'tracht' not in sp else .16) * smooth(.08, .0, np.abs(noise(q * np.array([1, 2.6, 1]), 60, 23))) * smooth(ey - .03, ey - .08, y))
    if not leer:
        c = mix(c, (206, 122, 98), (0.34 - .2 * sp.get('alt', False)) * G(ex * 1.45, ey - .036, .018, .016) + 0.25 * G(0, ey - .042, .012, .012) + .3 * ohr)
        c = mix(c, (150, 104, 84), 0.42 * G(ex, ey + .001, .022, .014))
        if sp['gender'] > .5: c = mix(c, (132, 112, 100), 0.34 * smooth(ey - .05, ey - .07, y) * smooth(ey - .135, ey - .11, y) * (0.8 + .3 * noise(q, 500, 4)) * smooth(.02, .06, q[:, 2] - fig.cz))
        lc = sp.get('lippen', (164, 104, 88)); c = mix(c, lc, .85 * smooth(.3, .7, lip))
        if 'lippen' in sp: c = mix(c, (72, 104, 104), .4 * lid * smooth(ey + .002, ey + .008, y))
        c = mix(c, (110, 60, 48), .5 * G(0, ey - .046, .013, .0035))
    else:
        c = mix(c, (44, 36, 34), .92 * G(ex, ey - .002, .019, .015)); c = mix(c, (70, 54, 48), .6 * G(ex * .95, ey - .018, .016, .013))
        c = mix(c, (74, 66, 58), .5 * G(ex * 1.45, ey - .055, .012, .026)); c = mix(c, (70, 44, 40), .75 * smooth(.3, .7, lip))
        c = mix(c, (52, 32, 28), .7 * G(0, my, .034, .012))
        # Aus Augen und Mund gelaufen und getrocknet
        for dx, ln, w in ((-.004, .07, .0016), (.003, .045, .0011), (.008, .1, .0013)):
            for s in (-1, 1): c = mix(c, (24, 15, 12), .85 * np.exp(-((x - s * ex - dx + .0015 * np.sin(y * 160 + s)) / w) ** 2) * smooth(ey - .006, ey - .012, y) * smooth(ey - ln * (1 if s > 0 else .7), ey - ln * .3, y) * front)
        for dx, ln in ((-.021, .05), (-.008, .09), (.006, .04), (.019, .075)): c = mix(c, (22, 13, 11), .8 * np.exp(-((x - dx - .002 * np.sin(y * 120)) / .002) ** 2) * smooth(my + .002, my - .004, y) * smooth(my - ln, my - ln * .3, y))
        c = mix(c, (50, 42, 36), .55 * smooth(fig.J['neck'][1] + .07, fig.J['neck'][1], y))
    # Lidrand und Brauen
    c = mix(c, (30, 20, 16), .75 * np.exp(-((np.hypot((np.abs(x) - ex) / 1.0, (y - ey) * 1.9) - .0165) / .0022) ** 2) * front * smooth(ey - .004, ey + .004, y))
    bd, bh, bb, bl = sp.get('braue', (1., 0., 1., 1.)); bx = (np.abs(x) - ex * 1.05) / (.022 * bl); by = ey + .0215 + bh + .003 * bb * (1 - bx ** 2) - (.002 if 'tracht' not in sp else -.0012) * bx; hair = .5 + .5 * np.sin((np.abs(x) * 1.6 + y) * 2600 + 5 * noise(q, 300, 6)) if 'tracht' not in sp else np.clip(.55 + .9 * noise(np.stack([(np.abs(x) - 1.1 * (y - by) * np.sign(bx + .75)) * 1500, (y - by) * 160, 0 * x], 1), 1, 6), 0, 1)
    c = mix(c, np.array(sp.get('brauenfarbe', sp['haarfarbe'])) * .8, (.8 if not leer else .35) * smooth(1.15, .75, np.abs(bx)) * smooth(.0052 * bd, .0020 * bd, np.abs(y - by) * (1 + .5 * np.maximum(0, bx))) * (.55 + .45 * hair) * front)
    # Haaransatz
    if 'tracht' in sp: c = gesicht(fig, sp, c, q, nn, front, leer, ex, ey, my, np.array(sp['haut'], float))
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
        m = who('auge' + L); q = p[m]; e = fig.eye[0 if s > 0 else 1]; r = np.hypot(q[:, 0] - e[0], q[:, 1] - e[1]); fr = q[:, 2] > e[2]
        c = np.tile(np.array((226, 214, 200) if not leer else (205, 200, 186), float), (len(q), 1))
        if leer:
            c = mix(c, (128, 60, 50), .6 * smooth(.006, .012, r) * smooth(-.1, .3, noise(q, 420, 8)))
            c = mix(c, (150, 150, 140), smooth(.0062, .0052, r) * fr); c = mix(c, (8, 7, 6), smooth(.0019, .0013, r) * fr)
        else:
            c = mix(c, np.array(sp.get('iris', (74, 52, 34)), float) * (1 + .35 * np.sin(np.arctan2(q[:, 1] - e[1], q[:, 0] - e[0]) * 17 + 3 * noise(q, 900, 5)))[:, None], smooth(.0062, .0056, r) * fr); c = mix(c, (30, 22, 18), smooth(.0045, .0062, r) * smooth(.0066, .0058, r) * fr); c = mix(c, (10, 8, 8), smooth(.0029, .0024, r) * fr)
        c = mix(c, (250, 246, 232), smooth(.0015, .0009, np.hypot(q[:, 0] - e[0] + .0022, q[:, 1] - e[1] - .0026)) * fr * (.95 if not leer else .5)); C[m] = c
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
    if sp['kleid'] == 'kapuze':
        # Pullover: Bündchen, Bauchtasche, Kordeln
        am = np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]); d = np.array(sp['stoff']) * .42; hy = fig.J['handL'][1]; ty = fig.J['spine'][1] - .02
        c = mix(c, d, .7 * am * ln(y - hy - .062, .003)); c = mix(c, d, .35 * am * smooth(hy + .062, hy + .060, y) * (np.sin(np.arctan2(z, np.abs(x) - .2) * 40) > .2))
        ts = np.abs(x) - (.075 + .055 * smooth(ty + .02, ty - .07, y)); c = mix(c, d, .85 * fr * (ln(ts, .0035) * (np.abs(y - ty + .045) < .075) + ln(y - ty - .03, .0035) * (ts < 0)))
        for sx, le in ((-1, .20), (1, .16)): kx = np.abs(x - sx * (.038 + .006 * np.sin(y * 30))); c = mix(c, d * .8, .6 * fr * smooth(.0075, .004, kx - .002) * (y < ny - .02) * (y > ny - le - .004)); c = mix(c, (206, 200, 186), fr * smooth(.0045, .003, kx) * (y < ny - .02) * (y > ny - le))
        c = mix(c, d, .6 * ~am * (y < fig.saumlage[1] + .06) * (np.sin(np.arctan2(x, z) * 70) > .1)); c = mix(c, d, .8 * ~am * ln(y - fig.saumlage[1] - .06, .003))
    elif rock:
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
        if sp['kleid'] != 'kapuze': c = mix(c, np.array(sp['hemd']), 1. * smooth(fig.J['handL'][1] + .026, fig.J['handL'][1] + .023, y) * np.isin(pt[m], [i for i, s in enumerate(names) if s.startswith('arm')]))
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
    C[m] = np.array(sp['haarfarbe'], float) * np.clip(1 + .3 * s, .3, 2)[:, None]
    if 'tracht' in sp and m.any():
        # Strähnen in mehreren Tönen, Glanzband, dunkle Täler zwischen den Locken
        h = np.array(sp['haarfarbe'], float); f = noise(np.stack([a * 30, q[:, 1] * 3, a * 0], 1), 1, 14); c = mix(C[m], h * sp.get('straehne', (1.35, 1.28, 1.15)), .5 * smooth(.1, .6, f)); c = mix(c, h * .62, .45 * smooth(-.15, -.6, f)); r = np.hypot(q[:, 0], q[:, 2] - fig.cz)
        if not leer: c = mix(c, h * 1.5 + 14, .38 * np.exp(-((q[:, 1] - ey - .085 - .008 * np.sin(a * 9)) / .012) ** 2) * (.5 + .5 * f) * (0 if sp['haar'].get('locken') else 1))
        off = 0; tal = np.zeros(len(p))
        for i, g in enumerate(fig.parts):
            k = pt == i
            if 'tal' in g['attr'] and k.any(): tal[k] = (g['attr']['tal'][T[t[k]] - off] * b[k]).sum(1)
            off += len(g['P'])
        if sp['haar'].get('locken'): c = np.where(who('bart')[m][:, None], c, (h + 9) * (1.45 - 1.15 * tal[m] + .16 * noise(q, 420, 8) + .10 * noise(q, 150, 9))[:, None])
        C[m] = c

    if sp['kleid'] == 'kapuze':
        m = who('kapuze'); C[m] = stoff(m, sp['stoff'])

    # ------------------------------------------------ Verfall
    if leer:
        y = p[:, 1]; st = who(*STOFF)
        g = C @ np.array([.3, .59, .11]); C[st] = mix(C[st], g[st][:, None] * np.array([.95, .9, .8]), np.full(st.sum(), .55)); C[st] *= .62
        C[st] = mix(C[st], (22, 17, 12), (.85 * smooth(.1, .75, dreck) + .5 * smooth(.6, .1, y))[st])
        lauf = np.clip(fbm(p * np.array([5, .5, 5]), 9, 31), 0, 1); C[st] = mix(C[st], (14, 9, 7), (.9 * smooth(.12, .4, lauf) * smooth(fig.J['neck'][1] - .4, fig.J['neck'][1], y))[st])
        m = who('hand'); C[m] = mix(C[m], (40, 32, 26), .5 * dreck[m])
    dark = np.array([.42, .34, .30]) if not leer else np.array([.2, .17, .15]); k = np.clip((1 - ao) * (1.25 if not leer else 1.6), 0, 1)[:, None]; k[who('auge')] *= .35
    if 'tracht' in sp: k[who('haar')] *= .45
    k[who('glatt')] *= .3
    C *= 1 - k * (1 - dark)
    # Das Taschenlicht kommt von vorn und brennt helle Flächen aus, darum ist die leere Haut viel dunkler, als sie wirkt.
    if leer: C[who('kopf', 'hand', 'glatt', 'tuer')] = 136 * (C[who('kopf', 'hand', 'glatt', 'tuer')] / 156) ** 1.9; C[who('auge')] *= .75; C[who(*STOFF)] *= .66; C[who('haar', 'str', 'bart') if 'tracht' in sp else who('haar', 'str')] *= .4 if 'tracht' not in sp or sum(sp['haarfarbe']) < 240 else .58
    else: C[:] = 255 * (C / 255) ** .86
    if 'handschuh' in sp: m = who('hand'); C[m] = np.array(sp['handschuh'], float) * (1 + .10 * fbm(p[m], 40, 3) - .5 * smooth(-.1, .5, fbm(p[m], 22, 8)) * smooth(fig.J['fingerL'][1], fig.J['tipL'][1] - .03, p[m][:, 1]))[:, None]
    if 'tapete' in sp: C = tapezieren(fig, sp, C, p, n, ao, who, ex, ey, my)
    def fertig(C):
        out = np.zeros((H, S, 3)); out[:] = (60, 50, 42); out[ys, xs] = np.clip(C, 0, 255)
        out[340:356, 740:760] = sp.get('rachen', (14, 6, 5))  # Rachen und Ärmelinneres
        return Image.fromarray(out.astype('uint8'))
    if 'band' not in sp: return fertig(C)
    # Die Kopie: Was der Spieler noch nicht gegeben hat, ist aus Tonband gewickelt. Je Stufe ein Bild
    haut_ = who('kopf', 'hand', 'auge', 'rachen', 'helper'); kopf_ = who('kopf', 'auge', 'rachen', 'helper'); w = np.arctan2(p[:, 0], p[:, 2] - fig.cz)
    arm_ = who('arm', 'hand'); lage = p[:, 1] + np.where(arm_, .10 * np.sin(np.arctan2(p[:, 2], np.abs(p[:, 0]) - .2)), .022 * np.sin(w + 1)) + .010 * fbm(p, 7, 51)
    zwei = np.where(fbm(p, 5, 52) > .05, 1., -1.); lage = lage + zwei * p[:, 0] * .35
    i = np.floor(lage / .0085); f = lage / .0085 - i; h = np.modf(np.abs(np.sin(i * 127.1 + zwei * 9)) * 43758.5)[0]
    # Meist weißes Vorspannband, dazwischen braunes: Die Kopie bleibt „blass wie Papier“, wie Juna sagt
    B_ = np.where((np.modf(h * 7.3)[0] < .68)[:, None], (138, 133, 121), (66, 46, 35)) * (.6 + .5 * h)[:, None]; B_ = mix(B_, (176, 150, 126), .5 * smooth(.16, .0, np.abs(f - .3 - .3 * h)) * smooth(-.35, .35, fbm(p, 16, 53))); B_ = mix(B_, (9, 6, 5), .9 * np.maximum(smooth(.14, .02, f), smooth(.88, .98, f)))
    B_ *= (1 - .75 * np.clip((1 - ao) * 1.3, 0, 1))[:, None]
    tief = np.exp(-((np.abs(p[:, 0]) - ex) / .019) ** 2 - ((p[:, 1] - ey) / .013) ** 2) * (p[:, 2] > fig.cz) * kopf_; B_ = mix(B_, (6, 4, 4), .85 * tief)
    feld = fbm(p, 6, 54) + .10 * fbm(p, 40, 55) + (h - .5) * .16; bilder = {}
    for stufe, kopfteil, handteil, stoffteil in sp['band']:
        # Der Kopf wird von einer Seite her fertig, Hände und Kleidung fleckig
        g = np.where(kopf_, p[:, 0] / .07 + .30 * feld + kopfteil, np.where(haut_, feld * 1.5 + handteil, feld * 1.5 + stoffteil)); k = smooth(-.012, .012, g)
        c = C.copy(); c = mix(c, (40, 26, 22), .8 * smooth(.09, .0, np.abs(g)) * haut_ * (g < 0)); bilder[stufe] = fertig(c * (1 - k[:, None]) + B_ * k[:, None])
    return bilder
