# Stairs, ladders, entry steps and balustrade pieces. Rise is one high-cube container, 2.896 m floor to floor.
# Sidecar contract (engine coordinates, metres, same origin as the model):
#   rise, width, run     overall numbers
#   footprint            [x0, z0, x1, z1] on the lower floor
#   steps                [{"y": top height, "poly": [[x, z], ...]}] bottom to top, one per tread, plus the landing piece if the model has one
#   treads               [[y, x0,z0, x1,z1, x2,z2, x3,z3], ...] the same surfaces as quads, for the walking code (alternating treads give two each)
#   entry, exit          [x, y, z] where feet stand just before the first riser and just after the last one; entryDir, exitDir unit [x, z] walking up
#   path                 [[x, y, z], ...] feet along the walking line from entry to exit (add eye height for a camera)
#   opening              [x0, z0, x1, z1] suggested hole in the floor above
from kit import *
REG = {}
def model(f): REG[f.__name__] = f; return f
BLK, OAK, GAL = 'lib_steel_black', 'lib_oak_light', 'lib_steel_galvanized'; RISE = 2.896
r4 = lambda v: [round(float(a), 4) for a in v]
def steps_meta(m, steps, path, footprint, edir=(0, -1), xdir=(0, -1), **kw):
    quads = []
    for y, poly in steps:
        for q in (kw['quads'](poly) if 'quads' in kw else [poly]): assert len(q) == 4, len(q); quads.append(r4([y, *[c for p in q for c in p]]))
    kw.pop('quads', None); m.meta.update(treads=quads, rise=kw.pop('rise', RISE), footprint=r4(footprint), steps=[{'y': round(y, 4), 'poly': [r4(p) for p in poly]} for y, poly in steps], entry=r4(path[0]), exit=r4(path[-1]), entryDir=r4(edir), exitDir=r4(xdir), path=[r4(p) for p in path], **kw)
def straight(name, W, G, sides, tread, stringer, rail, tags, note, N=14, over=.028):
    R = RISE / N; run = (N - 1) * G; m = Model(name, 'stairs', 'floor', tags, proxy=1600 if name == 'stair_outside' else 1100, note=note); st = []; path = [(0, 0, .30), (0, 0, .02)]
    for i in range(1, N): z0, z1 = -(i - 1) * G, -(i * G + over); tread(m, i * R, z0, z1); st.append((i * R, [(-W / 2, z0), (W / 2, z0), (W / 2, z1), (-W / 2, z1)])); path.append((0, i * R, -(i - .5) * G))
    path += [(0, RISE, -run - .06), (0, RISE, -run - .40)]; stringer(m, R, G, run); [rail(m, s, R, G, run) for s in sides]
    steps_meta(m, st, path, (-W / 2, -run, W / 2, 0), width=W, run=round(run, 4), going=G, risers=N, opening=r4((-W / 2 - .05, -run, W / 2 + .05, -run + max(2.3, run * .8)))); return m
def stringer_poly(R, G, run, over, depth, foot=.02):
    s = R / G; yt = lambda d: s * d + R + over; yb = lambda d: yt(d) - depth; d1 = (RISE - R - over) / s; d0 = (depth - R - over) / s
    return [(foot, 0), (foot, yt(-foot)), (-d1, RISE), (-run, RISE), (-run, yb(run)), (-d0, 0)]
def oak_rail(m, x, R, G, run, W, h=.92):
    """Slim black balustrade: flat verticals on the stringer, steel flat and round oak handrail, newels at both ends."""
    s = R / G; y = lambda d: s * d + R; q = 1 if x > 0 else -1; n = int(round(run / (G / 2)))
    for i in range(1, n): d = i * G / 2; m.add(bx(x - .005, y(d) + .02, -d - .006, x + .005, y(d) + h - .02, -d + .006, .001), BLK)
    m.add(bx(x - .017, 0, -.017, x + .017, y(0) + h + .012, .017, .002), BLK); m.add(bx(x - .017, RISE - .28, -run + .008, x + .017, RISE + 1.0, -run + .042, .002), BLK); m.add(bx(x - .032, 0, -.032, x + .032, .008, .032, .0015), BLK)
    a, b = (x, y(0) + h, 0), (x, y(run) + h - (run - run) - s * .025, -run + .025); m.add(bar([(x, y(0) + h - .014, 0), (x, b[1] - .014, b[2])], .030, .008, .001), BLK)
    d = (Vector(b) - Vector(a)).normalized(); m.add(cyl(Vector(a) - d * .055 + Vector((0, .014, 0)), Vector(b) + Vector((0, .014, 0)) - d * .012, .021, n=18, bev=.004), OAK, grain='z')
def oak_flight(name, sides, note):
    W, G = .80, .225; T_ = .040
    def tread(m, y, z0, z1):
        m.add(bx(-W / 2 + .012, y - T_, z1, W / 2 - .012, y, z0, .004, 2), OAK, grain='x')
        for q in (-1, 1): x = q * (W / 2 - .012); m.add(bx(min(x, x - q * .032), y - T_ - .005, z1 + .03, max(x, x - q * .032), y - T_, z0 - .03, .001), BLK)
        m.add(cyl((-W / 2 + .010, y - T_ - .083, z0 - .035), (W / 2 - .010, y - T_ - .083, z0 - .035), .006, n=8, bev=0), BLK)  # keeps open risers under 100 mm
    def stringer(m, R, G, run):
        p = stringer_poly(R, G, run, .035, .30)
        for q in (-1, 1): x = q * (W / 2 - .006); m.add(prism(p, x - .006, x + .006, 'zy', .0015), BLK)
        for q in (-1, 1): m.add(bx(q * (W / 2 - .045) - .033, 0, -.10, q * (W / 2 - .045) + .033, .008, .02, .0015), BLK)
    return straight(name, W, G, sides, tread, stringer, lambda m, s, R, G, run: oak_rail(m, s * (W / 2 - .006), R, G, run, W), 'stairs steel oak', note)
@model
def stair_straight(): return oak_flight('stair_straight', (-1, 1), 'Climbs towards -Z; 14 risers of 0.2069, going 0.225, 0.80 wide. The upper floor edge is at z=-2.925. Balustrades on both sides.')
@model
def stair_straight_left(): return oak_flight('stair_straight_left', (-1,), 'As stair_straight with the balustrade only on the left going up (-X); the wall is on +X.')
@model
def stair_straight_right(): return oak_flight('stair_straight_right', (1,), 'As stair_straight with the balustrade only on the right going up (+X); the wall is on -X.')
@model
def stair_outside():
    W, G = .90, .25  # 15 risers of 0.193: easier outdoors with boots and snow
    def tread(m, y, z0, z1):
        x = W / 2 - .008; m.add(bx(-x, y - .038, z0 - .004, x, y, z0, .001), GAL); m.add(bx(-x, y - .030, z1, x, y, z1 + .004, .001), GAL); m.add(bx(-x, y - .004, z0 - .030, x, y + .0005, z0 - .001, .001), GAL)
        for i in range(1, 7): z = z0 - .030 + (z1 - z0 + .030) * i / 7; m.add(bx(-x, y - .028, z - .0016, x, y, z + .0016, 0), GAL)
        for i in range(1, 12): a = -x + 2 * x * i / 12; m.add(bx(a - .0025, y - .006, z1, a + .0025, y - .001, z0 - .02, 0), GAL)
        for q in (-1, 1): m.add(bx(q * x - .003, y - .075, z1 + .01, q * x + .003, y, z0 - .01, .001), GAL)
    def stringer(m, R, G, run):
        p = stringer_poly(R, G, run, .045, .32, .03); s = R / G; k = math.sqrt(1 + s * s)
        for q in (-1, 1):
            x = q * (W / 2 - .004); m.add(prism(p, x - .004, x + .004, 'zy', .0012), GAL)
            for off in (.045 - .004 * k, .045 - .32 + .004 * k):  # channel flanges
                d0 = max(0, (-R - off) / s) + .012 if off < 0 else -.03; d1 = run if off < 0 else (RISE - R - off) / s; a, b = Vector((x + q * .030, s * d0 + R + off, -d0)), Vector((x + q * .030, s * d1 + R + off, -d1)); m.add(bar([a, b], .056, .008, .001), GAL)
            m.add(bx(x - .05, 0, -.14, x + .07, .010, .04, .002), GAL); [m.add(cyl((x + a, .010, b), (x + a, .022, b), .010, n=6, bev=0), GAL) for a in (-.03, .05) for b in (-.115, .015)]
    def rail(m, sd, R, G, run):
        x = sd * (W / 2 + .022); s = R / G; y = lambda d: s * d + R; ds = [G * k for k in (.0, 3.5, 7, 10.5, 14)]; ds[-1] -= .03
        for d in ds: m.add(cyl((x, max(0.0, y(d) - .20), -d), (x, y(d) + .95, -d), .0185, n=14, bev=0), GAL)
        a, b = Vector((x, y(0) + .95, 0)), Vector((x, y(ds[-1]) + .95, -ds[-1])); m.add(tube([(x, y(0) + .62, .10), (x, y(0) + .95 - .0, .10), a, b, b + Vector((0, 0, -.10))], .0213, n=14, fil=.06, seg=5), GAL)
        for h in (.18, .37, .56, .75): m.add(cyl((x, y(0) + h, 0), (x, y(ds[-1]) + h, -ds[-1]), .0085, n=10, bev=0), GAL)
    return straight('stair_outside', W, G, (-1, 1), tread, stringer, rail, 'stairs outside galvanised steel', 'Exterior stair climbing towards -Z, 0.90 wide between strings (1.04 over the rails); grating treads, upper edge at z=-3.50.', N=15, over=.0)
def alt_quads(p, D=.235, C=.105):
    """A paddle tread as two quads: the full-width back strip and the deep half on the foot's side."""
    zb = min(q[1] for q in p); w = max(abs(q[0]) for q in p); s = 1 if any(q[0] > w - .001 and q[1] > zb + D - .001 for q in p) else -1
    return [[(-w, zb + C), (w, zb + C), (w, zb), (-w, zb)], [(s * .05, zb + D), (s * w, zb + D), (s * w, zb + C), (s * .05, zb + C)]]
@model
def stair_alt():
    W, N = .628, 15; R = RISE / N; G = .110; run = (N - 1) * G; m = Model('stair_alt', 'stairs', 'floor', 'stairs compact alternating loft', proxy=700, note='Alternating-tread stair, 0.60 clear between the strings, 1.54 m run (60 degrees): the first step is for the right foot (+X). Climbs towards -Z; go down facing the treads.'); st = []; path = [(0, 0, .30), (0, 0, .03)]; w = W / 2 - .012; D, C = .235, .105
    for i in range(1, N):
        y = i * R; z0 = -(i - 1) * G; s = 1 if i % 2 else -1; b = -(D + (i - 1) * G); p = [(-s * w, z0 - (D - C)), (-s * .035, z0 - (D - C)), (s * .045, z0 - .020), (s * .065, z0), (s * w, z0), (s * w, b), (-s * w, b)]; p = p if s < 0 else p[::-1]
        m.add(prism(p, y - .036, y, 'xz', .003, 2), OAK, grain='x'); st.append((y, p)); path.append((s * .10, y, z0 - .11))
    path += [(0, RISE, -run - .10), (0, RISE, -run - .45)]; s = R / G; k = math.sqrt(1 + s * s); poly = stringer_poly(R, G, run, .06, .40 * 1.0 + .10, .0)
    for q in (-1, 1):
        x = q * (W / 2 - .006); m.add(prism(poly, x - .006, x + .006, 'zy', .0015), BLK); y = lambda d: s * d + R; a, b = (.02 + .0), run - .02; P = [Vector((x, y(d) + .06, -d + .005)) for d in (.10, .80, run - .12)]
        x = q * (W / 2 + .008); P = [Vector((x, p.y, p.z)) for p in P]; o = Vector((0, .30, .21)); m.add(tube([Vector((x, y(.0) + .10, -.03)), Vector((x, y(0) + .10, -.03)) + o, Vector((x, y(run) + .02, -run)) + o, Vector((x, RISE + .92, -run + .06)), Vector((x, RISE + .92, -run - .22)), Vector((x, RISE - .02, -run - .22))], .016, n=14, fil=.07, seg=6), BLK)
        for p in P: m.add(cyl(p, p + o * .985, .008, n=10, bev=0), BLK)
    for x in (-1, 1): m.add(bx(x * (W / 2 - .04) - .034, 0, -.13, x * (W / 2 - .04) + .034, .008, .01, .0015), BLK)
    steps_meta(m, st, path, (-W / 2, -run, W / 2, .24), width=.60, quads=alt_quads, run=round(run, 4), going=G, risers=N, opening=r4((-W / 2 - .05, -run, W / 2 + .05, .25))); return m
@model
def stair_spiral_140():
    N = 15; R = RISE / N; A = 360 / (N - 1); ro, rp = .70, .057; m = Model('stair_spiral_140', 'stairs', 'floor', 'stairs spiral steel oak compact', proxy=1500, note='Spiral, 1.40 m across, origin on the pole. Angles from +Z towards +X: climb starts at 90 deg (the +X side) walking towards -Z, turns left (anticlockwise from above) 360 deg over 14 treads, and lands on a quarter platform x 0..0.70, z -0.70..0; leave over its -Z edge, again walking towards -Z.')
    P = lambda r, a: (r * math.sin(rad(a)), r * math.cos(rad(a))); st = []; path = [(.42, 0, .75), (.44, 0, .22)]; rt = .672
    m.add(cyl((0, 0, 0), (0, RISE + 1.0, 0), rp, n=32, bev=.004), BLK); m.add(cyl((0, 0, 0), (0, .010, 0), .14, n=40, bev=.002), BLK); m.add(lathe([(rp + .002, 0), (rp + .002, .012), (.02, .028), (0, .030)], 30, (0, RISE + 1.0, 0)), OAK, smooth=50)
    for i in range(1, N):
        y = i * R; a0 = 90 + (i - 1) * A - 2.5; a1 = 90 + i * A + 2; ar = np.linspace(a0, a1, 7); top = [P(.066, a0 - 24), *[P(rt, a) for a in ar], P(.066, a1 + 24)]; m.add(prism(top, y - .034, y, 'xz', .0035, 2), OAK, grain='x', M=None); st.append((y, top))
        for a in (a0 + 5, a1 - 5): p, q = P(.05, (a0 + a1) / 2 + (a - (a0 + a1) / 2) * .6), P(rt - .012, a); m.add(bar([(p[0], y - .046, p[1]), (q[0], y - .040, q[1])], .008, .022, .001), BLK)
        m.add(tube([(rt - .012) * Vector((math.sin(rad(a)), 0, math.cos(rad(a)))) + Vector((0, y - .040, 0)) for a in np.linspace(a0 + 3, a1 - 3, 6)], .0075, n=6), BLK); m.add(cyl((0, y - .065, 0), (0, y + .003, 0), rp + .006, n=26, bev=.002), BLK); path.append((*[v for v in (P(.44, 90 + (i - .5) * A)[0], y, P(.44, 90 + (i - .5) * A)[1])],))
        for k in range(3):
            a = 90 + (i - 1) * A + 1 + k * A / 3; b = P(rt + .010, a); yh = R + (a - 90) / A * R; m.add(cyl((b[0], y - .040 if k else y - .060, b[1]), (b[0], yh + .92, b[1]), .0065, n=8, bev=0), BLK)
            if k != 1: c = P(rt - .015, a); m.add(cyl((c[0], y - .040, c[1]), (b[0], y - .040, b[1]), .005, n=6, bev=0), BLK)
    hx = [(P(rt + .010, a)[0], R + (a - 90) / A * R + .93, P(rt + .010, a)[1]) for a in np.linspace(90, 450, 73)]; m.add(tube(hx, .019, n=12), OAK, grain='x', smooth=60); m.add(cyl((rt + .010, 0, 0), (rt + .010, R + .945, 0), .016, n=16, bev=.002), BLK)
    y = RISE; m.add(bx(.0, y - .034, -.70, .70, y, -.010, .003, 2), OAK, grain='x'); m.add(bx(.0, y - .075, -.70, .70, y - .034, -.690, .001), BLK); m.add(bx(.0, y - .075, -.020, .70, y - .034, -.010, .001), BLK); m.add(bx(.690, y - .075, -.69, .70, y - .034, -.02, .001), BLK); m.add(bx(0, y - .075, -.69, .01, y - .034, -.02, .001), BLK)
    for i in range(7): z = -.10 - i * .098; m.add(bx(-.002, y - .05, z - .006, .008, y + .98, z + .006, .001), BLK)
    m.add(bx(-.010, y + .98, -.70, .016, y + .988, -.05, .001), BLK); m.add(cyl((.003, y + 1.008, -.05), (.003, y + 1.008, -.71), .019, n=14, bev=.003), OAK, grain='z'); m.add(bx(-.014, y - .075, -.717, .020, y + .99, -.683, .002), BLK)
    st.append((y, [(0, 0), (.70, 0), (.70, -.70), (0, -.70)])); path += [(.44, RISE, -.14), (.42, RISE, -.60), (.42, RISE, -1.0)]; steps_meta(m, st, path, (-ro, -ro, ro, ro), quads=lambda p: [p] if len(p) == 4 else [[p[0], p[1], p[-2], p[-1]]], width=round(rt - rp, 3), run=0, risers=N, opening=[-.75, -.70, .75, .75], sweep=360, entryAngle=90, exitAngle=180); return m
@model
def ladder_loft():
    L, W, a = 2.2, .42, 73; m = Model('ladder_loft', 'stairs', 'floor', 'ladder loft oak', proxy=250); s, c = math.sin(rad(a)), math.cos(rad(a)); M = T(0, 0, 0) @ RX(-(90 - a)); st = []; n = 7; H = L * s; m.meta['note'] = 'Not a walking stair: oak ladder 2.2 m long leaning at 73 degrees with steel hooks; reaches %.2f m, base 0.64 m out. Origin at the bottom front, climbs towards -Z.' % H
    for q in (-1, 1): x = q * (W / 2 - .014); m.add(bx(x - .014, .0, -.070, x + .014, L, 0, .004, 2), OAK, grain='y', M=M); m.add(bx(x - .0145, -.004, -.071, x + .0145, .012, .001, .002), 'lib_rubber_black', M=M)
    for i in range(1, n + 1):
        d = i * .275; p = M @ Vector((0, d, -.035)); m.add(box(W - .030, .024, .085, (0, p.y - .024, p.z), .004, 2), OAK, grain='x'); st.append((p.y, [(-W / 2, p.z + .042), (W / 2, p.z + .042), (W / 2, p.z - .042), (-W / 2, p.z - .042)]))
        for q in (-1, 1): e = M @ Vector((q * W / 2, d - .010, -.035)); m.add(cyl(e - Vector((q * .0015, 0, 0)), e + Vector((q * .0012, 0, 0)), .006, n=12, bev=0), BLK)
    for q in (-1, 1): x = q * (W / 2 - .014); e = M @ Vector((x, L - .16, -.071)); m.add(tube([e + Vector((0, -.06, .018)), e, e + Vector((0, .035, -.030)), e + Vector((0, .035, -.115)), e + Vector((0, -.012, -.115))], .008, n=12, fil=.02, seg=4), BLK)
    m_lift(m); zt = -c * L; path = [(0, 0, .30)] + [(0, y, (p[0][1] + p[2][1]) / 2 + .08) for y, p in st] + [(0, H, zt - .35)]; steps_meta(m, st, path, (-W / 2, -c * L - .07, W / 2, 0), width=W, run=round(c * L, 4), rise=round(H, 4)); return m
def m_lift(m):
    lo = min(v.co.y for ps in m.nodes.values() for me, _ in ps for v in me.vertices); [me.transform(T(0, -lo, 0)) for ps in m.nodes.values() for me, _ in ps]
def entry(name, n):
    W, G, R = 1.20, .32, .17; D = G * n + .02; m = Model(name, 'stairs', 'wall', 'steps entry outside timber steel', top=R * n, proxy=150, note='Entry steps, back edge against the wall at z=0, down towards +Z.'); st = []
    for i in range(n):
        y = R * (i + 1); z1 = D - G * i; z0 = z1 - G - .02; b = 3; p = (z1 - z0 + .006) / b
        for k in range(b): m.add(bx(-W / 2, y - .032, z0 + k * p, W / 2, y, z0 + k * p + p - .006, .004, 2), 'lib_wood_deck', grain='x')
        st.append((y, [(-W / 2, z1), (W / 2, z1), (W / 2, z0), (-W / 2, z0)])); m.add(bx(-W / 2 + .02, y - .082, z1 - .034, W / 2 - .02, y - .034, z1 - .028, .001), GAL)
        for x in (-W / 2 + .045, 0, W / 2 - .045): m.add(bx(x - .02, y - .072, z0 + .01, x + .02, y - .032, z1 - .034, .002), GAL)
        for x in (-W / 2 + .045, W / 2 - .045):
            for z in ((z1 - .055, z0 + .035) if i == n - 1 else (z1 - .055,)): m.add(bx(x - .02, .006, z - .02, x + .02, y - .072, z + .02, .002), GAL); m.add(bx(x - .04, 0, z - .035, x + .04, .006, z + .035, .001), GAL)
    path = [(0, 0, D + .30)] + [(0, y, (p[0][1] + p[2][1]) / 2) for y, p in st] + [(0, R * n + R, -.30)]; steps_meta(m, st, path, (-W / 2, 0, W / 2, D), width=W, run=round(D, 3), rise=round(R * n, 3)); return m
@model
def steps_1(): return entry('steps_1', 1)
@model
def steps_2(): return entry('steps_2', 2)

# ---------------------------------------------------------------- balustrades: along X, centred, 1.0 m high
def rail_base(name, L, tags, proxy=150): return Model(name, 'stairs', 'floor', 'balustrade rail ' + tags, proxy=proxy, length=L, height=1.0, note='Runs along X, centred; the drop is on the -Z or +Z side alike. Place pieces end to end.')
def posts(m, L, xs, h=.988):
    for x in xs: m.add(bx(x - .020, .006, -.006, x + .020, h, .006, .0015), BLK); m.add(bx(x - .045, 0, -.040, x + .045, .008, .040, .0015), BLK); [m.add(cyl((x + a, .008, b), (x + a, .015, b), .007, n=6, bev=0), BLK) for a in (-.032, .032) for b in (-.026, .026)]
def vrail(name, L):
    m = rail_base(name, L, 'steel verticals'); xs = [-L / 2 + .046, L / 2 - .046] + ([0] if L > 1.5 else []); posts(m, L, xs); m.add(bx(-L / 2, .988, -.022, L / 2, 1.0, .022, .002, 2), BLK); m.add(bx(-L / 2, .080, -.011, L / 2, .090, .011, .001), BLK)
    n = int(round(L / .1)); [m.add(cyl((-L / 2 + (i + .5) * L / n, .088, 0), (-L / 2 + (i + .5) * L / n, .990, 0), .006, n=10, bev=0), BLK) for i in range(n) if all(abs(-L / 2 + (i + .5) * L / n - x) > .03 for x in xs)]; return m
@model
def rail_100(): return vrail('rail_100', 1.0)
@model
def rail_200(): return vrail('rail_200', 2.0)
def grail(name, L):
    m = rail_base(name, L, 'glass'); m.add(prism([(-.035, 0), (.035, 0), (.035, .105), (.012, .105), (.012, .02), (-.012, .02), (-.012, .105), (-.035, .105)], -L / 2, L / 2, 'zy', .0015), BLK); m.add(bx(-L / 2, .100, -.012, L / 2, .108, .012, .001), 'lib_rubber_black'); n = round(L)
    for i in range(n): m.add(bx(-L / 2 + i + .004, .03, -.006, -L / 2 + i + .996, .985, .006, .001), 'glass_clear')
    m.add(prism([(-.0125, .968), (-.008, .968), (-.008, .990), (.008, .990), (.008, .968), (.0125, .968), (.0125, 1.0), (-.0125, 1.0)], -L / 2, L / 2, 'zy', .001), BLK); return m
@model
def rail_glass_100(): return grail('rail_glass_100', 1.0)
@model
def rail_glass_200(): return grail('rail_glass_200', 2.0)
@model
def rail_cable_200():
    L = 2.0; m = rail_base('rail_cable_200', L, 'cable steel oak'); xs = [-L / 2 + .046, 0, L / 2 - .046]; posts(m, L, xs, .962); m.add(bx(-L / 2, .960, -.018, L / 2, .966, .018, .001), BLK); m.add(bx(-L / 2, .966, -.032, L / 2, 1.0, .032, .007, 3), OAK, grain='x')
    for i in range(10): y = .075 + i * .088; m.add(cyl((xs[0], y, 0), (xs[2], y, 0), .0022, n=6, bev=0), 'lib_steel_brushed'); [m.add(cyl((x + d * .020, y, 0), (x + d * .075, y, 0), .0048, n=8, bev=.0008), 'lib_steel_brushed') for x, d in ((xs[0], 1), (xs[2], -1))]
    return m
