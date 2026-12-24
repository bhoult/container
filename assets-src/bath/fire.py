# Stoves and fireplaces. Shared: logs, embers, the fire_flames volume, the fire light, flue collar.
from kit import *
REG = {}
def model(f): REG[f.__name__] = f; return f
BLK = 'lib_steel_black'; PIPE = .075  # flue pipe radius (15 cm)

def log(m, p0, p1, r, kind='round', roll=0, mat='wood_log', seed=0, seg=4):
    """Firewood between two points. kind: round, half, split (quarter). Mapped on the log atlas (see textures.py)."""
    p0, p1 = Vector(p0), Vector(p1); L = (p1 - p0).length; o, u, ax, w = frame_to(p0, p1 - p0); rg = random.Random(seed); pts = []  # (x, y, kind: 0 bark, 1 split)
    span = {'round': 360, 'half': 180, 'split': 95}[kind]; na = {'round': 11, 'half': 8, 'split': 5}[kind]
    arc = [(r * (1 + .09 * n3((math.cos(rad(a)), math.sin(rad(a)), seed), 1.7)) * math.cos(rad(a)), r * (1 + .09 * n3((math.cos(rad(a)), math.sin(rad(a)), seed), 1.7)) * math.sin(rad(a))) for a in np.linspace(-span / 2, span / 2, na + (0 if kind == 'round' else 1), endpoint=kind != 'round')]
    if kind == 'half': flat = [(.10 * r, r * .45), (-.03 * r, -r * .1), (.06 * r, -r * .5)]
    elif kind == 'split': flat = [(r * .42, r * .43), (0, 0), (r * .45, -r * .40)]
    else: flat = []
    sec = arc + flat; na = len(arc); n = len(sec); cr, sr = math.cos(rad(roll)), math.sin(rad(roll)); cx = sum(p[0] for p in sec) / n; bm = bmesh.new(); lay = bm.loops.layers.uv.new('UVMap'); R = []
    for i in range(seg + 1):
        t = i / seg; k = 1 + .07 * n3((t * 2.2, seed, 1)); bow = .10 * r * math.sin(pi * t) * (rg.random() if i == 1 else .6); R.append([])
        for x, y in sec:
            x = (x - cx) * k + bow; y = y * k + .06 * r * n3((t * 3, seed + 4, 2)); a, b = x * cr - y * sr, x * sr + y * cr; R[-1].append(bm.verts.new(o + ax * (L * t) + u * a + w * b))
    off = rg.random() * max(0, .5 - L); v0 = rg.random() * .08; peri = [0]
    for j in range(n): a, b = sec[j], sec[(j + 1) % n]; peri.append(peri[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    def put(f, uv):
        for l, q in zip(f.loops, uv): l[lay].uv = (q[0], 1 - q[1])
    barkL = peri[na] if kind == 'round' else peri[na - 1]; ks = min(1, .235 / max(barkL, 1e-6))
    for i in range(seg):
        for j in range(n):
            j2 = (j + 1) % n; f = bm.faces.new((R[i][j], R[i][j2], R[i + 1][j2], R[i + 1][j])); us = [(off + L * i / seg) / .5, (off + L * (i + 1) / seg) / .5]; us = [min(q, .995) for q in us]
            if kind == 'round' or j < na - 1: va, vb = [.005 + (v0 * (1 - ks) + q * ks) / .5 for q in (peri[j], peri[j + 1])]; va, vb = min(va, .492), min(vb, .492)
            else: va, vb = [min(.745, .508 + ((q - peri[na - 1]) % .118) / .5) for q in (peri[j], peri[j])]; vb = min(.745, va + (peri[j + 1] - peri[j]) / .5)
            put(f, [(us[0], va), (us[0], vb), (us[1], vb), (us[1], va)])
    g = rg.randrange(4)
    for ring, fl in ((R[0], 1), (R[-1], 0)):
        f = bm.faces.new(ring[::-1] if fl else ring); s2 = sec[::-1] if fl else sec; sc = min(1, .058 / r) if kind == 'round' else min(1, .1 / (r * 1.3))
        ox, oy = (0, 0) if kind == 'round' else (-.35 * r, 0)
        put(f, [((g + .5) * .25 + (x + ox) * sc / .5, .875 + (y + oy) * sc / .5) for x, y in s2])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.add(bm, mat, keep_uv=True, smooth=42)
def embers(m, cx, y, cz, w, d, h=.03, seed=1, n=13, round_=False):
    """Glowing bed: a lumpy low mound plus loose coals."""
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=n, y_segments=max(5, int(n * d / w)), size=.5)
    for v in bm.verts:
        x, z = v.co.x * 2, v.co.y * 2; e = max(0, 1 - max(abs(x), abs(z))**4) if not round_ else max(0, 1 - (x * x + z * z)**1.5)
        if round_: k = max(abs(x), abs(z)) / (math.hypot(x, z) + 1e-9); x *= k; z *= k; e = max(0, 1 - math.hypot(x, z)**3)
        v.co = Vector((cx + x * w / 2, y + e * h * (.65 + .8 * abs(n3((x * w / 2, 0, z * d / 2), 26, seed)) + .5 * n3((x * w, 3, z * d), 60, seed)), cz + z * d / 2))
    for f in bm.faces:
        if f.normal.y < 0: f.normal_flip()
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    rg = random.Random(seed); lay = None
    for i in range(16):
        a, q = rg.random() * 6.28, rg.random()**.5 * .8; s = rg.uniform(.009, .019); t = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=s)
        c = Vector((cx + math.cos(a) * q * w / 2, y + h * rg.uniform(.7, 1.1), cz + math.sin(a) * q * d / 2))
        for v in t['verts']: v.co = Vector((v.co.x * 1.25, v.co.y * .8, v.co.z)) + mnoise.noise_vector(v.co * 60 + c * 9) * s * .35 + c
    lay = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops: l[lay].uv = (l.vert.co.x * 3.1 + seed * .37, l.vert.co.z * 3.1 + l.vert.co.y * 2)
    m.add(bm, 'emit_embers', keep_uv=True, smooth=50)
def fire(m, cx, y, cz, w, d, h, flames=None, n=3, r=.038, L=None, seed=1, light=True, bed=.03, round_=False):
    """Ember bed, burning logs and the flame volume in a firebox w x d x h whose floor is at y."""
    embers(m, cx, y, cz, w * .86, d * .82, bed, seed, round_=round_); L = L or w * .8; rg = random.Random(seed); yy = y + bed * .75 + r * .75
    log(m, (cx - L / 2, yy, cz - d * .16), (cx + L / 2, yy + .008, cz - d * .12), r, 'split', 200, 'log_char', seed); log(m, (cx - L * .46, yy, cz + d * .17), (cx + L * .48, yy - .004, cz + d * .13), r * .95, 'half', 150, 'log_char', seed + 1)
    if n > 2: log(m, (cx - L * .40, yy + r * 1.35, cz + d * .20), (cx + L * .36, yy + r * 1.6, cz - d * .22), r * .92, 'round', 30, 'log_char', seed + 2)
    if n > 3: log(m, (cx + L * .02, yy + r * 1.5, cz + d * .22), (cx + L * .44, yy + r * 1.3, cz - d * .25), r * .8, 'split', 70, 'log_char', seed + 3)
    fw, fh, fd = flames or (w * .72, h * .72, d * .6); fy = y + bed * .8
    m.add(loft([at_y(rrect(fw * s, fd * s, min(fw, fd) * s * .45, 4, 1), fy + fh * t, cx, cz) for t, s in ((0, .82), (.12, 1), (.45, .86), (.75, .55), (.94, .22), (1, .06))], cap0='ngon', cap1='ngon'), 'fire_flames', node='fire_flames', smooth=80)
    if light: m.light((cx, y + min(.16, h * .4), cz + d * .1), 900, 1900, fire=True)
def collar(m, x, y, z, h=.035, r=PIPE): m.add(pipe_wall(r + .006, .006, y, y + h, 40, .0012, (x, z)), BLK); m.add(pipe_wall(r + .016, .012, y, y + .005, 40, .0012, (x, z)), BLK)

@model
def stove_tall():
    R = .215; H = 1.20; m = Model('stove_tall', 'fire', 'floor', 'stove wood fire living', flue=[0, H, 0], proxy=350, note='Pipe slides into the collar at flue. Keep 0.40 m clear to combustibles.')
    n = 60; A = 56; y1, y2 = .40, .965  # door band
    m.add(lathe([(R - .03, 0), (R - .03, .028)], n), BLK); m.add(sector(R, R - .02, A, 360 - A, .028, H - .03, 44), BLK)
    m.add(sector(R, R - .02, -A + .5, A - .5, .028, y1 - .004, 22, .0015), BLK); m.add(sector(R, R - .02, -A + .5, A - .5, y2 + .004, H - .03, 22, .0015), BLK)
    m.add(lathe([(R - .02, .30), (R - .02, y1 - .012)], 40), 'firebox'); m.add(lathe([(R - .012, H - .03), (R - .012, H - .026), (R + .001, H - .026), (R + .004, H - .023), (R + .004, H - .005), (R, H), (PIPE + .02, H)], n), BLK)
    w = 2 * rad(A - .5) * R; h = y2 - y1; bm = ring_frame(w, h, .004, w - .078, h - .092, .012, .024, .002, k=4, m=14, at=(0, (y1 + y2) / 2, -.018)); m.add(bend(bm, R), BLK, smooth=30)
    ga = math.degrees((w / 2 - .034) / R); m.add(sector(R - .004, R - .008, -ga, ga, y1 + .04, y2 - .04, 22, 0), 'glass_door')
    # firebox: ribbed vermiculite back, floor, baffle
    rb = .178; prof = []
    for i in range(37):
        a = rad(62 + (298 - 62) * i / 36); q = rb - (.006 if i % 4 == 0 and 0 < i < 36 else 0); prof.append((q, a))
    m.add(loft([[(q * math.sin(a), y, q * math.cos(a)) for q, a in prof][::-1] for y in (y1, y2)], close_u=False), 'firebox', smooth=25)
    m.add(lathe([(.196, y1 + .004), (.196, y1 + .022), (.11, y1 + .022), (.10, y1 + .012), (0, y1 + .012)], 40), 'firebox'); m.add(cyl((0, y2 - .03, 0), (0, y2 - .012, 0), .19, n=36), 'firebox')
    fire(m, 0, y1 + .014, -.012, .27, .25, .46, r=.036, L=.24, seed=3, flames=(.20, .34, .18), round_=True)
    # handle, log drawer grip, air lever, collar
    a = rad(A - 5.5); hx, hz = math.sin(a), math.cos(a); p = lambda r, y: (r * hx, y, r * hz); m.add(tube([p(R + .004, .56), p(R + .036, .56), p(R + .036, .80), p(R + .004, .80)], .0062, n=12, fil=.012, seg=4), 'lib_steel_brushed')
    m.add(sector(R + .0008, R - .01, -12, 12, y1 - .022, y1 - .010, 8, .0004), 'soot'); m.add(cyl((0, y1 - .016, R - .004), (0, y1 - .016, R + .022), .0055, n=12), 'lib_steel_brushed')
    for i in range(9): m.add(sector(R + .0006, R - .004, -18 + i * 4 , -16 + i * 4, H - .10, H - .052, 1, 0), 'soot')
    collar(m, 0, H, 0); return m

# ---------------------------------------------------------------- box stoves
def front_door(m, w, h, x, y, z, stile=.045, rail=.05, th=.020, handle='R', r=.006, node='body', grip='lib_steel_brushed'):
    """Framed glass stove door; (x,y) is its bottom centre, z the plane it closes on."""
    A = lambda bm, mat, **k: m.add(bm, mat, node=node, **k); iw, ih = w - 2 * stile, h - 2 * rail; A(ring_frame(w, h, r, iw, ih, .010, th, .003, k=4, at=(x, y + h / 2, z)), BLK); A(bx(x - iw / 2 - .008, y + rail - .008, z + .004, x + iw / 2 + .008, y + h - rail + .008, z + .008, 0), 'glass_door')
    A(ring_frame(iw + .004, ih + .004, .011, iw - .012, ih - .012, .008, .003, .0005, k=4, at=(x, y + h / 2, z + .008)), 'soot'); s = 1 if handle == 'R' else -1; hx = x + s * (w / 2 - stile * .45)
    A(cyl((hx, y + h * .5, z + th - .002), (hx, y + h * .5, z + th + .024), .0075, n=16), grip); A(tube([(hx, y + h * .5 + .012, z + th + .022), (hx, y + h * .5 - .10, z + th + .030)], .0085, n=14), grip)
    for t in (.16, .84): A(cyl((x - s * (w / 2 + .004), y + h * t - .022, z + .010), (x - s * (w / 2 + .004), y + h * t + .022, z + .010), .0065, n=14), BLK)
def firebox(m, x0, x1, y0, y1, z0, z1, grooves=5):
    """Open-fronted lining: ribbed back, sides, floor and baffle, faces inwards."""
    n = grooves; w = x1 - x0; prof = []
    for i in range(n + 1):
        x = x0 + w * i / n; prof += [(x, z0)] if i in (0, n) else [(x - .004, z0), (x, z0 - .006), (x + .004, z0)]
    m.add(loft([[(x, y, z) for x, z in prof] for y in (y0, y1)], close_u=False), 'firebox', smooth=20); t = .02
    m.add(bx(x0 - t, y0, z0, x0, y1, z1, 0), 'firebox'); m.add(bx(x1, y0, z0, x1 + t, y1, z1, 0), 'firebox'); m.add(bx(x0 - t, y0 - t, z0 - t, x1 + t, y0, z1, 0), 'firebox'); m.add(bx(x0 - t, y1, z0 - t, x1 + t, y1 + t, z1, 0), 'firebox')
@model
def stove_small():
    m = Model('stove_small', 'fire', 'floor', 'stove wood fire small', flue=[0, .640, -.055], top=.64, proxy=300, note='For a 20 ft home. Keep 0.35 m clear to combustibles; stand it on hearth_plate_90.'); W, D, y0, y1 = .45, .345, .155, .620; X, Z = W / 2, D / 2; t = .006
    for q in (-1, 1): m.add(bx(q * X - (t if q > 0 else 0), y0, -Z, q * X + (0 if q > 0 else t), y1, Z, .002), BLK); m.add(bx(q * (X + .006) - .006, y0 + .05, -Z + .03, q * (X + .006) + .006, y1 - .05, Z - .03, .003, 2), BLK)
    m.add(bx(-X + t, y0, -Z, X - t, y1, -Z + t, .001), BLK); m.add(bx(-X, y0, -Z, X, y0 + t, Z, .002), BLK); m.add(ring_frame(W - 2 * t, y1 - y0 - t, .001, .318, .285, .012, t, .001, k=4, at=(0, (y0 + y1 + t) / 2, Z - t), off=(0, .030)), BLK)
    m.add(slab(lambda i: rrect(W + .034 - 2 * i, D + .040 - 2 * i, .018, 5, 1), y1, y1 + .020, .005, 3), BLK); m.add(slab(lambda i: rrect(W + .010 - 2 * i, D + .015 - 2 * i, .012, 4, 1), y0 - .014, y0, .004, 2), BLK)
    for x in (-1, 1):
        for z in (-1, 1): p = [(0, .0175, 1), (.02, .013, .96), (y0 - .035, .0195, .02), (y0 - .012, .022, 0)]; m.add(loft([[(x * (X - .045 + .022 * o) + r * math.cos(a), y, z * (Z - .045 + .018 * o) + r * math.sin(a)) for a in np.linspace(0, 2 * pi, 16, endpoint=False)] for y, r, o in p], cap0='ngon', cap1='ngon'), BLK, smooth=50)
    dy, dh = y0 + .092, .345; front_door(m, .385, dh, 0, dy, Z - .001, stile=.040, rail=.040); firebox(m, -.172, .172, y0 + .085, y1 - .035, -Z + .03, Z - t); fire(m, 0, y0 + .087, -.005, .32, .25, .33, r=.034, L=.27, seed=11, flames=(.24, .22, .15), n=3)
    m.add(bx(-.20, y0 + .062, Z - .002, .20, y0 + .072, Z + .040, .003, 2), BLK); m.add(cyl((0, y0 + .032, Z), (0, y0 + .032, Z + .012), .020, n=26, bev=.002), 'lib_steel_brushed')
    for x in (-.11, .11):
        for i in range(4): m.add(bx(x - .030 + i * .018, y0 + .020, Z - .001, x - .024 + i * .018, y0 + .046, Z + .0006, 0), 'soot')
    collar(m, 0, y1 + .020, -.055); return m
def pack_logs(m, x0, x1, y0, y1, zc, L, seed=1, rr=(.034, .056), maxn=80, jitter=.012, chain=None):
    """Stack firewood by dropping it: each log goes where it can lie lowest."""
    rg = random.Random(seed); C = []; n = 0; fail = 0
    while n < maxn and fail < 14:
        kind = rg.choice(('split', 'split', 'half', 'round')); r = rg.uniform(*rr) * (1.32 if kind == 'split' else 1.12 if kind == 'half' else .92); e = r * (.60 if kind == 'split' else .72 if kind == 'half' else 1.0); best = None
        for x in np.linspace(x0 + e, x1 - e, 40):
            y = y0 + e
            for a, b, q in C:
                d = e + q - .004
                if abs(x - a) < d: y = max(y, b + math.sqrt(d * d - (x - a)**2))
            if best is None or y < best[1]: best = (x, y)
        if best[1] + e > y1: fail += 1; continue
        C.append((*best, e)); l = L * rg.uniform(.92, 1.03); z = zc + rg.uniform(-jitter, jitter); log(m, (best[0], best[1], z - l / 2), (best[0] + rg.uniform(-.004, .004), best[1], z + l / 2), r, kind, rg.random() * 360, 'wood_log', seed * 100 + n, seg=2); n += 1
    return n
@model
def stove_wide():
    m = Model('stove_wide', 'fire', 'floor', 'stove wood fire landscape bench', flue=[0, .930, -.03], top=.36, proxy=450, note='Landscape stove on a log-store bench 1.40 wide. Keep 0.40 m clear above the glass.'); W, D, H = 1.40, .42, .36; X, Z = W / 2, D / 2; t = .008; s0 = -.02  # stove sits over the left part
    m.add(bx(-X, H - .012, -Z, X, H, Z, .002, 2), BLK); m.add(bx(-X, .030, -Z, X, .038, Z, .002), BLK); m.add(bx(-X, .038, -Z, X, H - .012, -Z + .004, 0), BLK); m.add(bx(-X + .04, 0, -Z + .04, X - .04, .030, Z - .04, 0), 'soot')
    for x in (-X, -.22, .24, X - t): m.add(bx(x, .038, -Z + .004, x + t, H - .012, Z - .001, .0015), BLK)
    pack_logs(m, -X + t + .004, -.224, .040, H - .016, -.005, .34, 5); pack_logs(m, .252, X - t - .004, .040, H - .016, -.005, .34, 9)
    m.add(bx(-.205, .045, Z - .022, .235, H - .018, Z - .002, .0015), BLK); m.add(cyl((-.06, H - .055, Z - .002), (.09, H - .055, Z - .002), .006, n=12), 'lib_steel_brushed')
    w, d = .92, .385; x1, z1 = w / 2, d / 2; y0, y1 = H + .012, .910; m.add(bx(-x1 + .03, H, -z1 + .03, x1 - .03, y0, z1 - .03, 0), 'soot')
    m.add(bx(-x1, y0, -z1, -x1 + t, y1, z1, .002), BLK); m.add(bx(x1 - t, y0, -z1, x1, y1, z1, .002), BLK); m.add(bx(-x1, y0, -z1, x1, y1, -z1 + t, .002), BLK); m.add(bx(-x1, y0, -z1, x1, y0 + t, z1, .002), BLK); m.add(slab(lambda i: rrect(w + .012 - 2 * i, d + .012 - 2 * i, .006, 3, 1), y1, y1 + .020, .003, 2), BLK)
    m.add(ring_frame(w - 2 * t, y1 - y0 - t, .001, .80, .37, .008, t, .001, k=3, at=(0, (y0 + y1 + t) / 2, z1 - t), off=(0, .012)), BLK); front_door(m, .876, .440, 0, y0 + .055, z1, stile=.036, rail=.040); firebox(m, -.42, .42, y0 + .060, y1 - .030, -z1 + .035, z1 - t, grooves=8)
    m.add(bx(-.10, y0 + .022, z1 - .001, .10, y0 + .036, z1 + .001, 0), 'soot'); m.add(cyl((.0, y0 + .029, z1), (.0, y0 + .029, z1 + .022), .006, n=12), 'lib_steel_brushed'); fire(m, 0, y0 + .062, -.01, .70, .27, .37, r=.043, L=.44, seed=21, flames=(.50, .25, .16), n=4, bed=.035); collar(m, 0, y1 + .020, -.03); return m

# ---------------------------------------------------------------- built-in fireplaces
@model
def fireplace_linear_120():
    W, H, D = 1.60, 2.45, .35; m = Model('fireplace_linear_120', 'fire', 'wall', 'fireplace gas linear modern chimney', {'a': '#d9d3c7'}, flue=[0, H, .17], proxy=300, note='Built-in linear gas fire in a plastered chimney breast 1.60 x 2.45 x 0.35 m; the flue runs inside it.'); ow, oh, oy = 1.22, .38, .86
    m.add(ring_frame(W, H - .045, .003, ow, oh, .002, D, .003, k=2, at=(0, (H + .045) / 2, 0), off=(0, oy - (H + .045) / 2)), 'lib_plaster@a'); m.add(bx(-W / 2 + .015, 0, 0, W / 2 - .015, .045, D - .015, 0), BLK)
    m.add(ring_frame(ow + .002, oh + .002, .002, ow - .036, oh - .036, .001, .050, .0012, k=2, at=(0, oy, D - .054)), BLK); y0, y1 = oy - oh / 2 + .012, oy + oh / 2 - .012; x = ow / 2 - .016
    m.add(loft([[(-x, y, D - .05), (-x, y, .06), (x, y, .06), (x, y, D - .05)][::1] for y in (y0, y1)], close_u=False), 'soot', smooth=20); m.add(bx(-x, y0 - .01, .05, x, y0 + .030, D - .05, 0), 'soot'); m.add(bx(-x, y1 - .002, .05, x, y1 + .01, D - .05, 0), 'soot')
    m.add(bx(-ow / 2 + .010, y0 - .004, D - .030, ow / 2 - .010, y1 + .004, D - .026, 0), 'glass_clear'); m.add(bx(-x, y0 + .030, D - .085, x, y0 + .042, D - .050, .002), BLK); m.add(bx(-x, y0 + .030, .065, x, y0 + .042, .10, .002), BLK)
    embers(m, 0, y0 + .032, .175, 1.10, .15, .022, seed=31, n=31); rg = random.Random(8); yy = y0 + .062
    for i in range(7): cx = -.48 + i * .16; a = rg.uniform(-.5, .5) + (.9 if i % 2 else -.5); L = rg.uniform(.17, .24); dx, dz = math.cos(a) * L / 2, math.sin(a) * L / 2 * .55; log(m, (cx - dx, yy + .006 * (i % 3), .175 - dz), (cx + dx, yy + .012 + .02 * (i % 2), .175 + dz), rg.uniform(.022, .029), rg.choice(('split', 'round', 'half')), rg.random() * 360, 'log_char', 60 + i, seg=3)
    fy = y0 + .045; m.add(loft([at_y(rrect(1.06 * a, .10 * b, .045 * b, 4, 1), fy + .22 * t, 0, .175) for t, a, b in ((0, .97, .8), (.15, 1, 1), (.5, .97, .8), (.8, .9, .45), (1, .8, .12))], cap0='ngon', cap1='ngon'), 'fire_flames', node='fire_flames', smooth=80)
    for q in (-.32, .32): m.light((q, y0 + .13, .20), 450, 1900, fire=True)
    return m
def clad(m, x0, x1, y0, y1, place, holes=(), seed=1, depth=(.026, .05), rows=(.050, .115), joint=.005, tone=(.62, 1.05)):
    """Dry-stacked stones over a face. Face coordinates (s, y); place(s, y, d) gives the 3D point at depth d. holes: (s0, s1, y0, y1)."""
    rg = random.Random(seed); ys = sorted({y0, y1, *[h for q in holes for h in q[2:]]})
    ys = [y for y in ys if y0 <= y <= y1]
    for a, b in zip(ys, ys[1:]):
        hs = []; left = b - a
        while left > 1e-6:
            h = rg.uniform(*rows)
            if left - h < rows[0]: h = left if left < rows[1] * 1.25 else left / 2
            hs.append(h); left -= h
        y = a
        for h in hs:
            free = [(x0, x1)]
            for s0, s1, h0, h1 in holes:
                if h0 < y + h - 1e-4 and h1 > y + 1e-4: free = [p for u, v in free for p in ((u, min(v, s0)), (max(u, s1), v)) if p[1] - p[0] > .01]
            for u, v in free:
                x = u
                while v - x > 1e-6:
                    L = rg.uniform(1.3, 4.6) * h + .05
                    if v - x - L < .09: L = v - x if v - x < .5 else (v - x) / 2
                    d = rg.uniform(*depth); bm = box(L - joint, h - joint, d + .02, (x + L / 2, y + joint / 2, (d - .02) / 2), min(.007, h * .1), 1); k = rg.random() * 50
                    for w in bm.verts:
                        nn = mnoise.noise_vector(Vector((w.co.x * 19 + k, w.co.y * 23, w.co.z * 19))); w.co += Vector((nn.x * .0022, nn.y * .0022, nn.z * .006 if w.co.z > 0 else 0))
                    c = rg.uniform(*tone); warm = rg.uniform(-.09, .11); col = (min(1, c * (1 + warm)), min(1, c), min(1, c * (1 - warm * 1.2))); uo = (rg.random(), rg.random())
                    lay = bm.loops.layers.uv.new('UVMap')
                    for f in bm.faces:
                        n = f.normal; ax = max(range(3), key=lambda i: abs(n[i]))
                        for l in f.loops: q = l.vert.co; l[lay].uv = ((q.x if ax != 0 else q.z) * .95 + uo[0], (q.y if ax != 1 else q.z) * .95 + uo[1])
                    for w in bm.verts: w.co = Vector(place(*w.co))
                    m.add(bm, 'stone_clad', keep_uv=True, col=col, smooth=28); x += L
            y += h
@model
def fireplace_stone_140():
    W, H = 1.40, 2.45; m = Model('fireplace_stone_140', 'fire', 'wall', 'fireplace stone wood mantel rustic', flue=[0, H, .19], top=1.42, proxy=700, tex=1024, note='Stone-clad fireplace 1.40 x 2.45 x 0.50 m with oak mantel and log niche.'); zf = .37; X = W / 2; sx = X - .035; core = 'soot'  # dark joints
    fw, f0, f1 = .37, .44, 1.04; nw, n0, n1 = .37, .06, .325  # opening half width and heights; log niche below
    m.add(ring_frame(2 * sx, H - f0 + .0, .001, 2 * fw, f1 - f0, .001, zf, 0.0005, k=1, at=(0, (H + f0) / 2, 0), off=(0, (f1 - f0) / 2 - (H - f0) / 2)), core); m.add(ring_frame(2 * sx, f0 - .06, .001, 2 * nw, n1 - n0, .001, zf, .0005, k=1, at=(0, (f0 - .06) / 2, 0), off=(0, (n0 + n1) / 2 - (f0 - .06) / 2)), core)
    holes = [(-fw, fw, f0, f1), (-nw, nw, n0, n1), (-X, X, .38, f0)]; clad(m, -X, X, 0, H, lambda s, y, d: (s, y, zf + d), holes, 3)
    for q, sd in ((1, 5), (-1, 6)): clad(m, .0, zf, 0, H, (lambda s, y, d: (sx + d - .005, y, zf - s)) if q > 0 else (lambda s, y, d: (-sx - d + .005, y, s)), [(0, zf, .38, f0)], sd, depth=(.02, .036))
    m.add(roughen(bx(-X - .012, .38, .0, X + .012, f0, .500, .006, 2), .0012, 14), 'lib_soapstone')  # hearth slab
    m.add(bx(-nw - .01, n0 - .01, .01, nw + .01, n1 + .01, .03, 0), 'soot'); [m.add(bx(q * (nw + .004) - .004, n0, .02, q * (nw + .004) + .004, n1, zf + .01, 0), 'lib_steel_black') for q in (-1, 1)]; pack_logs(m, -nw + .004, nw - .004, n0 + .002, n1 - .012, .20, .33, 14)
    # beam: hand-hewn oak with chamfers and slight waviness
    bm = bmesh.new(); N = 18; rs = []
    for i in range(N + 1):
        x = -.66 + 1.32 * i / N; rs.append([(x, 1.355 + a + .004 * n3((x * 5, a * 9, b), 1, 3), .455 - .100 + b + .004 * n3((x * 6, a * 5, b * 7), 1, 8)) for a, b in rrect(.13, .19, .010, 2, 3)])
    m.add(loft(rs, cap0='ngon', cap1='ngon'), 'lib_oak_light', grain='x', smooth=40)
    # cassette: steel frame, glass door, lined firebox
    m.add(ring_frame(2 * fw - .004, f1 - f0 - .004, .002, 2 * fw - .07, f1 - f0 - .07, .004, .045, .0015, k=2, at=(0, (f0 + f1) / 2, zf - .02)), BLK); front_door(m, 2 * fw - .062, f1 - f0 - .062, 0, f0 + .031, zf + .008, stile=.038, rail=.042, grip=BLK); firebox(m, -fw + .035, fw - .035, f0 + .03, f1 - .035, .06, zf - .02, grooves=7)
    fire(m, 0, f0 + .032, .205, .56, .25, .5, r=.046, L=.42, seed=41, flames=(.42, .36, .16), n=4, bed=.035); return m
@model
def fireplace_hanging():
    drop = 2.13; m = Model('fireplace_hanging', 'fire', 'ceiling', 'fireplace suspended wood modern', flue=[0, 0, 0], proxy=500, note='Hangs %.2f m from the ceiling: with a 2.50 m ceiling the bowl floats 0.37 m above the floor. Flue pipe included.' % drop); yb = -drop; R, HB = .36, .66
    ks = [(.0, .002), (.004, .12), (.022, .20), (.075, .285), (.16, .340), (.25, .360), (.34, .348), (.43, .300), (.51, .225), (.575, .150), (.625, .100), (.66, .081)]; s = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(ks, ks[1:])])]); q = pchip(s, ks, np.linspace(0, s[-1], 34)); th = .008; n = 44
    y0, y1 = .150, .470; Am = rad(78)
    def A(y): t = abs((y - (y0 + y1) / 2) / ((y1 - y0) / 2)); return Am * (1 - t**2.6)**(1 / 2.6) if t < 1 else 0
    ys = sorted(set([round(a, 4) for a, _ in q] + [y0, y0 + .003, y0 + .010, y1 - .003, y1 - .010])); rr = lambda y: float(np.interp(y, q[:, 0], q[:, 1])); bm = bmesh.new(); O = []; I = []
    for y in ys:
        a, r = A(y), rr(y); O.append([bm.verts.new((r * math.sin(t), yb + y, r * math.cos(t))) for t in np.linspace(a, 2 * pi - a, n + 1)]); ri = max(.0015, r - th); yi = max(y, th) if y < .05 else y; I.append([bm.verts.new((ri * math.sin(t), yb + yi, ri * math.cos(t))) for t in np.linspace(a, 2 * pi - a, n + 1)])
    for k in range(len(ys) - 1):
        for j in range(n): bm.faces.new((O[k][j], O[k][j + 1], O[k + 1][j + 1], O[k + 1][j])); bm.faces.new((I[k][j + 1], I[k][j], I[k + 1][j], I[k + 1][j + 1]))
        if A(ys[k]) > 0 or A(ys[k + 1]) > 0: bm.faces.new((I[k][0], O[k][0], O[k + 1][0], I[k + 1][0])); bm.faces.new((O[k][n], I[k][n], I[k + 1][n], O[k + 1][n]))
    for j in range(n): bm.faces.new((O[-1][j], O[-1][j + 1], I[-1][j + 1], I[-1][j]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); m.add(bm, BLK, smooth=45)
    g = []; gy = np.linspace(y0 + .004, y1 - .004, 13)  # curved glass following the bowl, just inside the rim
    for off in (-.012, -.016): g.append(loft([[((rr(y) + off) * math.sin(t), yb + y, (rr(y) + off) * math.cos(t)) for t in np.linspace(-A(y) - .02, A(y) + .02, 19)] for y in (gy if off == -.012 else gy[::-1])], close_u=False))
    for b in g: m.add(b, 'glass_door', smooth=80)
    m.add(lathe([(rr(.10) - .012, .100), (.17, .092), (0, .090)], 40, (0, yb, 0)), 'firebox', smooth=60); fire(m, 0, yb + .092, 0, .42, .40, .40, r=.042, L=.34, seed=51, flames=(.28, .28, .24), n=3, round_=True)
    m.add(cyl((0, yb + HB - .01, 0), (0, -.004, 0), PIPE, n=36, bev=.001), BLK); m.add(pipe_wall(PIPE + .006, .006, yb + HB - .012, yb + HB + .030, 36, .0015), BLK); m.add(lathe([(.15, -.022), (.165, -.018), (.165, 0), (0, 0)], 44), BLK); m.add(pipe_wall(PIPE + .006, .006, -.060, -.018, 36, .0015), BLK); return m

# ---------------------------------------------------------------- hearth, flue, accessories
@model
def hearth_plate_90():
    m = Model('hearth_plate_90', 'fire', 'floor', 'hearth floor plate steel', proxy=24, note='0.90 x 0.90 m, 6 mm steel, rounded front corners.')
    p = [(-.45, -.45), (.45, -.45)] + [(.45 - .22 * (1 - math.cos(a)), .23 + .22 * math.sin(a)) for a in np.linspace(0, pi / 2, 14)] + [(-.45 + .22 * (1 - math.cos(a)), .23 + .22 * math.sin(a)) for a in np.linspace(pi / 2, 0, 14)]; m.add(prism(p, 0, .006, 'xz', .0015), BLK); return m
@model
def flue_1m():
    m = Model('flue_1m', 'fire', 'floor', 'flue pipe', proxy=48, note='Black flue pipe, 0.15 m across, exactly 1.000 m; stack or scale in y.'); r = PIPE
    m.add(lathe([(r, 0), (r + .0018, .0005), (r + .0018, .048), (r, .052), (r, 1.0)], 40), BLK, smooth=30); return m
@model
def flue_cowl():
    m = Model('flue_cowl', 'fire', 'floor', 'flue roof cowl outside', proxy=200, note='Stands on the roof surface: flashing, 0.62 m of pipe, rain cap.'); r = PIPE; G = 'lib_steel_galvanized'
    m.add(slab(lambda i: rrect(.46 - 2 * i, .46 - 2 * i, .02, 4, 1), 0, .003, .001, 1), G); m.add(lathe([(.185, .002), (.180, .010), (.120, .10), (r + .016, .155), (r + .012, .175), (r + .001, .176)], 40), G, smooth=40); m.add(pipe_wall(r + .013, .012, .160, .184, 40, .002), 'lib_rubber_black')
    m.add(pipe_wall(r, .004, .02, .62, 40, .001), BLK); m.add(pipe_wall(r + .004, .004, .30, .345, 40, .001), BLK); m.add(cyl((0, .55, 0), (0, .552, 0), r - .003, n=30, bev=0), 'soot')
    for i in range(4): a = pi / 4 + i * pi / 2; x, z = math.sin(a), math.cos(a); m.add(bar([(x * (r + .002), .55, z * (r + .002)), (x * (r + .002), .66, z * (r + .002)), (x * (r + .022), .70, z * (r + .022))], .022, .003, .0005, up=(x, 0, z)), BLK)
    m.add(lathe([(0, .690), (.05, .692), (.142, .694), (.150, .690), (.152, .694), (.146, .702), (.05, .752), (.012, .764), (0, .765)], 44), BLK, smooth=35); return m
def import_glb(path):
    """Import a glTF into engine axes; returns [(bmesh, material name)]."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); out = []; C = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    for o in [o for o in bpy.data.objects if o not in old]:
        if o.type == 'MESH': bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(C @ o.matrix_world); out.append((bm, o.data.materials[0], o.data.uv_layers[0].name))
        bpy.data.objects.remove(o)
    return out
@model
def log_basket():
    m = Model('log_basket', 'fire', 'floor', 'basket firewood logs decor', proxy=200)
    full = bmesh.new(); mat = None
    for bm, mt, uvn in import_glb(os.path.join(ROOT, 'assets-src/cache/model/wicker_basket_02/wicker_basket_02_1k.gltf'))[:1]:  # the second part is a lid
        t = bpy.data.meshes.new('t'); bm.to_mesh(t); bm.free(); t.uv_layers[uvn].name = 'UVMap'; full.from_mesh(t); mat = mat or mt
    co = np.array([v.co for v in full.verts]); lo, hi = co.min(0), co.max(0); c = (lo + hi) / 2; k = .42 / max(hi[0] - lo[0], hi[2] - lo[2]); bmesh.ops.translate(full, vec=(-c[0], -lo[1], -c[2]), verts=full.verts); bmesh.ops.scale(full, vec=(k, k, k), verts=full.verts); size = (hi - lo) * k
    mat.name = 'basket_wicker'; me = bpy.data.meshes.new('t'); full.to_mesh(me); full.free(); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = .42; bm = bmesh.new(); bm.from_mesh(bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))); bpy.data.objects.remove(ob); m.add(bm, 'basket_wicker', keep_uv=True, smooth=60)
    rg = random.Random(3); w, h, d = size  # logs stand in the basket, leaning on each other and the rim
    for i, (x, z, r, kind) in enumerate([(0, .01, .052, 'split'), (.085, .03, .050, 'round'), (-.08, .04, .054, 'half'), (.01, -.085, .050, 'round'), (.09, -.06, .056, 'split'), (-.085, -.055, .056, 'split'), (.01, .10, .052, 'half'), (.10, .095, .036, 'round'), (-.10, .105, .038, 'split')]):
        L = rg.uniform(.34, .42); b = Vector((x * .72, h * .16, z * .72)); t = Vector((x * 1.0 + rg.uniform(-.02, .02), 0, z * 1.0 + rg.uniform(-.02, .02))); t.y = b.y + math.sqrt(L * L - (t.x - b.x)**2 - (t.z - b.z)**2); log(m, b, t, r, kind, rg.random() * 360, seed=200 + i, seg=2)
    return m
@model
def log_rack_indoor():
    m = Model('log_rack_indoor', 'fire', 'floor', 'log rack firewood storage', proxy=300); W, H, D = .42, 1.30, .30; X, Z = W / 2, D / 2; t = .006
    for q in (-1, 1):
        for z in (-1, 1): m.add(bx(q * X - (.03 if q > 0 else 0), 0, z * Z - (t if z > 0 else 0), q * X + (0 if q > 0 else .03), H, z * Z + (0 if z > 0 else t), .001), BLK)
        for y in (.06, H - .03): m.add(bx(q * X - (t if q > 0 else 0), y, -Z + t, q * X + (0 if q > 0 else t), y + .03, Z - t, .001), BLK)
    for z in (-Z, Z - t): m.add(bx(-X + .03, H - .03, z, X - .03, H, z + t, .001), BLK)
    m.add(bx(-X + t, .060, -Z + t, X - t, .066, Z - t, .001), BLK); m.add(bx(-X + t, H - .006, -Z + t, X - t, H, Z - t, .001), BLK); print('logs', pack_logs(m, -X + t + .002, X - t - .002, .068, 1.12, 0, .30, 17, rr=(.036, .058))); return m
@model
def fire_tools():
    m = Model('fire_tools', 'fire', 'floor', 'fireplace tools poker decor', proxy=120); H = .64; m.add(lathe([(.105, 0), (.110, .003), (.110, .012), (.106, .016), (.014, .018), (0, .018)], 40), BLK, smooth=35); m.add(cyl((0, .016, 0), (0, H, 0), .0075, n=16), BLK); m.add(tube([(0, H - .004, .0), (0, H + .02, 0)], .0115, n=16, prof=lambda t: .012 - .004 * abs(t - .5)), OAK_)
    for q in (-1, 1): m.add(bar([(0, H - .085, 0), (q * .080, H - .085, 0), (q * .080, H - .072, 0)], .012, .005, .0008, up=(0, 1, .001)), BLK)
    m.add(tube([(0, H - .085, 0), (0, H - .085, .07), (0, H - .072, .07)], .004, n=8, fil=.006, seg=3), BLK)
    def handle(x, z): m.add(tube([(x, H - .060, z), (x, H + .055, z)], .0095, n=14, prof=lambda t: .0082 + .0022 * math.sin(pi * t)), OAK_); m.add(tube([(x, H - .10, z), (x, H - .055, z)], .0045, n=10), BLK); m.add(tube([(x + .010 * math.cos(a), H - .082 + .010 * math.sin(a) + .004, z) for a in np.linspace(0, 2 * pi, 12, endpoint=False)], .0022, n=6, closed=True), BLK)
    x = -.080; handle(x, .004); m.add(tube([(x, H - .10, .004), (x, .085, .004), (x, .060, .004)], .0045, n=10), BLK); m.add(tube([(x, .10, .004), (x + .004, .088, .012), (x + .004, .092, .030), (x + .004, .108, .036)], .004, n=8), BLK)
    x = .080; handle(x, .004); m.add(tube([(x, H - .10, .004), (x, .20, .004)], .0045, n=10), BLK); P = np.array([[(x + u * (.040 + .014 * min(1, v * 2)), .205 - .135 * v, .004 + .018 * (abs(u) * 2)**2.5 + .010 * v) for v in np.linspace(0, 1, 7)] for u in np.linspace(-1, 1, 9)]); m.add(cloth(P, .0024), BLK, smooth=60)
    z = .070; handle(0, z); m.add(tube([(0, H - .10, z), (0, .19, z)], .0045, n=10), BLK); m.add(cyl((0, .165, z), (0, .195, z), .020, .012, n=18), BLK); m.add(roughen(lathe([(.017, .165), (.025, .10), (.030, .055), (.022, .050), (0, .050)], 26, (0, 0, z)), .004, 90), 'bristle', smooth=20); return m
OAK_ = 'lib_oak_light'; MATS['bristle'] = ((.035, .028, .02), .95, 0)
