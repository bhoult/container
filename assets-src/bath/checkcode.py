#!/usr/bin/env python3
# Measures the stairs as built (raw exports, before compression) against IRC R311.7. Run after make.sh.
import json, struct, sys, math, numpy as np
RAW, OUT = 'assets-src/cache/raw/bath/', 'public/assets/models/'; CEIL = 2.506
def samples(n, step=.012):
    """Points on the surface no further than about `step` apart, with their material."""
    b = open(RAW + n + '.glb', 'rb').read(); L = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + L]); bi = b[28 + L:]; P = []; M = []
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = {'SCALAR': 1, 'VEC3': 3}[a['type']]; t = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}[a['componentType']]; return np.frombuffer(bi, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
    for nd in j['nodes']:
        assert 'rotation' not in nd and 'scale' not in nd and 'matrix' not in nd
        for p in j['meshes'][nd['mesh']]['primitives'] if 'mesh' in nd else []:
            V = acc(p['attributes']['POSITION']) + np.array(nd.get('translation', (0, 0, 0))); T = V[acc(p['indices']).reshape(-1, 3)]; mat = j['materials'][p['material']]['name']; long = np.max([np.linalg.norm(T[:, a] - T[:, b], axis=1) for a, b in ((0, 1), (1, 2), (2, 0))], axis=0); K = np.maximum(1, np.ceil(long / step)).astype(int)
            for k in np.unique(K):
                t = T[K == k]; g = np.array([(a / k, c / k) for a in range(k + 1) for c in range(k + 1 - a)])
                for q in range(0, len(t), 400): u = t[q:q + 400]; P.append((u[:, None, 0] * (1 - g.sum(1))[None, :, None] + u[:, None, 1] * g[None, :, :1] + u[:, None, 2] * g[None, :, 1:]).reshape(-1, 3))
    return np.concatenate(P)
bad = 0
def say(n, what, v, ok):
    global bad; bad += not ok; print(f'  {what:44} {v:.3f} {"ok" if ok else "<<< FAILS"}')
for n in sys.argv[1:]:
    s = json.load(open(OUT + n + '.json')); S = samples(n); y = [t[0] for t in s['treads']]; print(n, 'size', s['size'], 'opening', s['opening'], 'footprint', s['footprint']); r = np.diff([0, *sorted(set(y)), s['rise']] if s['treads'][-1][0] < s['rise'] - .01 else [0, *sorted(set(y))])
    if 'sweep' not in s:
        G = s['going']; R = s['riser']; sl = R / G; d = -S[:, 2]; nose = R + d * sl; f = -np.array([max(t[2::2]) for t in s['treads']]); inside = (d > 0) & (d < s['run']); say(n, 'riser, greatest', r.max(), r.max() <= .196); say(n, 'going, least', np.diff([*f, s['run']]).min(), np.diff([*f, s['run']]).min() > .2539)
        up = S[inside & (S[:, 1] > nose + .06) & (S[:, 1] < nose + 1.95)]; L = up[up[:, 0] < 0][:, 0].max(initial=-9); Q = up[up[:, 0] > 0][:, 0].min(initial=9); side = [L if L > -9 else -.4845, Q if Q < 9 else .4845]; say(n, 'clear width above the nosings', side[1] - side[0], side[1] - side[0] >= .9139)
        say(n, 'overall width', np.ptp(S[:, 0]), np.ptp(S[:, 0]) <= 1.0001); o = s['opening']; h = CEIL - (R + -o[3] * sl); say(n, 'headroom under the well edge', h, h >= 2.032); say(n, 'nothing beyond the upper floor edge (z)', S[S[:, 1] < s['rise'] - .001][:, 2].min() + s['run'], S[S[:, 1] < s['rise'] - .001][:, 2].min() + s['run'] > -.002)
        hr = S[inside & (S[:, 1] > nose + .8)]; hh = np.median([hr[abs(-hr[:, 2] - q) < .01][:, 1].max() - (R + q * sl) for q in np.linspace(.3, s['run'] - .3, 20)]); say(n, 'handrail top above the nosing line', hh, .86 <= hh <= .97)
    else:
        N = s['risers']; A = 360 / (N - 1); R = s['riser']; rr = np.hypot(S[:, 0], S[:, 2]); a = (np.degrees(np.arctan2(S[:, 0], S[:, 2])) - 90 + 2.5) % 360; say(n, 'riser, greatest', r.max(), r.max() <= .241)
        ends = []; inner = []; head = []
        for turn in (0,):  # nosing line at angle a (measured from the first nosing)
            nose = R + a / A * R; band = (S[:, 1] > nose + .30)  # above the next step
            band &= (S[:, 1] > nose) & (S[:, 1] < nose + .97) & (S[:, 1] < s['rise'] - .06 + .9) & (a > 3) & (a < 357); inn = rr[band & (rr < .3)].max(); out = rr[band & (rr > .5)].min(); say(n, 'clear width up to the handrail', out - inn, out - inn >= .660)
            hb = (S[:, 1] > nose + .30) & (rr > inn + .01) & (rr < out - .01); say(n, 'headroom', (S[:, 1] - nose)[hb].min(), (S[:, 1] - nose)[hb].min() >= 1.98)
        ri = .0505; q = (ri + .305) * math.sin(math.radians(A)); say(n, 'tread at 0.305 from the inner edge', q, q >= .171); say(n, 'overall', max(np.ptp(S[:, 0]), np.ptp(S[:, 2])), max(np.ptp(S[:, 0]), np.ptp(S[:, 2])) <= s['overall'] + .003)
print('all within the limits' if not bad else f'{bad} FAIL'); sys.exit(bool(bad))
