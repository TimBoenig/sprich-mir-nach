"""Baut die Figuren (Gäste und Rohlinge) aus der gemeinfreien MakeHuman-Grundform.

    pip download anny==0.6.2 --no-deps && unzip anny-*.whl -d <ordner>     (Daten: CC0, siehe anny/data/mpfb2/LICENSE.md)
    pip install numpy scipy pillow trimesh embreex
    python tools/figur/bauen.py <ordner>/anny/data public/figur [name ...]

Ergebnis je Figur: <name>.bin (Form, Gewichte, Gesichtsformen) und <name>.webp (Oberfläche, 1024 x 1280, bei Kleidern 1536).
Beschrieben in docs/figuren.md. Laufzeit rund eine Minute je Figur.
"""
import json, os, struct, sys
import numpy as np
import trimesh
from PIL import Image
from makehuman import MH
import malen, vorbild
from teile import Teile, beschneiden
from vereinfachen import vereinfachen

# In den Haltungen des Spiels liegt L bei -X, MakeHuman zählt von der Figur aus
SIDES = (('l', 'R', 1), ('r', 'L', -1))
SEITE = {l: L for l, L, _ in SIDES}
BONES = ['pelvis', 'spine', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'hipL', 'hipR', 'kneeL', 'kneeR',
         'handL', 'handR', 'fingerL', 'fingerR', 'tipL', 'tipR', 'footL', 'footR']
PARENT = [-1, 0, 1, 2, 1, 1, 4, 5, 0, 0, 8, 9, 6, 7, 12, 13, 14, 15, 10, 11]
B = {n: i for i, n in enumerate(BONES)}
S = 1024
# Felder auf der Oberfläche: x, y, Breite, Höhe in Bildpunkten
ISLAND = {
    'kopf': (12, 12, 600, 460), 'haar': (636, 12, 376, 92), 'schale': (524, 1036, 480, 200), 'auge': (636, 276, 90, 90), 'mund': (740, 276, 90, 90), 'schuh': (846, 276, 166, 90),
    'hand': (12, 1036, 500, 232), 'rumpf': (12, 486, 600, 380), 'arm': (636, 486, 180, 526), 'bein': (832, 486, 180, 526), 'saum': (12, 880, 600, 132),
}

FUSS = (524, 1140, 480, 132)  # nur bei Barfüßigen, die Kragenteile bekommen dann weniger Platz


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tri(faces):
    return np.array([[f[0], f[i], f[i + 1]] for f in faces for i in range(1, len(f) - 1)], int)


def rot_between(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + K + K @ K / (1 + c)


def rx(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def hoehe(sp):
    """Bildhöhe: Kleider bekommen unten ein eigenes großes Feld für den Rock."""
    return 1536 if 'tracht' in sp and sp['kleid'] == 'rock' else 1280


class Figur(Teile):
    def __init__(self, mh, spec):
        self.mh = mh; self.spec = spec
        self.parts = []  # (Name, Punkte, Dreiecke, Gewichte, UV-Funktion, Formen)
        self.form()

    def joint(self, v, n):
        """Mitte eines Gelenkwürfels."""
        i = sorted({k for f, g in zip(self.mh.F, self.mh.G) if g == 'joint-' + n for k in f})
        return v[i].mean(0)

    def form(self):
        mh, sp = self.mh, self.spec
        v = mh.body(sp['gender'], sp['age'], sp['muscle'], sp['weight'], sp.get('height', 0), sp.get('extra', {}), sp.get('herkunft', (.6, .15, .25)))
        W0 = json.load(open(mh.d + 'rigs/standard/weights.game_engine.json'))['weights']
        n = len(v)
        w = {}
        for k, l in W0.items():
            a = np.zeros(n)
            if l: a[[int(i) for i, _ in l]] = [x for _, x in l]
            w[k] = a
        tot = sum(w.values()); tot[tot == 0] = 1
        for k in w: w[k] /= tot
        # Ruhehaltung: Arme hängen, Beine senkrecht, damit alle Gelenke ohne Grunddrehung auskommen
        M = {}
        J = {}
        T = np.array(v)
        for l, L, s in SIDES:
            sh, el, ha = (self.joint(v, f'{l}-{x}') for x in ('shoulder', 'elbow', 'hand'))
            hi, kn, an = (self.joint(v, f'{l}-{x}') for x in ('upper-leg', 'knee', 'ankle'))
            f1 = np.mean([self.joint(v, f'{l}-finger-{i}-1') for i in (2, 3, 4, 5)], 0)
            f2 = np.mean([self.joint(v, f'{l}-finger-{i}-2') for i in (2, 3, 4, 5)], 0)
            R1 = rot_between(el - sh, np.array([s * 0.13, -1, -0.02])); R2 = rot_between(ha - el, np.array([s * 0.0, -1, 0.13]))
            el2 = sh + R1 @ (el - sh); ha2 = el2 + R2 @ (ha - el)
            f12 = ha2 + R2 @ (f1 - ha); f22 = f12 + R2 @ (f2 - f1)
            R3 = rot_between(kn - hi, np.array([s * 0.0, -1, 0.0])); R4 = rot_between(an - kn, np.array([s * -0.01, -1, -0.03]))
            hi2 = hi * np.array([0.93, 1, 1]); kn2 = hi2 + R3 @ (kn - hi); an2 = kn2 + R4 @ (an - kn)
            c, q = np.cos(-s * 0.12), np.sin(-s * 0.12); R5 = np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]])
            rigid = [(f'upperarm_{l}', R1, sh, sh), (f'lowerarm_{l}', R2, el, el2), (f'thigh_{l}', R3, hi, hi2), (f'calf_{l}', R4, kn, kn2), (f'foot_{l}', R5, an, an2), (f'ball_{l}', R5, an, an2)]
            rigid += [(k, R2, ha, ha2) for k in w if k.endswith('_' + l) and k.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')]
            for k, R, a, b in rigid: T += w[k][:, None] * ((v - a) @ R.T + b - v)
            J.update({'shoulder' + L: sh, 'elbow' + L: el2, 'hand' + L: ha2, 'finger' + L: f12, 'tip' + L: f22, 'hip' + L: hi2, 'knee' + L: kn2, 'foot' + L: an2})
        J['pelvis'] = self.joint(v, 'pelvis'); J['spine'] = self.joint(v, 'spine-3'); J['neck'] = self.joint(v, 'neck'); J['head'] = self.joint(v, 'head')
        # Gewichte auf unsere Gelenke zusammenfassen
        W = np.zeros((n, len(BONES)))
        for k, a in w.items():
            p = k.split('_'); side = SEITE.get(p[-1], '')
            to = {'pelvis': [('pelvis', 1)], 'spine': [('spine', 1)], 'clavicle': [('spine', 1)], 'neck': [('neck', 1)], 'head': [('head', 1)], 'Root': [('pelvis', 1)],
                  'upperarm': [('shoulder' + side, 1)], 'lowerarm': [('elbow' + side, 1)], 'hand': [('hand' + side, 1)], 'thumb': [('hand' + side, 1)],
                  'thigh': [('hip' + side, 1)], 'calf': [('knee' + side, 1)], 'foot': [('foot' + side, 1)], 'ball': [('foot' + side, 1)]}.get(p[0])
            if k == 'spine_01': to = [('pelvis', 0.6), ('spine', 0.4)]
            if to is None: to = [(('finger' if p[1] == '01' else 'tip') + side, 1)]
            for b, x in to: W[:, B[b]] += a * x
        body = T[:13380]
        # auf echte Größe bringen, Füße auf null
        k = sp['size'] / (body[:, 1].max() - body[:, 1].min())
        off = np.array([0, body[:, 1].min(), J['pelvis'][2]])
        self.scale = k
        self.P = (T - off) * k
        self.J = {a: (b - off) * k for a, b in J.items()}
        self.W = W
        self.w = w
        self.G = {g: [f for f, x in zip(mh.F, mh.G) if x == g] for g in ('body', 'helper-tights', 'helper-l-eye', 'helper-r-eye', 'helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue')}
        self.eye = [self.P[sorted({i for f in self.G[f'helper-{l}-eye'] for i in f})].mean(0) for l in 'lr']
        if 'bild' in sp:
            # Gesichtszüge nach dem Bild. Zähne und Zunge gehen mit dem Mund mit
            nur = np.zeros(len(self.P), bool); nur[:13380] = True; nur[sorted({i for g in ('helper-upper-teeth', 'helper-lower-teeth', 'helper-tongue') for f in self.G[g] for i in f})] = True
            self.P = np.where(nur[:, None], vorbild.formen(self.P, self.eye, sp['bild'], self.eye[0][2]), self.P)
        F = {}
        for name, mix in sp['faces'].items():
            d = np.zeros_like(v)
            for t, x in mix.items(): d += mh.t(t) * x
            F[name] = d * k
        if sp.get('grinsen'):
            # Der Mund wird breiter, als die Mienen es hergeben: weich gezogen, die Zahnreihen gehen etwas weniger mit
            q = self.P + F['laecheln']; y = q[:, 1] - self.eye[0][1]; g = np.exp(-(q[:, 0] / .050) ** 4 - ((y + .068) / .026) ** 2) * (q[:, 2] > self.eye[0][2] - .045)
            z = sorted({i for t in ('helper-upper-teeth', 'helper-lower-teeth') for f_ in self.G[t] for i in f_}); z_ = self.P[z, 0]; g[z] = 0
            F['laecheln'] = F['laecheln'] + np.stack([sp['grinsen'] * q[:, 0] * g, .002 * np.clip(np.abs(q[:, 0]) / .03, 0, 1.2) ** 2 * g, -.35 * sp['grinsen'] * np.abs(q[:, 0]) * g], 1)
            F['laecheln'][z] += np.stack([.8 * sp['grinsen'] * self.P[z, 0], 0 * z_, .006 + 0 * z_], 1)
        self.morph = F
        if 'bild' in sp: self.haende_locker()
        # Fingerkuppen für gemalte Nägel: Spitze, Richtung, Richtung des Nagels
        self.finger = {}
        for l, L, s in SIDES:
            for f in ('thumb', 'index', 'middle', 'ring', 'pinky'):
                a, b = (self.P[w[f'{f}_0{i}_{l}'] > .6] for i in (2, 3)); a, b = a[:, :].mean(0), b
                d = b.mean(0) - a; d /= np.linalg.norm(d); o = np.array([s * .35, 0, .94]) if f == 'thumb' else np.array([s, 0, 0.]); o = o - d * (o @ d); o /= np.linalg.norm(o)
                self.finger[f + L] = (b[np.argmax(b @ d)], d, o, a)

    # ---------------------------------------------------------------- Teile

    def haende_locker(self):
        """Die Grundform spreizt die Finger wie zum Anatomiebild. Hier hängen sie: nebeneinander, zum kleinen Finger hin stärker gekrümmt."""
        w = self.w; eng = .35 if self.spec['kleid'] == 'rock' else .8   # am weiten Rock stießen gekrümmte Finger durch den Stoff
        for l, L, s in SIDES:
            glied = lambda f, i: w[f'{f}_0{i}_{l}']
            mitte = lambda g: (self.P * g[:, None]).sum(0) / g.sum()
            richtung = lambda f: mitte(glied(f, 3)) - mitte(glied(f, 1))
            m = richtung('middle'); wm = np.arctan2(m[2], -m[1])
            for f, krumm in (('index', .55), ('middle', .8), ('ring', 1.), ('pinky', 1.2)):
                d = richtung(f); a = .75 * (np.arctan2(d[2], -d[1]) - wm); g = sum(glied(f, i) for i in (1, 2, 3)); fuss = mitte(glied(f, 1) * w[f'hand_{l}'] + 1e-9 * glied(f, 1))
                self.P += g[:, None] * ((self.P - fuss) @ rx(a).T + fuss - self.P)
                for i, k in ((1, .16), (2, .30), (3, .20)):
                    vor = w[f'hand_{l}'] if i == 1 else glied(f, i - 1); g = sum(glied(f, j) for j in range(i, 4)); fuss = mitte(glied(f, i) * vor + 1e-9 * glied(f, i)); c, q = np.cos(-s * k * krumm * eng), np.sin(-s * k * krumm * eng)
                    self.P += g[:, None] * ((self.P - fuss) @ np.array([[c, -q, 0], [q, c, 0], [0, 0, 1]]).T + fuss - self.P)

    def sub(self, faces, P=None, W=None):
        """Teilnetz: nur die benutzten Punkte."""
        T = tri(faces); ids, inv = np.unique(T, return_inverse=True)
        return ids, inv.reshape(-1, 3)

    def add(self, name, island, P, T, W, uv, morph=None, **attr):
        """uv: (u, v) je Punkt in 0..1 des Felds, u darf umlaufen (Naht wird aufgetrennt)."""
        P = np.asarray(P, float); T = np.asarray(T, int); uv = np.asarray(uv, float)
        morph = {k: (morph or {}).get(k, np.zeros_like(P)) for k in self.morph}
        U = uv[T].copy()
        wrap = U[:, :, 0].max(1) - U[:, :, 0].min(1) > 0.5
        U[wrap, :, 0] += (U[wrap, :, 0] < 0.5)
        key = np.concatenate([T.reshape(-1, 1), np.round(U.reshape(-1, 2) * 1e5)], 1).astype(np.int64)
        uq, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        o = uq[:, 0]
        x0, y0, w, h = ((12, 1284, 1000, 240) if island == 'saum' and hoehe(self.spec) == 1536 else ISLAND[island]) if isinstance(island, str) else island
        uv2 = U.reshape(-1, 2)[first]
        self.parts.append(dict(name=name, island=island, P=P[o], T=inv.reshape(-1, 3), W=np.asarray(W)[o], uv=np.stack([x0 + uv2[:, 0] * w, y0 + uv2[:, 1] * h], 1),
                               src=o, morph={k: m[o] for k, m in morph.items()}, attr={k: np.asarray(a)[o] for k, a in attr.items()}))

    def cyl(self, P, cx, cz, y1, y0, warp=0.0):
        """Zylinderfeld: vorn liegt bei u = 0.5, oben ist v = 0. warp > 0 gibt der Vorderseite mehr Platz."""
        a = np.arctan2(P[:, 0] - cx, P[:, 2] - cz) / np.pi
        a = np.sign(a) * (1 - (1 - np.abs(a)) ** (1 + warp)) if warp else a
        return np.stack([a * 0.5 + 0.5, np.clip((y1 - P[:, 1]) / (y1 - y0), 0, 1)], 1)

    def relax(self, P, T, it, k=0.5, pin=None):
        E = np.unique(np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1), axis=0)
        P = P.copy(); n = np.zeros(len(P)); np.add.at(n, E.ravel(), 1)
        for _ in range(it):
            s = np.zeros_like(P); np.add.at(s, E[:, 0], P[E[:, 1]]); np.add.at(s, E[:, 1], P[E[:, 0]])
            q = P + (s / n[:, None] - P) * k
            if pin is not None: q[pin] = P[pin]
            P = q
        return P

    def normals(self, P, T):
        return trimesh.Trimesh(P, T, process=False).vertex_normals

    def bauen(self):
        P, W, J, sp = self.P, self.W, self.J, self.spec
        kleid = sp['kleid']
        mw = lambda *n: sum(self.w[x] for x in n)
        # Haut: Kopf und Hals, Hände
        kopfw = self.w['head'] + self.w['neck_01']
        collar = J['neck'][1] + sp.get('ausschnitt', -0.01)
        faces = [f for f in self.G['body'] if min(P[f][:, 1]) > collar - 0.05 and max(abs(P[f][:, 0])) < 0.13]
        ids, T = self.sub(faces)
        q = P[ids]
        head = np.array(J['head'])
        self.kopf = head
        topy = P[:13380, 1].max(); self.top = topy
        cz = P[:13380][P[:13380, 1] > J['head'][1] + 0.1][:, 2].mean(); self.cz = cz
        # Die Achse des Feldes folgt am Hals der Halsmitte. Bei langen, vorgereckten Hälsen läge die Kehle sonst hinter ihr und das Feld risse dort auf
        ey = self.eye[0][1]; mitte = q[np.abs(q[:, 0]) < .012]; h_ = np.linspace(collar - .05, ey - .085, 9); hals = np.interp(q[:, 1], h_, [np.mean([f(mitte[np.argsort(np.abs(mitte[:, 1] - y))[:14], 2]) for f in (np.min, np.max)]) for y in h_]); weg = np.clip((ey - .085 - q[:, 1]) / .05, 0, 1)
        uv = self.cyl(q, 0, cz + (np.minimum(hals, cz) - cz) * weg * weg * (3 - 2 * weg), topy, collar - 0.06, 0.55)
        vt = np.zeros((len(P), 2))
        for f, ft in zip(self.mh.F, self.mh.FT):
            for a, b in zip(f, ft): vt[a] = self.mh.VT[b]
        # Rachen und Mundhöhle liegen auf dem Mundfeld
        im = (vt[ids][:, 1] < 0.15) & (vt[ids][:, 0] > 0.75)
        t_in = im[T].all(1)
        mo = {k: m[ids] for k, m in self.morph.items()}
        self.add('kopf', 'kopf', q, T[~t_in], W[ids], uv, mo, mhuv=vt[ids])
        if t_in.any():
            i2, T2 = np.unique(T[t_in], return_inverse=True)
            self.add('rachen', 'mund', q[i2], T2.reshape(-1, 3), W[ids][i2], np.full((len(i2), 2), [0.1, 0.8]), {k: m[i2] for k, m in mo.items()})
        # Augen
        for l, L, s in SIDES:
            i, T = self.sub(self.G[f'helper-{l}-eye']); c = P[i].mean(0); d = P[i] - c; r = np.linalg.norm(d, axis=1).max()
            u = np.stack([0.5 + d[:, 0] / r * 0.48, 0.5 - d[:, 1] / r * 0.48], 1); u[d[:, 2] < 0] = [0.02, 0.02]
            Wh = np.zeros((len(i), len(BONES))); Wh[:, B['head']] = 1
            self.add('auge' + L, 'auge', P[i] + np.array([0, 0, sp.get('auge_vor', 0.0)]), T, Wh, u, {k: np.zeros((len(i), 3)) for k in self.morph})
        for g, v0 in (('helper-upper-teeth', 0.02), ('helper-lower-teeth', 0.32)):
            i, T = self.sub(self.G[g]); d = P[i]; lo, hi = d.min(0), d.max(0)
            u = np.stack([(d[:, 0] - lo[0]) / (hi[0] - lo[0]), v0 + (hi[1] - d[:, 1]) / (hi[1] - lo[1]) * 0.26], 1); u[:, 0] = 0.02 + u[:, 0] * 0.4
            # Barfuß ist das Feld der Schuhe frei: Dort haben Zähne nach Vorlage genug Platz
            gross = sp.get('zaehne') and sp.get('barfuss'); u = np.stack([(u[:, 0] - .02) / .4 * .94 + .03, u[:, 1] * 1.6 + (.0 if v0 < .1 else -.02)], 1) if gross else u
            Wh = np.zeros((len(i), len(BONES))); Wh[:, B['head']] = 1
            self.add(g, 'schuh' if gross else 'mund', d, T, Wh, u, {k: m[i] for k, m in self.morph.items()})
        # Hände
        for l, L, s in SIDES:
            names = [k for k in self.w if k.endswith('_' + l) and k.split('_')[0] in ('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')]
            hw = mw(*names); wy = J['hand' + L][1]
            fs = [f for f in self.G['body'] if min(hw[f]) > 0.0 and max(P[f][:, 1]) < wy + 0.055]
            i, T = self.sub(fs); q = P[i].copy(); lo, hi = q.min(0), q.max(0)
            if 'tracht' in sp: T = vereinfachen(q, T, int(len(T) * .58)); neu, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); i, q = i[neu], q[neu]
            # Außen- und Innenseite nebeneinander, Finger nach rechts
            N = self.normals(q, T); out = N[:, 0] * s > 0
            fo = out[T].sum(1) >= 2
            for half in (0, 1):
                sel = T[fo if half == 0 else ~fo]; a, t = np.unique(sel, return_inverse=True)
                u = np.stack([(hi[1] - q[a, 1]) / (hi[1] - lo[1]) * 0.98 + 0.01, (q[a, 2] - lo[2]) / (hi[2] - lo[2]) * 0.47 + 0.015 + 0.5 * half], 1)
                self.add(f'hand{L}{half}', 'hand', q[a], t.reshape(-1, 3), W[i][a], u)
        if 'zugewachsen' in sp: self.zugewachsen(**sp['zugewachsen'])
        if 'tuer' in sp: self.gesichtstuer(**sp['tuer'])
        self.kleidung(kleid)
        self.B = B
        if 'tracht' in sp:
            self.tuch_fertig(B)
            for name, k in sp.get('fell', ()): self.fell(name, **k)
            self.anziehen(sp)
            if sp.get('fell') and 'bild' not in sp: self.bartkarten()
        if 'haar' in sp: self.frisur(sp['haar'])
        if 'zugewachsen' not in sp and 'tapete' not in sp: self.wimpern(.0085 if sp['gender'] < .5 else .0058)
        if 'dutt' in sp: self.dutt(**sp['dutt'])
        if 'bart' in sp: self.bart(**sp['bart'])

    def kleidung(self, kleid):
        P, W, J, sp = self.P, self.W, self.J, self.spec
        ti = self.G['helper-tights']
        armw = lambda l: self.w['upperarm_' + l] + self.w['lowerarm_' + l] + self.w['hand_' + l]
        A = {L: armw(l) for l, L, s in SIDES}
        hipy = J['hipL'][1]; crotch = hipy - 0.06
        weit = sp.get('weit', 0.012)
        # Oberteil: Rumpf bis zur Hüfte, dazu Ärmel, in einem Stück aus der Körperhülle
        fs = []
        for f in ti:
            q = P[f]; a = max(max(A['L'][f]), max(A['R'][f]))
            wr = J['handL'][1] + sp.get('aermel', 0.012) + (.027 if 'tracht' in sp else 0)
            o, u = (max, min) if 'tracht' in sp else (min, max)
            if a > 0.5 and o(q[:, 1]) < wr: continue
            if a <= 0.5 and (o(q[:, 1]) < hipy + 0.045 or u(q[:, 1]) > J['neck'][1] + sp.get('kragen', 0.03)): continue
            fs.append(f)
        self.wr = wr
        i, T = self.sub(fs); q = P[i]; Wi = W[i]; Ai = {L: A[L][i] for L in 'LR'}
        if 'tracht' in sp:
            aw = np.maximum(Ai['L'], Ai['R']); s = np.where(aw > .5, q[:, 1] - wr, np.minimum(q[:, 1] - hipy - .045, J['neck'][1] + sp.get('kragen', .03) - q[:, 1]))
            q, T, Wi, Ai['L'], Ai['R'] = beschneiden(q, T, s, Wi, Ai['L'], Ai['R'])
        aw = np.maximum(Ai['L'], Ai['R'])
        n = self.normals(self.relax(q, T, 6), T)
        edges = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1)
        eu, ec = np.unique(edges, axis=0, return_counts=True); rim = eu[ec == 1]; pin = np.unique(rim)
        r = self.relax(q, T, sp.get('glatt', 9), 0.5, pin)
        up = smooth(J['neck'][1] - 0.02, J['neck'][1] + 0.02, q[:, 1]) * (aw < 0.3)
        ease = weit * (1 - 0.65 * up) + 0.004 * (aw > 0.5)
        r = r + n * ease[:, None]
        # Der Stoff darf nirgends im Körper liegen
        hals = np.array([k for k in pin if aw[k] < 0.3 and q[k, 1] > J['neck'][1] - 0.08])
        d = ((r - q) * n).sum(1); r += n * np.maximum(0, 0.005 - d)[:, None]
        # Falten: Ärmel stauchen sich zum Ellbogen und Handgelenk, der Rumpf zieht von der Achsel
        el = J['elbowL'][1]; y = r[:, 1]
        ripple = (np.sin(y * 95 + np.sin(np.arctan2(r[:, 2], np.abs(r[:, 0]) - 0.2)) * 2.2) * (np.exp(-((y - el) / 0.07) ** 2) + 0.7 * np.exp(-((y - wr) / 0.06) ** 2))) * (aw > 0.5)
        r += n * (ripple * sp.get('falten', 0.004))[:, None]
        # gerader Halsausschnitt, hinten höher als vorn
        r[hals, 1] = J['neck'][1] + sp.get('kragen', 0.03) - 0.012 - 0.28 * (r[hals, 2] - r[hals, 2].mean())
        nah = np.min(np.linalg.norm(r[:, None] - r[hals][None], axis=2), 1) > 0.075; nah[hals] = True
        r = self.relax(r, T, 8, 0.5, nah); d = ((r - q) * n).sum(1); r += n * np.maximum(0, 0.008 - d)[:, None]
        if 'tracht' in sp:
            # Gerade Kanten: an Handgelenk und Hüfte darf der Rand nicht mit den Falten wandern
            unten = pin[r[pin, 1] < J['neck'][1] - .15]; r[unten, 1] = np.where(aw[unten] > .5, wr, hipy + .045)
        top, bot = J['neck'][1] + 0.06, hipy - 0.02
        torso = aw[T].max(1) <= 0.5
        tq, tt = np.unique(T[torso], return_inverse=True); tt = tt.reshape(-1, 3)
        Wt = Wi[tq].copy()
        if 'tracht' in sp:   # Das Oberteil folgt nur dem Becken, sonst reißt beim Gehen und Sitzen die Naht zum Schoß auf
            for h in ('hipL', 'hipR', 'kneeL', 'kneeR'): Wt[:, B['pelvis']] += Wt[:, B[h]]; Wt[:, B[h]] = 0
        self.add('rumpf', 'rumpf', r[tq], tt, Wt, self.cyl(np.stack([r[tq, 0], r[tq, 1] - 0.5 * np.maximum(0, np.abs(r[tq, 0]) - 0.05), r[tq, 2]], 1), 0, 0.0, top, bot - 0.075, 0.15))
        for l, L, s in SIDES:
            sel = T[(~torso) & (Ai[L][T].max(1) > 0.5)]; a, t = np.unique(sel, return_inverse=True); g = r[a]
            c = (J['shoulder' + L] + J['elbow' + L] + J['hand' + L]) / 3
            yy = np.array([J['hand' + L][1], J['elbow' + L][1], J['shoulder' + L][1]])
            cx = np.interp(g[:, 1], yy, [J['hand' + L][0], J['elbow' + L][0], J['shoulder' + L][0]]); cz = np.interp(g[:, 1], yy, [J['hand' + L][2], J['elbow' + L][2], J['shoulder' + L][2]])
            m = g.copy(); m[:, 0] = (g[:, 0] - cx) * s; m[:, 2] = g[:, 2] - cz
            self.add('arm' + L, 'arm', g, t.reshape(-1, 3), Wi[a], self.cyl(m, 0, 0, J['shoulderL'][1] + (.115 if 'bild' in sp else .08), wr - 0.03))
            # Innenseite des Ärmels: dunkler Trichter, damit man nicht durchsieht
            self.stulpe(r, rim, Ai[L] > 0.5, Wi, L)
        # Schoß: Ringe unter dem Rumpf, Jacke oder Rock
        ring = [k for k in np.unique(rim) if aw[k] < 0.3 and r[k, 1] < hipy + 0.12]
        ring = np.array(ring); ang = np.arctan2(r[ring, 0], r[ring, 2]); order = np.argsort(ang)
        N = 44; th = (np.arange(N) / N * 2 - 1) * np.pi
        rad = np.hypot(r[ring, 0], r[ring, 2])[order]; ay = r[ring, 1][order]; an = ang[order]
        R0 = np.interp(th, an, rad, period=2 * np.pi); Y0 = np.interp(th, an, ay, period=2 * np.pi)
        end = sp['saum']; rows = sp.get('reihen', 9 if 'tracht' in sp and sp['kleid'] == 'rock' else 5)
        hull = trimesh.Trimesh(P, tri([f for f in ti if max(max(A['L'][f]), max(A['R'][f])) < 0.2]), process=False)
        # Der Rock beginnt ein Stück unter dem Oberteil, sonst klaffen an der Naht Löcher
        ein, hoch = (.0015, .003) if 'tracht' in sp else (.012, .035)
        V = [np.stack([np.sin(th) * (R0 - ein), Y0 + hoch, np.cos(th) * (R0 - ein)], 1)]; prev = R0
        flare = sp.get('schwung', 0.0)
        for k in range(rows + 1):
            t = k / rows; yk = Y0 * (1 - t) + end * t
            o = np.stack([np.zeros(N), yk, np.zeros(N)], 1); d = np.stack([np.sin(th), np.zeros(N), np.cos(th)], 1)
            far = o + d * 0.6
            loc, ri, _ = hull.ray.intersects_location(far, -d, multiple_hits=False)
            hit = np.zeros(N); hit[ri] = np.hypot(loc[:, 0], loc[:, 2])
            # konvexe Hülle: Stoff spannt sich über die Lücke zwischen den Beinen
            pts = np.stack([np.sin(th) * hit, np.cos(th) * hit], 1); sup = np.array([(pts @ np.array([np.sin(x), np.cos(x)])).max() for x in th])
            hullr = np.array([min(sup[j] / max(0.2, np.cos(th[j] - x)) for j in range(N) if np.cos(th[j] - x) > 0.2) for x in th])
            rr = np.maximum(hullr + weit * 0.9, prev * (0.995 if not flare else 1.0)) if k else R0
            rr = rr + flare * t + (t ** 1.2) * sp.get('wurf', 0.0) * np.sin(th * sp.get('wurfzahl', 9) + 1.3 * np.sin(th * 2 + 0.7))
            prev = np.maximum(hullr + weit * 0.9, R0 * 0.98)
            hem = (t == 1) * (sp.get('fetzen', 0) * (np.sin(th * 7 + 1) + 0.7 * np.sin(th * 17) + 0.6 * np.sin(th * 31 + 2)))
            V.append(np.stack([np.sin(th) * rr, yk + hem, np.cos(th) * rr], 1))
        # Innenseite, damit der Saum Stoffdicke hat
        inn = V[-1] * np.array([0.93, 1, 0.93]); inn[:, 1] += 0.012; V.append(inn)
        inn2 = inn * np.array([0.9, 1, 0.9]); inn2[:, 1] += 0.08; V.append(inn2)
        V = np.array(V); nr = len(V)
        Q = V.reshape(-1, 3); T2 = []
        for a in range(nr - 1):
            for b in range(N):
                c = (b + 1) % N; T2 += [[a * N + b, (a + 1) * N + b, a * N + c], [a * N + c, (a + 1) * N + b, (a + 1) * N + c]]
        dep = np.clip((Y0.mean() - Q[:, 1]) / 0.45, 0, 1); Wq = np.zeros((len(Q), len(BONES)))
        leg = np.clip(dep * sp.get('beinzug', 1.0), 0, 0.92); sx = smooth(-0.09, 0.09, Q[:, 0])
        rock = 'tracht' in sp and kleid == 'rock'
        if rock:
            # Im Sitzen muss der Stoff vorn mit dem Schenkel nach oben klappen, sonst stößt das Bein hindurch. Hinten bleibt er am Gesäß
            vorne = smooth(-.05, .05, Q[:, 2]); y = Q[:, 1] - hipy
            leg = smooth(.045, -.05, y) * vorne + smooth(.02, -.22, y) * (1 - vorne); sx = smooth(-.05, .05, Q[:, 0])
        Wq[:, B['pelvis']] = 1 - leg; Wq[:, B['hipR']] = leg * sx; Wq[:, B['hipL']] = leg * (1 - sx)
        kn = smooth(J['kneeL'][1] + 0.05, J['kneeL'][1] - 0.12, Q[:, 1]) * (.95 if rock else .8)
        for L in 'LR': Wq[:, B['knee' + L]] = Wq[:, B['hip' + L]] * kn; Wq[:, B['hip' + L]] *= 1 - kn
        uv = np.stack([np.tile(np.arange(N) / N, nr), np.repeat(np.clip((np.arange(nr) - 1) / rows, 0, 1.0), N)], 1)
        self.add('saum', 'saum', Q, T2, Wq, uv, None, innen=np.repeat([0.0] * (rows + 2) + [1, 1], N))
        self.saumlage = (Y0.mean(), end)
        # Beine: Hose oder Strümpfe
        for l, L, s in SIDES:
            fs = [f for f in ti if min(self.w['thigh_' + l][f] + self.w['calf_' + l][f] + self.w['foot_' + l][f] + self.w['ball_' + l][f] + self.w['pelvis'][f]) > 0.5 and max(P[f][:, 1]) < hipy + 0.08 and min(P[f][:, 0] * s) > -0.012 and min(P[f][:, 1]) > ((.02 if "tracht" in sp else 0.075) if kleid == 'rock' else 0.05 if 'tracht' not in sp else -1)]
            i, T = self.sub(fs); q = P[i]; Wb = W[i]
            if 'tracht' in sp and kleid != 'rock': q, T, Wb = beschneiden(q, T, q[:, 1] - sp.get('hosensaum', .036), Wb)
            n = self.normals(q, T)
            if kleid == 'rock': r = q + n * 0.0015
            else:
                r = self.relax(q, T, 6)
                kx, kz = J['knee' + L][0], J['knee' + L][2]
                t = smooth(J['knee' + L][1] + 0.12, 0.05, q[:, 1])
                r = r + n * (0.009 + (0.012 + sp.get('schlag', 0.)) * smooth(0.5, 0.05, q[:, 1]))[:, None]
                ax = np.interp(q[:, 1], [0.08, J['knee' + L][1], hipy], [0, 0, 0])
                y = q[:, 1]
                r += n * (0.0045 * np.sin(y * 70 + 2 * np.sin(np.arctan2(q[:, 2] - kz, q[:, 0] - kx))) * (np.exp(-((y - J['knee' + L][1]) / 0.08) ** 2) + 0.8 * np.exp(-((y - 0.1) / 0.07) ** 2)))[:, None]
            if 'tracht' in sp and kleid != 'rock': r[q[:, 1] < sp.get('hosensaum', .036) + .0025, 1] = sp.get('hosensaum', .036) - .014
            m = r.copy(); m[:, 0] = (r[:, 0] - J['knee' + L][0]) * s; m[:, 2] -= J['knee' + L][2]
            self.add('bein' + L, 'bein', r, T, Wb, self.cyl(m, 0, 0, hipy + 0.09, 0.04))
            if sp.get('barfuss'): self.fuss(l, L, s); continue
            # Schuhe aus der Fußhülle: Zehen verschmelzen, gerade Sohle, Absatz
            fs = [f for f in ti if min(self.w['calf_' + l][f] + self.w['foot_' + l][f] + self.w['ball_' + l][f]) > 0.6 and max(P[f][:, 1]) < (0.085 if kleid == 'rock' else 0.115)]
            i, T = self.sub(fs); q = self.relax(P[i], T, 5, 0.5); n = self.normals(q, T)
            r = q + n * 0.007; r[:, 1] = np.where(r[:, 1] < 0.018, 0.0, r[:, 1])
            Wk = np.zeros((len(i), len(BONES))); Wk[:, B['knee' + L]] = 1
            lo, hi = r.min(0), r.max(0)
            self.add('schuh' + L, 'schuh', r, T, Wk, np.stack([(r[:, 2] - lo[2]) / (hi[2] - lo[2]) * 0.96 + 0.02, 0.96 - (r[:, 1] - lo[1]) / (hi[1] - lo[1]) * 0.92], 1))

    def fuss(self, l, L, s):
        """Nackter Fuß: die Haut des Körpers bis unter den Hosensaum. Oberseite und Sohle liegen nebeneinander, die Zehen rechts."""
        P = self.P; fw = self.w['calf_' + l] + self.w['foot_' + l] + self.w['ball_' + l]
        i, T = self.sub([f for f in self.G['body'] if min(fw[f]) > .6 and max(P[f][:, 1]) < self.spec.get('hosensaum', .036) + .075]); q = P[i]; lo, hi = q.min(0), q.max(0)
        oben = (self.normals(q, T)[T][:, :, 1].mean(1) > -.35)
        for half, sel in enumerate((T[oben], T[~oben])):
            a, t = np.unique(sel, return_inverse=True); x = (q[a, 0] - lo[0]) / (hi[0] - lo[0]); x = x if s < 0 else 1 - x
            self.add(f'fuss{L}{half}', FUSS, q[a], t.reshape(-1, 3), self.W[i][a], np.stack([(q[a, 2] - lo[2]) / (hi[2] - lo[2]) * .97 + .015, x * .47 + .015 + .5 * half], 1))

    def stulpe(self, r, rim, sel, W, L):
        e = [x for x in rim if sel[x[0]] and sel[x[1]] and r[x[0], 1] < self.J['elbow' + L][1]]
        if not e: return
        ids, inv = np.unique(np.array(e), return_inverse=True); inv = inv.reshape(-1, 2); q = r[ids]; c = q.mean(0)
        ax = self.J['elbow' + L] - self.J['hand' + L]; inn = c + (q - c) * .62 + ax / ax[1] * .018; n = len(ids); T = []
        for a, b in inv: T += [[a, b, a + n], [b, b + n, a + n]]
        self.zweiseitig('stulpe' + L, 'mund', np.concatenate([q, inn]), np.array(T), np.concatenate([W[ids], W[ids]]), np.full((2 * n, 2), [0.1, 0.8]))

    def zweiseitig(self, name, island, P, T, W, uv):
        """Dünne Fläche mit eigener Rückseite. Gemeinsame Punkte hätten die Normale null und würden schwarz oder weiß ausbrennen."""
        self.add(name + '_v', island, P, T, W, uv); self.add(name + '_h', island, P, T[:, ::-1], W, uv)

    def zugewachsen(self, oben, unten, breite, mund=False):
        """Haut, die über ein Stück Gesicht gewachsen ist: vom Rand her glatt aufgespannt. oben und unten in Metern über den Augen, breite als Winkel.
        Darunter weicht das alte Gesicht zurück. Der Schrei drückt sie nach innen, als ginge dahinter ein Mund auf."""
        P, J = self.P, self.J; ey, cz = self.eye[0][1], self.cz; k = next(p for p in self.parts if p['name'] == 'kopf')
        fs = [f for f in self.G['body'] if min(P[f][:, 1]) > J['neck'][1] - .02 and max(abs(P[f][:, 0])) < .13]
        haut = trimesh.Trimesh(P, tri(fs), process=False); NA, NT = 49, 45
        A = np.linspace(-breite, breite, NA); Y = np.linspace(ey + oben, ey + unten, NT); a, y = np.meshgrid(A, Y); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 2).reshape(-1, 3)
        # Der Umriss ist ein Oval, außerhalb bleibt das Gesicht, wie es war
        e = (np.abs(a) / breite) ** 2.6 + (np.abs(y - ey - (oben + unten) / 2) / ((oben - unten) / 2)) ** 2.6
        loc, ri, _ = haut.ray.intersects_location(np.stack([0 * a, y, 0 * a + cz], 2).reshape(-1, 3) + d * .4, -d, multiple_hits=False)
        R = np.full(NA * NT, np.nan); R[ri] = np.hypot(loc[:, 0], loc[:, 2] - cz); R = R.reshape(NT, NA); R = np.where(np.isnan(R), np.nanmedian(R), R)
        innen = e < .9; F = R.copy(); F[innen] = R[~innen].mean()
        for _ in range(1500):
            m = F.copy(); m[1:-1, 1:-1] = (F[2:, 1:-1] + F[:-2, 1:-1] + F[1:-1, 2:] + F[1:-1, :-2]) / 4; F = np.where(innen, m, R)
        w = smooth(1., .35, e); F = F + .010 * w     # leicht gewölbt, sonst wirkt es eingefallen
        ex = abs(self.eye[0][0]); G = lambda cx, cy, sx, sy: np.exp(-((np.sin(a) * F - cx) / sx) ** 2 - ((y - cy) / sy) ** 2)
        my = np.array(next(p for p in self.parts if p['name'] == 'helper-upper-teeth')['P'])[:, 1].mean() - .004
        augen = G(ex, ey, .017, .012) + G(-ex, ey, .017, .012); nase = G(0, ey - .038, .010, .022)
        F = F - .0045 * augen + .004 * nase * (unten < -.05)
        halb = smooth(-.004, .010, np.sin(a) * F)
        if mund: F = F + halb * (.0035 * (G(.010, my + .006, .017, .0045) + G(.010, my - .007, .015, .005)) - .003 * G(.012, my, .022, .0022))
        Q = lambda r: np.stack([np.sin(a) * r, y, np.cos(a) * r + cz], 2).reshape(-1, 3)
        T = [t for i in range(NT - 1) for j in range(NA - 1) if min(e[i, j], e[i + 1, j], e[i, j + 1], e[i + 1, j + 1]) < 1. for t in ([i * NA + j, (i + 1) * NA + j, i * NA + j + 1], [i * NA + j + 1, (i + 1) * NA + j, (i + 1) * NA + j + 1])]
        q = Q(F + .0012); tief = lambda s: Q(F + .0012 - s) - q
        loch = G(0, my - .012, .020, .026) if unten < -.05 else 0 * a
        zug = np.stack([.010 * halb * G(.030, my, .016, .016), .011 * halb * G(.030, my, .016, .016), 0 * a], 2).reshape(-1, 3)
        mo = {'zu': tief(.0025 * augen), 'offen': tief(.010 * augen), 'laecheln': zug if mund else tief(.0025 * augen), 'schrei': tief(.024 * loch + .012 * augen) + np.stack([0 * a, -.010 * loch, 0 * a], 2).reshape(-1, 3)}
        W = np.zeros((len(q), len(BONES))); W[:, B['head']] = 1
        self.add('glatt', 'kopf', q, T, W, self.cyl(q, 0, cz, self.top, J['neck'][1] + self.spec.get('ausschnitt', -.01) - .06, .55), mo, rand=e.reshape(-1), halb=halb.reshape(-1))
        # Das alte Gesicht darunter
        from numpy import interp
        for p in self.parts:
            if p['name'] == 'glatt' or p['name'].startswith('hand'): continue
            c = p['P']; pa = np.arctan2(c[:, 0], c[:, 2] - cz); pr = np.hypot(c[:, 0], c[:, 2] - cz)
            i = (Y[0] - c[:, 1]) / (Y[0] - Y[-1]) * (NT - 1); j = (pa + breite) / (2 * breite) * (NA - 1); ok = (i > 0) & (i < NT - 1) & (j > 0) & (j < NA - 1)
            ii, jj = np.clip(i.astype(int), 0, NT - 1), np.clip(j.astype(int), 0, NA - 1); tiefe = np.where(ok, smooth(.97, .75, e[ii, jj]), 0); ziel = np.minimum(pr, F[ii, jj] - .013)
            r = pr + (ziel - pr) * tiefe; p['P'] = np.stack([np.sin(pa) * r, c[:, 1], np.cos(pa) * r + cz], 1)
            for name in p['morph']: p['morph'][name] = p['morph'][name] * (1 - tiefe)[:, None]

    def gesichtstuer(self, breite, oben, unten, weit=(1.65, .62, .20)):
        """Ein Gesicht als Tür (Pförtner), nach `zugewachsen`: Blatt mit Schlüsselloch, dahinter eine Höhle. Die Gesichtsformen öffnen sie: schrei, offen, laecheln (Winkel in `weit`)."""
        J, cz, ey = self.J, self.cz, self.eye[0][1]; g = next(p for p in self.parts if p['name'] == 'glatt'); mitte = ey + (oben + unten) / 2; hoch = (oben - unten) / 2
        # Lage in der Tür: innen < 1, oben rund wie ein Torbogen
        def e(P):
            a = np.arctan2(P[:, 0], P[:, 2] - cz) / breite; y = (P[:, 1] - mitte) / hoch; bogen = np.maximum(0, y - .35) / .65; return np.maximum(np.abs(a) ** 1.0 + 0 * y, np.where(y > .35, np.hypot(a, bogen), np.abs(y)))
        k = trimesh.Trimesh(g['P'], g['T'], process=False)
        def flaeche(a, y):
            d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); o = np.stack([0 * a, y, 0 * a + cz], 1) + d * .4; loc, ri, _ = k.ray.intersects_location(o, -d, multiple_hits=False); r = np.full(len(a), np.nan); r[ri] = np.hypot(loc[:, 0], loc[:, 2] - cz); return np.where(np.isnan(r), np.nanmedian(r), r)
        # Loch im Kopf und in der Haut darüber, Augen und Zähne fallen weg
        for p in self.parts:
            if p['name'] in ('glatt', 'kopf', 'rachen'): p['T'] = p['T'][(e(p['P'])[p['T']] > (.96 if p['name'] == 'glatt' else 1.03)).any(1) | (p['P'][p['T']][:, :, 2] < cz).any(1)]
            elif p['name'].startswith(('auge', 'helper')): p['P'] = p['P'] * [1, 1, 0] + [0, 0, cz - .02]; p['T'] = p['T'][:1]; p['morph'] = {n: 0 * m for n, m in p['morph'].items()}
        # Blatt: feines Gitter auf derselben Fläche, Füllungen eingelassen
        NA, NT = 45, 57; A, Y = np.meshgrid(np.linspace(-breite, breite, NA), np.linspace(ey + oben, ey + unten, NT)); a, y = A.ravel(), Y.ravel(); r = flaeche(a, y); u, v = a / breite, (y - mitte) / hoch
        q = np.stack([np.sin(a) * r, y, np.cos(a) * r + cz], 1); en = e(q); x = np.sin(a) * r; ly = y - (mitte - .004)
        loch = np.minimum(np.hypot(x, ly - .010) / .0085, np.maximum(np.abs(x) / np.interp(ly, [-.022, .006], [.0085, .0040]), np.abs(ly + .008) / .0145))
        tief = smooth(.86, .78, np.abs(u) ** 1.) * smooth(.88, .80, np.abs(v) + .12 * u * u) * smooth(.30, .36, np.abs(v + .02)); r2 = r + .0035 - .0040 * tief; n = lambda r: np.stack([np.sin(a) * r, y, np.cos(a) * r + cz], 1)
        T = np.array([t for i in range(NT - 1) for j in range(NA - 1) for t in ([i * NA + j, (i + 1) * NA + j, i * NA + j + 1], [i * NA + j + 1, (i + 1) * NA + j, (i + 1) * NA + j + 1])]); T = T[(en[T] < .985).all(1) & (loch[T] > 1).all(1)]; ids, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3)
        W = np.zeros((len(ids), len(BONES))); W[:, B['head']] = 1; r0 = float(np.median(r[np.abs(u) > .97])); angel = np.array([-np.sin(breite) * r0, 0, np.cos(breite) * r0 + cz])
        def auf(P, w): c, s = np.cos(w), np.sin(w); d = P - angel; return angel + np.stack([d[:, 0] * c + d[:, 2] * -s, d[:, 1], d[:, 0] * s + d[:, 2] * c], 1) - P
        from vorlagen import GESICHTSTUER as reihe
        uv = self.cyl(q[ids], 0, cz, self.top, J['neck'][1] + self.spec.get('ausschnitt', -.01) - .06, .55)
        for name, P, T_, isl, uv_ in (('tuer', n(r2)[ids], T, 'kopf', uv), ('innen', n(r - .0035)[ids], T[:, ::-1], 'auge', np.stack([.06 + .88 * (u[ids] * .5 + .5), .06 + .88 * (v[ids] * .5 + .5)], 1))):
            mo = {f: auf(P, w) if w else -.0030 * np.stack([np.sin(a[ids]), 0 * ids, np.cos(a[ids])], 1) for f, w in zip(reihe, (0., weit[1], weit[2], weit[0]))}
            self.add(name, isl, P, T_, W, uv_, mo, tu=u[ids], tv=v[ids], tl=loch[ids])
        # Kante des Blatts und Höhle dahinter
        NB, NH = 48, 7; w = np.linspace(-np.pi, np.pi, NB, endpoint=False); V = []
        def rand(k):
            c, s = np.cos(w), np.sin(w); m = np.maximum(np.abs(c), np.abs(s)) ** .8; yy = np.where(s > 0, s, s / m); aa = np.where(s > 0, c, c / m); return np.clip(aa, -1, 1) * breite * k, mitte + np.clip(yy, -1, 1) * hoch * k
        aa, yy = rand(1.02); rr = flaeche(aa, yy)
        for i in range(NH + 1):
            t = i / NH; k_ = np.cos(t * np.pi / 2) ** .45 if i < NH else .02; R = rr * (1 - t ** .8 * .80) + .001; V.append(np.stack([np.sin(aa) * rr * k_, mitte + (yy - mitte) * k_, np.cos(aa) * R + cz], 1))
        V = np.concatenate(V); T = np.array([x for i in range(NH) for j in range(NB) for b_ in [(j + 1) % NB] for x in ([i * NB + j, (i + 1) * NB + j, i * NB + b_], [i * NB + b_, (i + 1) * NB + j, (i + 1) * NB + b_])]); m = trimesh.Trimesh(V, T, process=False)
        if (m.face_normals[:, 2] * m.area_faces).sum() < 0: T = T[:, ::-1]
        W = np.zeros((len(V), len(BONES))); W[:, B['head']] = 1; self.add('rachen_h', 'mund', V, T, W, np.full((len(V), 2), [.1, .8]))
        rm = flaeche(np.array([0.]), np.array([mitte - .004]))[0]; self.tuerlage = dict(angel=[float(v) for v in angel], loch=[0., float(mitte - .004), float(rm + cz + .0035)], weit=list(map(float, (0., weit[1], weit[2], weit[0]))), auge=[0., float(mitte + .004), float(cz + rm * .52)])

    def dutt(self, hoch, radius):
        """Haarknoten am Hinterkopf, aus zwei ineinander gedrehten Lagen."""
        P, J = self.P, self.J; y0 = self.eye[0][1] + hoch; m = trimesh.Trimesh(P, tri([f for f in self.G['body'] if min(P[f][:, 1]) > J['neck'][1]]), process=False)
        loc, _, _ = m.ray.intersects_location([[0, y0, self.cz - .4]], [[0, 0, 1]], multiple_hits=False); c = np.array([0, y0, loc[0, 2] - radius * .55]); n, k = 28, 14; Q, U, T = [], [], []
        for i in range(k + 1):
            for j in range(n):
                p, a = np.pi * i / k, 2 * np.pi * j / n; r = radius * (1 + .10 * np.sin(3 * a + 5 * np.cos(p)) + .03 * np.sin(11 * a + 9 * np.cos(p)))
                Q.append(c + r * np.array([np.sin(p) * np.cos(a), np.sin(p) * np.sin(a), -np.cos(p) * .75])); U.append((j / n, .1 + .8 * i / k))
        for i in range(k):
            for j in range(n): a, b, e, f = i * n + j, i * n + (j + 1) % n, (i + 1) * n + j, (i + 1) * n + (j + 1) % n; T += [[a, b, e], [b, f, e]]
        W = np.zeros((len(Q), len(BONES))); W[:, B['head']] = 1; self.add('haar_dutt', 'haar', Q, T, W, U)

    def haare(self, art, name='haar'):
        """Frisur als Schale über dem Schädel. Der Rand folgt einer Haarlinie je Richtung. """
        P, J = self.P, self.J
        fs = [f for f in self.G['body'] if min(P[f][:, 1]) > J['neck'][1] and max(abs(P[f][:, 0])) < 0.2]
        skull = trimesh.Trimesh(P, tri(fs), process=False)
        ey = self.eye[0][1]; cz = self.cz; top = self.top
        c = np.array([0, ey + 0.035, cz])
        NA, NT = 56, 18
        th = (np.arange(NA) / NA * 2 - 1) * np.pi; deg = np.degrees(np.abs(th))
        L = np.interp(deg, *zip(*art['linie'])) + ey     # Höhe des Rands
        dick = np.interp(deg, *zip(*art['dicke']))
        rows = []
        fall = art.get('fall', 0)
        for k in range(NT + 1):
            t = k / NT
            # Polwinkel vom Scheitel, unten senkrecht
            y = top + (L - top) * (1 - np.cos(t * np.pi / 2) if t < 1 else 1) ** 1.0
            y = top + 0.0 + (L - top) * np.sin(t * np.pi / 2) ** 1.7
            d = np.stack([np.sin(th), np.zeros(NA), np.cos(th)], 1)
            o = np.stack([np.zeros(NA), np.minimum(y, top - 0.004), np.full(NA, cz)], 1) + d * 0.4
            loc, ri, _ = skull.ray.intersects_location(o, -d, multiple_hits=False)
            R = np.full(NA, 0.02); R[ri] = np.hypot(loc[:, 0], loc[:, 2] - cz)
            rows.append((y, R))
        Y = np.array([r[0] for r in rows]); R = np.array([r[1] for r in rows])
        R[0] = 0
        # Ohren glätten: Radius je Zeile über die Nachbarn mitteln, Haar fällt unter der breitesten Stelle senkrecht
        for _ in range(3): R[1:] = np.minimum(R[1:], (np.roll(R[1:], 1, 1) + np.roll(R[1:], -1, 1)) / 2 + 0.002)
        for k in range(1, NT + 1):
            m = np.maximum(R[k], R[k - 1] * art.get('halt', 0.0)); R[k] = m
        t = np.linspace(0, 1, NT + 1)[:, None]
        rand = smooth(1.0, art.get('rand', 0.72), t)
        kante = art.get('kante', 0.25)
        strand = np.sin(th * 23 + 2 * np.sin(th * 5)) * 0.55 + np.sin(th * 41 + 1.7) * 0.45
        D = dick[None] * (kante + (1 - kante) * rand) + strand[None] * art.get('straehne', 0.0018) * smooth(0.35, 0.7, t)
        side = art.get('scheitel', 0)
        if side:
            x = np.sin(th)[None] * R; D -= 0.007 * np.exp(-((x - side) / 0.007) ** 2) * (np.cos(th)[None] > -0.2) * smooth(1.0, 0.8, t)
        Rr = R + D; Rr[0] = 0
        yy = Y + dick[None] * (1 - smooth(0, 0.55, t)) * 0.9
        yy[-1] += strand * art.get('zacken', 0.0) + art.get('zacken', 0.0) * 0.8 * np.sin(th * 13)
        Q = np.stack([np.sin(th)[None] * Rr, yy, np.cos(th)[None] * Rr + cz], 2)
        inn = np.stack([np.sin(th) * (R[-1] - 0.004), yy[-1] + 0.012, np.cos(th) * (R[-1] - 0.004) + cz], 1)
        Q = np.concatenate([Q, inn[None]]).reshape(-1, 3); nr = NT + 2; T = []
        for a in range(nr - 1):
            for b in range(NA):
                d = (b + 1) % NA; f = [[a * NA + b, (a + 1) * NA + b, a * NA + d], [a * NA + d, (a + 1) * NA + b, (a + 1) * NA + d]]
                T += f[1:] if a == 0 else f
        Wq = np.zeros((len(Q), len(BONES))); low = smooth(J['neck'][1] + 0.09, J['neck'][1] - 0.02, Q[:, 1])
        Wq[:, B['head']] = 1 - 0.7 * low; Wq[:, B['spine']] = 0.7 * low
        uv = np.stack([np.tile(np.arange(NA) / NA, nr), np.repeat(np.minimum(np.arange(nr) / NT, 1), NA)], 1)
        self.add(name, 'schale', Q, T, Wq, uv)
        rng = np.random.default_rng(5)
        for s in range(art.get('straehnen', 0)):
            # einzelne nasse Strähnen, die über die Frisur hinaus hängen, auch vor dem Gesicht
            a = rng.uniform(-np.pi, np.pi) if s >= art.get('gesicht', 0) else rng.uniform(-1.0, 0.12)
            if art.get('frei') and abs(a) < art['frei']: a = np.sign(a) * (art['frei'] + abs(a) * .6)
            front = abs(a) < 1.0; ln = rng.uniform(*art['laenge']); w0 = rng.uniform(0.0035, 0.008); n = 9; V = []; ph = rng.uniform(0, 6)
            for k in range(n + 1):
                t = k / n; y = top + 0.006 - 0.05 * t - (t ** 1.25) * ln
                o = np.array([0, min(y, top - 0.004), cz]); d = np.array([np.sin(a), 0, np.cos(a)])
                loc, _, _ = skull.ray.intersects_location([o + d * 0.4], [-d], multiple_hits=False)
                rr = np.hypot(loc[0, 0], loc[0, 2] - cz) if len(loc) and y > ey - 0.1 else 0
                last = max(rr + 0.012 * min(1, 4 * t), (V[-1][3] if V else 0.0) * (1.0 if y > ey - 0.13 or front else 0.985))
                aa = a + 0.05 * np.sin(t * 6 + ph)
                tw = aa + 0.5 * np.sin(t * 4 + ph); w = w0 * (1 - 0.75 * t ** 2)
                p = np.array([np.sin(aa) * last, y, np.cos(aa) * last + cz]); sd = np.array([np.cos(tw), 0, -np.sin(tw)]) * w
                V.append((p - sd, p + sd, 0, last))
            Q = np.array([x for v in V for x in v[:2]]); T = []
            for k in range(n): b = 2 * k; T += [[b, b + 2, b + 1], [b + 1, b + 2, b + 3]]
            Wq = np.zeros((len(Q), len(BONES))); low = smooth(J['neck'][1] + 0.03, J['neck'][1] - 0.15, Q[:, 1]); Wq[:, B['head']] = 1 - 0.6 * low; Wq[:, B['spine']] = 0.6 * low
            uu = rng.uniform(0.1, 0.9)
            self.zweiseitig(f'str{s}', 'haar', Q, np.array(T), Wq, np.stack([np.tile([uu, uu + 0.03], n + 1), np.repeat(np.linspace(0, 1, n + 1), 2)], 1))


    def bart(self, laenge, breite):
        """Vollbart als geschlossene Form: oben liegt er auf Wange, Lippe und Kinn, darunter hängt er frei über die Brust. Dazu Schnurrbart und lose Strähnen."""
        P, J = self.P, self.J
        fs = [f for f in self.G['body'] if min(P[f][:, 1]) > J['neck'][1] - 0.02 and max(abs(P[f][:, 0])) < 0.13]
        skull = trimesh.Trimesh(P, tri(fs), process=False); cz = self.cz; ey = self.eye[0][1]
        zahn = np.array(next(p for p in self.parts if p['name'] == 'helper-upper-teeth')['P']); my = zahn[:, 1].mean() - 0.004
        def vorn(x, y):
            """Gesichtsfläche von vorn: z an der Stelle x, y."""
            loc, _, _ = skull.ray.intersects_location([[x, y, cz + 0.5]], [[0, 0, -1]], multiple_hits=False)
            return loc[0, 2] if len(loc) else None
        def rund(a, y):
            d = np.array([np.sin(a), 0, np.cos(a)]); loc, _, _ = skull.ray.intersects_location([[d[0] * .4, y, cz + d[2] * .4]], [-d], multiple_hits=False)
            return np.hypot(loc[0, 0], loc[0, 2] - cz) if len(loc) else 0.05
        lippe = P[np.unique(np.concatenate(fs))]; kinn_y = my - 0.052
        jaw = self.morph['schrei'][np.argmin(np.linalg.norm(P[:13380] - np.array([0, kinn_y + .012, vorn(0, kinn_y + .012)]), axis=1))]
        NA, NT = 41, 22; A = np.linspace(-1.36, 1.36, NA); rng = np.random.default_rng(8)
        locke = np.sin(A * 21 + 2 * np.sin(A * 5)) * .6 + np.sin(A * 47 + 1.1) * .4
        zipfel = 1 + .10 * np.sin(A * 9 + .6) + .09 * np.sin(A * 23)
        V = np.zeros((2, NT + 1, NA, 3)); vv = np.zeros((2, NT + 1, NA)); chin_z = vorn(0, kinn_y + .01)
        for j, a in enumerate(A):
            q = abs(a) / 1.36; oben = my - .013 + (ey - .012 - my) * smooth(.34, .97, q); r0 = 0
            seite = 1 - q ** 2.2
            unten = kinn_y - laenge * (.16 + .84 * seite) * zipfel[j]
            for k in range(NT + 1):
                t = k / NT; y = oben + (unten - oben) * t ** 1.15
                g = np.clip((kinn_y + .02 - y) / (kinn_y + .02 - unten), 0, 1)     # 0 am Gesicht, 1 an der Spitze
                r = rund(a, max(y, kinn_y + .008)); r0 = max(r, r0 * .985) if g == 0 else r0
                x, z = np.sin(a) * r0, np.cos(a) * r0 + cz
                # Unter dem Kinn wird er schmal und folgt der Brust nach vorn unten
                sx = np.sign(a) * breite * q ** .8 * (1 - .72 * g ** 1.5); m = smooth(0, .3, g)
                x = x * (1 - m) + sx * m; z = z * (1 - m) + (chin_z - .012 - .035 * q ** 2 + .035 * np.sin(g * 2.4) - .02 * g) * m
                dick = (.004 + .017 * smooth(0, .25, t)) * (1 - .55 * g) * (1 - .8 * q ** 6) + .0042 * locke[j] * smooth(.05, .4, t)
                n = np.array([np.sin(a) * (1 - .6 * m), 0, np.cos(a)]); n /= np.linalg.norm(n)
                V[0, k, j] = np.array([x, y, z]) + n * dick; V[1, k, j] = np.array([x, y, z]) - n * (.006 + .016 * m * (1 - g)); vv[:, k, j] = t
        # Vorder- und Rückseite an allen Rändern verbinden
        V[1, NT] = V[0, NT] - np.array([0, 0, .001]); I = lambda s, k, j: s * (NT + 1) * NA + k * NA + j; T = []
        for k in range(NT):
            for j in range(NA - 1):
                a, b, c, d = I(0, k, j), I(0, k, j + 1), I(0, k + 1, j), I(0, k + 1, j + 1); T += [[a, c, b], [b, c, d]]
                a, b, c, d = I(1, k, j), I(1, k, j + 1), I(1, k + 1, j), I(1, k + 1, j + 1); T += [[a, b, c], [b, d, c]]
            for j, w in ((0, 1), (NA - 1, -1)):
                a, b, c, d = I(0, k, j), I(1, k, j), I(0, k + 1, j), I(1, k + 1, j); T += [[a, b, c], [b, d, c]][::w] if w > 0 else [[a, c, b], [b, c, d]]
        def anhaengen(name, Q, T, uv, beide=False):
            Q = np.asarray(Q); W = np.zeros((len(Q), len(BONES))); low = smooth(kinn_y - .06, kinn_y - laenge * .95, Q[:, 1]); W[:, B['head']] = 1 - .85 * low; W[:, B['spine']] = .85 * low
            mo = {'schrei': jaw[None] * (smooth(my - .008, kinn_y + .012, Q[:, 1]) * (1 - .55 * low))[:, None]}
            for h, t in (('_v', T), ('_h', np.asarray(T)[:, ::-1])) if beide else (('', T),): self.add(name + h, 'haar', Q, t, W, uv, mo)
        uv = np.stack([np.tile(np.linspace(.12, .88, NA), 2 * (NT + 1)), np.clip(vv.reshape(-1) * .9 + .08, 0, 1)], 1)
        anhaengen('bart', V.reshape(-1, 3), T, uv)
        # Schnurrbart: wächst über den Mund und mündet in den Bart
        N, M = 25, 7; Q, U, T = [], [], []
        for s in (0, 1):
            for k in range(M + 1):
                for j in range(N):
                    u = j / (N - 1) * 2 - 1; t = k / M; x = u * .037; y0 = my + .0185 - .017 * abs(u) ** 1.6; y = y0 - (.027 + .020 * abs(u) + .003 * np.sin(j * 2.3)) * t
                    z = max(vorn(x, y) or 0, (vorn(x, y0) or 0) - .004); d = (.0015 + .0085 * np.sin(np.pi * min(1, t * .62 + .1))) * (1 - .55 * abs(u) ** 3) * (1 - .35 * np.exp(-(u / .07) ** 2)) + .0012 * np.sin(j * 1.9)
                    Q.append((x, y, z + (d if s == 0 else -.004))); U.append((.5 + u * .3, .25 + t * .5))
        H = (M + 1) * N
        for k in range(M):
            for j in range(N - 1):
                a, b, c, d = k * N + j, k * N + j + 1, (k + 1) * N + j, (k + 1) * N + j + 1; T += [[a, c, b], [b, c, d]]
        for j in range(N - 1): a = M * N + j; T += [[a, a + H, a + 1], [a + 1, a + H, a + 1 + H]]
        for k in range(M):
            for j, w in ((0, 0), (N - 1, 1)): a, c = k * N + j, (k + 1) * N + j; T += [[a, a + H, c], [c, a + H, c + H]] if not w else [[a, c, a + H], [c, c + H, a + H]]
        anhaengen('bart_oben', Q, T, np.array(U))
        for i in range(30):
            # lose Haare am Rand und an der Spitze
            a = rng.uniform(-1, 1); j = int((a * .5 + .5) * (NA - 1)); k0 = rng.integers(5, 12); w0 = rng.uniform(.0018, .0042); Q = []; ph = rng.uniform(0, 6); extra = rng.uniform(.0, .05); n = 7
            for k in range(n + 1):
                t = k / n; f = k0 + (NT - k0) * t; c = V[0, int(f), j] * (1 - f % 1) + V[0, min(NT, int(f) + 1), j] * (f % 1)
                c = c + np.array([.006 * np.sin(t * 5 + ph) + np.sign(a) * .010 * t, -extra * t ** 2, .004 + .004 * np.sin(t * 4 + ph)]); w = np.array([w0 * (1 - .8 * t ** 2), 0, 0]); Q += [c - w, c + w]
            uu = rng.uniform(.1, .85); anhaengen(f'str_b{i}', Q, [x for k in range(n) for x in ([2 * k, 2 * k + 2, 2 * k + 1], [2 * k + 1, 2 * k + 2, 2 * k + 3])], np.stack([np.tile([uu, uu + .02], n + 1), np.repeat(np.linspace(.1, .95, n + 1), 2)], 1), True)


def schreiben(fig, out, name):
    P = np.concatenate([p['P'] for p in fig.parts]); n = 0; T = []
    for p in fig.parts: T.append(p['T'] + n); n += len(p['P'])
    T = np.concatenate(T); W = np.concatenate([p['W'] for p in fig.parts]); UV = np.concatenate([p['uv'] for p in fig.parts]) / [S, hoehe(fig.spec)]
    UV = np.clip(np.stack([UV[:, 0], 1 - UV[:, 1]], 1), 0, 1)
    # Normalen über Nähte hinweg glätten: gleiche Punkte desselben Teils zusammen, sonst sieht man die Naht
    N = np.zeros_like(P); q = np.concatenate([np.full(len(p['P']), i) for i, p in enumerate(fig.parts)])
    grp = {'handL1': 'handL0', 'handR1': 'handR0', 'fussL1': 'fussL0', 'fussR1': 'fussR0', 'armL': 'rumpf', 'armR': 'rumpf'}
    ix = {p['name']: i for i, p in enumerate(fig.parts)}
    q = np.array([ix[grp.get(p['name'], p['name'])] for p in fig.parts])[q]
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])
    key = np.concatenate([q[:, None], np.round(P * 2e4)], 1).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); acc = np.zeros((inv.max() + 1, 3))
    for k in range(3): np.add.at(acc, inv[T[:, k]], fn)
    N = acc[inv]; o_ = 0
    for p in fig.parts:
        if 'N' in p['attr']: N[o_:o_ + len(p['P'])] = p['attr']['N']   # Haare: weiche Normalen der Frisur statt der Karte
        o_ += len(p['P'])
    N[np.linalg.norm(N, axis=1) < 1e-12] = (0, 0, 1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    if 'bild' in fig.spec:
        # Das Lid liegt offen eingefaltet, seine Normalen zeigten ins Auge und machten jedes Blinzeln zu zwei schwarzen Löchern. Es behält die des geschlossenen Auges
        i = [p['name'] for p in fig.parts].index('kopf'); a = sum(len(p['P']) for p in fig.parts[:i]); k = fig.parts[i]; zu = k['morph']['zu']; Q = k['P'] + zu; e = np.array(fig.eye); r = Q[:, None] - e[None]; j = np.linalg.norm(r, axis=2).argmin(1); r = r[np.arange(len(Q)), j]; r /= np.linalg.norm(r, axis=1, keepdims=True) + 1e-9
        w = smooth(.0010, .0035, np.linalg.norm(zu, axis=1))[:, None]; m = N[a:a + len(Q)] * (1 - w) + r * w; N[a:a + len(Q)] = m / (np.linalg.norm(m, axis=1, keepdims=True) + 1e-12)
    o = np.argsort(-W, 1)[:, :4]; w4 = np.take_along_axis(W, o, 1); w4 /= w4.sum(1, keepdims=True)
    w4 = np.round(w4 * 255).astype(int); w4[:, 0] += 255 - w4.sum(1)
    lo, hi = P.min(0), P.max(0)
    blocks = []; head = dict(vertices=len(P), triangles=len(T), min=lo.tolist(), max=hi.tolist(), bones=BONES, parent=PARENT, joints=[fig.J[b].tolist() for b in BONES], eye=float(fig.eye[0][1]), top=float(fig.top), face=[0, float(fig.eye[0][1]), float(fig.eye[0][2] + 0.02)], parts={}, morphs=[], blocks={}, **({'schild': fig.schildlage()} if 'tracht' in fig.spec else {}), **({'tuer': fig.tuerlage} if 'tuer' in fig.spec else {}))
    def blk(k, a):
        head['blocks'][k] = sum(len(b) for b in blocks); b = a.tobytes(); blocks.append(b + b'\0' * (-len(b) % 4))
    blk('position', np.round((P - lo) / (hi - lo) * 65535).astype('<u2')); blk('normal', np.round(N * 127).astype('i1')); blk('uv', np.round(UV * 65535).astype('<u2'))
    blk('skinIndex', o.astype('u1')); blk('skinWeight', w4.astype('u1')); blk('index', T.astype('<u2'))
    # Grobes Netz für die Ferne: dieselben Punkte, weniger Dreiecke
    G = []; n = 0
    for p in fig.parts:
        k = {'glatt': .15, 'tuer': .12, 'innen': 0, 'kopf': .13, 'rachen': 0, 'haar_i': 0, 'haar_b': 0, 'haar': .28 if 'tracht' in fig.spec else .4, 'bart': .12 if 'tracht' in fig.spec else .4, 'hand': .11 if 'tracht' in fig.spec else .12, 'auge': .3, 'helper': 0, 'stulpe': 0, 'rumpf': .35, 'arm': .25, 'saum': .5 if 'tracht' in fig.spec else 1, 'bein': .25 if 'tracht' in fig.spec else .3, 'schuh': .12, 'fuss': .14, 'str': .25 if 'tracht' in fig.spec else .5}
        f = getattr(fig, 'fernteil', {}).get(p['name'][2:]) if p['name'].startswith('x_') else next((x for a, x in k.items() if p['name'].startswith(a)), 1)
        if 'fern' in p: G.append(p['T'][p['fern']] + n); f = 0
        if f: G.append((vereinfachen(p['P'], p['T'], int(len(p['T']) * f)) if f < 1 else p['T']) + n)
        n += len(p['P'])
    G = np.concatenate(G); head['far'] = len(G); blk('far', G.astype('<u2'))
    n = 0
    for p in fig.parts: head['parts'][p['name']] = [n, len(p['P'])]; n += len(p['P'])
    for m in fig.morph:
        d = np.concatenate([p['morph'][m] for p in fig.parts]); used = np.where(np.abs(d).max(1) > 2e-5)[0]; k = float(np.abs(d).max())
        head['morphs'].append(dict(name=m, count=len(used), scale=k)); blk(f'{m}:i', used.astype('<u2')); blk(f'{m}:d', np.round(d[used] / k * 32767).astype('<i2'))
    h = json.dumps(head).encode(); h += b' ' * (-len(h) % 4)
    open(f'{out}/{name}.bin', 'wb').write(struct.pack('<I', len(h)) + h + b''.join(blocks))
    print(name, len(P), 'Punkte', len(T), 'Dreiecke, fern', len(G), os.path.getsize(f'{out}/{name}.bin') // 1024, 'KB')
    return P, T, N


def main():
    from vorlagen import FIGUREN
    src, out, *names = sys.argv[1:]
    os.makedirs(out, exist_ok=True)
    alle = names or list(FIGUREN)
    if len(alle) > 1:
        # Vier auf einmal, jede in einem eigenen Prozess
        from concurrent.futures import ThreadPoolExecutor
        import subprocess
        with ThreadPoolExecutor(4) as ex: r = list(ex.map(lambda n: subprocess.run([sys.executable, __file__, src, out, n]).returncode, alle))
        sys.exit(max(r))
    mh = MH(src)
    for name in alle:
        fig = Figur(mh, FIGUREN[name]); fig.bauen()
        P, T, N = schreiben(fig, out, name)
        im = malen.oberflaeche(fig, P, T, N, FIGUREN[name])
        for stufe, bild in im.items() if isinstance(im, dict) else (('', im),): bild.save(f'{out}/{name}{stufe}.webp', quality=86, method=6, exact=True)


if __name__ == '__main__': main()
