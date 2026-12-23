"""Haare aus Karten: schmale Flächen mit gemalten Strähnen und durchsichtigem Rand, die in Wuchsrichtung auf einer dünnen Kappe liegen.

Vorher war jede Frisur eine geschlossene Schale und sah aus wie ein Helm. Jetzt trägt die Kappe nur noch die Farbe darunter, Umriss, Scheitel und
Spitzen kommen von den Karten. Alle Karten teilen ein kleines Feld auf der Oberfläche (KARTEN), gemalt in `karten_malen`.
Ebenso gebaut sind Wimpern und Bärte.
"""
import numpy as np
import trimesh
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree

KARTEN = (636, 112, 288, 152)          # sechs Spalten: 0, 1 dunkel (unten), 2, 3 mittel, 4, 5 hell (obenauf)
SPALTEN = 6
WIMPER, BARTHAAR = (930, 112, 82, 30), (930, 150, 82, 114)


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def eins(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)


class Haar:
    """Zusatz für bauen.Figur."""

    def flaeche(self, P, T, n=26000):
        """Fläche abtasten: Baum, Punkte, geglättete Normalen."""
        m = trimesh.Trimesh(P, T, process=False); q, f, = trimesh.sample.sample_surface(m, n, seed=3)[:2]
        b = trimesh.triangles.points_to_barycentric(m.triangles[f], q); N = eins((np.array(m.vertex_normals)[m.faces[f]] * b[:, :, None]).sum(1)); return cKDTree(q), np.array(q), N

    @staticmethod
    def an(fl, p, k=8):
        baum, S, N = fl; d, i = baum.query(p, k=k); w = 1 / (d + .002)[..., None]; w /= w.sum(-2, keepdims=True)
        return (S[i] * w).sum(-2), eins((N[i] * w).sum(-2))

    def koerper(self):
        """Was Haare nicht durchdringen dürfen: Gesicht, Hals und Kleidung."""
        if not hasattr(self, '_koerper'):
            P = self.P; f = np.array([[f[0], f[i], f[i + 1]] for f in self.G['body'] if P[f][:, 1].min() > self.J['neck'][1] - .30 and abs(P[f][:, 0]).max() < .26 for i in range(1, len(f) - 1)]); b, S, N = self.flaeche(P, f, 40000)
            for p in self.parts:
                if p['name'] in ('rumpf', 'glatt') or p['name'].startswith(('x_kragen', 'x_hemdkragen', 'x_jackenkragen', 'x_rolli', 'x_revers')): _, s, n = self.flaeche(p['P'], p['T'], 9000); S = np.concatenate([S, s]); N = np.concatenate([N, n])
            self._koerper = (cKDTree(S), S, N)
        return self._koerper

    def rund(self, P, N, k=.6):
        """Normalen zur Kopfkugel hin weich machen, unten zur Säule. Sonst liegt jeder Haarrand im Schatten und die Frisur wirkt wie ein Hut."""
        ey = self.eye[0][1]; r = np.stack([P[..., 0], np.maximum(P[..., 1] - ey - .01, .012), P[..., 2] - self.cz + .012], -1); m = eins(N * (1 - k) + eins(r) * k); m[..., 1] = np.maximum(m[..., 1], .0); return eins(m)

    def karten(self, name, C, seite, N, breite, spalte, feld=KARTEN, spalten=SPALTEN, morph=None, W=None, fern=3, woelb=.55):
        """C: Mittellinien (Karten, Punkte, 3), seite: Querrichtung, N: Normale der Frisur, breite je Punkt. Zwei Punkte quer, weich schattiert."""
        k, n, _ = C.shape; b = np.broadcast_to(breite, (k, n))[..., None]; L, R = C - seite * b, C + seite * b; P = np.stack([L, R], 2).reshape(-1, 3)
        nn = np.stack([eins(N - seite * woelb), eins(N + seite * woelb)], 2).reshape(-1, 3); v = np.linspace(0, 1, n); x0, y0, w, h = feld; sw = 1 / spalten
        u = np.stack([spalte * sw + .04 * sw, (spalte + 1) * sw - .04 * sw], 1); uv = np.stack([np.broadcast_to(u[:, None, :], (k, n, 2)), np.broadcast_to(v[None, :, None] * .98 + .01, (k, n, 2))], 3).reshape(-1, 2)
        i = (np.arange(k)[:, None] * n + np.arange(n - 1)[None]).reshape(-1) * 2; T = np.stack([np.stack([i, i + 2, i + 1], 1), np.stack([i + 1, i + 2, i + 3], 1)], 1).reshape(-1, 3)
        f = P[T]; aus = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); falsch = (aus * nn[T].mean(1)).sum(1) < 0; T[falsch] = T[falsch][:, ::-1]
        nn = self.rund(P, nn, .5) if name == 'haar_k' else nn
        self.add(name, feld, P, T, W(P) if W else self.kopfgewicht(len(P)), uv, morph(P) if morph else None, N=nn); self.parts[-1]['fern'] = np.repeat(np.arange(k) % fern == 0, 2 * (n - 1)) if fern else np.zeros(len(T), bool)

    def kopfgew(self, V):
        low = smooth(self.J['neck'][1] + .09, self.J['neck'][1] - .06, V[:, 1]); W = self.kopfgewicht(len(V)) * (1 - .7 * low)[:, None]; W[:, self.B['spine']] = .7 * low; return W

    # ------------------------------------------------------------ Frisur

    def wuchs(self, p, n, art):
        """Wuchsrichtung an der Stelle p der Frisur."""
        cz, top = self.cz, self.top; x, y, z = p.T; c = np.array([art.get('wirbel', 0.), top, cz - .038]); r = p - c; r[:, 1] = 0; rad = eins(r) + [0, -.55, 0]; art_ = art.get('fluss', 'pony')
        if art_ == 'pony': d = rad
        elif art_ == 'seite':
            sch = art.get('scheitel', 0.); s = np.sign(x - sch + 1e-6); d = np.stack([s * 1., 0 * x - .75, 0 * x + art.get('vor', .25) - art.get('nach', .9) * smooth(cz + .05, cz - .03, z) * smooth(top - .02, top - .07, y)], 1); k = smooth(cz - .035, cz + .01, z)[:, None]; d = eins(d) * k + eins(rad) * (1 - k)
        elif art_ == 'zurueck': d = np.stack([.25 * np.sign(x) * smooth(.0, .03, np.abs(x)), -.35 - .5 * smooth(cz, cz - .06, z), -1. + .8 * smooth(cz - .02, cz - .07, z)], 1)
        elif art_ == 'knoten': d = np.array([0., self.eye[0][1] + art['ziel'], cz - .105]) - p
        elif art_ == 'turm': z0 = cz - .02; d = np.stack([-.9 * x / .08, .9 - 1.6 * smooth(top + art.get('hoch', 0) - .01, top + art.get('hoch', 0) + .03, y), -.55 * smooth(z0 - .05, z0 + .05, z) + .25 * smooth(z0, z0 - .06, z)], 1)
        d = eins(d); return eins(d - n * (d * n).sum(1, keepdims=True))

    def schopf(self, art, Q):
        """Karten auf der Schale Q (Reihen vom Scheitel zum Rand)."""
        rng = np.random.default_rng(art.get('wurf', 9)); NT, NA = Q.shape[0] - 1, Q.shape[1]; I = np.arange((NT + 1) * NA).reshape(NT + 1, NA); J_ = np.roll(I, -1, 1); dick = np.interp(np.degrees(np.abs((np.arange(NA) / NA * 2 - 1) * np.pi)), *zip(*art['dicke'])); da = np.minimum(dick, np.roll(dick, -1)) > .0012
        T = np.concatenate([np.stack([I[:-1], I[1:], J_[:-1]], 2)[:, da].reshape(-1, 3), np.stack([J_[:-1], I[1:], J_[1:]], 2)[:, da].reshape(-1, 3)]); P = Q.reshape(-1, 3); fl = self.flaeche(P, T); leib = self.koerper(); cz = self.cz
        zahl = art.get('karten', 170); ue = art.get('ueber', .02); lang = art.get('lang', .26); wb = art.get('breit', 1.) * .0105; kr = art.get('kringel'); leer = self.spec.get('leer', False)
        # Wurzeln: gleichmäßig verteilt, nicht gewürfelt, sonst bleiben Löcher
        q = trimesh.sample.sample_surface(trimesh.Trimesh(P, T, process=False), 9000, seed=11)[0]; q = np.array(q)
        if art.get('fluss') == 'seite': sch = art.get('scheitel', 0.); extra = q[(np.abs(q[:, 0] - sch) < .010) & (q[:, 2] > cz - .03) & (q[:, 1] > self.top - .06)]; q = np.concatenate([q, extra, extra, extra])
        unten = Q[-1, :, 1].min(); g = 1 + 1.2 * smooth(unten, self.top, q[:, 1]) if art.get('oben') is None else np.where(q[:, 1] > self.top - art['oben'], 1., .02)
        if art.get('fluss') == 'knoten': ziel = np.array([0., self.eye[0][1] + art['ziel'], cz - .105]); g = .35 + 1.6 * smooth(.09, .20, np.linalg.norm(q - ziel, axis=1))   # am Ansatz dichter: Von dort läuft jede Strähne nach hinten
        w = rng.permutation(len(q)); q, g = q[w], g[w]; ab = art.get('abstand', .55) * np.sqrt(.11 / zahl)
        p0 = q[rng.choice(len(q), 6 * zahl, replace=False, p=g / g.sum())]; frei = np.ones(len(p0), bool); wahl = []
        baum = cKDTree(p0)
        for i in range(len(p0)):
            if frei[i]: wahl.append(i); frei[baum.query_ball_point(p0[i], ab)] = False
        rest = [i for i in range(len(p0)) if i not in set(wahl)]; wahl = (wahl + rest)[:zahl]; p0 = p0[wahl]; schicht = rng.uniform(0, 1, len(p0)); order = np.argsort(schicht); p0, schicht = p0[order], schicht[order]
        if art.get('straehnen'):
            # nasse Strähnen, die frei hängen, einige vor dem Gesicht
            a = rng.uniform(-np.pi, np.pi, art['straehnen']); ge = min(art.get('gesicht', 0), len(a)); a[:ge] = rng.uniform(*art.get('wo', (-.95, .25)), ge)
            if art.get('frei'): k = np.abs(a) < art['frei']; k[:ge] = False; a = np.where(k, np.sign(a) * (art['frei'] + np.abs(a) * .6), a)
            j = ((a / np.pi + 1) / 2 * NA).astype(int) % NA; zeile = rng.integers(int(NT * .45), int(NT * .85), len(a)); s0 = Q[zeile, j]; ok = dick[j] > .0012; s0 = s0[ok]; p0 = np.concatenate([p0, s0]); schicht = np.concatenate([schicht, np.full(len(s0), 1.15)]); extra = np.concatenate([np.zeros(len(p0) - len(s0)), rng.uniform(*art['laenge'], len(s0))])
        else: extra = np.zeros(len(p0))
        m = len(p0); haengt = extra > 0; dreh = rng.normal(0, art.get('wirr', .16), m); buendel = p0 * 38 + 3; dreh += art.get('wirr', .16) * 1.6 * np.sin(buendel[:, 0] * 1.7 + np.sin(buendel[:, 1])) * np.sin(buendel[:, 2] * 1.3 + 2)
        lift = np.where(haengt, .006, .0004 + art.get('lagen', .0045) * schicht * (.45 + .55 * smooth(self.top, self.top - .06, p0[:, 1]))) + rng.uniform(0, .0012, m); uel = np.where(haengt, extra, ue * rng.uniform(.25, 1., m) ** art.get('spitz', 1.)); lmax = np.where(haengt, 9., lang * rng.uniform(.7, 1., m)); ds = .008
        p, n = self.an(fl, p0); d = None; pfad, nor, los = [p + n * -.002], [n], np.zeros(m); weg = np.zeros(m); ende = np.zeros(m, bool); L = [np.zeros(m)]; ph = rng.uniform(0, 6.28, m); innen = art.get('innen_dreh', 0.)
        for schritt in range(90):
            f = self.wuchs(p, n, art); s = np.cross(n, f); f = f * np.cos(dreh)[:, None] + s * np.sin(dreh)[:, None]; f = f if d is None else eins(f * .5 + d * .5); q = p + f * ds; sn, nn = self.an(fl, q); ab_ = q - sn; tang = ab_ - nn * (ab_ * nn).sum(1, keepdims=True); raus = (np.linalg.norm(tang, axis=1) > .0045) | (los > 0)
            # über den Rand hinaus: der Schwerkraft nach, aber nicht durch Gesicht und Schultern
            g = np.where(haengt[:, None], .45, art.get('fall', .22)); fr = eins((d if d is not None else f) * (1 - g) + np.array([0, -1., 0]) * g + (n * -innen * np.clip(los / .03, 0, 1)[:, None] if innen else 0)); q2 = p + fr * ds; bs, bn = self.an(leib, q2, 5); tief = ((q2 - bs) * bn).sum(1); luft = np.where(haengt, .007, .0055); q2 = q2 + bn * np.where((tief < luft) & (np.linalg.norm(q2 - bs, axis=1) < .05), luft - tief, 0)[:, None]
            neu = np.where(raus[:, None], q2, sn); nn = np.where(raus[:, None], eins(n * .9 + bn * .1), nn); los = los + raus * ds; d = eins(np.where(ende[:, None], d if d is not None else f, neu - p)); neu = np.where(ende[:, None], p, neu); nn = np.where(ende[:, None], n, nn); weg = weg + ~ende * np.linalg.norm(neu - p, axis=1)
            p, n = neu, nn; pfad.append(p); nor.append(n); L.append(weg.copy()); ende |= (los > uel) | (weg > lmax)
            if ende.all(): break
        X, NN, L = np.array(pfad).transpose(1, 0, 2), np.array(nor).transpose(1, 0, 2), np.array(L).T; seg = art.get('glieder', 6 if art.get('kringel') else 5); C = np.zeros((m, seg + 1, 3)); NC = C.copy(); t = np.linspace(0, 1, seg + 1); los_t = np.zeros((m, seg + 1))
        for i in range(m):
            l = L[i] + np.arange(L.shape[1]) * 1e-7
            for k in range(3): C[i, :, k] = np.interp(t * L[i, -1], l, X[i, :, k]); NC[i, :, k] = np.interp(t * L[i, -1], l, NN[i, :, k])
        gut = L[:, -1] > .018; C, NC, schicht, lift, haengt, ph, lg = C[gut], NC[gut], schicht[gut], lift[gut], haengt[gut], ph[gut], L[gut, -1]; m = len(C); NC = eins(NC); tan = eins(np.gradient(C, axis=1)); S = eins(np.cross(NC, tan)); C = C + NC * (lift[:, None] * np.sin(np.pi * np.clip(t * .85 + .12, 0, 1)))[..., None]
        if kr:
            # Wellen und Korkenzieher: Die Karte schraubt sich um ihre Bahn
            A, lam = kr; w = ph[:, None] + t[None] * lg[:, None] / lam * 6.28; st = smooth(.05, .3, t)[None] * A * np.where(haengt, .0 if 'bild' in self.spec else 1., 1.)[:, None]; C = C + S * (st * np.sin(w))[..., None] + NC * (st * .8 * (1 + np.cos(w)))[..., None]; S = eins(S + NC * (.7 * np.sin(w + .8) * smooth(.1, .4, t)[None])[..., None])
        if art.get('pony'):
            # Einzelne Strähnen, die über die Stirn fallen: (Winkel am Haaransatz, Länge, wie weit sie zur Seite kippen in Grad)
            hinzu = []
            for a, l, kippt in art['pony']:
                j = (a / 360 + .5) * NA; i = int(j); p = Q[-3, i] * (1 - j + i) + Q[-3, (i + 1) % NA] * (j - i); weg_ = [p]; k_ = np.radians(kippt)
                for s in range(seg):
                    s0, n0 = self.an(leib, weg_[-1][None], 5); quer = eins(np.cross([0, 1., 0], n0[0])); r = -np.cross(n0[0], quer) * np.cos(k_ * (1 + s * .25)) + quer * np.sin(k_ * (1 + s * .25)); q = weg_[-1] + r * (l + .016) / seg; s0, n0 = self.an(leib, q[None], 5); weg_.append(s0[0] + n0[0] * (.0055 - .0030 * s / seg))
                hinzu.append(weg_)
            C2 = np.array(hinzu); NC2 = np.stack([self.an(leib, c, 5)[1] for c in C2]); S2 = eins(np.cross(NC2, eins(np.gradient(C2, axis=1)))); z = len(C2)
            C, S, NC = np.concatenate([C, C2]), np.concatenate([S, S2]), np.concatenate([NC, NC2]); m += z; schicht = np.concatenate([schicht, np.full(z, 1.15)]); haengt = np.concatenate([haengt, np.ones(z, bool)]); ph = np.concatenate([ph, rng.uniform(0, 6.28, z)])
        if haengt.any(): w = ph[:, None] + t[None] * 4; S = np.where(haengt[:, None, None], eins(S + NC * (.6 * np.sin(w))[..., None]), S)
        kipp = rng.normal(0, .22, m)[:, None, None]; NC = eins(NC + S * kipp); b = np.where(haengt, rng.uniform(.0040, .0085, m) * (.7 if art.get('pony') else 1), wb * rng.uniform(.75, 1.25, m) * (1.12 - .30 * schicht))[:, None] * (1 - .35 * t[None] ** 2) * (.7 + .3 * smooth(0, .15, t))[None]
        sp = np.where(schicht < .35, rng.integers(0, 2, m), np.where(schicht < .75, rng.integers(2, 4, m), rng.integers(3, 6, m))); self.karten('haar_k', C, S, NC, b, sp, W=self.kopfgew, fern=art.get('fern', 5))

    def rollen(self, art, Q):
        """Dauerwelle: kleine Rollen, jede eine Karte, die sich vom Kopf weg und wieder zurück biegt."""
        rng = np.random.default_rng(art.get('wurf', 9)); r, zahl = art['rollen']; P, N, m = self._wurzeln(Q, zahl, rng, art.get('streu', .95)); f = self.wuchs(P, N, dict(art, fluss='pony')); w = rng.normal(0, 1.3, m); s = np.cross(N, f); f = f * np.cos(w)[:, None] + s * np.sin(w)[:, None]; s = eins(np.cross(N, f)); R = r * rng.uniform(.7, 1.25, m)
        a = np.linspace(-.3, 4.0, 6); C = P[:, None] - N[:, None] * .004 + f[:, None] * (R[:, None] * (1 - np.cos(a))[None] - R[:, None])[..., None] + N[:, None] * (R[:, None] * (.55 + np.sin(a)[None]))[..., None] + s[:, None] * (rng.uniform(-.5, .5, m)[:, None] * R[:, None] * a[None] * .5)[..., None]
        nn = eins(-f[:, None] * np.cos(a)[None, :, None] + N[:, None] * (np.sin(a)[None, :, None] + .35)); self.karten('haar_k', C, np.broadcast_to(s[:, None], C.shape), nn, (R * rng.uniform(.55, .95, m))[:, None] * np.linspace(.75, 1., 6)[None], rng.integers(1, 6, m), W=self.kopfgew, fern=art.get('fern', 5), woelb=.3)

    def kraus(self, art, Q):
        """Afro: kurze krause Büschel, die nach außen stehen. Man sieht sie nur am Umriss, in der Fläche rauen sie auf."""
        rng = np.random.default_rng(art.get('wurf', 9)); h, zahl = art['kraus_']; P, N, m = self._wurzeln(Q, zahl, rng, .9); f = self.wuchs(P, N, dict(art, fluss='pony')); w = rng.uniform(0, 6.28, m); s = np.cross(N, f); s = f * np.cos(w)[:, None] + s * np.sin(w)[:, None]; t = np.linspace(0, 1, 3); quer = np.cross(N, s); hh = h * rng.uniform(.7, 1.3, m)
        C = P[:, None] + N[:, None] * ((t[None] * hh[:, None]) - .004)[..., None] + quer[:, None] * (t[None] ** 2 * hh[:, None] * rng.uniform(.3, 1.1, m)[:, None])[..., None]; self.karten('haar_k', C, np.broadcast_to(s[:, None], C.shape), np.broadcast_to(N[:, None], C.shape), (.013 * rng.uniform(.8, 1.3, m))[:, None], rng.integers(0, 6, m), W=self.kopfgew, fern=art.get('fern', 5), woelb=.25)

    def _wurzeln(self, Q, zahl, rng, streu):
        NT, NA = Q.shape[0] - 1, Q.shape[1]; I = np.arange((NT + 1) * NA).reshape(NT + 1, NA); J_ = np.roll(I, -1, 1); T = np.concatenate([np.stack([I[:-1], I[1:], J_[:-1]], 2).reshape(-1, 3), np.stack([J_[:-1], I[1:], J_[1:]], 2).reshape(-1, 3)]); m = trimesh.Trimesh(Q.reshape(-1, 3), T, process=False)
        ab = streu * np.sqrt(m.area / zahl) * .85; q = np.array(trimesh.sample.sample_surface(m, 40 * zahl, seed=7)[0]); baum = cKDTree(q); frei = np.ones(len(q), bool); wahl = []
        for i in range(len(q)):
            if frei[i]: wahl.append(i); frei[baum.query_ball_point(q[i], ab)] = False
        p, n = self.an(self.flaeche(Q.reshape(-1, 3), T), q[wahl[:zahl]]); return p, n, len(p)

    # ------------------------------------------------------------ Gesicht

    def _haut(self):
        k = next(p for p in self.parts if p['name'] == 'kopf'); return k, trimesh.Trimesh(k['P'], k['T'], process=False)

    def _miene(self, P0):
        """Mienen der nächsten Hautstelle übernehmen, damit Wimpern mitgehen."""
        k, _ = self._haut(); d, i = cKDTree(k['P']).query(P0, k=3); w = 1 / (d + .0004)[..., None]; w /= w.sum(1, keepdims=True); return {a: (m[i] * w).sum(1) for a, m in k['morph'].items()}

    def wimpern(self, lang=.0075, unten=False):
        """Ein Streifen je Auge, der am Rand des Oberlids wächst."""
        k, haut = self._haut(); my = np.array(next(p for p in self.parts if p['name'] == 'helper-upper-teeth')['P'])[:, 1].mean() - .004; X = np.linspace(-.030, .030, 41); Y = np.linspace(my - .013, my + .009, 60); gx, gy = [a.ravel() for a in np.meshgrid(X, Y)]
        # Mundspalt: die tiefste Stelle zwischen den Lippen
        loc, i, _ = haut.ray.intersects_location(np.stack([gx, gy, 0 * gx + .5], 1), np.tile([0, 0, -1.], (len(gx), 1)), multiple_hits=False); z = np.full(len(gx), -9.); z[i] = loc[:, 2]; z = z.reshape(60, 41); l = Y[z.argmin(0)]; l = np.where(np.abs(X) > .024, l[np.argmin(np.abs(np.abs(X) - .022))], l); self.mundlinie = (X, np.convolve(np.pad(l, 3, 'edge'), np.ones(7) / 7, 'valid'))
        fr = lambda x, y, m: m.ray.intersects_location(np.stack([x, y, 0 * x + .5], 1), np.tile([0, 0, -1.], (len(x), 1)), multiple_hits=False)
        for s, L in ((1, 'R'), (-1, 'L')):
            e = next(p for p in self.parts if p['name'] == 'auge' + L); ball = trimesh.Trimesh(e['P'], e['T'], process=False); c = self.eye[0 if s > 0 else 1]; X = c[0] + np.linspace(-.0165, .0165, 45); Y = c[1] + np.linspace(-.012, .013, 90); gx, gy = [a.ravel() for a in np.meshgrid(X, Y)]; z = []
            for m in (haut, ball): loc, i, _ = fr(gx, gy, m); a = np.full(len(gx), -9.); a[i] = loc[:, 2]; z.append(a.reshape(90, 45))
            auf = z[1] > z[0] + 1e-5; sp = np.where(auf.sum(0) > 2)[0]
            if len(sp) < 12: continue
            x = X[sp]; y = np.array([Y[np.where(auf[:, j])[0].max()] for j in sp]); zz = np.array([z[1][np.where(auf[:, j])[0].max(), j] for j in sp]); y = np.convolve(np.pad(y, 2, 'edge'), np.ones(5) / 5, 'valid'); zz = np.convolve(np.pad(zz, 2, 'edge'), np.ones(5) / 5, 'valid')
            if not hasattr(self, 'lid'): self.lid = {}
            yu = np.array([Y[np.where(auf[:, j])[0].min()] for j in sp]); self.lid[L] = (x, y, yu)
            i = np.linspace(0, len(x) - 1, 9).round().astype(int); a = np.stack([x[i], y[i] - .0004, zz[i] + .0009], 1); u = (a[:, 0] - c[0]) * s / .0165; ln = lang * (.55 + .45 * smooth(-1.05, .5, u)); rich = eins(np.stack([s * (.05 + .55 * u), .50 + .25 * np.abs(u), 0 * u + .95], 1))
            if s < 0: a, ln, rich, u = a[::-1], ln[::-1], rich[::-1], u[::-1]
            ti = np.array([0, .55, 1.]); Q = a[:, None] + rich[:, None] * (ln[:, None] * ti[None])[..., None] + np.array([0, 1., 0]) * (ln[:, None] * .28 * ti[None] ** 2)[..., None]; n = len(a); U = np.stack([np.repeat((u + 1.05) / 2.1, 3), np.tile(1 - ti * .97 - .015, n)], 1); T = []
            for q in range(n - 1):
                for r in range(2): b = q * 3 + r; T += [[b, b + 1, b + 3], [b + 1, b + 4, b + 3]]
            mo = self._miene(np.repeat(a, 3, 0)); Q = Q.reshape(-1, 3); self.add('haar_w' + L, WIMPER, Q, T, self.kopfgewicht(len(Q)), U, mo, N=np.tile([0, .3, .95], (len(Q), 1))); self.parts[-1]['fern'] = np.zeros(len(T), bool)

    def langbart(self, zahl=300, lang=.33, breit=.0062):
        """Langer Bart: Karten wachsen aus Wange, Kinn und Oberlippe, folgen erst dem Gesicht und hängen dann über die Brust."""
        rng = np.random.default_rng(12); ey, cz = self.eye[0][1], self.cz; my = np.array(next(p for p in self.parts if p['name'] == 'helper-upper-teeth')['P'])[:, 1].mean() - .004; k, haut = self._haut(); maske = self.bartform('greis')
        q, f = trimesh.sample.sample_surface(haut, 60000, seed=4)[:2]; q = np.array(q); w = maske(q); lippe = (q[:, 1] > my + .001) & (np.abs(q[:, 0]) < .036); g = np.where(w > .35, 1., 0) * np.where(lippe, 2.2, 1.) * (.5 + 1.0 * smooth(ey - .03, my - .03, q[:, 1]))
        i = rng.choice(len(q), 8 * zahl, replace=False, p=g / g.sum()); ab = .55 * np.sqrt(.020 / zahl); baum = cKDTree(q[i]); frei = np.ones(len(i), bool); wahl = []
        for j in range(len(i)):
            if frei[j]: wahl.append(i[j]); frei[baum.query_ball_point(q[i[j]], ab)] = False
        wahl = np.array((wahl + [j for j in i if j not in set(wahl)])[:zahl]); p = q[wahl]; lip = lippe[wahl]; n = np.array(haut.vertex_normals)[k['T'][f[wahl]]].mean(1); n = eins(n); m = len(p); leib = self.koerper(); seite = np.abs(np.arctan2(p[:, 0], p[:, 2] - cz)) / 1.45
        # Vom Kinn am längsten, an den Wangen kürzer, die Spitze läuft schmal zu
        L = np.where(lip, .050 + .55 * np.abs(p[:, 0]), lang * (1 - .62 * np.clip(seite, 0, 1) ** 1.5) * rng.uniform(.62, 1.04, m)); lage = rng.uniform(0, 1, m); start = p.copy(); ph = rng.uniform(0, 6.28, m); N = 32; pfad, nor = [p - n * .001], [n]; d = None
        for s in range(N):
            t = (s + 1) / N; hang = smooth(my - .035, my - .075, p[:, 1])[:, None]; ab_ = np.stack([np.where(lip, np.sign(p[:, 0]) * .75, 1.2 * p[:, 0] * (1 - hang[:, 0]) - 1.6 * p[:, 0] * hang[:, 0]) + .10 * np.sin(ph + t * 9), np.full(m, -1.), np.where(lip, .10, .16 * (1 - hang[:, 0]))], 1)
            r = eins(ab_); r = r if d is None else eins(r * .45 + d * .55); neu = p + r * (L / N)[:, None]; bs, bn = self.an(leib, neu, 6); tief = ((neu - bs) * bn).sum(1); luft = np.where(lip, .009, .0085 + .013 * lage) * smooth(0, .18, t) + .001; neu = neu + bn * np.maximum(0, luft - tief)[:, None] * (np.linalg.norm(neu - bs, axis=1) < .05)[:, None]
            d = eins(neu - p); p = neu; pfad.append(p); nor.append(eins(bn * .5 + n * .5))
        X, NN = np.array(pfad).transpose(1, 0, 2), np.array(nor).transpose(1, 0, 2); seg = 7; j = np.linspace(0, N, seg + 1).round().astype(int); C, NC = X[:, j], NN[:, j]; t = np.linspace(0, 1, seg + 1); NC = eins(NC + np.array([0, 0, .8])); tan = eins(np.gradient(C, axis=1)); S = eins(np.cross(NC, tan)); C = C + S * (.0035 * np.sin(ph[:, None] + t[None] * 7) * t[None])[..., None]
        kopf_ = np.array(self.J['head']); jaw = self.morph['schrei'][np.argmin(np.linalg.norm(self.P[:13380] - start[np.argmin(start[:, 1] - 9 * (np.abs(start[:, 0]) < .012))], axis=1))]; mo = self._miene(np.repeat(start, 2 * (seg + 1), 0)); lauf = np.tile(np.repeat(t, 2), m); mo = {a: v * (1 - .75 * lauf ** 1.5)[:, None] for a, v in mo.items()}
        def W(P): low = smooth(my - .10, my - .10 - lang * .8, P[:, 1]); w = np.zeros((len(P), len(self.B))); w[:, self.B['head']] = 1 - .85 * low; w[:, self.B['spine']] = .85 * low; return w
        b = (breit * rng.uniform(.7, 1.3, m) * np.where(lip, .7, 1.))[:, None] * (1 - .45 * t[None] ** 2) * (.6 + .4 * smooth(0, .15, t))[None]; self.karten('haar_l', C, S, NC, b, np.where(lage < .4, rng.integers(0, 3, m), rng.integers(2, 6, m)), W=W, morph=lambda P: mo, fern=4, woelb=.5)

    def bartkarten(self, zahl=130, lang=.016, breit=.0065):
        """Barthaare auf den Fellflächen: brechen den glatten Rand."""
        rng = np.random.default_rng(6)
        for g in [p for p in self.parts if p['name'].startswith('bart_')]:
            m = trimesh.Trimesh(g['P'], g['T'], process=False); schn = 'schnauzer' in g['name']; z = int(zahl * min(1, m.area / .017)) + 14; q, f = trimesh.sample.sample_surface(m, z, seed=5)[:2]; q = np.array(q); n = np.array(m.vertex_normals)[g['T'][f]].mean(1); n = eins(n); vor = n[:, 2] > -.4; q, n = q[vor], n[vor]; z = len(q)
            d = np.stack([(np.sign(q[:, 0]) * (.9 if schn else .10) + 3 * q[:, 0] * (0 if schn else 1)), np.full(z, -.75 if schn else -1.), np.full(z, .10)], 1); d += rng.normal(0, .18, (z, 3)); d = eins(d - n * (d * n).sum(1, keepdims=True)); s = eins(np.cross(n, d)); L = (lang * .75 if schn else lang) * rng.uniform(.6, 1.2, z); t = np.linspace(0, 1, 3)
            C = q[:, None] + d[:, None] * (t[None] * L[:, None])[..., None] + n[:, None] * (.0004 + .0022 * np.sin(np.pi * (t * .8 + .1)))[None, :, None] - np.array([0, .2, .15]) * (L[:, None] * t[None] ** 2 * .35)[..., None]
            _, i = cKDTree(g['P']).query(np.repeat(q, 6, 0)); mo = {a: x[i] for a, x in g['morph'].items()}; self.karten('haar_b' + g['name'][5:], C, np.broadcast_to(s[:, None], C.shape), np.broadcast_to(n[:, None], C.shape), (breit * rng.uniform(.7, 1.2, z))[:, None], rng.integers(0, 3, z), BARTHAAR, 3, morph=lambda P: mo, fern=0, woelb=.4)


# ---------------------------------------------------------------- Malen

def _straehnen(rng, B, H, zahl, taper, welle, dicke, start=(0, .12), ende=(.72, 1.), rand=.9, wurzel=1.):
    """Strähnen auf B x H Bildpunkte, vierfach gerechnet. Zurück: Helligkeit und Deckung."""
    s = 4; hell = np.zeros((H * s, B * s)); im = Image.new('F', (B * s, H * s), 0.); al = Image.new('L', (B * s, H * s), 0); D, A = ImageDraw.Draw(im), ImageDraw.Draw(al)
    for i in rng.permutation(zahl):
        x0 = (i + .5) / zahl * 2 - 1; t0, t1 = rng.uniform(*start) * (.55 + .45 * abs(x0)), rng.uniform(*ende) * (1 - .18 * abs(x0) ** 2); t = np.linspace(t0, t1, 26); ph = rng.uniform(0, 6.28); ziel = x0 * (1 - taper) + rng.normal(0, .10)
        x = x0 * rand * (1 - t) + ziel * rand * t + welle * np.sin(t * 12 + 1.5 * x0 + ph * .25) + .05 * np.sin(t * 5 + ph); X, Y = (x * .5 + .5) * B * s, t * H * s; f = rng.uniform(.72, 1.28); w = rng.uniform(.6, 1.25) * dicke * s
        for k in range(25): b = max(1, int(round(w * (1 - .75 * smooth(.55, 1, (t[k] - t0) / (t1 - t0))) * (.6 + .4 * smooth(0, .1, t[k] - t0))))); g = f * (wurzel + (1 - wurzel) * smooth(0, .35, t[k])); D.line([X[k], Y[k], X[k + 1], Y[k + 1]], fill=float(g), width=b); A.line([X[k], Y[k], X[k + 1], Y[k + 1]], fill=255, width=b)
    a = np.asarray(al, float) / 255; h = np.asarray(im, float); kl = lambda z: z.reshape(H, s, B, s).mean((1, 3)); a2 = kl(a); return np.where(a2 > .02, kl(h * a) / np.maximum(a2, .02), 1.), a2


def karten_malen(sp):
    """Bild (H, B, 4) je Feld: Farbe 0 bis 255 und Deckung 0 bis 1."""
    rng = np.random.default_rng(21); art = sp.get('haar') or {}; leer = sp.get('leer', False); h = np.array(sp['haarfarbe'], float); x, y, B, H = KARTEN; b = B // SPALTEN; out = np.zeros((H, B, 4)); hell = np.array(sp.get('straehne', (1.35, 1.28, 1.15)))
    kraus, rolle = 'kraus_' in art, 'rollen' in art; wel = .10 if art.get('kringel') else .02; grau = sum(sp['haarfarbe']) > 330
    for k in range(SPALTEN):
        if kraus: g, a = _straehnen(rng, b, H, 15, -.3, .16, 1.3, (0, .02), (.35, .95), .72)
        elif rolle: g, a = _straehnen(rng, b, H, 19, .30, .05, 2.6, (0, .05), (.66, 1.), .90)
        elif leer: g, a = _straehnen(rng, b, H, 9 if k > 2 else 13, .45, .03 + wel * .7, 2.6 if k < 3 else 2.0, (0, .10), (.6, 1.), .82)
        elif 'bild' in sp: g, a = _straehnen(rng, b, H, 40 if k < 3 else 30, .25 if k < 4 else .5, wel, 1.35 if k < 3 else 1.1, (0, .22), (.58, 1.), .96)
        else: g, a = _straehnen(rng, b, H, 26 if k < 3 else 21, .30 if k < 4 else .45, wel, 2.3 if k < 3 else 1.9, (0, .34), (.62, 1.), .94)
        ton = (.80, .86, .92, .97, 1.02, 1.08)[k]; ton = .94 + (ton - .94) * (.55 if 'bild' in sp else 1); f = h * ton * (1 + (hell - 1) * (0, .06, .14, .22, .28, .40)[k] * (.6 if 'bild' in sp else 1)); v = np.linspace(0, 1, H)[:, None]
        c = f[None, None] * g[..., None] ** (.8 if grau else 1.); c = c * (.72 + .28 * smooth(0, .25, v))[..., None]
        if rolle: c = c * (.66 + .46 * np.exp(-((v - .42) / .20) ** 2))[..., None]
        if not leer and not kraus and not rolle: c = c + (h * .5 + 12)[None, None] * (.30 * np.exp(-((v - .30 - .03 * np.sin(k * 2)) / .10) ** 2) * smooth(.9, 1.3, g))[..., None]
        out[:, k * b:(k + 1) * b, :3] = c; out[:, k * b:(k + 1) * b, 3] = a
    fel = {KARTEN: out}
    # Wimpern: unten die Wurzel, oben die Spitze
    x, y, B, H = WIMPER; s = 4; al = Image.new('L', (B * s, H * s), 0); D = ImageDraw.Draw(al); weib = sp['gender'] < .5
    for i in range(34 if weib else 26):
        u = (i + rng.uniform(.2, .8)) / (34 if weib else 26); l = rng.uniform(.7, 1.) * (.75 + .25 * u); X = u * B * s; dx = (u - .35) * 7 * s + rng.normal(0, 1.5 * s)
        for k in range(6): D.line([X + dx * (k / 6) ** 1.5, H * s * (1 - l * k / 6), X + dx * ((k + 1) / 6) ** 1.5, H * s * (1 - l * (k + 1) / 6)], fill=255, width=max(1, int((2.6 if weib else 1.9) * s * .5 * (1 - k / 7))))
    D.rectangle([0, H * s * .90, B * s, H * s], fill=255); a = np.asarray(al, float).reshape(H, s, B, s).mean((1, 3)) / 255; o = np.zeros((H, B, 4)); o[..., :3] = np.minimum(h * .45, (46, 32, 26)) if not leer else (14, 10, 9); o[..., 3] = np.minimum(1, a * 1.3); fel[WIMPER] = o
    # Brauen: innen steigen die Haare auf, außen legen sie sich nach unten
    B, H = 164, 56; al = Image.new('L', (B * s, H * s), 0); D = ImageDraw.Draw(al); dicht = 150 if not sp.get('alt') else 110
    for i in range(dicht):
        u = rng.uniform(0, 1) ** .9; form = smooth(0, .16, u) * (1 - .62 * smooth(.35, 1., u)); v = .5 + rng.uniform(-1, 1) * .33 * form + .05 * np.sin(u * 3); w = np.radians(68 * (1 - smooth(0, .45, u)) + 6 - 26 * smooth(.45, 1., u)); l = rng.uniform(.10, .17) * B * s; X, Y = (.05 + .87 * u) * B * s, v * H * s
        D.line([X - .3 * l * np.cos(w), Y + .3 * l * np.sin(w), X + .7 * l * np.cos(w), Y - .7 * l * np.sin(w)], fill=255, width=max(1, int(rng.uniform(.7, 1.3) * s * .55)))
    a = np.asarray(al, float).reshape(H, s, B, s).mean((1, 3)) / 255; o = np.zeros((H, B, 4)); r = np.repeat(np.repeat(rng.uniform(.7, 1.25, (H // 3 + 1, B // 3 + 1)), 3, 0), 3, 1)[:H, :B]; r = np.pad(r, ((0, H - r.shape[0]), (0, B - r.shape[1])), 'edge'); o[..., :3] = (np.array(sp.get('brauenfarbe', sp['haarfarbe']), float) * .82 + np.array(sp['haut'], float) * .18) * (1. if not leer else .8) * r[..., None]; o[..., 3] = np.minimum(1, a * 1.5); fel['braue'] = o
    x, y, B, H = BARTHAAR; b = B // 3; o = np.zeros((H, B, 4))
    for k in range(3): g, a = _straehnen(rng, b, H, 10, .35, .10, 1.7, (0, .10), (.6, 1.), .85); o[:, k * b:(k + 1) * b, :3] = (h * (.8, 1.05, 1.3)[k])[None, None] * g[..., None]; o[:, k * b:(k + 1) * b, 3] = a
    fel[BARTHAAR] = o; return fel
