# Models of the Wizard's Tower: the stair that turns round the shaft, the arched hearth, and the things a wizard keeps. All made here, nothing downloaded.
# assets-src/tower/make.sh name...|all
import sys, os, traceback; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../bath'))
import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import kit; from kit import *
kit.RAW = os.path.join(ROOT, 'assets-src/cache/raw/tower'); os.makedirs(kit.RAW, exist_ok=True)
kit.MATS.update({'lib_floor_walnut': ((.18, .09, .05), .45, 0), 'lib_velvet': ((.3, .08, .12), .9, 0), 'lib_brick_white': ((.6, .57, .52), .85, 0), 'lib_steel_painted': ((.1, .1, .12), .5, .2), 'lib_wood_black': ((.03, .028, .026), .6, 0),
 'glass_green': ((.03, .22, .07), .05, 0, .78), 'glass_blue': ((.02, .07, .34), .05, 0, .78), 'glass_violet': ((.16, .03, .27), .05, 0, .8), 'glass_red': ((.34, .02, .03), .05, 0, .8), 'glass_teal': ((.02, .22, .23), .05, 0, .78),
 'wax': ((.82, .74, .56), .6, 0), 'herb': ((.16, .22, .08), .9, 0), 'herb_dry': ((.34, .25, .12), .9, 0), 'cork': ((.45, .28, .15), .9, 0), 'ink_blue': ((.03, .05, .16), .7, 0), 'cover_red': ((.17, .02, .02), .6, 0), 'cover_green': ((.03, .09, .05), .6, 0), 'cover_brown': ((.12, .055, .025), .6, 0), 'emit_shade': ((1, .74, .38), .8, 0, 1, 1.1), 'emit_flame': ((1, .62, .25), .5, 0, 1, 9)})
BLK, BRS, WAL, OAK = 'lib_steel_black', 'lib_brass', 'lib_walnut', 'lib_oak_light'; REG = {}
def model(f): REG[f.__name__] = f; return f
r4 = lambda v: [round(float(a), 4) for a in v]

# ---------------------------------------------------------------- the stair
RISE, N = 2.896, 15; R = RISE / N
@model
def stair_tower():
    """Square stair round a shaft, in a box on end: a landing in the south-west corner (-x, +z), 14 balanced treads up along the west, north, east and south walls. Origin: middle of the shaft's floor."""
    X, Z = 1.313, 1.119; ix, iz = .399, .205; L = [-X, .119, -ix, Z]  # inside of the walls; the open well; the landing
    inner = [(-ix, L[1]), (-ix, -iz), (ix, -iz), (ix, iz), (-ix, iz)]; seg = [math.dist(a, b) for a, b in zip(inner, inner[1:])]; tot = sum(seg); W = .305; walk = seg[0] + seg[1] + seg[2] + seg[3] + 3 * pi / 2 * W; n = N - 1
    dirs = [(-1, 0), (0, -1), (1, 0), (0, 1)]  # outwards from the well along each side
    def pin(u):
        s = u / n * tot
        for a, b, l in zip(inner, inner[1:], seg):
            if s <= l + 1e-9: return (a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l)
            s -= l
        return inner[-1]
    def pwalk(u):  # the walking line, 0.305 from the well, round its corners in quarter circles
        s = u / n * walk
        for i in range(4):
            a, b = inner[i], inner[i + 1]; d = dirs[i]
            if s <= seg[i] + 1e-9: t = s / seg[i]; return (a[0] + (b[0] - a[0]) * t + d[0] * W, a[1] + (b[1] - a[1]) * t + d[1] * W)
            s -= seg[i]
            if i < 3:
                q = pi / 2 * W
                if s <= q: t = s / W; e = dirs[i + 1]; return (b[0] + (d[0] * math.cos(t) + e[0] * math.sin(t)) * W, b[1] + (d[1] * math.cos(t) + e[1] * math.sin(t)) * W)
                s -= q
        return (inner[-1][0], inner[-1][1] + W)
    ch = .165; wall = [(-X, Z), (-X, -Z + ch), (-X + ch, -Z), (X - ch, -Z), (X, -Z + ch), (X, Z - ch), (X - ch, Z), (-X, Z)]; g = .006  # the posts of the tower stand in the corners
    def pout(u, clear=g):
        p, w = pin(u), pwalk(u); d = (w[0] - p[0], w[1] - p[1]); l = math.hypot(*d); d = (d[0] / l, d[1] / l); best = 9
        for a, b in zip(wall, wall[1:]):
            e = (b[0] - a[0], b[1] - a[1]); k = d[0] * e[1] - d[1] * e[0]
            if abs(k) < 1e-9: continue
            q = (a[0] - p[0], a[1] - p[1]); t = (q[0] * e[1] - q[1] * e[0]) / k; v = (q[0] * d[1] - q[1] * d[0]) / k
            if t > .1 and -1e-6 <= v <= 1 + 1e-6: best = min(best, t)
        best -= clear; return (p[0] + d[0] * best, p[1] + d[1] * best)
    # where the edge of a tread turns a corner, inside and outside
    cuts = []; c = 0
    for l in seg[:3]: c += l; cuts.append(c / tot * n)
    us = np.linspace(0, n, 5601); side = []
    for u in us:
        o = pout(u, 0); k = min(range(len(wall) - 1), key=lambda i: abs((wall[i + 1][0] - wall[i][0]) * (o[1] - wall[i][1]) - (wall[i + 1][1] - wall[i][1]) * (o[0] - wall[i][0])) / math.dist(wall[i], wall[i + 1])); side.append(k)
    cuts += [float(us[i]) for i in range(1, len(us)) if side[i] != side[i - 1]]; cuts = sorted(cuts)
    m = Model('stair_tower', 'stairs', 'floor', 'stairs square winder tower steel oak', proxy=1500, note=f'Square stair round an open well for a box on end, 2.626 x 2.238 m inside: 15 risers of 0.193, 0.914 wide, balanced treads {walk / n:.3f} deep on the walking line and {tot / n:.3f} at the narrow end. The landing in the south-west corner is floor of the house on every storey.')
    st, quads = [], []; T_ = .036
    for i in range(1, n + 1):
        y = i * R; a, b = max(0, i - 1 - .09), i; rung = [a] + [u for u in cuts if a + .02 < u < b - .02] + [b]; ins = [pin(u) for u in rung]; out = [pout(u) for u in rung]; poly = ins + out[::-1]
        m.add(prism(poly, y - T_, y, 'xz', .003, 2), OAK, grain='x' if abs(pwalk(i - .5)[0]) < .5 else 'z', smooth=30)
        for p, q in zip(range(len(rung) - 1), range(1, len(rung))): quads.append(r4([y, *ins[p], *ins[q], *out[q], *out[p]]))
        st.append((y, poly))
    for i in range(1, N + 1):  # risers: a folded plate from tread to tread
        u = i - 1; y1 = i * R - (T_ if i < N else .392); y0 = (i - 1) * R - (.004 if i > 1 else 0)
        if y1 <= y0: continue
        p, q = Vector((pin(u)[0], 0, pin(u)[1])), Vector((pout(u)[0], 0, pout(u)[1])); d = (q - p).normalized(); f = Vector((d.z, 0, -d.x)) * .005; f = f if f.dot(Vector((pwalk(u + .1)[0] - pwalk(u)[0], 0, pwalk(u + .1)[1] - pwalk(u)[1]))) > 0 else -f
        ring = lambda y: [(v.x, y, v.z) for v in (p, q, q + f, p + f)]; m.add(loft([ring(y0), ring(y1)], cap0='ngon', cap1='ngon'), BLK)
    for i in range(1, n + 1):  # the plate under each tread
        a, b = i - 1, i; rung = [a] + [u for u in cuts if a + .02 < u < b - .02] + [b]; ins = [pin(u) for u in rung]; out = [pout(u) for u in rung]; m.add(prism(ins + out[::-1], i * R - T_ - .006, i * R - T_, 'xz', 0), BLK)
    # inner string, balusters and rail stand just inside the well; the four newels go on from storey to storey
    e = .022; well = [(-ix + e, L[1]), (-ix + e, -iz + e), (ix - e, -iz + e), (ix - e, iz - e), (-ix + e, iz - e)]; cum = [0]
    for l in seg: cum.append(cum[-1] + l)
    h = lambda s: s / tot * n * R + R  # nosing line above the narrow ends
    for k in range(4):
        a, b = well[k], well[k + 1]; s0, s1 = cum[k], cum[k + 1]; along = 'zy' if abs(a[0] - b[0]) < 1e-6 else 'xy'; c0, c1 = (a[1], b[1]) if along == 'zy' else (a[0], b[0]); at = a[0] if along == 'zy' else a[1]
        y0, y1 = h(s0), h(s1); low = lambda y: max(0, y - R - .24); poly = [(c0, low(y0)), (c1, low(y1)), (c1, y1 + .02), (c0, y0 + .02)]; m.add(prism(poly, at - .005, at + .005, along, .001), BLK)
        cnt = max(1, int(round(abs(c1 - c0) / .088)))
        for j in range(1, cnt): t = j / cnt; c = c0 + (c1 - c0) * t; y = y0 + (y1 - y0) * t; p = (at, c) if along == 'zy' else (c, at); m.add(cyl((p[0], y, p[1]), (p[0], y + .90, p[1]), .0065, n=8, bev=0), BLK)
        p, q = Vector((a[0], y0 + .915, a[1])), Vector((b[0], y1 + .915, b[1])); d = (q - p).normalized(); m.add(cyl(p + d * .02, q - d * .02, .021, n=16, bev=.004), OAK, grain='y')
    for x, z in well[1:]: m.add(bx(x - .019, 0 if (x, z) != well[4] else 0, z - .019, x + .019, RISE, z + .019, .002), BLK)
    x, z = well[0]; m.add(bx(x - .019, 0, z - .019, x + .019, h(0) + .98, z + .019, .002), BLK); m.add(lathe([(0, 0), (.022, .004), (.032, .030), (.022, .056), (0, .062)], 20, (x, h(0) + .975, z)), BRS)
    x, z = well[4]; m.add(bx(x - .019, RISE - .4, z - .019, x + .019, RISE + 1.02, z + .019, .002), BLK); m.add(lathe([(0, 0), (.022, .004), (.032, .030), (.022, .056), (0, .062)], 20, (x, RISE + 1.015, z)), BRS)
    m.add(bx(x - .004, RISE + .02, L[1] + .01, x + .004, RISE + .95, iz - e, .001), BLK)  # closes the bit between the landing's corner and the newel
    path = [(-.85, 0, .75), (*[(pwalk(0)[0], 0, L[1] + .10)][0],)] + [(pwalk(i - .5)[0], i * R, pwalk(i - .5)[1]) for i in range(1, n + 1)] + [(-ix - .12, RISE, iz + W), (-.80, RISE, .62)]
    m.meta.update(treads=quads, rise=RISE, footprint=r4([-X, -Z, X, Z]), steps=[{'y': round(y, 4), 'poly': [r4(p) for p in poly]} for y, poly in st], entry=r4(path[0]), exit=r4(path[-1]), entryDir=[0, -1], exitDir=[-1, 0], path=[r4(p) for p in path], width=.914, overall=.914, run=0, riser=round(R, 4), going=round(walk / n, 4), narrow=round(tot / n, 4), risers=N, headroom=round(RISE - .25 - R, 3), opening=r4([-X, -Z, X, Z]), landing=r4(L), arrive=[1, 0]); print('NOTE walk', walk / n, 'narrow', tot / n, 'width', min(math.dist(pin(u), pout(u)) for u in np.linspace(0, n, 200))); return m

# ---------------------------------------------------------------- the hearth
def crescent(m, r, dx, r2, z0, t, col, M):
    a0 = math.acos((dx * dx + r * r - r2 * r2) / (2 * dx * r)); b0 = math.atan2(r * math.sin(a0), r * math.cos(a0) - dx); n = 14
    O = [(r * math.cos(a0 + (2 * pi - 2 * a0) * i / n), r * math.sin(a0 + (2 * pi - 2 * a0) * i / n)) for i in range(n + 1)]; I = [(dx + r2 * math.cos(b0 + (2 * pi - 2 * b0) * i / n), r2 * math.sin(b0 + (2 * pi - 2 * b0) * i / n)) for i in range(n + 1)]
    for i in range(n):
        q = [O[i], O[i + 1], I[i + 1], I[i]]; q = [p for k, p in enumerate(q) if math.dist(p, q[k - 1]) > 1e-5]; m.add(prism(q, z0, z0 + t, 'xy', 0), col, M=M.copy())
def lancet(w, h, spring, k=14):
    """Pointed arch, standing on y = 0, from the left foot over the point to the right foot. Two arcs with their centres on the other side."""
    a = w / 2; r = (a * a + (h - spring)**2) / (2 * a); cx = r - a; end = math.atan2(h - spring, cx); L = [(cx - r * math.cos(end * i / k), spring + r * math.sin(end * i / k)) for i in range(k + 1)]; return [(-a, 0)] + L + [(-x, y) for x, y in L[:-1][::-1]] + [(a, 0)]
@model
def fireplace_arch_120():
    """Sealed gas fire behind a pointed arch of stone, in a chimney breast of white brick with a walnut mantel; it breathes through the wall behind it."""
    m = Model('fireplace_arch_120', 'fire', 'wall', 'fireplace gas arch stone gothic sealed', top=1.515, proxy=600, note='Chimney breast 1.20 x 2.45 x 0.34 m with a pointed arch and a sealed gas fire. No flue: its pipe goes straight back through the wall; put a vent_cap on the outside, 0.62 above the floor.')
    W, D, HH = 1.20, .34, 2.45; w, h, sp = .62, .92, .42; y0 = .30; arch = [(x, y + y0) for x, y in lancet(w, h, sp)]
    face = [(-W / 2, 0), (W / 2, 0), (W / 2, HH), (-W / 2, HH)]; bm = bmesh.new()  # front with a hole, as strips over the arch
    o = arch; V = lambda x, y, z=D: bm.verts.new((x, y, z)); n = len(o)
    bm.free(); xs = [p[0] for p in o[1:-1]]
    top = [(x, y) for x, y in o[1:-1]]; bm = bmesh.new(); f = lambda *p: bm.faces.new([bm.verts.new((x, y, D)) for x, y in p])
    f((-W / 2, 0), (W / 2, 0), (W / 2, y0), (-W / 2, y0)); f((-W / 2, y0), (-w / 2, y0), (-w / 2, HH), (-W / 2, HH)); f((w / 2, y0), (W / 2, y0), (W / 2, HH), (w / 2, HH))
    for a, b in zip(top, top[1:]): f((a[0], a[1]), (b[0], b[1]), (b[0], HH), (a[0], HH)) if b[0] - a[0] > 1e-6 else None
    m.add(bm, 'lib_brick_white')
    for q in (-1, 1): m.add(bx(min(q * W / 2, q * (W / 2 - .01)), 0, .001, max(q * W / 2, q * (W / 2 - .01)), HH, D - .0005, 0), 'lib_brick_white')
    # the stones of the arch
    mid = lancet(w + .10, h + .06, sp); pts = [(x, y + y0) for x, y in lancet(w + .0, h, sp, 40)]; out = [(x, y + y0) for x, y in lancet(w + .26, h + .20, sp, 40)]; k = len(pts); cut = [0, 1] + list(range(6, 41, 6)) + [41] + [k - 1 - i for i in [36, 30, 24, 18, 12, 6][::1]] + [k - 2, k - 1]; cut = sorted(set(cut))
    for a, b in zip(cut, cut[1:]):
        if a == 0 or b == k - 1:  # the straight feet in two stones
            for h0, h1 in ((0, .21), (.21, .42)): x0, x1 = (pts[0][0], out[0][0]) if a == 0 else (pts[-1][0], out[-1][0]); m.add(bx(min(x0, x1) + .001, y0 + h0 + .002, D - .06, max(x0, x1) - .001, y0 + h1 - .002, D + .045, .008, 2), 'lib_concrete_smooth')
            continue
        poly = pts[a:b + 1] + out[a:b + 1][::-1]; c = np.mean(poly, axis=0); poly = [(c[0] + (x - c[0]) * .985, c[1] + (y - c[1]) * .985) for x, y in poly]; m.add(prism(poly, D - .06, D + .045, 'xy', .007, 2), 'lib_concrete_smooth')
    m.add(bx(-.50, y0 - .07, D - .10, .50, y0 - .002, D + .16, .010, 2), 'lib_soapstone'); m.add(bx(-W / 2 - .04, 0, D - .02, W / 2 + .04, .05, D + .16, .006, 2), 'lib_soapstone')
    # firebox, burner, logs, glass
    dz = .05; bm = loft([[(x * .98, y, D - .03) for x, y in arch], [(x * .8, y0 + (y - y0) * .92, dz) for x, y in arch]], cap1='ngon'); bmesh.ops.reverse_faces(bm, faces=bm.faces); m.add(bm, 'firebox', smooth=25)
    m.add(bx(-.24, y0 + .004, .10, .24, y0 + .045, .28, .004), BLK); m.add(prism([(x * .985, y) for x, y in arch], D - .036, D - .031, 'xy', 0), 'glass_door')
    for i, (x0, z0, x1, z1, y, r) in enumerate([(-.20, .16, .21, .20, .085, .035), (-.17, .245, .15, .15, .10, .030), (-.05, .12, .13, .27, .155, .028), (-.18, .21, .02, .13, .150, .026)]): m.add(roughen(cyl((x0, y0 + y, z0), (x1, y0 + y + .015 * (i % 2), z1), r, r * .9, n=14), .006, 14, i), 'log_char', smooth=50)
    rnd = random.Random(4)
    for i in range(9):
        x = -.19 + .38 * i / 8 + rnd.uniform(-.015, .015); z = .19 + rnd.uniform(-.05, .05); hh = rnd.uniform(.20, .36) * (1 - abs(x) * 1.6); w2 = rnd.uniform(.035, .055)
        for t in (0, 1):
            P = [(-w2, 0), (-w2 * .9, hh * .3), (-w2 * .35, hh * .7), (0, hh), (w2 * .4, hh * .66), (w2 * .85, hh * .28), (w2, 0)]; bm = bmesh.new(); bm.faces.new([bm.verts.new((p[0], p[1], 0)) for p in P]); m.add(bm, 'fire_flames', node='fire_flames', M=T(x, y0 + .06, z) @ RY(90 * t + rnd.uniform(-20, 20)))
    # mantel on two corbels, a moon over the point
    m.add(bx(-.645, 1.455, D - .10, .645, 1.515, D + .17, .008, 2), WAL, grain='x')
    for q in (-1, 1): m.add(prism([(D - .01, 1.455), (D + .13, 1.455), (D + .12, 1.41), (D + .05, 1.36), (D + .03, 1.27), (D - .01, 1.25)], q * .52 - .035, q * .52 + .035, 'zy', .006, 2), WAL)
    crescent(m, .13, .055, .110, D, .012, BRS, T(0, 1.92, 0))
    for x, y, s in ((.20, 2.06, .040), (.13, 1.80, .026), (-.24, 1.80, .030)): m.add(prism([(s * (1 if i % 2 == 0 else .42) * math.sin(pi * i / 5), s * (1 if i % 2 == 0 else .42) * math.cos(pi * i / 5)) for i in range(10)], D, D + .010, 'xy', .001), BRS, M=T(x, y, 0))
    m.light((0, y0 + .33, D + .12), 800, 1900, fire=True); return m

@model
def vent_cap():
    m = Model('vent_cap', 'service', 'wall', 'gas fire vent cap outside steel', proxy=60, note='Round cap over the pipe of a sealed gas fire, on the outside of a wall: 0.28 m square plate, 0.15 deep. The origin is the bottom of the plate.')
    m.add(bx(-.14, 0, 0, .14, .28, .008, .004), BLK); m.add(cyl((0, .14, .006), (0, .14, .11), .075, n=24), 'lib_steel_galvanized'); m.add(cyl((0, .14, .09), (0, .14, .145), .115, n=28, bev=.004), BLK); return m

# ---------------------------------------------------------------- instruments and books
def star(r, k=.42, n=5): return [(r * (1 if i % 2 == 0 else k) * math.sin(pi * i / n), r * (1 if i % 2 == 0 else k) * math.cos(pi * i / n)) for i in range(2 * n)]
def ball(r, at, n=20): return lathe([(r * math.sin(pi * i / 10), -r * math.cos(pi * i / 10)) for i in range(11)], n, at)
def hoop(R0, r, at, M=None, n=48): return tube([(at[0] + R0 * math.cos(2 * pi * i / n), at[1], at[2] + R0 * math.sin(2 * pi * i / n)) for i in range(n)], r, n=8, closed=True)
@model
def orrery():
    m = Model('orrery', 'decor', 'floor', 'orrery planets brass astronomy', top=.80, proxy=350, note='Brass orrery on a turned walnut pillar, 0.80 across and 1.30 high: a sun, six planets on their arms, a ring with the signs of the year.')
    m.add(lathe([(.0, 0), (.20, 0), (.21, .02), (.17, .05), (.06, .09), (.045, .14), (.055, .22), (.035, .30), (.032, .52), (.05, .58), (.036, .64), (.08, .70), (.10, .73), (0, .73)], 28), WAL, smooth=40)
    for a in range(3): m.add(RYm(lathe([(0, 0), (.035, .004), (.04, .02), (.03, .04), (0, .045)], 16, (.19, -.001, 0)), a * 120), BRS)
    m.add(pipe_wall(.40, .022, .80, .824, n=64), BRS); m.add(pipe_wall(.374, .004, .795, .829, n=64), BRS)
    for a in range(4): m.add(RYm(tube([(.07, .725, 0), (.20, .745, 0), (.33, .775, 0), (.386, .80, 0)], .007, n=8, fil=.05), a * 90 + 45), BRS)
    for a in range(12): m.add(RYm(bx(.376, .8241, -.004, .398, .827, .004, 0), a * 30), BLK); m.add(prism(star(.012), 0, .003, 'xz'), BRS, M=RY(a * 30 + 15) @ T(.389, .824, 0))
    m.add(cyl((0, .72, 0), (0, 1.10, 0), .010, n=12), BRS); m.add(ball(.055, (0, 1.10, 0), 28), BRS)
    for i in range(16): m.add(lathe([(.008, 0), (0, .035 if i % 2 else .055)], 6, (0, 0, 0)), BRS, M=T(0, 1.10, 0) @ RY(i * 22.5) @ RZ(-90 + (15 if i % 4 == 1 else 0)) @ T(0, .052, 0))
    for i, (r, a, s, c, ring) in enumerate([(.11, 20, .010, 'lib_copper', 0), (.155, 140, .015, 'lib_ceramic_white', 0), (.205, 255, .018, 'glass_blue', 0), (.25, 75, .013, 'lib_copper', 0), (.305, 190, .030, 'lib_marble_white', 0), (.36, 320, .024, 'lib_brass', 1)]):
        y = .80 + .032 * i; m.add(RYm(cyl((0, y, 0), (r, y, 0), .0035, n=8, bev=0), a), BRS); m.add(cyl((0, y - .008, 0), (0, y + .008, 0), .018, n=16), BRS); M = RY(a) @ T(r, 0, 0); m.add(cyl((0, y, 0), (0, 1.10 - s, 0), .0025, n=6, bev=0), BRS, M=M); m.add(ball(s, (0, 1.10, 0), 18), c, M=M)
        if ring: m.add(pipe_wall(.044, .012, -.0008, .0008, n=32, bev=.0003), BRS, M=M @ T(0, 1.10, 0) @ RZ(22))
        if i == 2: m.add(tube([(0, 1.115, 0), (.012, 1.128, 0), (.032, 1.128, 0)], .0015, n=6), BRS, M=M); m.add(ball(.006, (.034, 1.122, 0), 10), 'lib_ceramic_white', M=M)
    return m
def RYm(bm, a): bm.transform(RY(a)); return bm
@model
def telescope_brass():
    m = Model('telescope_brass', 'decor', 'floor', 'telescope brass refractor observatory', proxy=350, note='Long brass telescope on an iron pillar, 1.75 m of tube pointing up at 40 degrees over +Z; 0.60 x 1.50 m on the floor, 2.05 high. The eye piece is at 1.25 m on the -Z side.')
    m.add(lathe([(0, 0), (.06, 0), (.06, .10), (.045, .13), (.04, .60), (.05, .95), (.075, 1.0), (.075, 1.04), (.04, 1.06), (.035, 1.22), (0, 1.22)], 24), BLK, smooth=40)
    for a in (30, 150, 270): m.add(RYm(prism([(.03, .03), (.03, .30), (.07, .24), (.13, .10), (.27, .035), (.30, .03), (.30, 0), (.03, 0)], -.012, .012, 'xy', .003), a), BLK); m.add(RYm(cyl((.285, 0, 0), (.285, .012, 0), .035, n=16), a), BLK)
    for q in (-1, 1): m.add(prism([(-.05, 1.16), (.05, 1.16), (.035, 1.47), (.0, 1.50), (-.035, 1.47)], q * .072 - .007, q * .072 + .007, 'zy', .003), BRS); m.add(cyl((q * .06, 1.45, 0), (q * .11, 1.45, 0), .018, n=16), BRS)
    M = T(0, 1.45, 0) @ RX(50)  # the tube runs along +y, leaning over +z
    for r0, r1, y0, y1, c in ((.052, .056, -.62, .10, BRS), (.056, .060, .10, .86, BRS), (.071, .071, .84, 1.02, BRS), (.062, .062, .08, .12, WAL), (.064, .064, -.10, .02, BLK), (.034, .034, -.74, -.62, BRS), (.022, .022, -.86, -.74, BRS), (.030, .030, -.885, -.86, BLK)): m.add(lathe([(0, y0), (r0 - .003, y0), (r0, y0 + .003), (r1, y1 - .003), (r1 - .003, y1), (0, y1)] if y1 < 1 else [(r0 - .003, y0), (r0, y0 + .003), (r1, y1 - .003), (r1 - .004, y1), (r1 - .008, y1), (r1 - .008, y0 + .06), (0, y0 + .06)], 32), c, M=M.copy(), smooth=40)
    m.add(cyl((0, 1.019 - .10, 0), (0, 1.019 - .095, 0), .062, n=32, bev=0), 'glass_teal', M=M.copy()); m.add(cyl((.075, -.45, 0), (.075, .05, 0), .013, n=14), BRS, M=M.copy())
    for y in (-.38, -.02): m.add(cyl((.045, y, 0), (.075, y, 0), .006, n=8), BRS, M=M.copy())
    m.add(cyl((-.03, -.66, 0), (-.085, -.66, 0), .008, n=8), BRS, M=M.copy()); m.add(cyl((-.08, -.66, 0), (-.095, -.66, 0), .022, n=20), BRS, M=M.copy()); return m
def book(m, w, h, t, col, M, tilt=0):
    m.add(bx(-t / 2, 0, -w / 2, t / 2, h, w / 2, .002), col, M=M.copy()); m.add(bx(-t / 2 + .003, .003, -w / 2 + .004, t / 2 - .003, h + .0006, w / 2 - .004, 0), 'lib_paper', M=M.copy())
@model
def lectern_book():
    m = Model('lectern_book', 'decor', 'floor', 'lectern book spells walnut', top=1.05, proxy=250, note='Walnut lectern with a big open book and a brass candle; 0.52 x 0.46 m, 1.22 high. One reads from the +Z side.')
    m.add(prism(star(.24, .72, 4), 0, .035, 'xz', .006, 2), WAL); m.add(lathe([(0, .03), (.075, .03), (.08, .05), (.04, .09), (.05, .16), (.032, .24), (.030, .62), (.05, .74), (.034, .80), (.06, .92), (0, .92)], 24), WAL, smooth=40)
    M = T(0, .98, 0) @ RX(24); m.add(bx(-.26, -.015, -.18, .26, .010, .18, .004, 2), WAL, M=M.copy()); m.add(bx(-.26, .008, .165, .26, .040, .182, .003), WAL, M=M.copy())
    m.add(bx(-.215, .010, -.155, .215, .018, .155, .002), 'cover_brown', M=M.copy())
    for q in (-1, 1):
        prof = [(0, .018), (0, .030), (.02, .050), (.07, .056), (.14, .046), (.205, .032), (.207, .019)]; m.add(prism([(q * x, y) for x, y in (prof if q > 0 else prof[::-1])], -.148, .148, 'xy', 0), 'lib_paper', M=M.copy(), smooth=60)
        for i in range(9):  # lines of writing, a moon on the left page
            z = -.11 + .026 * i; x0, x1 = (.030, .185 - .03 * (i % 3 == 2)); y = lambda x: float(np.interp(x, [0, .02, .07, .14, .205], [.03, .05, .056, .046, .032])) + .0006
            if q < 0 and i < 5: continue
            P = [(x0 + (x1 - x0) * k / 5) for k in range(6)]; bm = bmesh.new(); A = [bm.verts.new((q * x, y(x), z)) for x in P]; B = [bm.verts.new((q * x, y(x), z + .006)) for x in P]; [bm.faces.new((A[k], B[k], B[k + 1], A[k + 1])) for k in range(5)]; m.add(bm, 'ink_blue', M=M.copy(), up=True)
    crescent(m, .042, .018, .036, 0, .0006, BRS, M @ T(-.105, .0535, -.075) @ RX(-90))
    m.add(tube([(.012, .05, -.15), (.012, .056, 0), (.016, .05, .15), (.02, .01, .185), (.022, -.05, .19)], .004, n=6, fil=.02), 'cover_red', M=M.copy())
    m.add(tube([(.25, .96, -.12), (.31, .98, -.13), (.315, 1.06, -.13)], .006, n=8, fil=.03), BRS); m.add(lathe([(0, 1.055), (.035, 1.06), (.038, 1.07), (.012, 1.075), (.013, 1.09), (0, 1.09)], 18, (.315, 0, -.13)), BRS); m.add(cyl((.315, 1.075, -.13), (.315, 1.19, -.13), .010, n=14), 'wax'); m.add(lathe([(0, 1.192), (.005, 1.20), (.004, 1.212), (0, 1.228)], 8, (.315, 0, -.13)), 'emit_flame'); m.light((.315, 1.23, -.13), 60, 1900); return m
@model
def chandelier_ring():
    m = Model('chandelier_ring', 'lighting', 'ceiling', 'chandelier iron candles gothic', proxy=250, note='Iron ring with eight candles and a brass star, 0.70 across, hangs 0.62 m from the ceiling.')
    y = -.56; m.add(pipe_wall(.33, .008, y - .02, y + .02, n=56), BLK); m.add(cyl((0, -.012, 0), (0, 0, 0), .06, n=24), BLK); m.add(cyl((0, -.20, 0), (0, 0, 0), .006, n=8, bev=0), BLK); m.add(ball(.022, (0, -.20, 0), 14), BRS)
    for a in range(4): b = a * 90 + 22.5; m.add(RYm(cyl((0, -.20, 0), (.326, y + .015, 0), .004, n=6, bev=0), b), BLK)
    for q in (0, 90): m.add(prism(star(.12, .42), -.006, .006, 'xy', .002), BRS, M=T(0, y + .16, 0) @ RY(q))
    for a in range(8):
        M = RY(a * 45) @ T(.326, 0, 0); m.add(lathe([(0, y + .018), (.030, y + .022), (.034, y + .034), (.013, y + .036), (.013, y + .05), (0, y + .05)], 16), BRS, M=M.copy()); m.add(cyl((0, y + .036, 0), (0, y + .13, 0), .011, n=12), 'wax', M=M.copy()); m.add(lathe([(0, y + .131), (.006, y + .142), (.0045, y + .156), (0, y + .176)], 8), 'emit_flame', M=M.copy())
    for a in range(4): v = RY(a * 90 + 22.5) @ Vector((.326, y + .17, 0)); m.light(v, 190, 2100)
    return m

@model
def star_lantern():
    m = Model('star_lantern', 'lighting', 'ceiling', 'lantern star moravian brass paper', proxy=120, note='Star of twelve points, amber paper on brass edges, 0.42 across; hangs 0.85 m from the ceiling.')
    f = (1 + 5**.5) / 2; c = Vector((0, -.62, 0)); V = [Vector(v).normalized() for v in [(0, a, b * f) for a in (-1, 1) for b in (-1, 1)] + [(a, b * f, 0) for a in (-1, 1) for b in (-1, 1)] + [(b * f, 0, a) for a in (-1, 1) for b in (-1, 1)]]  # the points; the notches lie between three of them
    tri = [(i, j, k) for i in range(12) for j in range(i) for k in range(j) if max((V[i] - V[j]).length, (V[j] - V[k]).length, (V[i] - V[k]).length) < 1.1]; notch = {t: (V[t[0]] + V[t[1]] + V[t[2]]).normalized() * .092 for t in tri}
    for i in range(12):
        ring = [notch[t] for t in tri if i in t]; ax = V[i]; u = ax.orthogonal().normalized(); w = ax.cross(u); ring.sort(key=lambda p: math.atan2(p.dot(w), p.dot(u))); tip = c + ax * (.21 if abs(ax.y) < .9 else .25)
        for a, b in zip(ring, ring[1:] + ring[:1]):
            bm = bmesh.new(); bm.faces.new([bm.verts.new(p) for p in (c + a, c + b, tip)]); m.add(bm, 'emit_shade'); m.add(cyl(c + a, c + b, .0022, n=5, bev=0), BRS)
        for a in ring: m.add(cyl(c + a, tip, .0022, .0012, n=5, bev=0), BRS)
    m.add(cyl((0, -.40, 0), (0, -.02, 0), .003, n=6, bev=0), BLK); m.add(cyl((0, -.42, 0), (0, -.385, 0), .018, .010, n=14), BRS); m.add(cyl((0, -.022, 0), (0, 0, 0), .05, n=24), BRS); m.light((0, -.62, 0), 760, 1900); return m

# ---------------------------------------------------------------- the pantry of a wizard
def flask(m, kind, x, y, z, s, col, rnd):
    """Stoppered bottles with something in them."""
    p = {'round': [(0, 0), (.022, 0), (.045, .015), (.052, .045), (.040, .078), (.014, .098), (.012, .130), (.017, .134), (.017, .142), (0, .142)], 'cone': [(0, 0), (.046, 0), (.050, .008), (.018, .095), (.013, .110), (.013, .135), (.018, .139), (.018, .146), (0, .146)], 'tall': [(0, 0), (.026, 0), (.029, .005), (.029, .125), (.014, .150), (.012, .178), (.016, .181), (.016, .188), (0, .188)], 'jar': [(0, 0), (.042, 0), (.046, .006), (.046, .095), (.038, .108), (.038, .118), (0, .118)]}[kind]
    M = T(x, y, z) @ Matrix.Scale(s, 4); m.add(lathe(p, 16), col, M=M.copy(), smooth=50); top = p[-1][1]; w = {'jar': .040}.get(kind, .0125)
    m.add(cyl((0, top - .004, 0), (0, top + (.010 if kind == 'jar' else .020), 0), w, w * 1.08, n=12), 'cork', M=M.copy())
    if rnd.random() < .6 or kind == 'jar':
        r, h0, h1 = {'round': (.0525, .034, .058), 'cone': (.041, .024, .048), 'tall': (.0296, .045, .095), 'jar': (.0466, .030, .078)}[kind]; bm = bmesh.new(); A = []; n = 6
        for hh, rr in ((h0, r * (1.03 if kind == 'cone' else 1)), (h1, r * (.80 if kind == 'cone' else 1))): A.append([bm.verts.new((rr * math.sin(rad(-42 + 84 * i / n)), hh, rr * math.cos(rad(-42 + 84 * i / n)))) for i in range(n + 1)])
        for i in range(n): bm.faces.new((A[0][i], A[0][i + 1], A[1][i + 1], A[1][i]))
        m.add(bm, 'label', M=M.copy(), smooth=60)
def potion_shelves(name, W, note, seed):
    m = Model(name, 'storage', 'wall', 'pantry open shelves walnut jars bottles potions', proxy=700, note=note); D, HH = .32, 2.15; t = .024; rnd = random.Random(seed)
    for q in (-1, 1): x = q * (W / 2 - t / 2); m.add(bx(x - t / 2, 0, 0, x + t / 2, HH, D, .003), WAL, grain='y')
    m.add(bx(-W / 2 + t, .08, .002, W / 2 - t, HH - .02, .012, 0), 'lib_wood_black', grain='y'); ys = [.08, .46, .80, 1.10, 1.40, 1.70, 2.0]
    for y in ys: m.add(bx(-W / 2 + t, y, .012, W / 2 - t, y + t, D - .004, .002), WAL, grain='x')
    m.add(bx(-W / 2 + t, 0, D - .05, W / 2 - t, .08, D - .03, .002), WAL, grain='x')
    a = W / 2 - t; arch = [(a * math.sin(rad(b)), .03 + .11 * math.cos(rad(b))**.8 if abs(b) < 89 else .03) for b in range(-90, 91, 9)]; m.add(prism([(-a, .17)] + arch + [(a, .17)], D - .020, D - .004, 'xy', .002), WAL, M=T(0, HH - .17, 0), grain='x'); m.add(bx(-W / 2 - .02, HH, 0, W / 2 + .02, HH + .035, D + .02, .006, 2), WAL, grain='x')
    m.add(cyl((-W / 2 + t, 2.0 - .012, D - .03), (W / 2 - t, 2.0 - .012, D - .03), .005, n=8, bev=0), BRS)
    for i in range(int(W / .13)):  # herbs hung up to dry
        x = -W / 2 + .09 + i * .13 + rnd.uniform(-.02, .02); c = rnd.choice(['herb', 'herb_dry', 'herb'])
        for k in range(9): dx, dz = rnd.uniform(-.03, .03), rnd.uniform(-.02, .02); l = rnd.uniform(.12, .18); m.add(loft([[(x + dx * f + r * math.cos(b), 1.985 - l * f, D - .03 + dz * f + r * math.sin(b)) for b in (0, 2.1, 4.2)] for f, r in ((0, .002), (.5, .006), (.85, .010), (1, .001))]), c, smooth=60)
    cols = ['glass_green', 'glass_blue', 'glass_violet', 'glass_red', 'glass_teal', 'glass_amber', 'glass_amber', 'glass_green']
    for si, (y, hh) in enumerate(((1.70, .26), (1.40, .26), (1.10, .26), (.80, .26))):
        x = -W / 2 + t + .06
        while x < W / 2 - t - .05:
            k = rnd.choice(['round', 'cone', 'tall', 'jar', 'jar', 'round'] if si < 3 else ['jar', 'jar', 'jar', 'round']); s = rnd.uniform(.95, 1.25) if si < 3 else rnd.uniform(1.25, 1.6); s = min(s, (hh - .03) / .21); w = {'round': .056, 'cone': .054, 'tall': .034, 'jar': .050}[k] * s; x += w
            if x > W / 2 - t - .04: break
            flask(m, k, x, y + t, .20 + rnd.uniform(-.03, .03), s, rnd.choice(cols) if k != 'jar' or rnd.random() < .35 else rnd.choice(['lib_ceramic_white', 'stoneware', 'glass_amber']), rnd); x += w + rnd.uniform(.008, .035)
    x = -W / 2 + t + .02
    while x < W / 2 - t - .20 and x < .10:  # books and a box on the shelf below, baskets and a crock at the foot
        w = rnd.uniform(.025, .050); h = rnd.uniform(.20, .27); book(m, .17, h, w, rnd.choice(['cover_red', 'cover_green', 'ink_blue', 'cover_brown', 'cover_brown']), T(x + w / 2, .46 + t, .19)); x += w + .002
    m.add(bx(max(x + .03, W / 2 - t - .26), .46 + t, .06, W / 2 - t - .02, .46 + t + .17, .28, .006), 'lib_pine_boards', grain='x'); m.add(cyl((W / 2 - t - .14, .57, .28), (W / 2 - t - .14, .57, .295), .012, n=12), BRS)
    n = max(1, int(W / .36))
    for i in range(n): x = -W / 2 + W * (i + .5) / n; m.add(lathe([(0, 0), (.10, 0), (.125, .03), (.135, .14), (.115, .22), (.12, .25), (.108, .25), (.10, .20), (0, .18)], 24, (x, .08 + t, .165)), 'stoneware' if i % 2 else 'lib_wicker', smooth=45)
    return m
@model
def pantry_potions_90(): return potion_shelves('pantry_potions_90', .90, 'Open walnut shelves 0.90 x 0.32 x 2.18 m full of jars, stoppered bottles, books and drying herbs.', 7)
@model
def pantry_potions_120(): return potion_shelves('pantry_potions_120', 1.20, 'Open walnut shelves 1.20 x 0.32 x 2.18 m full of jars, stoppered bottles, books and drying herbs.', 11)
@model
def cauldron():
    m = Model('cauldron', 'decor', 'floor', 'cauldron iron pot', top=.47, proxy=200, note='Cast-iron cauldron on three feet, 0.52 across the rim, 0.47 high, with a brass-tipped handle.')
    m.add(lathe([(0, .07), (.12, .08), (.215, .16), (.245, .26), (.225, .36), (.205, .40), (.235, .43), (.245, .45), (.235, .46), (.205, .455), (.185, .41), (.205, .35), (.222, .26), (.19, .17), (.10, .11), (0, .10)], 36), BLK, smooth=50)
    for a in (30, 150, 270): m.add(RYm(tube([(.13, .12, 0), (.175, .05, 0), (.19, 0, 0)], .018, n=10, prof=lambda t: .022 - .008 * t), a), BLK)
    m.add(tube([(.235, .42, 0)] + [(.262 * math.cos(rad(a)), .42 + .02 * math.sin(rad(a)), .262 * math.sin(rad(a))) for a in range(10, 171, 20)] + [(-.235, .42, 0)], .008, n=8), BLK); [m.add(ball(.017, (q * .245, .425, 0), 12), BRS) for q in (-1, 1)]; m.add(lathe([(0, .335), (.20, .335), (.205, .34), (0, .342)], 32), 'glass_green', up=True); return m
@model
def star_ceiling():
    """Constellations in thin brass for a dark ceiling: 2.40 x 1.90 m."""
    m = Model('star_ceiling', 'decor', 'ceiling', 'stars ceiling constellation brass', proxy=8, note='Brass stars and constellation lines, 3 mm thick, 2.40 x 1.90 m, for a dark painted ceiling.'); rnd = random.Random(12)
    C = [[(-.9, -.6), (-.72, -.48), (-.58, -.50), (-.42, -.40), (-.36, -.18), (-.10, -.20), (-.12, -.42)], [(.42, .62), (.60, .38), (.78, .58), (.97, .33), (1.12, .52)], [(.50, -.72), (.62, -.40), (.60, -.32), (.68, -.34), (.76, -.36), (.68, -.40), (.86, -.70)], [(-1.02, .40), (-.78, .62), (-.50, .50), (-.60, .22), (-.88, .16)], [(.0, .18), (.10, .42), (.02, .70), (-.20, .55)]]
    pts = []
    for c in C:
        for a, b in zip(c, c[1:]): d = Vector((b[0] - a[0], 0, b[1] - a[1])); n = d.normalized(); p, q = Vector((a[0], -.0015, a[1])) + n * .035, Vector((b[0], -.0015, b[1])) - n * .035; m.add(cyl(p, q, .0016, n=5, bev=0), BRS)
        for x, z in c: m.add(prism(star(rnd.uniform(.022, .034)), -.004, 0, 'xz'), BRS, M=T(x, 0, z) @ RY(rnd.uniform(0, 72))); pts.append((x, z))
    k = 0
    while k < 90:
        x, z = rnd.uniform(-1.18, 1.18), rnd.uniform(-.93, .93)
        if min(math.dist((x, z), p) for p in pts) < .09: continue
        pts.append((x, z)); s = rnd.choice([.006, .008, .011, .016]); m.add(prism(star(s, .5, 4), -.003, 0, 'xz'), BRS, M=T(x, 0, z) @ RY(rnd.uniform(0, 90))); k += 1
    return m
@model
def star_chart():
    """A framed chart of the northern sky on dark blue: circles, twelve hours, the Plough and the Pole star."""
    m = Model('star_chart', 'art', 'wall', 'picture chart stars constellation map brass', proxy=12, mount=1.05, note='Framed chart of the sky, 0.72 x 0.92 m: brass lines on dark blue. Drawn here, no print.'); w, h, rnd = .36, .92, random.Random(5); cy = .50
    for q in (-1, 1): m.add(bx(q * w - (.034 if q > 0 else 0), 0, 0, q * w + (.034 if q < 0 else 0), h, .030, .004), WAL); y = 0 if q < 0 else h - .034; m.add(bx(-w + .034, y, 0, w - .034, y + .034, .030, .004), WAL)
    m.add(bx(-w + .034, .034, .002, w - .034, h - .034, .010, 0), 'ink_blue'); P = lambda r, a: Vector((r * math.cos(a), cy + r * math.sin(a), .0108)); line = lambda a, b, r=.0011: m.add(cyl(a, b, r, n=5, bev=0), BRS)
    for r, n in ((.285, 48), (.275, 48), (.19, 40), (.095, 28)): [line(P(r, 2 * pi * i / n), P(r, 2 * pi * (i + 1) / n), .0012 if r > .28 else .0007) for i in range(n)]
    for i in range(12): line(P(.095, pi * i / 6), P(.275, pi * i / 6), .0006)
    for i in range(72): line(P(.275, pi * i / 36), P(.285, pi * i / 36), .0006)
    plough = [(-.20, .10), (-.145, .125), (-.105, .10), (-.06, .085), (-.045, .035), (.015, .045), (.02, .10)]; cass = [(.09, -.16), (.115, -.105), (.15, -.135), (.185, -.085), (.225, -.10)]; bear = [(0, 0), (.035, -.03), (.055, -.07), (.09, -.055), (.105, -.02)]; pts = []
    for c, close in ((plough, (3, 6)), (cass, None), (bear, None)):
        for a, b in list(zip(c, c[1:])) + ([(c[close[0]], c[close[1]])] if close else []): line(Vector((a[0], cy + a[1], .0112)), Vector((b[0], cy + b[1], .0112)), .0010)
        for x, y in c: m.add(prism(star(.011 if (x, y) != (0, 0) else .017), .0104, .0135, 'xy', 0), BRS, M=T(x, cy + y, 0)); pts.append((x, y))
    for _ in range(70):
        r, a = .27 * math.sqrt(rnd.random()), rnd.uniform(0, 2 * pi); x, y = r * math.cos(a), r * math.sin(a)
        if min(math.dist((x, y), p) for p in pts) > .022: pts.append((x, y)); m.add(prism(star(rnd.choice([.003, .004, .006]), .5, 4), .0104, .0122, 'xy', 0), BRS, M=T(x, cy + y, 0))
    line(Vector((-.12, .13, .0108)), Vector((.12, .13, .0108)), .0012); [line(Vector((-q, y, .0108)), Vector((q, y, .0108)), .0008) for q, y in ((.075, .112), (.05, .096))]
    return m
@model
def moon_phases():
    """The moon from new to full and back, in brass on a walnut board."""
    m = Model('moon_phases', 'art', 'wall', 'moon phases brass walnut wall', proxy=12, mount=1.45, note='Nine phases of the moon in brass on a walnut board, 1.30 x 0.20 m.'); m.add(bx(-.65, 0, 0, .65, .20, .018, .006), WAL)
    for i in range(9):
        x, k = (i - 4) * .136, abs(i - 4); r = .046 if k else .062; M = T(x, .10, 0)
        if k == 0: m.add(cyl((x, .10, .017), (x, .10, .023), r, n=40, bev=.001), BRS); continue
        for j in range(32): a, b = 2 * pi * j / 32, 2 * pi * (j + 1) / 32; m.add(cyl((x + r * math.cos(a), .10 + r * math.sin(a), .019), (x + r * math.cos(b), .10 + r * math.sin(b), .019), .0011, n=5, bev=0), BRS)
        if k == 4: continue
        s, f = (-1 if i < 4 else 1), (0, .45, 0, -.45)[k]; n = 16; O = [(r * math.sin(pi * j / n), -r * math.cos(pi * j / n)) for j in range(n + 1)]; e = {1: -.55, 2: 0, 3: .62}[k]
        for j in range(n):
            q = [O[j], O[j + 1], (O[j + 1][0] * e, O[j + 1][1]), (O[j][0] * e, O[j][1])]; q = [(-s * a, b) for a, b in q]; q = [p for z, p in enumerate(q) if math.dist(p, q[z - 1]) > 1e-5]; q = q if s < 0 else q[::-1]
            if len(q) > 2: m.add(prism(q, .017, .022, 'xy', 0), BRS, M=M.copy())
    return m
@model
def owl_perch():
    m = Model('owl_perch', 'decor', 'floor', 'owl perch bird brass', top=1.25, proxy=250, note='A carved owl of dark wood on a brass perch, 1.55 high, 0.36 across. It looks to +Z.')
    m.add(lathe([(0, 0), (.15, 0), (.155, .012), (.12, .03), (.02, .045), (.012, .06), (.011, 1.18), (0, 1.18)], 28), BRS, smooth=40); m.add(cyl((-.17, 1.19, 0), (.17, 1.19, 0), .013, n=14), WAL); [m.add(ball(.019, (q * .17, 1.19, 0), 12), BRS) for q in (-1, 1)]; m.add(lathe([(0, 1.04), (.05, 1.04), (.055, 1.075), (.050, 1.075), (.045, 1.05), (0, 1.05)], 18, (.10, 0, 0)), BRS)
    body = [[(a * w * math.cos(2 * pi * j / 20), y, cz + d * w * math.sin(2 * pi * j / 20)) for j in range(20)] for y, w, a, d, cz in ((1.20, .02, 1, 1, -.01), (1.22, .055, 1, .9, -.005), (1.28, .078, 1, .85, 0), (1.36, .082, 1, .85, .002), (1.42, .068, 1, .9, .004), (1.445, .066, 1.05, .95, .006), (1.48, .078, 1.08, .9, .008), (1.52, .070, 1.1, .85, .008), (1.545, .040, 1.2, .8, .006))]; m.add(loft(body, cap0='ngon', cap1='ngon'), WAL, smooth=60)
    for q in (-1, 1): m.add(lathe([(.020, 0), (0, .045)], 8, (q * .052, 1.525, .004), (q * .35, 1, .1)), WAL); m.add(cyl((q * .032, 1.490, .066), (q * .034, 1.490, .080), .025, n=20, bev=.003), BRS); m.add(cyl((q * .034, 1.490, .078), (q * .034, 1.490, .084), .013, n=16, bev=.003), 'lib_rubber_black'); m.add(prism([(0, 0), (.05, .03), (.06, .10), (.03, .19), (-.02, .20), (-.05, .12), (-.035, .03)], -.010, .010, 'zy', .006, 2), 'lib_wood_black', M=T(q * .083, 1.235, -.01)); [m.add(ball(.011, (q * .03 + (k - 1) * .013, 1.205, .018), 8), BRS) for k in range(3)]
    m.add(lathe([(.010, 0), (0, .030)], 8, (0, 1.478, .074), (0, -.75, 1)), BRS); return m

if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:]; names = list(REG) if names == ['all'] else names; bad = 0
    for n in names:
        try: REG[n]().export()
        except Exception: traceback.print_exc(); print('FAILED', n); bad += 1
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sys.exit(1 if bad else 0)
