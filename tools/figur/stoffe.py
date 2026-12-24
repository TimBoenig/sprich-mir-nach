"""Stoffe der Gäste: Muster von 1979 und wie sie auf Rumpf, Ärmeln, Rock und Hose liegen."""
import numpy as np


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(c, col, k):
    return c + (np.asarray(col, float) - c) * np.clip(k, 0, 1)[:, None]


def wuerfel(i, j, k=0):
    """Zufallszahl 0 bis 1 je Zelle."""
    h = (np.asarray(i).astype(np.int64) * 73856093 ^ np.asarray(j).astype(np.int64) * 19349663 ^ int(k) * 83492791) & 0xffffff
    h = (h * 1103515245 + 12345) & 0x7fffffff; h = (h ^ (h >> 13)) * 1274126177 & 0x7fffffff
    return h / 0x7fffffff


def muster(art, u, v, farben, rausch):
    """art: Name, u und v in Metern (quer und längs), farben: erste ist der Grund. rausch: feines Rauschen -1 bis 1."""
    F = [np.array(f, float) for f in farben]; c = np.tile(F[0], (len(u), 1)); a = F[1] if len(F) > 1 else F[0] * .6; b = F[2] if len(F) > 2 else a; faden = 1 + .05 * rausch
    if art == 'nadel': c = mix(c, a, .75 * smooth(.80, .97, np.cos(u * 2 * np.pi / .017)))
    elif art == 'tweed':
        z = np.abs((u / .012) % 1 - .5) * .012; c = mix(c, a, .5 * smooth(-.2, .6, np.sin((v + z) * 2 * np.pi / .007))); f = wuerfel(u // .0035, v // .0035); c = mix(c, b, .8 * (f > .93)); c = mix(c, F[0] * .5, .6 * (f < .08)); faden = 1 + .10 * rausch
    elif art == 'karo':
        gu, gv = (u / .052) % 1, (v / .052) % 1; c = mix(c, a, .45 * ((gu > .5) * 1. + (gv > .5) * 1.)); c = mix(c, b, .75 * np.maximum(smooth(.035, .02, np.abs(gu - .25)), smooth(.035, .02, np.abs(gv - .25)))); c = mix(c, F[-1], .5 * np.maximum(smooth(.03, .015, np.abs(gu - .75)), smooth(.03, .015, np.abs(gv - .75))))
    elif art == 'cord': c *= (1 + .22 * np.cos(u * 2 * np.pi / .0062))[:, None]; c = mix(c, F[0] * 1.3, .25 * smooth(.2, .8, rausch))
    elif art == 'feinstrick': c *= (1 + .10 * np.cos(u * 2 * np.pi / .0052) + .16 * rausch + .05 * np.cos(v * 2 * np.pi / .0044))[:, None]
    elif art == 'strick': c *= (1 + .20 * np.cos(u * 2 * np.pi / .009) + .10 * np.cos((v + .003 * np.cos(u * 2 * np.pi / .009)) * 2 * np.pi / .0065))[:, None]
    elif art == 'baender':
        z = (v / .15) % 1; lage = [(.0, F[0]), (.30, a), (.42, F[-1]), (.48, b), (.66, F[-1]), (.72, a), (.84, F[0])]
        for s, f in lage: c = mix(c, f, smooth(s - .008, s + .008, z))
        c *= (1 + .10 * np.cos(u * 2 * np.pi / .008))[:, None]
    elif art == 'rauten':
        p, q = u / .075 + v / .11, u / .075 - v / .11; c = np.where(((np.floor(p) + np.floor(q)) % 2 == 0)[:, None], c, a); l = np.minimum(np.abs((p + .5) % 1 - .5), np.abs((q + .5) % 1 - .5)); c = mix(c, b, .9 * smooth(.055, .03, l)); c *= (1 + .10 * np.cos(u * 2 * np.pi / .008))[:, None]
    elif art == 'blumen':
        for lage, (g, r) in enumerate(((.052, .017), (.033, .008))):
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    i, j = np.floor(u / g) + di, np.floor(v / g) + dj; x = u - (i + .25 + .5 * wuerfel(i, j, 1 + lage)) * g; y = v - (j + .25 + .5 * wuerfel(i, j, 5 + lage)) * g; w = np.arctan2(y, x) + 6 * wuerfel(i, j, 9); d = np.hypot(x, y); R = r * (.8 + .4 * wuerfel(i, j, 3)); wahl = wuerfel(i, j, 7 + lage)
                    f = np.where((wahl < .5)[:, None], a, b); k = smooth(1.0, .85, d / (R * (.72 + .28 * np.cos(5 * w)))); c = c + (f - c) * k[:, None] * .95; c = mix(c, F[-1], smooth(.32, .24, d / R))
    elif art == 'punkte': i, j = np.floor(v / .021), 0; x = (u / .021 + .5 * (i % 2)) % 1 - .5; y = (v / .021) % 1 - .5; c = mix(c, a, smooth(.24, .18, np.hypot(x, y)))
    elif art == 'kreise':
        g = .058; i = np.floor(v / g); x = (u / g + .5 * (i % 2)) % 1 - .5; y = (v / g) % 1 - .5; d = (np.abs(x) ** 3 + np.abs(y) ** 3) ** (1 / 3)
        for r, f in ((.46, a), (.34, F[0]), (.27, b), (.12, F[-1])): c = mix(c, f, smooth(r + .02, r - .02, d))
    elif art == 'jeans': c *= (1 + .10 * np.sin((u + v) * 2 * np.pi / .0045) + .10 * rausch)[:, None]; c = mix(c, F[0] * 1.45, .3 * smooth(.0, .8, rausch))
    elif art == 'diagonal': c = mix(c, a, smooth(-.1, .1, np.sin((u + v) * 2 * np.pi / .022) - .35)); c = mix(c, b, smooth(.93, .97, np.sin((u + v) * 2 * np.pi / .022 + 1.)))
    elif art == 'leder': c *= (1 + .12 * rausch)[:, None]
    elif art == 'metall': c *= (1 + .5 * np.sin(v * 700) * .4)[:, None]
    return c * faden[:, None]


def falten(q, fbm, noise, kraft):
    """Gemalte Falten: das Taschenlicht macht echtes Relief flach."""
    f = fbm(q * np.array([1, .35, 1]) + .06 * noise(q, 5, 21)[:, None], 13, 11, 3)
    return 1 + kraft * (-.55 * smooth(.05, -.45, f) + .4 * smooth(.05, .5, f)) + .06 * fbm(q, 9, 7)


def malen(fig, sp, C, p, n, pt, T, t, b, names, who, fbm, noise):
    """Färbt Rumpf, Ärmel, Schoß, Beine, Schuhe und alle aufgelegten Teile."""
    tr = sp['tracht']; ny = fig.J['neck'][1]; hy = fig.J['handL'][1]; ln = lambda d, w: smooth(w, w * .4, np.abs(d)); taille = ny - tr.get('taille', 9.)
    m = who('rumpf', 'arm', 'saum'); q = p[m]; x, y, z = q.T; arm = who('arm')[m]; el = fig.J['elbowL']; saum = who('saum')[m]
    # Ärmel: Winkel um den Arm, Rumpf: Winkel um den Körper
    ax = np.interp(y, [hy, el[1], fig.J['shoulderR'][1]], [abs(fig.J['handR'][0]), abs(el[0]), abs(fig.J['shoulderR'][0])]); az = np.interp(y, [hy, el[1], fig.J['shoulderR'][1]], [fig.J['handR'][2], el[2], fig.J['shoulderR'][2]])
    wa = np.arctan2(z - az, np.abs(x) - ax); w = np.arctan2(x, z); u = np.where(arm, wa * .055, w * .155); r = noise(q, 420, 3)
    # Oben auf der Schulter liegt der Stoff fast waagerecht: Vorder- und Rückenteil laufen dort flach zur Schulternaht, sonst strahlt das Muster auseinander
    zs = fig.J['shoulderR'][2] - .012; oben = smooth(ny - .13, ny - .035, y) * ~arm; yv = y + (0 if tr['oben'][0] == 'baender' else .85) * smooth(ny - .13, ny - .02, y) * np.maximum(0, .095 - np.abs(z - zs)) * ~arm; u = u + (np.where(z > zs, x, .155 * np.pi * np.sign(x) - x) - u) * oben
    ob = arm * smooth(fig.J['shoulderR'][1] - .03, fig.J['shoulderR'][1] + .03, y); u = u + (z - az - u) * ob; yv = yv - (0 if tr['oben'][0] == 'baender' else .8) * (np.abs(x) - ax) * ob
    c = muster(*[tr['oben'][0]], u, yv, tr['oben'][1:], r); c = mix(c, np.array(tr['oben'][1], float) * .32, .55 * ~arm * ln(z - zs, .0022) * (y > ny - .09))
    if 'aermel' in tr:
        sx = abs(fig.J['shoulderR'][0]) - .020 + .25 * np.maximum(0, fig.J['shoulderR'][1] - .07 - y); loch = arm & (y < fig.J['shoulderR'][1] - .10) | (np.abs(x) > sx) & (y > fig.J['shoulderR'][1] - .20)
        c = np.where(loch[:, None], muster(tr['aermel'][0], u, y, tr['aermel'][1:], r), c)
        rippe = np.array(tr['oben'][2], float); c = mix(c, rippe, ~loch * smooth(.016, .014, sx - np.abs(x)) * (y > fig.J['shoulderR'][1] - .17)); c = mix(c, rippe * .5, .8 * ln(sx - np.abs(x), .003) * (y > fig.J['shoulderR'][1] - .17))
    unten = (y < taille) & ~arm
    if 'rock' in tr: c = np.where(unten[:, None], muster(tr['rock'][0], u, y, tr['rock'][1:], r), c); c *= np.where(unten & (tr.get('kellerfalten', 0) > 0), 1 - .35 * smooth(.6, .97, np.cos(w * max(1, tr.get('kellerfalten', 0)))), 1)[:, None]
    grund = np.array(tr['oben'][1], float); dunkel = grund * .32
    vorn = ~arm & (n[m][:, 2] > -.1) & (z > 0) & (np.abs(x) < .17)
    if 'v' in tr:
        # Ausschnitt mit Hemd darunter: Tiefe, halbe Breite oben
        tief, halb = ny - tr['v'][0], tr['v'][1]; w_ = np.clip((y - tief) / (ny - .006 - tief), 0, 1.4) ** .92 * halb; aus = vorn & (y > tief) & (np.abs(x) < w_); c = np.where(aus[:, None], muster(tr['hemd'][0], x, y, tr['hemd'][1:], r), c); h = np.array(tr['hemd'][1], float)
        if tr.get('dekollete'):
            hh = np.array(sp['haut'], float); c = np.where(aus[:, None], hh * (1 + .06 * fbm(q, 26, 1))[:, None], c); c = mix(c, hh * .72, .30 * aus * smooth(.007, .0, np.abs(x)) * smooth(ny - .02, ny - .08, y)); c = mix(c, hh * .55, .55 * aus * smooth(.010, .0, w_ - np.abs(x))); fig.dekollete = np.zeros(len(p), bool); fig.dekollete[np.where(m)[0][aus]] = True
        else: c = mix(c, h * .6, .7 * aus * ln(np.abs(x) - .013, .0022)); c = mix(c, h * .35, .8 * aus * smooth(.014, .0, w_ - np.abs(x)))
    if tr.get('naht') is not None: c = mix(c, dunkel, .9 * vorn * ln(x - tr['naht'], .003) * (y < ny - tr.get('v', (.0,))[0]))
    # Ärmelnaht, Schulternaht, Saumnaht
    c = mix(c, dunkel, .55 * ~arm * ln(np.abs(np.arctan2(np.abs(x), z)) * .155 - .245, .0022)); se = fig.saumlage[1]
    if tr.get('links'):
        # Auf links angezogen: Jede Naht liegt außen, umnäht mit einem Zickzack, dazu lose Fäden
        rs = fig.J['shoulderR'][0]; zick = lambda lauf: .5 + .5 * np.sin(lauf * 2 * np.pi / .0052)
        for d, lauf, wo in ((np.where(y > ny - .09, z - zs, 9.), x, ~arm), (np.abs(np.arctan2(np.abs(x), z)) * .155 - .245, y, ~arm), (np.abs(x) - rs - .012 - .30 * np.maximum(0, y - fig.J['shoulderR'][1] + .02), y, y > fig.J['shoulderR'][1] - .13), (wa * .055 + .080, y, arm)):
            c = mix(c, grund * 1.22, .8 * wo * smooth(.0070, .0055, np.abs(d))); c = mix(c, grund * .50, .75 * wo * smooth(.0070, .0055, np.abs(d)) * smooth(.62, .8, zick(lauf + d * .5))); c = mix(c, grund * .40, .8 * wo * ln(np.abs(d) - .0076, .0018))
    if tr.get('bund'):
        f = np.array(tr['bund'], float); k = (~arm & (y < se + .052)) | (arm & (y < fig.wr + .048)); c = np.where(k[:, None], f * (1 + .28 * np.cos(np.where(arm, wa * 26, w * 62)))[:, None], c); c = mix(c, f * .4, .7 * (arm * ln(y - fig.wr - .048, .003) + ~arm * ln(y - se - .052, .003)))
    else: c = mix(c, dunkel, .45 * (saum * ln(y - se - .022, .0022) + arm * ln(y - fig.wr - .014, .002)))
    if tr.get('manschette'): c = mix(c, tr['manschette'], 1. * arm * smooth(fig.wr + .013, fig.wr + .010, y)); c = mix(c, dunkel, .8 * arm * ln(y - fig.wr - .0125, .002))
    if tr.get('flicken'): e = arm * smooth(1., .93, ((np.angle(np.exp(1j * (wa + 1.9)))) / .85) ** 2 + ((y - el[1]) / .062) ** 2); c = mix(c, np.array(tr['flicken'], float) * (1 + .1 * r)[:, None], e); c = mix(c, np.array(tr['flicken'], float) * .4, .8 * arm * ln(np.sqrt(((np.angle(np.exp(1j * (wa + 1.9)))) / .85) ** 2 + ((y - el[1]) / .062) ** 2) - .9, .05))
    if tr.get('loecher'):
        # Motten: kleine Löcher mit ausgefranstem hellerem Rand, durch die das Hemd scheint
        g = .058; i, j = np.floor(u / g), np.floor(y / g); r_ = .0022 + .0050 * wuerfel(i, j, 3) ** 2; d = np.hypot(u - (i + .2 + .6 * wuerfel(i, j, 1)) * g, y - (j + .2 + .6 * wuerfel(i, j, 2)) * g) + .0012 * noise(q, 420, 5); da = (wuerfel(i, j, 4) < tr['loecher'] * .6) & (y < ny - .06) & (arm | (np.abs(x) > .02))
        c = mix(c, grund * 1.45, .6 * da * ln(d - r_ - .0012, .0016)); c = mix(c, grund * .22, .95 * da * smooth(r_, r_ - .0014, d))
    fa = falten(q, fbm, noise, tr.get('falten', .30)); fa = np.where(fig.dekollete[m], 1., fa) if tr.get('dekollete') else fa; C[m] = c * fa[:, None]
    # Beine
    m = who('bein'); q = p[m]; k = fig.J['kneeL']; wb = np.arctan2(np.abs(q[:, 0]) - abs(k[0]), q[:, 2] - k[2]); r = noise(q, 420, 3)
    if sp['kleid'] == 'rock': C[m] = np.array(sp['hose'], float) * (1 + .05 * noise(q, 300, 2))[:, None]
    else:
        c = muster(tr['hose'][0], wb * .085, q[:, 1], tr['hose'][1:], r) * falten(q, fbm, noise, .34)[:, None]; h = np.array(tr['hose'][1], float)
        if tr.get('buegelfalte', True): c = mix(c, h * 1.5, .55 * ln(wb, .05)); c = mix(c, h * .6, .4 * ln(np.abs(wb) - .09, .05))
        if tr['hose'][0] == 'jeans': c = mix(c, h * 1.7, .45 * np.exp(-((q[:, 1] - k[1] - .02) / .09) ** 2) * smooth(.9, .2, np.abs(wb))); c = mix(c, (150, 96, 40), .7 * ln(np.abs(np.abs(wb) - 1.6), .035) * (np.sin(q[:, 1] * 1400) > -.2)); c = mix(c, h * .5, .6 * ln(q[:, 1] - .075, .003))
        C[m] = c
    m = who('schuh'); q = p[m]
    if m.any(): s = np.array(sp['schuh'], float); c = np.tile(s, (len(q), 1)) * (1 + .12 * fbm(q, 30, 4))[:, None]; c = mix(c, s * 1.9, .35 * smooth(.55, .95, n[m][:, 1])); zf = (q[:, 2] - q[:, 2].min()) / np.ptp(q[:, 2]); c = mix(c, s * .4, .8 * ln(zf - .70 + .10 * np.abs(np.abs(q[:, 0]) - abs(k[0])) / .04, .010) * (n[m][:, 1] > .2)); C[m] = mix(c, (16, 11, 8), smooth(.02, .014, q[:, 1]))
    # Aufgelegte Teile
    off = 0
    for i, g in enumerate(fig.parts):
        if g['name'].startswith('x_') and (pt == i).any():
            m = pt == i; tt = T[t[m]] - off; mu, mv, rd = ((g['attr'][a][tt] * b[m]).sum(1) for a in ('mu', 'mv', 'rand')); art, *f = fig.anstrich[g['name'][2:]]; q = p[m]; f0 = np.array(f[0], float)
            if art == 'knopf': c = np.tile(f0, (len(q), 1)); c = mix(c, f0 * .35, .8 * ln(rd - .0062, .0016)); c = mix(c, f0 * .25, 1. * (np.hypot(np.abs(mu - .01) - .0019, np.abs(mv - .01) - .0019) < .0011)); c = mix(c, f0 * 1.6, .4 * smooth(.012, .016, mu + mv - .008))
            elif art == 'perle': c = np.tile(f0, (len(q), 1)); c = mix(c, f0 * .5, smooth(.0, -.004, mv)); c = mix(c, (250, 246, 236), smooth(.0016, .0008, np.hypot(mu + .001, mv - .0015)))
            else:
                gross = np.ptp(mu) if len(mu) else 1; c = muster(art, mu, mv, f, noise(q, 420, 3)) * (1 + .5 * (falten(q, fbm, noise, .3) - 1))[:, None]
                if art not in ('metall', 'horn'): c = mix(c, f0 * .35, .75 * smooth(.0022, .0004, rd)); c = mix(c, f0 * .55, .45 * ln(rd - .0052, .0012) * (gross > .012))
            C[m] = c
        off += len(g['P'])
