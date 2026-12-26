# Rough sums for the Christmas Tree House: weight, what the posts carry, wind. For docs/TREE.md. python3 tools/tree-sums.py
# Not a design: an engineer has to work out the real thing from the beginning.
import json, math, os
d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../designs/c40-40-20-tree.json'))); g = 9.81; H = 2.896; W = 2.438; L = {20: 6.058, 40: 12.192}
TARE, FIT, STORE, LIVE, SNOW, STEEL = {20: 2350, 40: 3900}, 95, 60, 1.92, .96, 28   # kg a box; kg/m2 of lining, floor, glass, furniture; kg/m2 of goods in a store; kN/m2 on floors; kN/m2 on roofs; kg/m2 of beams and posts round the cut walls
Y = sorted({c['y'] for c in d['containers']}); lv = lambda y: min(range(len(Y)), key=lambda i: abs(Y[i] - y)); dead = [0] * len(Y); live = [0] * len(Y); wide = [[1e9, -1e9] for _ in Y]; foot = [0] * len(Y)
for c in d['containers']: i = lv(c['y']); a = L[c['size']] * W; w = L[c['size']] if c['dir'] == 'x' else W; dead[i] += (TARE[c['size']] + a * (STORE if c.get('store') else FIT + STEEL)) * g / 1e3; live[i] += 0 if c.get('store') else a * LIVE; foot[i] += a; wide[i] = [min(wide[i][0], c['x']), max(wide[i][1], c['x'] + w)]
for l in d['links']: i = lv(l['y']); a = l['size'][0] * l['size'][1]; dead[i] += a * (FIT + STEEL + 45) * g / 1e3; live[i] += a * LIVE; foot[i] += a
roof = max(foot); snow = roof * SNOW; D, V = sum(dead), sum(live); print('storey', *range(len(Y)), sep='\t'); print('dead kN', *(round(v) for v in dead), sep='\t'); print('people kN', *(round(v) for v in live), sep='\t')
print(f'dead {D:.0f} kN ({D / g:.0f} t), people {V:.0f} kN, snow {snow:.0f} kN, together {D + .75 * (V + snow):.0f} kN (three quarters of people and snow)')
def pipe(D0, t): I = math.pi / 64 * (D0 ** 4 - (D0 - 2 * t) ** 4); A = math.pi / 4 * (D0 ** 2 - (D0 - 2 * t) ** 2); return A, I, I / (D0 / 2), math.sqrt(I / A)
def col(D0, t, h, fy=240e6, E=200e9): A, I, Z, r = pipe(D0, t); s = h / r; Fe = math.pi ** 2 * E / s ** 2; Fcr = fy * .658 ** (fy / Fe) if fy / Fe < 2.25 else .877 * Fe; return A * Fcr / 1.67 / 1e3, Z * fy / 1.67 / 1e3
up = lambda i: sum(dead[i:]) + .75 * (sum(live[i:]) + snow * foot[min(i, 8)] / roof)
candy = [s for s in d['steel'] if s.get('shape') == 'candy']; low = [s for s in candy if s['from'][1] < .1]; print(len(candy), 'candy posts,', len(low), 'on the slab')
spine = up(4) / 4; print(f'storeys 4 to 8: {up(4):.0f} kN, on each of the 4 columns through the halls {spine:.0f} kN; a pipe 0.20 m with 10 mm wall holds {col(.20, .010, 2.68)[0]:.0f} kN')
all1 = up(1); print(f'all above the trunk: {all1:.0f} kN; ring of storey 1 on posts: {(dead[1] + .75 * live[1]) * .75 / len(low):.0f} kN each, with storeys 2 and 3 shared out at most {(up(1) - up(4)) * .75 / len(low):.0f} kN; a pipe 0.28 m with 10 mm wall holds {col(.28, .010, 2.88)[0]:.0f} kN')
q = .613 * 51.4 ** 2 * .85 / 1e3; F = M = 0; areas = []
for i, y in enumerate(Y): a = (wide[i][1] - wide[i][0]) * H; areas.append(a); p = q * (1.0 if y > 9 else .85) * 1.3 * a * .6; F += p; M += p * (y + H / 2)
print(f'wind 115 mph, service: area {sum(areas):.0f} m2, push {F:.0f} kN, tipping {M:.0f} kNm; dead weight holds against it {.6 * D * 8.4:.0f} kNm (six tenths of it, posts 8.4 m from the middle)')
print(f'the push at the foot: three boxes of the trunk are tested for {3 * 75} kN lengthways, {3 * 150} kN across; the {len(low)} posts, welded stiff at both ends, for {len(low) * 2 * col(.28, .010, 2.88)[1] / 2.88:.0f} kN')
s = d['foundation']; r = s['rect']; A = (r[2] - r[0]) * (r[3] - r[1]); slab = A * s['thick'] * 24; print(f'slab {A:.0f} m2, {s["thick"]} m thick, {slab:.0f} kN; ground {(D + .75 * (V + snow) + slab) / A:.0f} kPa on average'); print('height to the tip of the star', round(max(Y) + H + 3.58 * 1.2, 1), 'm')
