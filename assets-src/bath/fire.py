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
