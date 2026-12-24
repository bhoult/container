#!/usr/bin/env python3
# Does the packed collision proxy (.prx) of each stair keep the walking space free? Counts proxy surface samples standing over the treads.
import json, struct, sys, numpy as np
M = 'public/assets/models/'
def prx(n):
    b = open(M + n + '.prx', 'rb').read(); _, nv, nt = struct.unpack('<3I', b[:12]); V = np.frombuffer(b, '<f4', nv * 3, 12).reshape(-1, 3); T = np.frombuffer(b, '<u4', nt * 3, 12 + nv * 12).reshape(-1, 3); return V[T], nt
for n in sys.argv[1:]:
    P, nt = prx(n); s = json.load(open(M + n + '.json')); k = 24; g = [(i / k, j / k) for i in range(k + 1) for j in range(k + 1 - i)]; S = np.concatenate([P[:, 0] * (1 - u - v) + P[:, 1] * u + P[:, 2] * v for u, v in g]); bad = 0; worst = None
    wid = .60 if s['width'] >= .60 else s['width']
    for t in s['treads']:
        q = np.array(t[1:]).reshape(4, 2); c = q.mean(0); hit = np.ones(len(S), bool)
        if 'sweep' in s and len(set(map(tuple, q))) == 4 and abs(q).max() < .74: r = np.hypot(S[:, 0], S[:, 2]); a = np.unwrap(np.arctan2(q[1:3, 0], q[1:3, 1])); ac = a.mean(); d = np.angle(np.exp(1j * (np.arctan2(S[:, 0], S[:, 2]) - ac))); hit = (r > .075) & (r < .70) & (abs(d) < (a.max() - a.min()) / 2 * .8)
        else: hit = (abs(S[:, 0] - c[0]) < min(wid, np.ptp(q[:, 0]) - .06) / 2) & (abs(S[:, 2] - c[1]) < np.ptp(q[:, 1]) / 2 - .01)
        hit &= (S[:, 1] > t[0] + (.45 if 'alt' in n else .27 if 'sweep' in s else .22)) & (S[:, 1] < t[0] + (1.95 if 'sweep' in s else 2.0)); bad += hit.sum()
        if hit.any() and worst is None: worst = (t[0], S[hit][0].round(2).tolist())
    top = [np.min(np.abs(S[(np.hypot(S[:, 0] - np.mean(t[1::2]), S[:, 2] - np.mean(t[2::2])) < .08), 1] - t[0]), initial=9) for t in s['treads']]
    print(n, nt, 'tris; samples in the walking space:', int(bad), worst or '', '; treads present in proxy:', sum(d < .02 for d in top), 'of', len(top))
