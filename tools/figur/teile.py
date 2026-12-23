"""Was die Gäste am Körper tragen und was echte Form hat: Kragen, Revers, Krawatte, Knöpfe, Taschen, Gürtel, Brille, Bart, Frisur.

Alles liegt auf dem fertigen Stoff auf. Jedes Teil heißt `x_…` und bekommt ein eigenes Feld auf der Oberfläche, dazu einen Anstrich
(Muster und Farben, gemalt in stoffe.py). Paare werden links gebaut und gespiegelt, sie teilen sich das Feld.
"""
import numpy as np
import trimesh
from scipy.spatial import cKDTree
from vereinfachen import vereinfachen
from haar import Haar

DICHTE = 800  # Bildpunkte je Meter


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def beschneiden(P, T, s, *mehr):
    """Schneidet ein Netz gerade ab, behalten wird s > 0. `mehr` sind weitere Werte je Punkt."""
    s = np.where(np.abs(s) < .0025, 0., s); A = [np.asarray(P, float), *[np.asarray(m, float) for m in mehr]]; neu = {}; N = len(P); add = []; out = []
    def kante(a, b):
        k = (min(a, b), max(a, b))
        if k not in neu:
            t = s[a] / (s[a] - s[b]); neu[k] = N + len(add); add.append([x[a] * (1 - t) + x[b] * t for x in A])
        return neu[k]
    for t in T:
        d = s[t]
        if (d >= 0).all():
            if d.max() > 0: out.append(list(t))
            continue
        if d.max() <= 0: continue
        poly = []
        for i in range(3):
            a, b = t[i], t[(i + 1) % 3]
            if s[a] >= 0: poly.append(a)
            if s[a] * s[b] < 0: poly.append(kante(a, b))
        out += [[poly[0], poly[i], poly[i + 1]] for i in range(1, len(poly) - 1)]
    A = [np.concatenate([x, np.array([a[i] for a in add])]) if add else x for i, x in enumerate(A)]
    ids, inv = np.unique(np.array(out), return_inverse=True)
    return [A[0][ids], inv.reshape(-1, 3), *[x[ids] for x in A[1:]]]


def teilen(T, *A):
    """Jedes Dreieck in vier."""
    E = np.sort(np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]), 1); u, inv = np.unique(E, axis=0, return_inverse=True); n = len(T); N = len(A[0]); m = inv.ravel().reshape(3, n) + N
    a, b, c = T.T; ab, bc, ca = m
    return [np.concatenate([np.stack(x, 1) for x in ((a, ab, ca), (ab, b, bc), (ca, bc, c), (ab, bc, ca))]), *[np.concatenate([x, (x[u[:, 0]] + x[u[:, 1]]) / 2]) for x in A]]


class Teile(Haar):
    """Zusatz für bauen.Figur."""

    def tuch_fertig(self, B):
        """Nach der Kleidung: Stoffflächen abtasten, damit Teile darauf liegen können."""
        self.B = B; self.regale = [[524, 1036, 0, 524, 1012, 1132 if self.spec.get('barfuss') else 1272], [636, 380, 0, 636, 1012, 472]]; self.anstrich = {}; self.fernteil = {}
        S, N, V, W = [], [], [], []
        for p in self.parts:
            if p['name'] not in ('rumpf', 'saum'): continue
            T = p['T']
            if 'innen' in p['attr']: T = T[p['attr']['innen'][T].max(1) == 0]
            m = trimesh.Trimesh(p['P'], T, process=False); q, f = trimesh.sample.sample_surface(m, 60000, seed=3); S.append(q); N.append(m.face_normals[f]); V.append(p['P']); W.append(p['W'])
        self.S, self.N = np.concatenate(S), np.concatenate(N); vorn = self.N[:, 2] > .05
        self.baum = cKDTree(self.S); self.Sv = self.S[vorn]; self.Nv = self.N[vorn]; self.baum_vorn = cKDTree(self.Sv[:, :2])
        self.VW = np.concatenate(W); self.baum_w = cKDTree(np.concatenate(V))

    def vorn(self, x, y, k=24):
        """Punkt und Normale des Stoffs, von vorn gesehen."""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); d, i = self.baum_vorn.query(np.stack([x, y], -1), k=k); w = 1 / (d + .004)[..., None]; w /= w.sum(-2, keepdims=True)
        n = (self.Nv[i] * w).sum(-2); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        return np.stack([x, y, (self.Sv[i] * w).sum(-2)[..., 2]], -1), n

    def nah(self, p, k=24):
        d, i = self.baum.query(p, k=k); w = 1 / (d + .004)[..., None]; w /= w.sum(-2, keepdims=True); n = (self.N[i] * w).sum(-2)
        return (self.S[i] * w).sum(-2), n / np.linalg.norm(n, axis=-1, keepdims=True)

    def gewicht(self, P):
        d, i = self.baum_w.query(P, k=6); w = 1 / (d + .003)[..., None]; return (self.VW[i] * w).sum(1) / w.sum(1)

    def kopfgewicht(self, n):
        W = np.zeros((n, len(self.B))); W[:, self.B['head']] = 1; return W

    def feld(self, w, h):
        """Freies Feld auf der Oberfläche für w mal h Meter. Lange Teile liegen quer."""
        w, h = max(10, min(480, w * DICHTE)), max(10, min(225, h * DICHTE)); 
        for versuch in range(12):
            for g in self.regale:
                x, y, r, x0, x1, y1 = g
                if x + w > x1: x, y, r = x0, y + r + 5, 0
                if x + w <= x1 and y + h <= y1: g[:3] = [x + w + 5, y, max(r, h)]; return (x, y, w, h)
            w, h = w * .85, h * .85
        raise ValueError('Kein Platz mehr auf der Oberfläche')

    def platte(self, name, Q, dick, anstrich, paar=False, W=None, fern=.22, N=None, unterseite=False):
        """Gitter Q (Zeilen, Spalten, 3) als Stoffstück mit Dicke. Q ist die Oberseite."""
        Q = np.asarray(Q, float); a, b, _ = Q.shape
        du = np.gradient(Q, axis=1); dv = np.gradient(Q, axis=0); n = np.cross(dv, du) if N is None else N; n = n / (np.linalg.norm(n, axis=2, keepdims=True) + 1e-12)
        lu = np.concatenate([np.zeros((a, 1)), np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=2), 1)], 1); lv = np.concatenate([np.zeros((1, b)), np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=2), 0)], 0)
        quer = lv.max() > lu.max(); g, h = np.meshgrid(np.linspace(0, 1, b), np.linspace(0, 1, a)); uv = np.stack([h, g] if quer else [g, h], 2) * .96 + .02
        rand = np.minimum(np.minimum(lu, lu[:, -1:] - lu), np.minimum(lv, lv[-1:] - lv)); I = np.arange(a * b).reshape(a, b)
        T = np.concatenate([np.stack([I[:-1, :-1], I[1:, :-1], I[:-1, 1:]], 2).reshape(-1, 3), np.stack([I[:-1, 1:], I[1:, :-1], I[1:, 1:]], 2).reshape(-1, 3)])
        if N is None:
            aus = Q - np.array([0, 0, self.hz if hasattr(self, 'hz') else 0.]); aus = aus * [1, 0, 1]
            if (n * aus).sum() < 0: n = -n; T = T[:, ::-1]
        else:
            f = Q.reshape(-1, 3)[T]; 
            if (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * n.reshape(-1, 3)[T[:, 0]]).sum() < 0: T = T[:, ::-1]
        U = (Q - n * dick).reshape(-1, 3); P = np.concatenate([Q.reshape(-1, 3), U]); k = a * b
        ring = np.concatenate([I[0, :], I[1:, -1], I[-1, -2::-1], I[-2:0:-1, 0]]); nx = np.roll(ring, -1); R = np.concatenate([np.stack([ring, nx, ring + k], 1), np.stack([nx, nx + k, ring + k], 1)])
        # Umlaufsinn des Rands nach dem ersten Randdreieck richten
        e = {(t[i], t[(i + 1) % 3]) for t in T for i in range(3)}
        if (ring[0], nx[0]) in e: R = R[:, ::-1]
        T = np.concatenate([T, R, T[:, ::-1] + k] if unterseite else [T, R]); uv = np.concatenate([uv.reshape(-1, 2)] * 2); at = dict(mu=np.tile(lu.ravel(), 2), mv=np.tile(lv.ravel(), 2), rand=np.concatenate([rand.ravel(), 0 * rand.ravel()]))
        f = self.feld(*((lv.max(), lu.max()) if quer else (lu.max(), lv.max())))
        self.anstrich[name] = anstrich; self.fernteil[name] = fern
        for s, L in ((1, 'L'), (-1, 'R')) if paar else ((1, ''),):
            X = P * [s, 1, 1]; self.fernteil[name + L] = fern; self.anstrich[name + L] = anstrich
            self.add('x_' + name + L, f, X, T[:, ::s], self.gewicht(X) if W is None else np.tile(W, (len(X), 1)), uv, None, **at)

    # ------------------------------------------------------------ Stoffteile

    def halsring(self, a, y):
        """Abstand der Halsoberfläche von der Halsmitte in Richtung a (0 ist vorn)."""
        if not hasattr(self, '_hals'):
            P = self.P; fs = [f for f in self.G['body'] if abs(P[f][:, 0]).max() < .14 and P[f][:, 1].min() > self.J['neck'][1] - .1]
            self._hals = trimesh.Trimesh(P, np.array([[f[0], f[i], f[i + 1]] for f in fs for i in range(1, len(f) - 1)]), process=False)
            v = P[:13380]; v = v[np.abs(v[:, 1] - self.J['neck'][1] - .035) < .012]; v = v[np.abs(v[:, 0]) < .09]; self.hz = (v[:, 2].min() + v[:, 2].max()) / 2
        a, y = np.broadcast_arrays(np.asarray(a, float), np.asarray(y, float)); d = np.stack([np.sin(a), 0 * a, np.cos(a)], -1).reshape(-1, 3); o = np.stack([0 * a, y, 0 * a + self.hz], -1).reshape(-1, 3)
        loc, i, _ = self._hals.ray.intersects_location(o + d * .3, -d, multiple_hits=False); r = np.full(len(d), .058); r[i] = np.hypot(loc[:, 0], loc[:, 2] - self.hz)
        return np.minimum(r, .085).reshape(a.shape)

    def kragen(self, name, anstrich, luecke=.16, breite=.045, spitze=.04, hoch=.032, ab=.008, dick=.003, tief=0., schmal=.35):
        """Umgelegter Kragen: steht am Hals, fällt über die Schulter. `spitze` verlängert ihn vorn, `luecke` ist der halbe offene Winkel."""
        ny = self.J['neck'][1]; A = np.linspace(luecke, np.pi, 30); M = 8; Q = np.zeros((M + 1, 30, 3)); hinten = smooth(.6, 2.6, A)
        y0 = ny + hoch + .014 * hinten - tief * smooth(1.3, luecke, A); r0 = np.minimum(self.halsring(A, y0), self.halsring(A, y0 - .012) + .004) + .005
        rich = np.stack([np.sin(A), 0 * A, np.cos(A)], 1); p = np.stack([rich[:, 0] * r0, y0, rich[:, 2] * r0 + self.hz], 1); Q[0] = p
        w = breite + spitze * np.exp(-((A - luecke) / schmal) ** 2)
        # Erst über die Kante, dann dem Stoff nach
        fall = np.stack([rich[:, 0] * .75 + .25 * np.exp(-((A - luecke) / .5) ** 2), -.9 + .25 * hinten, rich[:, 2] * .55], 1); fall /= np.linalg.norm(fall, axis=1, keepdims=True); knick = r0 + ab + .004
        Q[1] = np.stack([rich[:, 0] * (r0 + ab * .5), y0 + .004, rich[:, 2] * (r0 + ab * .5) + self.hz], 1); p = np.stack([rich[:, 0] * knick, y0 - .002, rich[:, 2] * knick + self.hz], 1); Q[2] = p
        for k in range(3, M + 1):
            p = p + fall * (w / (M - 2))[:, None]; s, n = self.nah(p); d = ((p - s) * n).sum(1); p = p + n * np.maximum(0, ab - d)[:, None] - n * np.maximum(0, np.minimum(d - ab, .004))[:, None]; Q[k] = p
        for _ in range(3): Q[2:-1] = (Q[1:-2] + 2 * Q[2:-1] + Q[3:]) / 4
        for _ in range(2): Q[3:, 1:-1] = (Q[3:, :-2] + 2 * Q[3:, 1:-1] + Q[3:, 2:]) / 4
        self.platte(name, Q, dick, anstrich, True, fern=.16)

    def rollkragen(self, anstrich, hoch=.075, dick=.011):
        """Umgeschlagener Rollkragen."""
        ny = self.J['neck'][1]; A = np.linspace(-np.pi, np.pi, 49); prof = [(-.030, .014), (-.012, .010), (.004, .010), (.010, .015), (.018, .016), (.6, .013), (.93, .012), (1., .006), (.97, .001), (.8, -.002)]; Q = []
        neig = .012 * -np.cos(A)
        for h, d in prof:
            y = ny + .012 + (h if h < .03 else .02 + (hoch - .02) * h) + neig; r = np.max([self.halsring(A, y), np.roll(self.halsring(A, y), 1), np.roll(self.halsring(A, y), -1)], 0); r = (r + np.roll(r[:-1], 1)[np.r_[0:48, 0]]) / 2 + d * dick / .011
            r0 = r if not Q else r0; r = np.minimum(r, r0 + .004)   # nicht am Kiefer hängen bleiben
            Q.append(np.stack([np.sin(A) * r, y, np.cos(A) * r + self.hz], 1))
        self.platte('rolli', np.array(Q)[::-1], .001, anstrich, W=self._w(neck=.6, spine=.4))

    def rundkragen(self, anstrich, breit=.026, dick=.0065, rippen=66):
        """Rundes Strickbündchen am Halsausschnitt: Rippen rundum, vorn etwas tiefer als hinten."""
        ny = self.J['neck'][1]; A = np.linspace(-np.pi, np.pi, 4 * rippen + 1); self.halsring(0., ny); r_ = next(p for p in self.parts if p['name'] == 'rumpf')['P']
        # Rand des Ausschnitts je Richtung: der höchste Stoffpunkt nahe am Hals
        v = r_[(r_[:, 1] > ny - .10) & (np.hypot(r_[:, 0], r_[:, 2] - self.hz) < .13)]; w = np.arctan2(v[:, 0], v[:, 2] - self.hz); rad = np.hypot(v[:, 0], v[:, 2] - self.hz); G = np.linspace(-np.pi, np.pi, 41)[:-1]; E = []
        for g in G: n_ = np.abs((w - g + np.pi) % (2 * np.pi) - np.pi) < .14; k = np.where(n_)[0]; k = k[np.argsort(rad[k])[:3]]; E.append((rad[k].mean(), v[k, 1].mean()))
        E = np.array(E)
        # Ein sauberes Rund: nur Mittelwert und die ersten beiden Schwingungen, Falten des Stoffs bleiben draußen
        B_ = np.stack([1 + 0 * G, np.cos(G), np.cos(2 * G)], 1); E = B_ @ np.linalg.lstsq(B_, E, rcond=None)[0]
        E[:, 1] += .0045; re, ye = (np.interp(A, np.r_[G, np.pi], np.r_[E[:, i], E[0, i]]) for i in (0, 1)); d = np.stack([np.sin(A), 0 * A, np.cos(A)], 1); mitte = np.array([0, 0, self.hz]); rib = .0010 * np.cos(A * rippen); hoch = np.array([0, 1., 0])
        an = lambda r, y: d * r[:, None] + hoch * y[:, None] + mitte
        Q = [an(re - .007, ye - .010), an(re - .006, ye + .002), an(re - .003 + rib, ye + .006), an(re + .001 + rib, ye + .007)]; p = an(re + .005, ye + .003); schritte = 6
        for k in range(schritte + 1):
            s, n = self.nah(p)
            for _ in range(24): s, n = ((np.roll(a[:-1], 2, 0) + a[:-1] + np.roll(a[:-1], -2, 0))[np.r_[0:len(A) - 1, 0]] / 3 for a in (s, n))
            n /= np.linalg.norm(n, axis=1, keepdims=True); s1, n1 = self.nah(s); tief = np.maximum(((s1 - s) * n1).sum(1), 0); tief = np.max([np.roll(tief[:-1], j) for j in range(-6, 7)], 0)[np.r_[0:len(A) - 1, 0]]; s = s + n * tief[:, None]; hebt = dick * (1 if k < schritte else -.4); Q.append(s + n * (hebt + rib * (k < schritte))[:, None])
            tal = -hoch + n * n[:, 1:2]; tal /= np.linalg.norm(tal, axis=1, keepdims=True); p = s + (tal * .6 + d * .4) * breit / schritte
        self.platte('kragen', np.array(Q), .001, anstrich, W=self._w(neck=.15, spine=.85))

    def _w(self, **k):
        w = np.zeros(len(self.B)); 
        for n, x in k.items(): w[self.B[n]] = x
        return w

    def revers(self, anstrich, tief, breit=.052, auge=.058, d=.006, kerbe=.6, ansatz=.0):
        """Revers eines Jacketts: innen an der V-Linie, außen mit Kerbe. auge: halbe Breite des Ausschnitts oben."""
        ny = self.J['neck'][1]; oben = ny - .006 + ansatz; n = 26; t = np.linspace(0, 1, n); y = oben + (tief - oben) * t; inn = auge * (1 - t) ** .92 - .004 * smooth(.9, 1, t)
        w = breit * smooth(1.02, .55, t) * (1 - .0 * t); w = np.where(t < .16, breit * .62, w) if kerbe else w; w = np.maximum(w, .004); s = np.linspace(0, 1, 6); x = -(inn[:, None] + w[:, None] * s[None]); Y = np.repeat(y[:, None], 6, 1) + (s[None] * .020 * smooth(.35, .17, t)[:, None]) * (t[:, None] >= .16) - .008 * s[None]
        P, N = self.vorn(x, Y); P[..., 2] += 0; Q = P + N * (d * (.55 + .45 * np.sin(np.pi * s * .8 + .5)))[None, :, None]
        self.platte('revers', Q, .004, anstrich, True)

    def blende(self, name, xy, breit, anstrich, d=.004, paar=False, dick=.003):
        """Streifen entlang einer Linie auf der Vorderseite."""
        xy = np.asarray(xy, float); t = np.gradient(xy, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); q = np.stack([-t[:, 1], t[:, 0]], 1); s = np.linspace(-.5, .5, 4); pts = xy[:, None] + q[:, None] * (s * breit)[None, :, None]
        P, N = self.vorn(pts[..., 0], pts[..., 1]); self.platte(name, P + N * (d * np.array([.6, 1, 1, .6]))[None, :, None], dick, anstrich, paar)

    def tasche(self, name, x, y, b, h, anstrich, d=.004, spitz=0., schraeg=0., paar=True):
        s, t = np.linspace(-.5, .5, 8), np.linspace(0, 1, 5); X = -(x + s[None] * b) + 0 * t[:, None]; Y = y + schraeg * s[None] - t[:, None] * (h + spitz * (1 - np.abs(s[None]) * 2)); P, N = self.vorn(X, Y)
        self.platte(name, P + N * d, .004, anstrich, paar)

    def krawatte(self, anstrich, ende, breit=.040, d=.009, knoten=.020):
        ny = self.J['neck'][1]; y0 = ny + .010; n = 22; t = np.linspace(0, 1, n); y = y0 + (ende - y0) * t
        w = np.where(t < .1, knoten * (1 - .30 * t / .1), knoten * .62 + (breit - knoten * .62) * smooth(.1, .75, t)); w = w * (1 - .85 * smooth(.76, 1., t)); s = np.linspace(-1, 1, 7); X = w[:, None] * s[None]; P, N = self.vorn(X * .9, np.repeat(y[:, None], 7, 1))
        knubbel = .009 * np.exp(-((t - .045) / .05) ** 2); P[..., 0] = X; P[..., 2] = np.maximum(P[..., 2], P[:, 3:4, 2]) + (d + knubbel[:, None]) * (1 - .45 * s[None] ** 2) - .003
        self.platte('schlips', P, .004, anstrich, N=np.broadcast_to([0, 0, 1.], P.shape))

    def schluppe(self, anstrich):
        """Gebundene Schleife der Bluse."""
        ny = self.J['neck'][1]; c, _ = self.vorn(0, ny - .052); a = np.linspace(0, 1, 12); b = np.linspace(-1, 1, 6)
        Q = np.array([[[-(.004 + .060 * u), c[1] + .006 * np.sin(u * 3) + v * (.007 + .019 * np.sin(np.pi * min(1, u * .9 + .08))) - .014 * u, c[2] + .012 + .012 * np.sin(np.pi * u) * (1 - .5 * v * v) - .010 * u] for v in b] for u in a]); self.platte('schleife', Q, .006, anstrich, True, N=np.broadcast_to([0, 0, 1.], Q.shape))
        y = np.linspace(c[1] - .004, c[1] - .155, 14); t = np.linspace(0, 1, 14); s = np.linspace(-.5, .5, 4); X = -(.007 + .026 * t[:, None] + .006 * np.sin(t * 7)[:, None]) + s[None] * (.016 + .016 * t[:, None]); Yy = y[:, None] + .012 * s[None] * (t[:, None] > .99); P, N = self.vorn(X, Yy); self.platte('band', P + N * (.007 + .003 * np.sin(t * 9))[:, None, None], .003, anstrich, True)
        k = np.linspace(-1, 1, 6); Q = np.array([[[u * .010, c[1] + v * .012, c[2] + .012 + .010 * (1 - u * u) * (1 - .6 * v * v)] for u in k] for v in k]); self.platte('knoten', Q, .010, anstrich, N=np.broadcast_to([0, 0, 1.], Q.shape))

    def knoepfe(self, anstrich, xs, ys, r=.0085, d=.005):
        """Flache Scheiben mit Rand. Alle teilen ein Feld."""
        n = 12; a = np.linspace(0, 2 * np.pi, n, False); rr = np.array([0, .62, .8, 1., 1.]) * r; hh = np.array([.0014, .0014, .0026, .0022, -.004]); f = self.feld(.022, .022)
        for i, (x, y) in enumerate(zip(np.broadcast_to(xs, np.shape(ys)), ys)):
            c, nn = self.vorn(x, y); u = np.cross([0, 1., 0], nn); u /= np.linalg.norm(u); v = np.cross(nn, u); P = [c + nn * (d + hh[0])]; U = [(.5, .5)]; M = [0.]
            for q, h in zip(rr[1:], hh[1:]):
                for w in a: P.append(c + (u * np.cos(w) + v * np.sin(w)) * q + nn * (d + h)); U.append((.5 + .46 * np.cos(w) * min(1, q / r), .5 + .46 * np.sin(w) * min(1, q / r))); M.append(q)
            T = [[0, 1 + j, 1 + (j + 1) % n] for j in range(n)] + [t for k in range(3) for j in range(n) for t in ([1 + k * n + j, 1 + (k + 1) * n + j, 1 + k * n + (j + 1) % n], [1 + k * n + (j + 1) % n, 1 + (k + 1) * n + j, 1 + (k + 1) * n + (j + 1) % n])]
            nam = f'knopf{i}' + ('R' if i else ''); self.anstrich[nam] = anstrich; self.fernteil[nam] = 0
            self.add('x_' + nam, f, P, T, self.gewicht(np.array(P)), U, None, mu=np.array(U)[:, 0] * .02, mv=np.array(U)[:, 1] * .02, rand=np.array(M))

    def guertel(self, anstrich, y, breit=.036, d=.006, schnalle=None, x=0.):
        """Gürtel rund um die Taille."""
        A = np.linspace(-np.pi, np.pi, 57); v = np.linspace(-.5, .5, 4); m = np.abs(self.S[:, 1] - y) < breit; p = self.S[m]; cz = (p[:, 2].min() + p[:, 2].max()) / 2; w = np.arctan2(p[:, 0], p[:, 2] - cz); r = np.hypot(p[:, 0], p[:, 2] - cz)
        R = np.array([r[np.abs(np.angle(np.exp(1j * (w - a)))) < .09].max() for a in A]); R[-1] = R[0]; R = (R + np.roll(R[:-1], 1)[np.r_[0:56, 0]] + np.roll(R[:-1], -1)[np.r_[0:56, 0]]) / 3
        Q = np.array([np.stack([np.sin(A) * (R + d * (1 - 1.2 * abs(q) ** 3)), 0 * A + y - q * breit, np.cos(A) * (R + d * (1 - 1.2 * abs(q) ** 3)) + cz], 1) for q in v]); self.platte('guertel', Q, .008, anstrich)
        if schnalle:
            b, h = .026, breit * .72; e = np.linspace(0, 2 * np.pi, 25); f = lambda k: np.stack([np.sign(np.cos(e)) * np.abs(np.cos(e)) ** .45 * (b - k), y + np.sign(np.sin(e)) * np.abs(np.sin(e)) ** .45 * (h - k)], 1); z = self.vorn(x, y)[0][2] + d
            Q = np.array([np.concatenate([f(k) + [x, 0], np.full((25, 1), z + hh)], 1) for k, hh in ((0, .001), (.0015, .0045), (.0065, .0045), (.008, .001))]); self.platte('schnalle', Q, .003, schnalle, N=np.broadcast_to([0, 0, 1.], Q.shape), fern=.6)

    def kette(self, anstrich, n=31, r=.0045, tief=.035, halb=.062):
        """Perlen um den Hals."""
        f = self.feld(.012, .012); s = trimesh.creation.icosphere(1, r); ny = self.J['neck'][1]
        for i in range(n):
            a = (i / (n - 1) * 2 - 1) * 1.5; y = ny + .024 - (tief + .024) * np.cos(a); c, nn = self.vorn(np.sin(a) * halb, y); c = c + nn * (r * .9 + .003)
            nam = f'perle{i}' + ('R' if i else ''); self.anstrich[nam] = anstrich; self.fernteil[nam] = 0; v = s.vertices; self.add('x_' + nam, f, v + c, s.faces, self.gewicht(v + c), v[:, :2] / r * .45 + .5, None, mu=v[:, 0], mv=v[:, 1], rand=0 * v[:, 0] + .003)

    # ------------------------------------------------------------ Kopf

    def rohr(self, name, Q, r, anstrich, zu=False, W=None, n=5, fern=.35, paar=False):
        """Rundstab entlang einer Linie."""
        Q = np.asarray(Q, float); m = len(Q); t = np.roll(Q, -1, 0) - np.roll(Q, 1, 0) if zu else np.gradient(Q, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); u = np.cross(t, [0, 0, 1.]); u = np.where(np.linalg.norm(u, axis=1, keepdims=True) < .2, np.cross(t, [0, 1., 0]), u); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(t, u); r = np.broadcast_to(np.asarray(r, float), (m,)); a = np.arange(n) / n * 2 * np.pi
        P = (Q[:, None] + (u[:, None] * np.cos(a)[None, :, None] + v[:, None] * np.sin(a)[None, :, None]) * r[:, None, None]).reshape(-1, 3); T = []
        for i in range(m if zu else m - 1):
            for j in range(n): x, y, z, w = i * n + j, i * n + (j + 1) % n, (i + 1) % m * n + j, (i + 1) % m * n + (j + 1) % n; T += [[x, y, z], [y, w, z]]
        T = np.array(T); f = P[T]; c = np.repeat(Q, n, 0)
        if (np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]) * (P - c)[T[:, 0]]).sum() < 0: T = T[:, ::-1]
        fe = self.feld(.03, .012); uv = np.stack([np.repeat(np.linspace(0, 1, m), n), np.tile(np.linspace(.1, .9, n), m)], 1)
        for s, L in ((1, 'L'), (-1, 'R')) if paar else ((1, ''),):
            X = P * [s, 1, 1]; self.anstrich[name + L] = anstrich; self.fernteil[name + L] = fern; self.add('x_' + name + L, fe, X, T[:, ::s], self.kopfgewicht(len(X)) if W is None else np.tile(W, (len(X), 1)), uv, None, mu=uv[:, 0] * .03, mv=uv[:, 1] * .012, rand=0 * uv[:, 0] + .004)

    def brille(self, anstrich, breit=.027, hoch=.022, r=.0022, eckig=1., katze=0., vor=.013, tiefer=.002):
        """Gestell ohne Gläser, die Bügel reichen bis zu den Ohren."""
        e = self.eye[1] if self.eye[1][0] < 0 else self.eye[0]; ex, ey, ez = -abs(e[0]), e[1] - tiefer, e[2] + vor; a = np.linspace(0, 2 * np.pi, 28, False); p = 1 / eckig
        x, y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** p * breit, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** p * hoch; aussen = smooth(0, 1, -x / breit); y = y + katze * aussen * (y > -.005)
        # Zur Nase hin schmaler, und so weit vor, dass der Rand nirgends in Braue oder Nase steckt
        nase = 0.; bi = min(breit, abs(ex) - .0098); x = np.where(x > 0, x * bi / breit, x); z = ez + .002 - .10 * np.maximum(0, -x - .006); k = next(p for p in self.parts if p['name'] == 'kopf'); haut = trimesh.Trimesh(k['P'], k['T'], process=False)
        loc, i, _ = haut.ray.intersects_location(np.stack([ex + x, ey + y, 0 * x + .5], 1), np.tile([0, 0, -1.], (len(x), 1)), multiple_hits=False); fehlt = np.zeros(len(x)); fehlt[i] = loc[:, 2] + r + .0008 - z[i]; schub = np.clip(np.max(fehlt), 0, .010); z = np.maximum(z + schub, z + np.minimum(fehlt, .016)); z = (np.roll(z, 1) + 2 * z + np.roll(z, -1)) / 4; ez += schub
        self.rohr('glas', np.stack([ex + x, ey + y, z], 1), r * np.where(y > hoch * .3, 1.25, 1), anstrich, True, paar=True)
        k = np.linspace(-1, 1, 7); w = .0098; zi = z[np.argmax(x)]; self.rohr('steg', np.stack([k * (w + .001), ey + .004 + .004 * (1 - k ** 2), np.maximum(zi, ez + .001) + .003 * (1 - k ** 2)], 1), r, anstrich)
        ohr = self.P[:13380]; ohr = ohr[(ohr[:, 1] > ey - .012) & (ohr[:, 1] < ey + .012)]; bx = np.abs(ohr[:, 0]).max(); t = np.linspace(0, 1, 12); x0 = ex - nase * .5 - breit
        z = ez - .002 + (self.cz - .012 - ez) * t; bx2 = np.array([max(np.abs(ohr[np.abs(ohr[:, 2] - q) < .009][:, 0]).max() if (np.abs(ohr[:, 2] - q) < .009).any() else 0, 0) for q in z]); self.rohr('buegel', np.stack([-np.maximum(np.abs(x0) * (1 - smooth(0, .3, t)) + smooth(0, .3, t) * (np.minimum(bx2, bx - .008) + .003), bx2 * (t < .7) + .002), ey + katze * .8 + .005 - .010 * smooth(.8, 1, t), z], 1), r, anstrich, paar=True)

    def fell(self, name, maske, dick, rauh=.0009, runden=1):
        """Bart oder Koteletten: die Haut selbst, an diesen Stellen dicker und mit Haarfarbe. Macht jede Miene mit."""
        k = next(p for p in self.parts if p['name'] == 'kopf'); P, T, W = k['P'], k['T'], k['W']; maske = self.bartform(maske); m = maske(P); T = T[(m[T] > .02).any(1)]; ids, inv = np.unique(T, return_inverse=True); T = inv.reshape(-1, 3); N = np.array(trimesh.Trimesh(P, k['T'], process=False).vertex_normals)
        # Nahtpunkte des Kopffelds zusammenlegen, sonst reißt das Fell auf
        X = [P[ids], N[ids], W[ids], *[k['morph'][a][ids] for a in self.morph]]; _, f, inv = np.unique(np.round(X[0] * 1e5).astype(np.int64), axis=0, return_index=True, return_inverse=True); X = [a[f] for a in X]; T = inv.ravel()[T]
        for _ in range(runden): T, *X = teilen(T, *X)
        q, n, w, *mo = X; m = maske(q); n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9); a = np.arctan2(q[:, 0], q[:, 2] - self.cz); s = np.sin(a * 63 + 5 * np.sin(q[:, 1] * 130)) * .6 + np.sin(a * 131 + 4 * np.sin(q[:, 1] * 90 + 1)) * .4
        q = q + n * (-.0012 + (dick + .0012) * np.sqrt(np.clip(m, 0, 1)) + rauh * s * m)[:, None]; T = T[(m[T] > .0).any(1)]
        f = self.feld(.16, .09); uv = np.stack([(a / 2.4 + .5), np.clip((q[:, 1].max() - q[:, 1]) / np.ptp(q[:, 1]), 0, 1)], 1); 
        ziel = int(len(T) * .45); T = vereinfachen(q, T, ziel); ids, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); q, w, uv = q[ids], w[ids], uv[ids]; mo = [a[ids] for a in mo]; self.add('bart_' + name, f, q, T, w, np.clip(uv, .01, .99), dict(zip(self.morph, mo)))

    def bartform(self, name):
        """Wo ein Bart wächst: Funktion Punkte -> 0 bis 1."""
        ey, cz = self.eye[0][1], self.cz; ex = abs(self.eye[0][0]); my = np.array(next(p for p in self.parts if p['name'] == 'helper-upper-teeth')['P'])[:, 1].mean() - .004; nase = my + .0185
        def f(P):
            x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2] - cz; vor = smooth(-.01, .02, z); w = np.arctan2(x, z)
            schn = lambda b, u, dick=.0: smooth(b, b - .007, x) * smooth(nase + .001 - .25 * x, nase - .005 - .25 * x, y) * smooth(my + .0035 - u * smooth(.016, b, x), my + .008 - u * smooth(.016, b, x), y) * vor
            kote = smooth(.93, 1.08, w) * smooth(1.52, 1.40, w) * smooth(ey - .058, ey - .045, y) * smooth(ey + .035, ey + .02, y)
            if name == 'schnauzer': return schn(.027, .006)
            if name == 'walross': return schn(.034, .022)
            if name == 'koteletten': return kote
            mund = smooth(1.35, .95, np.hypot(x / .025, (y - my) / .0105)); wange = smooth(my + .020 + .055 * smooth(.45, 1.1, w), my + .004 + .055 * smooth(.45, 1.1, w), y)
            if name == 'greis': kote = 0 * kote   # Bis zu den Schläfen reicht sein Haar
            return np.maximum(np.maximum(schn(.036, .024), kote), wange * (1 - mund) * smooth(my - .078, my - .062, y + .25 * np.maximum(0, .03 - z)) * smooth(1.50, 1.35, w) * vor)
        return f

    def frisur(self, art):
        """Frisur als dichte Schale mit aufgelegten Haarbüscheln. Der Rand folgt einer Haarlinie je Richtung.
        linie, dicke: Höhe über den Augen und Haardicke je Winkel. hoch: Turm auf dem Scheitel. locken: (Größe, Höhe). glatze: Höhe, ab der oben nichts wächst.
        bueschel: Zahl der Strähnen auf der Schale, ueber: wie weit sie über den Rand reichen. straehnen: einzeln hängende, wie bei haare()."""
        P, J = self.P, self.J; fs = [f for f in self.G['body'] if min(P[f][:, 1]) > J['neck'][1] and max(abs(P[f][:, 0])) < .2]; tr = np.array([[f[0], f[i], f[i + 1]] for f in fs for i in range(1, len(f) - 1)]); skull = trimesh.Trimesh(P, tr, process=False)
        ey, cz, top = self.eye[0][1], self.cz, self.top; lock = art.get('locken'); NA, NT = (56, 15) if lock else (52, 14); th = (np.arange(NA) / NA * 2 - 1) * np.pi; deg = np.degrees(np.abs(th)); L = np.where(th < 0, np.interp(deg, *zip(*art.get('linie_l', art['linie']))), np.interp(deg, *zip(*art['linie']))) + ey; dick = np.interp(deg, *zip(*art['dicke'])); gl = art.get('glatze')
        for z in (L, dick): z[:] = (np.roll(z, 1) + 2 * z + np.roll(z, -1)) / 4
        d = np.stack([np.sin(th), 0 * th, np.cos(th)], 1); t = np.linspace(0, 1, NT + 1)[:, None]; o0 = (ey + gl) if gl else top
        Y = o0 + (L[None] - o0) * np.sin(t * np.pi / 2) ** 1.7; R = np.full(Y.shape, .02)
        for k in range(0 if gl else 1, NT + 1): loc, ri, _ = skull.ray.intersects_location(np.stack([0 * th, np.minimum(Y[k], top - .004), 0 * th + cz], 1) + d * .4, -d, multiple_hits=False); R[k, ri] = np.hypot(loc[:, 0], loc[:, 2] - cz)
        if not gl: R[0] = 0
        if art.get('ohren_frei'):   # Ohren sind kein Schädel: sonst steht die Frisur über ihnen ab wie eine Mütze
            for k in range(2, NT + 1): R[k] = np.where(Y[k] < ey + .035, np.minimum(R[k], R[k - 1] + .0008), R[k])
        for _ in range(5): R[1:] = np.minimum(R[1:], (np.roll(R[1:], 1, 1) + np.roll(R[1:], -1, 1)) / 2 + .001)
        for k in range(1, NT + 1): R[k] = np.maximum(R[k], R[k - 1] * art.get('halt', 0.))
        rand = smooth(1., art.get('rand', .72), t); ka = art.get('kante', .25); str_ = np.sin(th * 23 + 2 * np.sin(th * 5)) * .5 + np.sin(th * 47 + 1.7) * .3; D = dick[None] * (ka + (1 - ka) * rand) + str_[None] * art.get('straehne', .0012) * smooth(.3, .7, t)
        x = np.sin(th)[None] * R
        if 'scheitel' in art: D -= .006 * np.exp(-((x - art['scheitel']) / .006) ** 2) * (np.cos(th)[None] > -.2) * smooth(1., .8, t)
        if gl: D = D * smooth(0, .25, t) - .0015 * (t == 0)
        if art.get('welle'): D += art['welle'] * np.sin(Y * 95 + 1.6 * np.sin(th[None] * 3)) * smooth(.45, .8, t)
        if art.get('innen'): D -= art['innen'] * smooth(.8, 1, t)   # Spitzen nach innen, negativ nach außen gedreht
        Rr = R + D; 
        if not gl: Rr[0] = 0
        yy = Y + (0 if gl else 1) * (float(np.mean(dick)) * .9 + art.get('hoch', 0.)) * (1 - smooth(0, art.get('turm', .55), t)); yy[-1] += (str_ + .8 * np.sin(th * 13)) * art.get('zacken', 0.)
        Q = np.stack([np.sin(th)[None] * Rr, yy, np.cos(th)[None] * Rr + cz], 2); tal = np.zeros(Q.shape[:2])
        if lock:
            rng = np.random.default_rng(4); g, h = lock; f = Q.reshape(-1, 3); c = [f[rng.integers(len(f))]]
            for p in f[rng.permutation(len(f))]:
                if min(np.linalg.norm(np.array(c) - p, axis=1)) > g * .95: c.append(p)
            dd, _ = cKDTree(np.array(c)).query(f, k=2); b = 1 - np.clip(dd[:, 0] / (g * .9), 0, 1) ** 2; kern = np.array([0, np.mean(yy[NT // 3]), cz]); nn = f - kern; nn /= np.linalg.norm(nn, axis=1, keepdims=True); f = f + nn * ((b - .45) * h)[:, None]; Q = f.reshape(Q.shape); tal = (1 - b).reshape(tal.shape)
            if not gl: Q[0] = Q[0].mean(0)
        if not gl:
            # Kuppe: zwei Ringe mehr und eine Wölbung, sonst ist der Scheitel platt
            m = Q[0].mean(0); Q = np.concatenate([Q[:1], m + (Q[1:2] - m) * .33, m + (Q[1:2] - m) * .67, Q[1:]]); tal = np.concatenate([tal[:1], tal[1:2], tal[1:2], tal[1:]]); t = np.concatenate([t[:1], t[1:2] / 3, t[1:2] / 1.5, t[1:]]); NT += 2
            rad = np.hypot(Q[..., 0], Q[..., 2] - cz); Q[..., 1] += (art.get('kuppe', .013) + .22 * art.get('hoch', 0.)) * np.clip(1 - (rad / .082) ** 2, 0, 1)
        if not gl:
            rad = np.hypot(Q[..., 0], Q[..., 2] - cz); k = max(3, int(np.argmin(np.abs(rad.mean(1) - .068)))); h = Q[0, :, 1].mean() - Q[k, :, 1]; f = np.clip(rad[:k] / rad[k], 0, 1); Q[:k, :, 1] = Q[k, :, 1] * f + (Q[k, :, 1].mean()) * (1 - f) + h.mean() * (1 - f ** 2) * .92
        # Nirgends unter dem Schädel: Strahlen aus der Kopfmitte, sonst wird der Hinterkopf ein Kegel, aus dem der Schädel ragt
        kern = np.array([0, ey + .02, cz - .012]); f = Q.reshape(-1, 3) - kern; ab = np.linalg.norm(f, axis=1); f /= ab[:, None]; loc, ri, _ = skull.ray.intersects_location(kern + f * .4, -f, multiple_hits=False); s_ = np.zeros(len(f)); s_[ri] = np.linalg.norm(loc - kern, axis=1); s_ = s_.reshape(Q.shape[:2])
        for _ in range(3): s_[1:] = np.maximum(s_[1:], (np.roll(s_[1:], 1, 1) + np.roll(s_[1:], -1, 1)) / 2)
        soll = s_ + np.maximum(np.minimum(D if D.shape == s_.shape else dick[None], dick[None]), .3 * dick[None]) * (1 if gl else 1 - .5 * smooth(.8, 1, t)); hebt = np.maximum(soll - ab.reshape(s_.shape), 0) * (gl is None) * smooth(1., .8, t); hebt = hebt * (Q[..., 1] > ey + .035) if art.get('ohren_frei') else hebt; Q = Q + (f * hebt.ravel()[:, None]).reshape(Q.shape)
        # Die Kappe liegt etwas tiefer und endet vor dem Rand, darüber wachsen die Karten
        K = Q.copy(); kern = np.array([0, ey + .03, cz]); nn = Q - kern; nn /= np.linalg.norm(nn, axis=2, keepdims=True); K -= nn * np.minimum(art.get('kappe', .0025), dick * .6)[None, :, None]; tt = np.clip(t, 0, 1); ku = art.get('kurz', .010); eng = np.clip((K[1, :, 1] - K[-1, :, 1]) / .12, .05, 1); K[..., 1] += (ku * eng[None] * smooth(.55, 1, tt))
        inn = np.stack([np.sin(th) * (R[-1] - .004), K[-1, :, 1] + .012 * eng, np.cos(th) * (R[-1] - .004) + cz], 1); V = np.concatenate([K, inn[None]]).reshape(-1, 3); T = []
        for a in range(NT + 1):
            for b in range(NA): e = (b + 1) % NA; f = [[a * NA + b, (a + 1) * NA + b, a * NA + e], [a * NA + e, (a + 1) * NA + b, (a + 1) * NA + e]]; T += [] if art.get('nackt') else f[1:] if a == 0 and not gl else f if min(dick[b], dick[e]) > .001 else []
        uv = np.stack([np.tile(np.arange(NA) / NA, NT + 2), np.repeat(np.minimum(np.arange(NT + 2) / NT, 1), NA)], 1); T and self.add('haar', 'haar', V, T, self.kopfgew(V), uv, None, tal=np.concatenate([tal.ravel(), np.ones(NA)]), N=self.rund(V, np.array(trimesh.Trimesh(V, T, process=False).vertex_normals), .7)); self.haarlinie = (np.degrees(th), L); self.schaedel_weg()
        if art.get('rollen'): self.rollen(art, Q)
        elif art.get('kraus_'): self.kraus(art, Q)
        else: self.schopf(art, Q)

    def schaedel_weg(self):
        """Was ganz unter der Frisur liegt, wird nicht gezeichnet."""
        k = next(p for p in self.parts if p['name'] == 'kopf'); P = k['P']; L = np.interp(np.degrees(np.arctan2(P[:, 0], P[:, 2] - self.cz)), *self.haarlinie, period=360); g = self.spec['haar'].get('glatze')
        if (max(h for _, h in self.spec['haar']['linie']) > .09 or 'zugewachsen' in self.spec) and not g or self.spec['haar'].get('nackt'): return   # hohe Stirn: Der Schädel scheint durch das dünne Haar
        unter = (P[:, 1] > L + .045) & (P[:, 1] < (self.eye[0][1] + g - .02 if g else 9)); T = k['T'][~unter[k['T']].all(1)]; ids, inv = np.unique(T, return_inverse=True); k['T'] = inv.reshape(-1, 3)
        for a in ('P', 'W', 'uv', 'src'): k[a] = k[a][ids]
        k['morph'] = {n: m[ids] for n, m in k['morph'].items()}; k['attr'] = {n: m[ids] for n, m in k['attr'].items()}

    def schildlage(self):
        """Wo das Nummernschild hängt: Lage und Drehung am Rumpfgelenk."""
        p, n = self.vorn(-.088, self.J['neck'][1] - .20, 200); p = p + n * .017 - self.J['spine']; return [float(v) for v in (*p, -np.arcsin(n[1]), np.arctan2(n[0], n[2]))]

    def anziehen(self, sp):
        """Alle Teile aus der Beschreibung: Liste von (Teil, Werte)."""
        for was, k in sp.get('teile', ()):
            getattr(self, was)(**{**k, **({'tief': self.J['neck'][1] - k['tief']} if was == 'revers' else {}), **({'ende': self.J['neck'][1] - k['ende']} if was == 'krawatte' else {}),
                                  **({'ys': self.J['neck'][1] - np.array(k['ys'])} if was == 'knoepfe' else {}), **({'y': self.J['neck'][1] - k['y']} if was in ('guertel', 'tasche') else {}),
                                  **({'xy': [(a, self.J['neck'][1] - b) for a, b in k['xy']]} if was == 'blende' else {})})
