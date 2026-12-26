#!/usr/bin/env python3
"""Plants of the Hillside: a stand of yellow-green running bamboo and broomsedge, the grass that turns rust red in autumn and stands through the winter.
   hill.py bamboo_a broomsedge_a ... | all"""
import sys
from plants import *
B = ['hillside']
def bamboo(name, seed, H, R, n):
    """a clump of canes close together; the outer ones lean out and arch over, leaves hang in tufts from the upper two thirds"""
    A = atlas('under'); leaf = 'veg_leaf_under'; tuft = pickc(A, 'green'); M = [Mesh() for _ in range(3)]; rng = RNG(seed); canes = []; ch = tuft[0]['m'][3]
    for i in range(n):
        p, a = disc(rng, R); u = np.hypot(p[0], p[2]) / R; h = H * rng.uniform(.72, 1.05) * (1 - .22 * u ** 2); canes.append((p - V(0, .1, 0), curve(p - V(0, .1, 0), UP + hdir(a) * rng.uniform(.02, .16) * u, h, 12, bend=hdir(a + rng.normal(0, .5), -.10) * rng.uniform(.25, .75), wob=.012, rng=rng), h, rng.uniform(.013, .024), rng.random()))
    for i, (p, P, h, r, ph) in enumerate(canes):
        w = np.linspace(1, .22, 13) * r; fl = np.linspace(0, 1, 13) ** 2 * .45
        # the joints: a short thickening at every second point of the lower cane, seen close by
        Q, W, F = [], [], []
        for j in range(13):
            Q.append(P[j]); W.append(w[j]); F.append(fl[j])
            if j < 9:
                for t, g in ((.44, .97), (.5, 1.22), (.56, .97)): Q.append(lerp(P[j], P[j + 1], t)); W.append(lerp(w[j], w[j + 1], t) * g); F.append(lerp(fl[j], fl[j + 1], t))
        M[0].tube('veg_bark_pear', np.array(Q), np.array(W), 6, .5, 1, flex=np.array(F), phase=ph)
        M[1].tube('veg_bark_pear', P[::2], w[::2] * 1.1, 4, .5, 1, flex=fl[::2], phase=ph)
        if i % 2 == 0: M[2].tube('veg_bark_pear', P[::4], w[::4] * 1.7, 3, .5, 1, flex=fl[::4], phase=ph)
        a = rng.uniform(0, 6.28); m = int(h * 4.6)
        for j in range(m):
            s = lerp(.24, 1., ((j + rng.random()) / m) ** .85); q, d = along(P, s); a += 2.4 + rng.normal(0, .4); l = rng.uniform(.18, .62) * (1.15 - .7 * s); y = norm(hdir(a) + d * rng.uniform(.5, 1.1)); e = q + y * l; f = .45 * s * s + .03; g = rng.uniform(.34, .56) / ch
            if l > .3: M[0].tube('veg_bark_pear', np.array([q, e]), [.004, .002], 3, .5, 1, flex=np.array([f - .02, f]), phase=ph)
            for k in range(2): v = norm(y + V(0, -.55 - .5 * rng.random(), 0) + rng.normal(0, .35, 3)); x = rng.normal(size=3); M[0].card(leaf, tuft[(j + k) % 2], e - v * .04, v, x, g, bow=.10, rows=2, flex=(f, f + .10), phase=ph, flip=rng.random() < .5)
            if j % 5 < 3: v = norm(y + V(0, -.5, 0) + rng.normal(0, .3, 3)); M[1].card(leaf, tuft[j % 2], e - v * .1, v, rng.normal(size=3), g * 1.55, flex=(f, f + .10), phase=ph)
            if j % 6 == 0: v = norm(y + V(0, -.4, 0) + rng.normal(0, .3, 3)); M[2].card(leaf, tuft[j % 2], e - v * .25, v, rng.normal(size=3), g * 2.6, flex=(f, f + .10), phase=ph)
    occ = Occ(.30, .9).fill([M[0]], {'veg_leaf': .28}); [shade_mesh(m, occ, nmix=.62, floor=.30, dist=3.2, up=.15) for m in M]
    save(name, M, 'tree', B, {leaf: dict(trans=.8, normal=.6, edge=.15, rough=.55, rgb=[1.42, 1.22, .62, .2]), 'veg_bark_pear': dict(rgb=[1.55, 1.35, .55, .22], rough=.42, normal=.35)})
rust = lambda a: dict(rgb=[1.02 * a, .80 * a, .55 * a, .24], trans=.65, winter=[.08, 0])
ALL = dict(bamboo_a=lambda: bamboo('bamboo_a', 811, 6.6, 1.25, 30), bamboo_b=lambda: bamboo('bamboo_b', 812, 5.2, 1.0, 22), bamboo_c=lambda: bamboo('bamboo_c', 813, 3.4, .7, 13),
    broomsedge_a=lambda: grass('broomsedge_a', 821, 'dry', 'veg_leaf_dry', 'dry', .82, .5, 22, .11, B, nc=6, wb=.008, lean=.20, **rust(1.)), broomsedge_b=lambda: grass('broomsedge_b', 822, 'dry', 'veg_leaf_dry', 'dry', .62, .5, 17, .10, B, nc=5, wb=.008, lean=.28, **rust(.92)), broomsedge_c=lambda: grass('broomsedge_c', 823, 'dry', 'veg_leaf_dry', 'dry', .98, .55, 24, .13, B, nc=6, wb=.008, lean=.18, **rust(1.08)))
if __name__ == '__main__':
    for n in (ALL if sys.argv[1:] == ['all'] else sys.argv[1:]): ALL[n]()
