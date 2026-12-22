"""Gröberes Dreiecksnetz für die Ferne. Benutzt dieselben Punkte, Nähte und Ränder bleiben stehen."""
import heapq
import numpy as np


def vereinfachen(P, T, ziel):
    T = [tuple(t) for t in T]; n = len(P); an = [set() for _ in range(n)]; live = [True] * len(T); cnt = {}
    Q = np.zeros((n, 4, 4))
    for i, t in enumerate(T):
        a, b, c = P[t[0]], P[t[1]], P[t[2]]; m = np.cross(b - a, c - a); l = np.linalg.norm(m)
        if l < 1e-12: live[i] = False; continue
        for v in t: an[v].add(i)
        for e in ((0, 1), (1, 2), (2, 0)):
            k = tuple(sorted((t[e[0]], t[e[1]]))); cnt[k] = cnt.get(k, 0) + 1
        p = np.append(m / l, -(m / l) @ a); K = np.outer(p, p) * l
        for v in t: Q[v] += K
    fest = np.zeros(n, bool)
    for (a, b), c in cnt.items():
        if c != 2: fest[a] = fest[b] = True
    def cost(u, v):
        h = np.append(P[v], 1); return h @ (Q[u] + Q[v]) @ h + 1e-7 * np.sum((P[u] - P[v]) ** 2)
    heap = []; stamp = [0] * n
    def push(u):
        if fest[u]: return
        for i in an[u]:
            for v in T[i]:
                if v != u: heapq.heappush(heap, (cost(u, v), u, v, stamp[u], stamp[v]))
    for u in range(n): push(u)
    left = sum(live)
    while heap and left > ziel:
        c, u, v, su, sv = heapq.heappop(heap)
        if su != stamp[u] or sv != stamp[v] or not an[u] or not an[v]: continue
        nu = {x for i in an[u] for x in T[i]} - {u}; nv = {x for i in an[v] for x in T[i]} - {v}
        if len(nu & nv) != 2: continue
        ok = True
        for i in an[u]:
            t = T[i]
            if v in t: continue
            a, b, d = (P[x] for x in t); q = [P[v] if x == u else P[x] for x in t]
            m0 = np.cross(b - a, d - a); m1 = np.cross(q[1] - q[0], q[2] - q[0])
            if m0 @ m1 < 0.25 * np.linalg.norm(m0) * np.linalg.norm(m1) or np.linalg.norm(m1) < 1e-12: ok = False; break
        if not ok: continue
        for i in list(an[u]):
            t = T[i]
            if v in t:
                for x in t: an[x].discard(i)
                live[i] = False; left -= 1
            else: T[i] = tuple(v if x == u else x for x in t); an[v].add(i)
        an[u] = set(); Q[v] += Q[u]; stamp[v] += 1; stamp[u] += 1; push(v)
        for x in nv | nu:
            if x != v and an[x] and not fest[x]: heapq.heappush(heap, (cost(x, v), x, v, stamp[x], stamp[v]))
    return np.array([t for t, l in zip(T, live) if l], int)
