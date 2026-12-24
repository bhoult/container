# Stairs, ladders, entry steps and balustrade pieces. Rise is one high-cube container, 2.896 m floor to floor.
# Sidecar contract (engine coordinates, metres, same origin as the model):
#   rise, width, run     width = clear walking width (between balustrades, or balustrade and wall); overall = widest point
#   riser, going, risers, headroom   as built; headroom = least height under the edge of the well above the nosing line
#   footprint            [x0, z0, x1, z1] on the lower floor
#   steps                [{"y": top height, "poly": [[x, z], ...]}] bottom to top, one per tread, plus the landing piece if the model has one
#   treads               [[y, x0,z0, x1,z1, x2,z2, x3,z3], ...] the same surfaces as quads, for the walking code (alternating treads give two each)
#   entry, exit          [x, y, z] where feet stand just before the first riser and just after the last one; entryDir, exitDir unit [x, z] walking up
#   path                 [[x, y, z], ...] feet along the walking line from entry to exit (add eye height for a camera)
#   opening              [x0, z0, x1, z1] hole in the floor above, calculated so that headroom is kept under its lower edge
# Limits: US residential code IRC R311.7 (riser <= 0.196, going >= 0.254, clear 0.914, headroom 2.032, open risers and guards closed to a 0.10 m ball;
#   spiral R311.7.10.1: riser <= 0.241, 0.171 of tread at 0.305 from the inner edge, clear 0.660, headroom 1.98). checkcode.py measures them on the built geometry.
from kit import *
REG = {}
def model(f): REG[f.__name__] = f; return f
BLK, OAK, GAL = 'lib_steel_black', 'lib_oak_light', 'lib_steel_galvanized'; RISE = 2.896; CEIL = 2.506; HEAD = 2.032  # floor to floor, ceiling of the lower floor, headroom
r4 = lambda v: [round(float(a), 4) for a in v]
def steps_meta(m, steps, path, footprint, edir=(0, -1), xdir=(0, -1), **kw):
    quads = []
    for y, poly in steps:
        for q in (kw['quads'](poly) if 'quads' in kw else [poly]): assert len(q) == 4, len(q); quads.append(r4([y, *[c for p in q for c in p]]))
    kw.pop('quads', None); m.meta.update(treads=quads, rise=kw.pop('rise', RISE), footprint=r4(footprint), steps=[{'y': round(y, 4), 'poly': [r4(p) for p in poly]} for y, poly in steps], entry=r4(path[0]), exit=r4(path[-1]), entryDir=r4(edir), exitDir=r4(xdir), path=[r4(p) for p in path], **kw)
def straight(name, W, G, sides, tread, stringer, rail, tags, note, N=15, over=.028, clear=.914, overall=1.0):
    """W: over the strings. The last tread stops at the edge of the floor above; the well starts where the nosing line comes HEAD close to the ceiling."""
    R = RISE / N; run = (N - 1) * G; m = Model(name, 'stairs', 'floor', tags, proxy=1600 if name == 'stair_outside' else 1100, note=note); st = []; path = [(0, 0, .30), (0, 0, .02)]
    for i in range(1, N): z0, z1 = -(i - 1) * G, -(i * G + (over if i < N - 1 else 0)); tread(m, i * R, z0, z1); st.append((i * R, [(-W / 2, z0), (W / 2, z0), (W / 2, z1), (-W / 2, z1)])); path.append((0, i * R, -(i - .5) * G))
    well = math.floor((CEIL - HEAD - R) / (R / G) * 1000) / 1000  # how far up the flight the ceiling may reach
    path += [(0, RISE, -run - .06), (0, RISE, -run - .40)]; stringer(m, R, G, run); [rail(m, s, R, G, run) for s in sides]
    steps_meta(m, st, path, (-overall / 2, -run, overall / 2, 0), width=clear, overall=overall, run=round(run, 4), riser=round(R, 4), going=G, risers=N, headroom=round(CEIL - R - well * R / G, 3), opening=r4((-overall / 2 - .01, -run, overall / 2 + .01, -well))); return m
def stringer_poly(R, G, run, over, depth, foot=.02):
    s = R / G; yt = lambda d: s * d + R + over; yb = lambda d: yt(d) - depth; d1 = (RISE - R - over) / s; d0 = (depth - R - over) / s
    return [(foot, 0), (foot, yt(-foot)), (-d1, RISE), (-run, RISE), (-run, yb(run)), (-d0, 0)]
def oak_rail(m, x, R, G, run, W, h=.92):
    """Slim black balustrade: flat verticals on the stringer, steel flat and round oak handrail, newels at both ends."""
    s = R / G; y = lambda d: s * d + R; q = 1 if x > 0 else -1; n = int(round(run / (G / 3)))
    for i in range(1, n): d = i * G / 3; m.add(bx(x - .005, y(d) + .02, -d - .006, x + .005, y(d) + h - .02, -d + .006, .001), BLK)
    m.add(bx(x - .017, 0, -.017, x + .017, y(0) + h + .012, .017, .002), BLK); m.add(bx(x - .017, RISE - .28, -run + .008, x + .017, RISE + 1.0, -run + .042, .002), BLK); m.add(bx(x - .021, 0, -.045, x + .021, .008, .045, .0015), BLK)
    a, b = (x, y(0) + h, 0), (x, y(run) + h - (run - run) - s * .025, -run + .025); m.add(bar([(x, y(0) + h - .014, 0), (x, b[1] - .014, b[2])], .030, .008, .001), BLK)
    d = (Vector(b) - Vector(a)).normalized(); m.add(cyl(Vector(a) - d * .055 + Vector((0, .014, 0)), Vector(b) + Vector((0, .014, 0)) - d * .012, .021, n=18, bev=.004), OAK, grain='z')
def oak_flight(name, sides, note):
    W, G = .969, .254; T_ = .040  # handrails (42 mm) on the strings leave 0.915 clear, 0.999 over all
    def tread(m, y, z0, z1):
        m.add(bx(-W / 2 + .012, y - T_, z1, W / 2 - .012, y, z0, .004, 2), OAK, grain='x')
        for q in (-1, 1): x = q * (W / 2 - .012); m.add(bx(min(x, x - q * .032), y - T_ - .005, z1 + .03, max(x, x - q * .032), y - T_, z0 - .03, .001), BLK)
        m.add(cyl((-W / 2 + .010, y - T_ - .077, z0 - .035), (W / 2 - .010, y - T_ - .077, z0 - .035), .006, n=8, bev=0), BLK)  # keeps open risers under 100 mm
    def stringer(m, R, G, run):
        p = stringer_poly(R, G, run, .035, .30)
        for q in (-1, 1): x = q * (W / 2 - .006); m.add(prism(p, x - .006, x + .006, 'zy', .0015), BLK)
        for q in (-1, 1): m.add(bx(q * (W / 2 - .045) - .033, 0, -.10, q * (W / 2 - .045) + .033, .008, .02, .0015), BLK)
    return straight(name, W, G, sides, tread, stringer, lambda m, s, R, G, run: oak_rail(m, s * (W / 2 - .006), R, G, run, W), 'stairs steel oak', note)
@model
def stair_straight(): return oak_flight('stair_straight', (-1, 1), 'Climbs towards -Z; 15 risers of 0.193, going 0.254, 0.914 clear, 1.00 over all. The upper floor edge is at z=-3.556. Balustrades on both sides.')
@model
def stair_straight_left(): return oak_flight('stair_straight_left', (-1,), 'As stair_straight with the balustrade only on the left going up (-X); the wall stands on +X, at x=0.485 to 0.50.')
@model
def stair_straight_right(): return oak_flight('stair_straight_right', (1,), 'As stair_straight with the balustrade only on the right going up (+X); the wall stands on -X, at x=-0.485 to -0.50.')
@model
def stair_outside():
    W, G = .9654, .254; X = .4785  # X: line of strings, posts and rails; 0.914 clear between the handrails
    def tread(m, y, z0, z1):
        x = X - .004; m.add(bx(-x, y - .038, z0 - .004, x, y, z0, .001), GAL); m.add(bx(-x, y - .030, z1, x, y, z1 + .004, .001), GAL); m.add(bx(-x, y - .004, z0 - .030, x, y + .0005, z0 - .001, .001), GAL)
        for i in range(1, 7): z = z0 - .030 + (z1 - z0 + .030) * i / 7; m.add(bx(-x, y - .028, z - .0016, x, y, z + .0016, 0), GAL)
        for i in range(1, 12): a = -x + 2 * x * i / 12; m.add(bx(a - .0025, y - .006, z1, a + .0025, y - .001, z0 - .02, 0), GAL)
        m.add(cyl((-x, y - .038 - .074, z0 - .02), (x, y - .038 - .074, z0 - .02), .006, n=8, bev=0), GAL)  # keeps the open riser under 100 mm
        for q in (-1, 1): m.add(bx(q * x - .003, y - .075, z1 + .01, q * x + .003, y, z0 - .01, .001), GAL)
    def stringer(m, R, G, run):
        p = stringer_poly(R, G, run, .045, .32, .03); s = R / G; k = math.sqrt(1 + s * s)
        for q in (-1, 1):
            x = q * X; m.add(prism(p, x - .004, x + .004, 'zy', .0012), GAL)
            for off in (.045 - .004 * k, .045 - .32 + .004 * k):  # channel flanges
                d0 = max(0, (-R - off) / s) + .012 if off < 0 else -.03; d1 = run if off < 0 else (RISE - R - off) / s; a, b = Vector((x + q * .0125, s * d0 + R + off, -d0)), Vector((x + q * .0125, s * d1 + R + off, -d1)); m.add(bar([a, b], .0170, .008, .001), GAL)
            m.add(bx(x - q * .10, 0, -.14, x + q * .021, .010, .04, .002) if q < 0 else bx(x - .10, 0, -.14, x + .021, .010, .04, .002), GAL); [m.add(cyl((x - q * .045, .010, b), (x - q * .045, .022, b), .010, n=6, bev=0), GAL) for b in (-.115, .015)]
    def rail(m, sd, R, G, run):
        x = sd * X; s = R / G; y = lambda d: s * d + R; ds = [G * k for k in (.0, 3.5, 7, 10.5, 14)]; ds[-1] -= .03
        for d in ds: m.add(cyl((x, y(d) + .035, -d), (x, y(d) + .93, -d), .0185, n=14, bev=0), GAL)
        a, b = Vector((x, y(0) + .93, 0)), Vector((x, y(ds[-1]) + .93, -ds[-1])); m.add(tube([(x, y(0) + .62, .10), (x, y(0) + .93, .10), a, b, b + Vector((0, 0, -.10))], .0213, n=14, fil=.06, seg=5), GAL)
        for h in [.105 + .1035 * k for k in range(8)]: m.add(cyl((x, y(0) + h, 0), (x, y(ds[-1]) + h, -ds[-1]), .0080, n=8, bev=0), GAL)
    return straight('stair_outside', W, G, (-1, 1), tread, stringer, rail, 'stairs outside galvanised steel', 'Exterior stair climbing towards -Z, 15 risers of 0.193, going 0.254, 0.914 clear between the handrails, 1.00 over all; grating treads, upper edge at z=-3.556.', over=.0)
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
    N = 13; R = RISE / N; A = 360 / (N - 1); ro, rp, rt, rb = .75, .0445, .721, .731  # outside, pole, tread edge, line of balusters and handrail
    m = Model('stair_spiral_140', 'stairs', 'floor', 'stairs spiral steel oak compact', proxy=1500, note='Spiral, 1.50 m across in spite of the name (1.40 m is too tight for the code), origin on the pole. Angles from +Z towards +X: the climb starts at 90 deg (the +X side) walking towards -Z, turns left (anticlockwise from above) 360 deg over 12 treads of 30 deg, 13 risers of 0.223, and lands on a quarter platform x 0..0.75, z -0.75..0; leave over its -Z edge, again walking towards -Z.')
    P = lambda r, a: (r * math.sin(rad(a)), r * math.cos(rad(a))); st = []; path = [(.42, 0, .80), (.44, 0, .22)]; ri = rp + .004
    m.add(cyl((0, 0, 0), (0, RISE + 1.0, 0), rp, n=32, bev=.004), BLK); m.add(cyl((0, 0, 0), (0, .010, 0), .13, n=40, bev=.002), BLK); m.add(lathe([(rp + .002, 0), (rp + .002, .012), (.018, .026), (0, .028)], 30, (0, RISE + 1.0, 0)), OAK, smooth=50)
    for i in range(1, N):
        y = i * R; a0 = 90 + (i - 1) * A - 2.5; a1 = 90 + i * A + 2; am = (a0 + a1) / 2; top = [P(ri, a0 - 20), *[P(rt, a) for a in np.linspace(a0, a1, 8)], P(ri, a1 + 20)]; m.add(prism(top, y - .034, y, 'xz', .0035, 2), OAK, grain='x'); st.append((y, top))
        for a in (a0 + 5, a1 - 5): p, q = P(rp - .006, am + (a - am) * .6), P(rt - .012, a); m.add(bar([(p[0], y - .046, p[1]), (q[0], y - .040, q[1])], .008, .022, .001), BLK)
        m.add(tube([(P(rt - .012, a)[0], y - .040, P(rt - .012, a)[1]) for a in np.linspace(a0 + 3, a1 - 3, 7)], .0075, n=6), BLK); m.add(cyl((0, y - .065, 0), (0, y + .003, 0), rp + .006, n=26, bev=.002), BLK); w = P(.42, 90 + (i - .5) * A); path.append((w[0], y, w[1]))
        for k in range(4):  # a baluster every 7.5 degrees: 83 mm gaps
            a = 90 + (i - 1) * A + 1 + k * A / 4; b = P(rb, a); c = P(rt - .015, a); m.add(cyl((b[0], y - (.040 if k else .060), b[1]), (b[0], R + (a - 90) / A * R + .92, b[1]), .0065, n=8, bev=0), BLK); m.add(cyl((c[0], y - .040, c[1]), (b[0], y - .040, b[1]), .005, n=6, bev=0), BLK)
        c = P(ri, a0 + 6); q = P(rt, a0 + 6); m.add(cyl((c[0], y - .034 - .077, c[1]), (q[0], y - .034 - .077, q[1]), .005, n=6, bev=0), BLK)  # closes the open riser
    m.add(tube([(P(rb, a)[0], R + (a - 90) / A * R + .93, P(rb, a)[1]) for a in np.linspace(90, 450, 73)], .019, n=12), OAK, grain='x', smooth=60); m.add(cyl((rb, 0, 0), (rb, R + .945, 0), .016, n=16, bev=.002), BLK)
    # landing: its open edge stands back to 172 deg so that the fourth step keeps its headroom under it; 50 mm thick in all
    y = RISE; q = 172; t = math.tan(rad(180 - q)); e = lambda z, off=0: (-z * t + off, z); poly = [P(rp + .002, q), e(-ro), (ro, -ro), (ro, -.010), (rp + .002, -.010)]; m.add(prism(poly, y - .034, y, 'xz', .003, 2), OAK, grain='x')
    for a, b in ((poly[1], poly[2]), (poly[2], poly[3]), (poly[3], poly[4]), (poly[0], poly[1])):
        c = (.40, -.40); a, b = [(v[0] + (c[0] - v[0]) * .012, v[1] + (c[1] - v[1]) * .012) for v in (a, b)]; m.add(bar([(a[0], y - .042, a[1]), (b[0], y - .042, b[1])], .010, .016, .001), BLK)
    for i in range(7): x, z = e(-.115 - i * .095, .006); m.add(bx(x - .005, y - .049, z - .006, x + .005, y + .98, z + .006, .001), BLK)
    a, b = e(-.05, .006), e(-ro + .018, .006); m.add(bar([(a[0], y + .984, a[1]), (b[0], y + .984, b[1])], .026, .008, .001), BLK); m.add(cyl((a[0], y + 1.008, a[1]), (b[0], y + 1.008, b[1]), .019, n=14, bev=.003), OAK, grain='z'); m.add(bx(b[0] - .014, y - .049, b[1] - .016, b[0] + .014, y + .99, b[1] + .016, .002), BLK)
    st.append((y, [e(0), e(-ro), (ro, -ro), (ro, 0)])); path += [(.44, RISE, -.14), (.44, RISE, -.62), (.44, RISE, -1.05)]
    steps_meta(m, st, path, (-ro, -ro, ro, ro), quads=lambda p: [p] if len(p) == 4 else [[p[0], p[1], p[-2], p[-1]]], width=round(rb - .019 - rp - .006, 3), overall=2 * ro, run=0, riser=round(R, 4), risers=N, headroom=1.99, opening=[-ro - .02, -ro, ro + .02, ro + .02], sweep=360, entryAngle=90, exitAngle=180); return m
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
