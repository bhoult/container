#!/usr/bin/env python3
"""The sums behind docs/TOWER.md: a planning-level check of the wizard's tower (c5-40-20-tower). SI units: kN, m, kPa. Prints a table; an engineer has to design the real thing."""
import math
# --- the plan: A north-west, B north-east (stair, lantern and hat over it), C south-west: 40 ft boxes on end. D south-east: a 20 ft box on end. E lies along the south side.
W, H, L40, L20 = 2.438, 2.896, 12.192, 6.058; YB = .10; G = 9.81
P0, P1 = .13, W - .13; OUT, IN = .13, .20  # centre lines of the posts in a box: from its long sides, from its old roof (outside) and its old floor (towards x = 0)
box = {'A': (-H, -W, L40), 'B': (0, -W, L40), 'C': (-H, 0, L40), 'D': (0, 0, L20)}
posts = [(k, x + dx, z + dz) for k, (x, z, _) in box.items() for dx in ((OUT, H - IN) if x < 0 else (IN, H - OUT)) for dz in (P0, P1)]
SLAB = (-4.95, -4.50, 5.20, 5.20, .40)  # x0 z0 x1 z1 thick
# --- dead load
mass = {'40': 39e2, '20': 23.5e2}; own = {k: (mass['40'] if l > 7 else mass['20']) * G / 1e3 for k, (_, _, l) in box.items()}
cell = W * H; FD, FL, WALL, DECK, SNOW = 1.0, 1.9, .45, .9, 1.4  # floors, live load, lined and foamed wall, roof terrace, snow on the ground
storeys = {'A': 4, 'B': 4, 'C': 4, 'D': 2}; HAT, LANT, STAIR = 27., 17., 3.; ROOM = 2 * cell  # the hat weighs 16 kN more or less with slates and frame at 4.9 m, 27 at 6.2 m with its lining; the room in it: floor and people
hss = 18.2 * G / 1e3; ring = 14.0 * G / 1e3  # kN/m: tube 102 x 102 x 6.4; tube 102 x 102 x 4.8 as beam
UPPER = 4 * 2.63 * hss + (2 * 5.43 + 3 * 2.08) * ring  # posts and beams in the lookout that carry the hat and its floor
wallrun = lambda k: 2 * (W + H) - {'A': W + H, 'B': W + H, 'C': W + H, 'D': W + H}[k]  # two sides of every box face the weather
D = {}
for k, (x, z, l) in box.items(): n = storeys[k]; D[k] = own[k] + (n - 1 + (0 if k == 'B' else 0)) * cell * FD * (0.25 if k == 'B' else 1) + cell * DECK * (k != 'B') + wallrun(k) * l * WALL + 4 * l * hss + (n + 1) * 2 * (W + H) * ring + (STAIR * 5 if k == 'B' else 0) + ((HAT + LANT + UPPER) / 2 + cell * FD * (0.25 if k == 'B' else 1) if k in 'AB' else 0)  # with the floor of the room in the hat; over B most of it is the stair
DT = sum(D.values()); floor1 = 4 * cell * FD
LL = {k: cell * FL * (storeys[k] - 1 + (k != 'B')) + (ROOM / 2 * FL if k in 'AB' else 0) for k in box}
E_D = mass['20'] * G / 1e3 + 6.058 * W * (FD + DECK) + (6.058 * 2 + W) * 2.9 * WALL
sl = (SLAB[2] - SLAB[0]) * (SLAB[3] - SLAB[1]); SW = sl * SLAB[4] * 24
print(f"dead load above the slab: " + ', '.join(f'{k} {v:.0f}' for k, v in D.items()) + f" = {DT:.0f} kN; box E {E_D:.0f} kN; ground floor {floor1:.0f}; slab {sl:.0f} m2 x {SLAB[4]} = {sl*SLAB[4]:.1f} m3, {SW:.0f} kN; live {sum(LL.values()):.0f} kN")
# --- wind, ASCE 7-22: 115 mph, exposure C, Kd .85, G .85
V = 115 * .44704; q = lambda z: .613 * 2.41 * (max(z, 4.6) / 750) ** (2 / 9.8) * .85 * V * V / 1e3
def wind(width, low_w, lant, hat, name):
    """width of the tall part, extra width low down (up to 6.2 m), lantern, hat (width at the eave)"""
    parts = []; n = 24
    for i in range(n): z = YB + L40 * (i + .5) / n; parts.append((q(z) * .85 * 1.3 * width * L40 / n, z)) # 0.8 before it, 0.5 behind
    if low_w: parts += [(q(3) * .85 * 1.3 * low_w * 6, 3.1)]
    parts.append((q(13.8) * .85 * 1.3 * lant * 2.8, 13.7))
    hh = 6.6; n = 10
    for i in range(n): f = (i + .5) / n; z = 15.0 + hh * f; parts.append((q(z) * .85 * 1.3 * hat * (1 - f) * hh / n, z))
    F = sum(p[0] for p in parts); M = sum(p[0] * (p[1]) for p in parts); print(f"wind {name}: q = {q(5):.2f} kPa at 5 m, {q(12.2):.2f} at 12.2 m, {q(17):.2f} at 17 m; base shear {F:.0f} kN, moment about the slab's top {M:.0f} kNm (strength level; service 0.6: {F*.6:.0f}, {M*.6:.0f})"); return F, M, parts
FN, MN, pN = wind(2 * H, 0, 2 * H, 6.9, 'north or south, on the 5.79 m side'); FE, ME, pE = wind(2 * W, 0, W, 3.7, 'east or west, on the 4.88 m side')
# --- posts as a group fixed by the walls and rings: N/n +- M c / I. Weight goes to the posts of its own box
def group(MN, ME, fac, struts=False):
    P = [(k, x, z, 1.) for k, x, z in posts]
    if struts: P += [('s', 4.55, -W + P0, .32), ('s', -4.55, -W + P0, .32), ('s', H - OUT, -4.10, .32), ('s', -H + OUT, -4.10, .32)] # a raking tube is softer than a post: area x sin^3 x length ratio
    A = sum(p[3] for p in P); cx = sum(p[1] * p[3] for p in P) / A; cz = sum(p[2] * p[3] for p in P) / A; Ix = sum((p[2] - cz) ** 2 * p[3] for p in P); Iz = sum((p[1] - cx) ** 2 * p[3] for p in P)
    out = []
    for k, x, z, a in P: w = a * (abs(MN * (z - cz) / Ix) + abs(ME * (x - cx) / Iz)); d = D[k] / 4 if k != 's' else 0; out.append((k, x, z, d, w, fac * d - w, 1.2 * d + (LL[k] / 4 if k != 's' else 0) + w))
    return out
cases = [('north-south', MN, 0), ('east-west', 0, ME), ('corner, 75 % of both', .75 * MN, .75 * ME)]
for st in (False, True):
    print('with raking struts' if st else 'without struts')
    for n, a, b in cases: g = group(a, b, .9, st); u = min((v for v in g if v[0] != 's'), key=lambda v: v[5]); c = max((v for v in g if v[0] != 's'), key=lambda v: v[6]); s = max([v[4] for v in g if v[0] == 's'] or [0]); print(f"  {n}: worst uplift 0.9 D - W = {u[5]:.0f} kN at box {u[0]} ({u[1]:.1f}, {u[2]:.1f}); most load 1.2 D + L + W = {c[6]:.0f} kN at box {c[0]}" + (f"; strut {s/math.sin(math.atan2(6.2,1.7)):.0f} kN" if st else ''))
# --- the whole on its slab
Nt = DT + floor1 + E_D + SW; bx, bz = SLAB[2] - SLAB[0], SLAB[3] - SLAB[1]
for n, F, M, b, o in (('north-south', FN, MN, bz, bx), ('east-west', FE, ME, bx, bz)):
    M2 = .6 * (M + F * SLAB[4]); hold = .6 * Nt * b / 2 * .93; e = M2 / Nt; p = Nt / sl * (1 + 6 * e / b); print(f"slab {n}: overturning {M2:.0f} kNm, 0.6 D holds {hold:.0f} ({hold/M2:.1f} times); sliding {.6*F:.0f} kN against {.6*Nt*.35:.0f}; ground pressure {p:.0f} kPa with wind, {(Nt+sum(LL.values()))/sl:.0f} with everybody in; e = {e:.2f} m of {b/6:.2f}")
alone = .6 * DT * W * .95 / (.6 * MN); print(f"without a slab 0.6 D of the tower would hold {alone:.2f} of the north-south moment")
# --- the three tall boxes above the short one: a section at the third floor
y3 = YB + .438 + 2 * H
for n, parts in (('north-south', pN), ('east-west', pE)):
    M = sum(f * (z - y3) for f, z in parts if z > y3); P = [(k, x, z) for k, x, z in posts if k != 'D']; i = 2 if n[0] == 'n' else 1; c = sum(p[i] for p in P) / 12; I = sum((p[i] - c) ** 2 for p in P); f = max(M * abs(p[i] - c) / I for p in P); up = .9 * D['C'] / 8; print(f"section at the third floor, {n}: moment {M:.0f} kNm on the twelve posts of A, B, C = {f:.0f} kN in the furthest, {f-up:.0f} net pull: the posts run through, so no splice carries it")
Mt = sum(f for f, z in pN if z > y3) * .15 * 2 * H + sum(f for f, z in pN if z > y3) * 1.0; print(f"twist above the short box: about {Mt:.0f} kNm, {Mt/(2*W)/2.4:.0f} kN/m more in the outer walls")
# --- walls as shear panels: net length without openings, by storey
cuts = {1: dict(ns=[('A west', W, 0), ('C west', W, 0), ('A|B', W, 0), ('C|D', W, 1.2), ('B east', W, .7), ('D east', W, 0)], ew=[('A north', H, .7), ('B north', H, 0), ('A|C', H, .8), ('B|D', H, .9), ('C south', H, 1.0), ('D south', H, 1.7)]),
 2: dict(ns=[('A west', W, .7), ('C west', W, 0), ('A|B', W, 0), ('C|D', W, 1.7), ('B east', W, .7), ('D east', W, 0)], ew=[('A north', H, 0), ('B north', H, 0), ('A|C', H, 2.0), ('B|D', H, .9), ('C south', H, .8), ('D south', H, .9)]),
 3: dict(ns=[('A west', W, 0), ('C west', W, 0), ('A|B', W, .9), ('C east', W, 0), ('B east', W, .7)], ew=[('A north', H, .8), ('B north', H, 0), ('A|C', H, .9), ('B south', H, .9), ('C south', H, .9)]),
 4: dict(ns=[('A west', W, 0), ('C west', W, 0), ('A|B', W, .9), ('C east', W, .8), ('B east', W, 0)], ew=[('A north', H, .6), ('B north', H, 0), ('A|C', H, 2.0), ('B south', H, .7), ('C south', H, .8)])}
for s, c in cuts.items():
    y = YB + .438 + (s - 1) * H
    for n, parts, key in (('N-S', pN, 'ns'), ('E-W', pE, 'ew')): Vs = sum(f for f, z in parts if z > y); net = sum((l - .34 - c_) if c_ < 1.2 else 0 for _, l, c_ in c[key]); print(f"storey {s} {n}: shear {Vs:.0f} kN on {net:.1f} m of whole wall = {Vs/net:.0f} kN/m")
# --- members
w = (FD + FL) * W / 4 * 1; span = H - .2; wu = (1.2 * FD + 1.6 * FL) * (W / 2); Mu = wu * span ** 2 / 8; I = 4.4e6; S = 87e3; print(f"floor beam, tube 102 x 102 x 4.8, {span:.2f} m, {wu:.1f} kN/m: {Mu:.1f} kNm of {.9*345*1.03e5/1e6:.0f}; sag {5*(FD+FL)*W/2*span**4*1e12/(384*200e3*I)/1e0:.1f} mm = 1/{span*1e3/(5*(FD+FL)*W/2*span**4*1e12/(384*200e3*I)):.0f}")
r = 39.; KL = 2.9e3 / r; Fe = math.pi ** 2 * 200e3 / KL ** 2; Fcr = .658 ** (345 / Fe) * 345; A = 2330; print(f"post, tube 102 x 102 x 6.4, one storey free: KL/r {KL:.0f}, carries {.9*Fcr*A/1e3:.0f} kN down and {.9*345*A/1e3:.0f} up")
print(f"anchors: M24 (1 in) grade 36, one bolt {.75*400*353/1e3:.0f} kN; four under each outer corner post")
m = 45 * 1.0 ** 2 / 2; print(f"slab {SLAB[4]*1e3:.0f} mm: 1.0 m free edge at 45 kPa: {1.6*m:.0f} kNm/m, needs {1.6*m*1e6/(.9*420*.9*(SLAB[4]*1e3-85)):.0f} mm2/m; no. 5 at 300 mm each way, top and bottom = 663; the least for shrinkage {.0018*SLAB[4]*1e6/2:.0f} each face")
