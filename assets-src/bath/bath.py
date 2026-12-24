# Bathroom models. Fixture metal is always lib_steel_black, sanitary ware lib_ceramic_white, tiles lib_tile_large@b, cabinet paint @a, towels lib_towel@c.
from kit import *
REG = {}
def model(f): REG[f.__name__] = f; return f
CER, OAK, BLK, TILE, TOW = 'lib_ceramic_white', 'lib_oak_light', 'lib_steel_black', 'lib_tile_large@b', 'lib_towel@c'

# ---------------------------------------------------------------- small shared parts
def mixer(m, x, y, z, h=.15, reach=.125, mat=BLK, spout_y=None):
    """Deck-mounted single-lever basin mixer; spout towards +Z."""
    sy = y + (spout_y or h * .72); m.add(cyl((x, y, z), (x, y + .004, z), .0265, n=28), mat); m.add(cyl((x, y + .004, z), (x, y + h, z), .0205, n=28, bev=.0015), mat)
    m.add(tube([(x, sy, z), (x, sy + .004, z + reach - .012), (x, sy - .022, z + reach)], .0115, n=14, fil=.013, seg=4), mat); m.add(cyl((x, sy - .0225, z + reach), (x, sy - .025, z + reach), .0095, n=14, bev=0), 'lib_chrome' if mat != 'lib_chrome' else mat)
    m.add(cyl((x, y + h + .0015, z), (x, y + h + .028, z), .0205, n=28, bev=.002), mat); m.add(tube([(x, y + h + .017, z), (x, y + h + .026, z + .068)], .0042, n=10), mat)
def bottle(m, x, y, z, r=.031, h=.125, glass='glass_amber', label=True, pump=True, rot=20):
    p = [(r * .92, 0), (r, .003), (r, h * .72), (r * .97, h * .79), (r * .8, h * .87), (r * .5, h * .925), (r * .42, h * .95), (r * .42, h)]
    m.add(lathe(p, 24, (x, y, z)), glass, smooth=50)
    if label: m.add(loft([[(x + (r + .0006) * math.sin(a), y + h * t, z + (r + .0006) * math.cos(a)) for a in np.linspace(rad(rot - 75), rad(rot + 75), 13)] for t in (.16, .62)], close_u=False), 'label')
    c = r * .47; m.add(cyl((x, y + h - .002, z), (x, y + h + .016, z), c, n=18), BLK)
    if pump:
        a = rad(rot); s, k = math.sin(a), math.cos(a); m.add(cyl((x, y + h + .016, z), (x, y + h + .036, z), .004, n=10, bev=0), BLK); m.add(cyl((x, y + h + .034, z), (x, y + h + .046, z), .0105, n=16), BLK)
        m.add(tube([(x, y + h + .041, z), (x + s * .036, y + h + .041, z + k * .036), (x + s * .042, y + h + .032, z + k * .042)], .0038, n=8, fil=.006, seg=3), BLK)
def tumbler(m, x, y, z, brushes=2, mat=CER):
    r = .034; m.add(lathe([(0, .0), (r * .86, 0), (r * .92, .003), (r, .098), (r - .0012, .1), (r - .003, .098), (r * .82, .006), (0, .006)], 24, (x, y, z)), mat, smooth=50)
    for i, (a, t) in enumerate([(35, 13), (200, 15), (120, 12)][:brushes]):
        d = Vector((math.sin(rad(a)) * math.sin(rad(t)), math.cos(rad(t)), math.cos(rad(a)) * math.sin(rad(t)))); p = Vector((x, y + .008, z)) - Vector((d.x, 0, d.z)) * .09; e = p + d * .185
        m.add(tube([p, p + d * .1, p + d * .15, e], .0038, n=8, prof=lambda t: .0042 if t < .5 else .0034), OAK); s = Vector((-d.x, .28, -d.z)).normalized() if i else Vector((d.x, .28, d.z)).normalized(); s = (s - d * s.dot(d)).normalized()
        for q in range(4): c = e - d * (.004 + q * .0062); m.add(cyl(c, c + s * .013, .0032, n=7, bev=0), CER)
def drain(m, x, y, z, r=.031, mat=BLK): m.add(lathe([(r, 0), (r, .0016), (r - .002, .003), (r * .3, .0042), (0, .0044)], 28, (x, y, z)), mat)
def basin_top(m, w, d, y, th, bw, bd, br, depth, zc=0, z0=0, mat=CER, xs=(0,), dz=None):
    """Moulded ceramic top with integral bowls. Back edge at z0. One bowl per x in xs (each gets its own slab part)."""
    n = len(xs); W = w / n; k, mm = 7, 5; dz = (d / 2 + z0) if dz is None else dz
    for i, x in enumerate(xs):
        cx = -w / 2 + W * (i + .5); e = .0035
        def R(ww, dd, r, yy, ox=cx, oz=z0 + d / 2): return at_y(rrect(ww, dd, r, k, mm), yy, ox, oz)
        rs = [R(W, d, .006, y - th), R(W, d, .006, y - e), R(W - .5 * e, d - .5 * e, .006, y - .3 * e), R(W - 2 * e, d - 2 * e, .006, y), R(bw + .016, bd + .016, br + .008, y, x, dz)]
        for t, g in ((.006, -.0008), (.002, -.004), (0, -.010)): rs.append(R(bw + t * 2, bd + t * 2, br + t, y + g, x, dz))
        for t in (.25, .5, .7, .84, .93, .98, 1): s = .018 * t + .075 * max(0, (t - .45) / .55)**2.4; rs.append(R(bw - 2 * s, bd - 2 * s, max(br - s * .2, .03), y - .010 - (depth - .010) * t, x, dz))
        rs.append(R(.05, .05, .024, y - depth - .003, x, dz)); g = .008; rs = [R(.05, .05, .024, y - depth - g - .003, x, dz), R(bw - .16, bd - .10, br, y - depth - g, x, dz), R(bw - .03, bd - .03, br, y - depth * .6 - g, x, dz), R(bw + g, bd + g, br, y - th, x, dz)] + rs
        m.add(loft(rs, cap0='ngon', cap1='ngon'), mat, smooth=60)
        drain(m, x, y - depth - .003, dz)
def drawer_front(m, x0, y0, z, w, h, mat, th=.019, handle=None, grain='x'):
    m.add(box(w, h, th, (x0 + w / 2, y0, z + th / 2), .0012), mat, grain=grain)
    if handle: bar_pull(m, x0 + w / 2, y0 + h - .045, z + th, handle)
def bar_pull(m, x, y, z, L, mat=BLK):
    m.add(cyl((x - L / 2, y, z + .028), (x + L / 2, y, z + .028), .0048, n=12), mat)
    for s in (-1, 1): m.add(cyl((x + s * (L / 2 - .018), y, z - .001), (x + s * (L / 2 - .018), y, z + .028), .0038, n=10, bev=0), mat)

# ---------------------------------------------------------------- toilets
def pan(m, z0, L, keys_out, rim=.41, hw=.18, inner_back=.095, seat=True, eb=9, hb=.052):
    """Pan as one lofted skin: outside, rolled rim, bowl. z0 = back plane, L = length. keys_out: (y, half width, front reach 0..1 of L, front squareness, back offset)."""
    zc = z0 + L * .52; F, B = L * .48, L * .52; n = 60  # rim centre; lower sections have their own centre so the front can sweep back to the wall
    ks = [(y, h, (L * f - bo) / 2, z0 + bo + (L * f - bo) / 2, ef) for y, h, f, ef, bo in keys_out]; ks[-1] = (ks[-1][0], hw, F, zc, ks[-1][4]); s = np.concatenate([[0], np.cumsum([math.dist(a[:3], b[:3]) for a, b in zip(ks, ks[1:])])])
    out = pchip(s, ks, np.linspace(0, s[-1], 15)); R = [(q[0], q[1], q[2], q[2] if i < 14 else B, q[4], eb, q[3]) for i, q in enumerate(out)]; e = .011
    R += [(rim - e * (1 - math.sin(a)), hw - e * (1 - math.cos(a)), F - e * (1 - math.cos(a)), B - e * (1 - math.cos(a)) * (0 if keys_out[-1][4] == 0 else 1), 2.25, eb, zc) for a in (rad(30), rad(60), rad(90))]
    ib = B - inner_back; bowl = [(rim, .137, F - .043, ib, 2.15, 3), (rim - .004, .130, F - .05, ib - .007, 2.15, 3), (rim - .015, .1275, F - .0525, ib - .0095, 2.15, 2.9), (rim - .05, .125, F - .058, ib - .012, 2.1, 2.7), (rim - .11, .110, F - .085, ib - .022, 2.1, 2.5), (rim - .165, .083, F - .13, ib - .035, 2, 2.3), (rim - .205, .062, F - .165, ib - .05, 2, 2.1), (rim - .25, .048, F - .185, ib - .064, 2, 2), (rim - .28, .03, F - .205, ib - .085, 2, 2)]; bowl = [(*q, zc) for q in bowl]
    m.add(loft([at_y(dshape(n, h, f, b, ef, e2), y, 0, zz) for y, h, f, b, ef, e2, zz in R + bowl], cap0='ngon', cap1='ngon'), CER, smooth=70)
    m.add(loft([at_y(dshape(28, .069, F - .155, ib - .044, 2, 2.2), rim - .19, 0, zc), at_y(dshape(28, .001, .001, .001, 2, 2), rim - .19, 0, zc)][::1], cap1='ngon'), 'water_bowl')
    if not seat: return
    o = .003  # the hinge sits hb in front of the back plane
    def so(i, g=0): return dshape(n, hw + o - i, F + o - i, B - hb - i, 2.25, 7) + [0, zc]
    def si(i): return dshape(n, .118 + i, F - .066 + i, ib - .03 + i, 2.15, 2.8) + [0, zc]
    y0, y1, b = rim + .004, rim + .019, .005
    rs = [at_y(so(b * .5), y0), at_y(so(0), y0 + b * .5), at_y(so(0), y1 - b), at_y(so(b * .3), y1 - b * .3), at_y(so(b), y1), at_y(si(b), y1), at_y(si(b * .3), y1 - b * .3), at_y(si(0), y1 - b), at_y(si(0), y0 + b * .4), at_y(si(b * .4), y0)]
    m.add(loft(rs, close_v=True), 'lib_plastic_white', smooth=60)
    y2, y3 = y1 + .003, y1 + .016; m.pivot['hinge_lid'] = (0, y1 + .004, zc - B + hb - .006)
    m.add(slab(lambda i: so(i - .0015), y2, y3, .0055, 3, dome=.004, rings=3), 'lib_plastic_white', node='hinge_lid', smooth=60)
    for s in (-1, 1): m.add(cyl((s * .058, rim + .012, z0 + hb - .008), (s * .092, rim + .012, z0 + hb - .008), .0085, n=16), 'lib_chrome')
def flush_plate(m, x, y, z, mat=BLK):
    m.add(plate(.245, .164, .012, .009, .0025, k=5, at=(x, y, z)), mat)
    for w, cx in ((.112, -.050), (.066, .046)): m.add(plate(w, .098, .01, .0034, .0012, k=5, at=(x + cx, y, z + .009), seg=1), mat)
    m.add(plate(.196, .112, .012, .0006, .0002, k=4, at=(x - .010, y, z + .009), seg=1), 'soot')
@model
def toilet_wall():
    m = Model('toilet_wall', 'bathroom', 'wall', 'bathroom toilet wall-hung', {'b': '#e4e1da'}, top=1.12, note='Boxed cistern 0.60 wide, 0.16 deep; the pan hangs in front of it. hinge_lid turns about X (negative = opens).')
    m.add(bx(-.30, 0, 0, .30, 1.10, .16, .002), TILE); m.add(bx(-.306, 1.10, 0, .306, 1.12, .17, .0025, 2), 'lib_quartz_white'); m.add(bx(-.30, 0, .16, .30, .012, .1615, 0), BLK)
    m.add(ring_frame(.30, .30, .1, .02, .02, .008, .002, .0005, k=6, at=(0, .27, .1595)), 'lib_rubber_black')
    pan(m, .1615, .50, [(.095, .085, .30, 2.6, 0), (.100, .108, .40, 2.6, 0), (.125, .131, .55, 2.5, 0), (.18, .150, .73, 2.4, 0), (.26, .166, .885, 2.3, 0), (.34, .176, .97, 2.25, 0), (.399, .18, 1.0, 2.25, 0)])
    flush_plate(m, 0, .98, .16); return m
@model
def vanity_90():
    m = Model('vanity_90', 'bathroom', 'wall', 'bathroom vanity basin floating', top=.86, proxy=300)
    cabinet(m, .90, .45, .36, .842, OAK, 2); basin_top(m, .905, .465, .86, .016, .52, .285, .055, .105, dz=.25); mixer(m, 0, .86, .062, reach=.13); bottle(m, .345, .86, .12, rot=-15); tumbler(m, -.35, .86, .11); return m
def cabinet(m, w, d, y0, y1, mat, nd=2, side=None, front=None, reed=False):
    """Floating carcass with stacked drawers and black shadow-line grips above each."""
    s = side or mat; th = .018; g = .003; hw = w / 2
    for q in (-1, 1): m.add(bx(q * hw - (th if q > 0 else 0), y0, 0, q * hw + (0 if q > 0 else th), y1, d - .001, .001), s, grain='z')
    m.add(bx(-hw + th, y0, 0, hw - th, y0 + th, d - .021, .001), s, grain='x'); m.add(bx(-hw + th, y0 + th, d - .054, hw - th, y1 - .03, d - .050, 0), 'lib_plastic_black'); m.add(bx(-hw + th, y0 + th, .01, hw - th, y1 - .12, .018, 0), 'lib_plastic_black')
    grip = .022; H = (y1 - y0 - nd * grip) / nd
    for i in range(nd):
        yb = y0 + i * (H + grip); fw = w - 2 * th - 2 * g if not front else w - 2 * th - 2 * g
        if reed: reeded(m, -fw / 2, yb + (g if i else 0), d - .020, fw, H - (g if i else 0), front or mat)
        else: drawer_front(m, -fw / 2, yb + (g if i else 0), d - .020, fw, H - (g if i else 0), front or mat)
        m.add(prism([(d - .05, yb + H + grip), (d - .05, yb + H - .02), (d - .046, yb + H - .02), (d - .046, yb + H + grip - .004), (d - .004, yb + H + grip - .004), (d - .004, yb + H + grip)], -hw + th, hw - th, 'zy'), BLK)
def reeded(m, x, y, z, w, h, mat, pitch=.0125):
    """Fluted drawer front: half-round reeds standing on a panel."""
    n = max(4, round(w / pitch)); p = w / n; prof = [(x + p * i + p / 2 - math.cos(pi * k / 4) * p * .47, z + .010 + math.sin(pi * k / 4) * p * .55) for i in range(n) for k in range(5)]
    poly = [(x, z)] + [(x, z + .01)] + prof + [(x + w, z + .01), (x + w, z)]; bm = bmesh.new(); A = [bm.verts.new((a, y, b)) for a, b in poly]; B = [bm.verts.new((a, y + h, b)) for a, b in poly]; N = len(poly)
    for i in range(N): j = (i + 1) % N; bm.faces.new((A[j], A[i], B[i], B[j]))
    for V, fl in ((A, 0), (B, 1)):
        for i in range(n):
            q = V[2 + i * 5:7 + i * 5]; bm.faces.new(q if fl else q[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m.add(bm, mat, grain='y', smooth=50)

@model
def toilet_floor():
    m = Model('toilet_floor', 'bathroom', 'wall', 'bathroom toilet close-coupled', note='Pan and cistern stand against the wall. hinge_lid turns about X (negative = opens).')
    pan(m, 0, .62, [(0, .120, .735, 2.5, 0), (.004, .1235, .742, 2.5, 0), (.05, .125, .748, 2.5, 0), (.14, .130, .765, 2.45, 0), (.23, .143, .82, 2.35, 0), (.31, .163, .92, 2.3, 0), (.36, .1745, .98, 2.25, 0), (.399, .18, 1.0, 2.25, 0)], rim=.40, inner_back=.235, hb=.185)
    R = lambda i, y, dw=0: at_y(rrect(.372 - 2 * i + dw, .165 - 2 * i + dw * .5, .034, 6, 1), y, 0, .0845)
    m.add(loft([R(.022, .398), R(.012, .402), R(.006, .42), R(.002, .50), R(0, .60), R(0, .762)], cap0='ngon', cap1='ngon'), CER, smooth=60); m.add(loft([R(.001, .765, .006), R(-.0015, .768, .006), R(-.002, .775, .006), R(-.0015, .787, .006), R(.002, .793, .006), R(.009, .796, .006)], cap0='ngon', cap1='ngon'), CER, smooth=60)
    m.add(lathe([(.031, 0), (.031, .003), (.029, .0045), (0, .0045)], 28, (0, .7955, .0845)), 'lib_chrome')
    for q in (-1, 1): m.add(prism([(q * .0012 + q * .0265 * math.cos(a), .0845 + .0265 * math.sin(a)) for a in np.linspace(-pi / 2 + .05, pi / 2 - .05, 13)], .800, .8018, 'xz', .0006), 'lib_chrome')
    return m
@model
def vanity_60():
    m = Model('vanity_60', 'bathroom', 'wall', 'bathroom vanity basin floating compact', {'a': '#5f6f66'}, top=.86, proxy=300); P = 'lib_paint_satin@a'
    cabinet(m, .60, .42, .38, .842, P, 2); basin_top(m, .605, .435, .86, .016, .43, .265, .05, .10, dz=.24); mixer(m, 0, .86, .055, reach=.12); bottle(m, .235, .86, .065, r=.028, h=.115, rot=-20); tumbler(m, -.235, .86, .065); return m
def vessel(m, x, y, z, r=.19, h=.115, mat=CER):
    p = [(r * .52, 0), (r * .55, .002), (r * .72, h * .16), (r * .885, h * .45), (r * .965, h * .75), (r, h - .004), (r - .001, h - .001), (r - .004, h), (r - .007, h - .001), (r - .0085, h - .005), (r * .92, h * .74), (r * .82, h * .42), (r * .62, h * .19), (r * .3, h * .12), (0, h * .115)]
    m.add(lathe(p, 48, (x, y, z)), mat, smooth=60); drain(m, x, y + h * .117, z, .024)
@model
def vanity_120():
    m = Model('vanity_120', 'bathroom', 'wall', 'bathroom vanity double basin floating', top=.76, proxy=350)
    cabinet(m, 1.20, .46, .34, .738, OAK, 1, reed=True); m.add(bx(-.603, .74, 0, .603, .76, .475, .002, 2), 'lib_quartz_white')
    for q in (-1, 1): vessel(m, q * .315, .76, .268); mixer(m, q * .315, .76, .042, h=.235, reach=.155, spout_y=.195)
    bottle(m, -.03, .76, .12, rot=10); bottle(m, .042, .76, .10, r=.026, h=.10, rot=-25); tumbler(m, 0, .76, .21, 3); return m
@model
def basin_corner_40():
    m = Model('basin_corner_40', 'bathroom', 'wall', 'bathroom basin compact cloakroom', {'c': '#d8cfc0'}, top=.85, proxy=200, note='0.40 x 0.25 m hand basin for the smallest rooms; tap on the right.')
    W, D, y = .40, .25, .85; k, mm = 7, 4; R = lambda w, d, r, yy, x=0, z=D / 2: at_y(rrect(w, d, r, k, mm), yy, x, z); bz = D / 2 + .012; bxx = -.055
    rs = [R(.10, .09, .04, y - .13, -.03, .10), R(.22, .15, .05, y - .125, -.025, .10), R(.36, .225, .03, y - .095, 0, D / 2 - .0125), R(W - .006, D - .003, .02, y - .055, 0, D / 2 - .0015), R(W, D, .018, y - .012), R(W, D, .018, y - .004), R(W - .003, D - .003, .017, y - .001), R(W - .009, D - .009, .014, y), R(.262, .194, .068, y, bxx, bz), R(.254, .186, .064, y - .001, bxx, bz), R(.248, .18, .061, y - .005, bxx, bz)]
    rs += [R(.244, .176, .06, y - .02, bxx, bz), R(.236, .168, .058, y - .05, bxx, bz), R(.21, .145, .055, y - .078, bxx, bz), R(.15, .10, .045, y - .092, bxx, bz), R(.05, .05, .024, y - .097, bxx, bz)]
    m.add(loft(rs, cap0='ngon', cap1='ngon'), CER, smooth=60); drain(m, bxx, y - .097, bz, .024); mixer(m, .135, y, .10, h=.105, reach=.085, spout_y=.08)
    x, z = -.03, .10; m.add(cyl((x, y - .30, z), (x, y - .128, z), .016, n=20), BLK); m.add(cyl((x, y - .335, z), (x, y - .225, z), .032, n=24, bev=.003), BLK); m.add(tube([(x, y - .25, z), (x, y - .25, .004)], .016, n=16), BLK); m.add(cyl((x, y - .25, .0), (x, y - .25, .007), .032, n=24), BLK)
    m.add(tube([(.10, y - .055, D - .002), (.10, y - .055, D + .03), (-.14, y - .055, D + .03), (-.14, y - .055, D - .002)], .0055, n=10, fil=.01), BLK); hang_towel(m, -.02, y - .055, D + .03, .20, .26, .19, .0055, TOW, seed=5); return m

# ---------------------------------------------------------------- textiles
def hang_towel(m, x, y, z, w, lf, lb, rb, mat=TOW, seed=1, th=.0065, wave=.006, nu=11, sheets=2, M=None):
    """Folded towel over a horizontal bar (centre x,y,z, radius rb): front fall lf, back fall lb, two layers so the edges read as folded cloth."""
    for k in range(sheets):
        r = rb + th * (.5 + (sheets - 1 - k)) + .0005; ww = w - .006 * k; path = [(r, -t) for t in np.linspace(lf - .007 * k, 0, 12)[:-1]] + [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, pi, 7)] + [(-r, -t) for t in np.linspace(0, lb - .005 * k, 9)[1:]]; nv = len(path); P = np.zeros((nu, nv, 3)); tf = np.ones((nu, nv))
        for j, (dz, dy) in enumerate(path):
            t = max(0, -dy) / max(lf, lb); s = 1 if dz >= 0 else -.35
            for i in range(nu):
                u = i / (nu - 1) - .5; f = wave * t * (math.sin(u * 7.5 + seed * 1.7) + .6 * math.sin(u * 15 + seed + t * 2)) + .0035 * n3((u * 3, dy * 6, seed), 1); P[i, j] = (x + u * ww * (1 - .035 * t + .02 * math.sin(t * 3 + seed)), y + dy - .004 * t * math.sin(u * 5 + seed), z + dz + (max(-r * .4, f * abs(s)) if s < 0 else f + .010 * t))
            if .035 < lf + dy < .062 and dz > 0: tf[:, j] = .55  # woven band near the hem
        m.add(cloth(P[::-1], th, tf=tf[::-1]), mat, keep_uv=True, smooth=80, M=M)
def folded_towel(m, x, y, z, w, d, h, mat=TOW, seed=1, yaw=0):
    """Folded towel lying flat, rounded fold to the front (+Z), nested layers at the back and sides."""
    n = 2; t = h / 4.3
    for k in range(n):
        r = h / 2 - t * (k + .5); zf = d / 2 - h / 2; b = -d / 2 + .004 * k; path = [(b, -r)] + [(q, -r) for q in np.linspace(b, zf, 7)[1:]] + [(zf + r * 1.0 * math.sin(a), -r * math.cos(a)) for a in np.linspace(0, pi, 8)[1:-1]] + [(q, r) for q in np.linspace(zf, b + .006, 8)]; nu = 9; P = np.zeros((nu, len(path), 3))
        for i in range(nu):
            u = i / (nu - 1) - .5; e = 1 - (2 * abs(u))**6
            for j, (zz, yy) in enumerate(path): P[i, j] = (u * (w - .006 * k), h / 2 + yy * (.90 + .10 * e) + .0022 * n3((u * 4, zz * 9, seed + k), 1) * (1 if yy > 0 else .3), zz + .004 * n3((u * 3, yy * 30, seed), 1))
        m.add(cloth(P, t * .98), mat, keep_uv=True, smooth=80, M=T(x, y, z) @ RY(yaw))
def rolled_towel(m, p0, p1, r, mat=TOW, seed=1):
    p0, p1 = Vector(p0), Vector(p1); o, u, ax, w = frame_to(p0, p1 - p0); L = (p1 - p0).length; th = .0105; turns = (r - .008) / th; n = int(turns * 11); P = np.zeros((7, n, 3))
    for j in range(n):
        a = j / (n - 1) * turns * 2 * pi; q = .007 + th * a / (2 * pi)
        for i in range(7): t = i / 6; P[i, j] = o + ax * (L * t + .003 * math.sin(a * .7 + seed)) + (u * math.cos(a) + w * math.sin(a)) * q
    m.add(cloth(P, th * .93), mat, keep_uv=True, smooth=80)
@model
def towel_stack():
    m = Model('towel_stack', 'bathroom', 'counter', 'bathroom towel decor', {'c': '#d8cfc0'}, proxy=120); y = 0
    for i, (w, d, h, a) in enumerate([(.34, .27, .062, 1.5), (.335, .265, .058, -2), (.33, .26, .054, 2.5)]): folded_towel(m, .002 * i, y, .002 * i, w, d, h, seed=i + 2, yaw=a); y += h * .955
    rolled_towel(m, (-.075, y + .040, .02), (.075, y + .040, .035), .040, seed=2); return m
@model
def towel_rail():
    m = Model('towel_rail', 'bathroom', 'wall', 'bathroom towel radiator heated', {'c': '#d8cfc0'}, proxy=350); w, h, z = .50, 1.15, .085
    for q in (-1, 1): m.add(cyl((q * (w / 2 - .015), 0, z), (q * (w / 2 - .015), h, z), .015, n=20, bev=.003), BLK)
    ys = [.05 + .048 * i for i in range(5)] + [.40 + .048 * i for i in range(5)] + [.75 + .048 * i for i in range(4)] + [1.02 + .045 * i for i in range(3)]
    for y in ys: m.add(tube([(-w / 2 + .012, y, z + .004), (-w / 4, y, z + .017), (0, y, z + .021), (w / 4, y, z + .017), (w / 2 - .012, y, z + .004)], .0085, n=10), BLK)
    for q in (-1, 1):
        for y in (.33, .98): m.add(cyl((q * (w / 2 - .015), y, 0), (q * (w / 2 - .015), y, z - .01), .009, n=14), BLK); m.add(cyl((q * (w / 2 - .015), y, 0), (q * (w / 2 - .015), y, .006), .02, n=20), BLK)
        m.add(cyl((q * (w / 2 - .015), -.045, z), (q * (w / 2 - .015), .002, z), .012, n=14), BLK); m.add(cyl((q * (w / 2 - .015), -.03, 0), (q * (w / 2 - .015), -.03, z + (.034 if q > 0 else .01)), .008 if q < 0 else .0095, n=14), BLK)
    hang_towel(m, -.015, ys[16], z + .02, .36, .43, .33, .0085, seed=2, nu=13); hang_towel(m, .03, ys[9], z + .02, .30, .33, .27, .0085, seed=6); m_shift(m, .045); return m
def m_shift(m, dy):
    """Lift everything so the lowest point sits at y=0."""
    for parts in m.nodes.values():
        for me, _ in parts: me.transform(T(0, dy, 0))
    for l in m.lights: l['p'][1] += dy
@model
def bath_mat():
    m = Model('bath_mat', 'bathroom', 'floor', 'bathroom rug mat', {'c': '#d8cfc0'}, proxy=60); nu, nv = 41, 27; W, D = .80, .50; P = np.zeros((nu, nv, 3)); tf = np.ones((nu, nv)); xs = np.concatenate([[0, .012, .03, .034], np.linspace(.04, W - .04, nu - 8), [W - .034, W - .03, W - .012, W]]); zs = np.concatenate([[0, .012, .03, .034], np.linspace(.04, D - .04, nv - 8), [D - .034, D - .03, D - .012, D]])
    for i, x in enumerate(xs):
        for j, z in enumerate(zs):
            e = min(x, W - x, z, D - z); tf[i, j] = .5 if e < .008 else .95 if e < .031 else .62 if e < .0345 else 1.0 + .13 * n3((x, 0, z), 22); P[i, j] = (x - W / 2 + .004 * n3((z * 4, 1, 0)), .0085 + .0016 * (n3((x, 0, z), 5) + .3), D / 2 - z + .004 * n3((x * 3, 5, 0)))
    m.add(cloth(P, .0145, tf=tf), TOW, keep_uv=True, smooth=80); return m

# ---------------------------------------------------------------- showers
def fittings(m, M, top=2.12, head=.125, reach=.36):
    """Exposed thermostatic shower column on a wall at z=0 (head, riser, hand shower with hose, mixer). M places it; y is from the floor."""
    A = lambda bm, mat=BLK, **k: m.add(bm, mat, M=M, **k); y = 1.06; z = .062
    for q in (-1, 1): A(cyl((q * .075, y, 0), (q * .075, y, .012), .03, n=28, bev=.002)); A(cyl((q * .075, y, .01), (q * .075, y, z), .0125, n=16, bev=0))
    A(cyl((-.095, y, z), (.095, y, z), .0225, n=28, bev=.002))
    for q in (-1, 1): A(cyl((q * .0975, y, z), (q * .148, y, z), .0235, .0225, n=28, bev=.0025)); A(cyl((q * .13, y + .02, z), (q * .13, y + .034, z), .004, n=10))
    A(tube([(0, y + .02, z), (0, top, z), (0, top, z + reach), (0, top - .055, z + reach)], .0105, n=14, fil=.055, seg=7)); A(cyl((0, top - .20, 0), (0, top - .20, z), .008, n=12)); A(cyl((0, top - .20, 0), (0, top - .20, .006), .02, n=20)); A(cyl((0, top - .207, z), (0, top - .193, z), .016, n=18))
    hy = top - .062; A(cyl((0, hy, z + reach), (0, hy + .018, z + reach), .017, n=18, bev=.003)); A(lathe([(0, hy - .009), (head - .003, hy - .009), (head, hy - .006), (head, hy - .003), (head - .003, hy), (.03, hy + .003), (0, hy + .004)], 48, (0, 0, z + reach)))
    nz = bmesh.new()  # silicone nozzles
    for ring, c in ((.03, 6), (.06, 12), (.09, 18), (.112, 24)):
        for i in range(c):
            a = 2 * pi * i / c; p = Vector((ring * math.cos(a) * head / .125, hy - .009, z + reach + ring * math.sin(a) * head / .125)); v = [nz.verts.new(p + Vector((math.cos(t) * .0026, 0, math.sin(t) * .0026))) for t in (0, pi / 2, pi, -pi / 2)]; e = nz.verts.new(p - Vector((0, .0025, 0)))
            for k in range(4): nz.faces.new((v[k], v[(k + 1) % 4], e))
    nz.normal_update(); bmesh.ops.reverse_faces(nz, faces=[f for f in nz.faces if f.normal.y > 0]); A(nz, 'lib_plastic_white')
    sy = 1.62; A(cyl((-.018, sy, z), (.018, sy, z), .0165, n=20, bev=.002)); A(cyl((0, sy, z + .006), (0, sy + .012, z + .045), .0135, n=18, bev=.002))  # slider and hand shower
    h0, h1 = Vector((0, sy - .10, z + .028)), Vector((0, sy + .095, z + .062)); A(tube([h0, h0.lerp(h1, .5), h1], .0095, n=12, prof=lambda t: .0085 + .004 * t)); d = Vector((0, -.42, .9)).normalized(); c = h1 + Vector((0, .012, .0)); A(lathe([(0, -.014), (.03, -.013), (.05, -.004), (.052, .002), (.05, .006), (0, .007)], 32, c, d))
    hose = [h0 + Vector((0, .002, 0)), h0 - Vector((0, .05, .008)), Vector((.03, 1.25, z + .035)), Vector((.085, .85, z + .03)), Vector((.075, .62, z + .02)), Vector((.02, .55, z + .012)), Vector((-.03, .64, z + .006)), Vector((-.03, .85, z)), Vector((-.02, y - .05, z)), Vector((-.02, y - .02, z))]
    s = np.linspace(0, len(hose) - 1, 40); hp = pchip(range(len(hose)), [list(p) for p in hose], s); A(tube([Vector(p) for p in hp], .0068, n=8), 'lib_chrome')
def wall_shelf(m, M, w=.30, h=.30, d=.095, y=1.10):
    """Black steel box shelf standing in for a niche (nothing may go behind the wall plane), with bottles."""
    t = .004; A = lambda bm, mat, **k: m.add(bm, mat, M=M, **k)
    A(ring_frame(w, h, .004, w - 2 * t, h - 2 * t, .002, d, .0008, k=2, at=(0, y + h / 2, 0)), BLK); A(bx(-w / 2 + t, y + t, 0, w / 2 - t, y + h - t, .003, 0), BLK)
    n0 = {k: len(v) for k, v in m.nodes.items()}; bottle(m, -.085, y + t, d * .52, r=.032, h=.155, rot=5); bottle(m, -.008, y + t, d * .5, r=.032, h=.155, rot=-12); bottle(m, .075, y + t, d * .5, r=.027, h=.105, glass=CER, label=False, pump=False)
    for node, parts in m.nodes.items():
        for me, _ in parts[n0.get(node, 0):]: me.transform(M)
def tray(m, w, d, h=.035, mat=CER):
    cx, cz = 0, d / 2; R = lambda ww, dd, r, y, x=0, z=0: at_y(rrect(ww, dd, r, 5, 6), y, cx + x, cz + z); e = .004; b = .032; dx, dz = 0, -d / 2 + .13
    rs = [R(w, d, .006, 0), R(w, d, .006, h - e), R(w - e * .6, d - e * .6, .006, h - e * .3), R(w - 2 * e, d - 2 * e, .006, h), R(w - 2 * b, d - 2 * b, .012, h), R(w - 2 * b - .008, d - 2 * b - .008, .010, h - .0015), R(w - 2 * b - .018, d - 2 * b - .018, .010, h - .010)]
    q = lambda t: R((w - 2 * b - .02) * (1 - t) + .12 * t, (d - 2 * b - .02) * (1 - t) + .12 * t, .010 * (1 - t) + .058 * t, h - .010 - .010 * t, dx * t, dz * t); rs += [q(.5), q(1)]; m.add(loft(rs, cap0='ngon', cap1='ngon'), mat, smooth=50); m.add(lathe([(.058, 0), (.058, .003), (.056, .005), (0, .006)], 36, (dx, h - .0205, cz + dz)), BLK)
def glass_panel(m, w, y0, y1, M, stile=.022, top=.026, bot=.026, th=.018, bars=0, node='body', glass='glass_clear'):
    """Framed glass, in the xy plane centred on z=0; M places it."""
    A = lambda bm, mat: m.add(bm, mat, M=M, node=node); h = y1 - y0
    A(ring_frame(w, h, .001, w - 2 * stile, h - top - bot, .0008, th, .0012, k=2, at=(0, (y0 + y1) / 2, -th / 2), off=(0, (bot - top) / 2)), BLK); A(bx(-w / 2 + stile * .6, y0 + bot * .6, -.003, w / 2 - stile * .6, y1 - top * .6, .003, 0), glass)
    for i in range(bars): y = y0 + h * (i + 1) / (bars + 1); A(bx(-w / 2 + stile, y - .008, -th / 2 + .002, w / 2 - stile, y + .008, th / 2 - .002, .001), BLK)
def shower(name, w, d, slide):
    m = Model(name, 'bathroom', 'wall', 'bathroom shower enclosure', {'b': '#e4e1da'}, proxy=500, walls=['back z=0', 'left x=-%.2f' % (w / 2)], note='Needs a wall at the back (z=0) and on its left side (-X); includes 8 mm tiled wall panels on both. Glass on the front and the right.')
    h = .035; H = 2.02; X = w / 2; tray(m, w, d, h); m.add(bx(-X, h, 0, X, 2.10, .008, .0008), TILE); m.add(bx(-X, h, .008, -X + .008, 2.10, d, .0008), TILE)
    glass_panel(m, d - .010, h, H, T(X - .011, 0, .009 + (d - .010) / 2) @ RY(90))
    if slide:  # one fixed pane, one sliding on the inside, top rail across
        fw = w * .5; glass_panel(m, fw, h, H - .03, T(X - .022 - fw / 2, 0, d - .011)); glass_panel(m, w - fw + .015, h + .010, H - .035, T(-X + .012 + (w - fw + .015) / 2, 0, d - .036), node='hinge_door'); m.pivot['hinge_door'] = (-X + .012 + (w - fw + .015) / 2, h, d - .036)
        m.add(bx(-X + .008, H - .034, d - .052, X - .022, H, d, .002), BLK); m.add(bx(-X + .008, h, d - .050, X - .022, h + .010, d - .002, .0015), BLK); hx = -X + .012 + w - fw + .015 - .045; m.meta['door'] = 'hinge_door slides along +X by %.2f' % (fw - .06)
    else:
        dw = w - .052; glass_panel(m, dw, h + .008, H - .004, T(-X + .030 + dw / 2, 0, d - .012), node='hinge_door'); m.pivot['hinge_door'] = (-X + .030, h, d - .012); m.add(bx(-X + .008, h, d - .024, -X + .029, H, d, .002), BLK); hx = -X + .030 + dw - .045; m.meta['door'] = 'hinge_door turns about Y (negative opens outwards)'
        for y in (h + .22, H - .24): m.add(cyl((-X + .030, y - .035, d - .001), (-X + .030, y + .035, d - .001), .008, n=14), BLK)
    zz = d - .012 + (0 if not slide else -.025)
    for q in (-1, 1):
        if not (slide and q > 0): m.add(tube([(hx, .95, zz + q * .008), (hx, .95, zz + q * .040), (hx, 1.20, zz + q * .040), (hx, 1.20, zz + q * .008)], .0065, n=12, fil=.012), BLK, node='hinge_door')
    fittings(m, T(-X + .008, h, d * .5) @ RY(90), reach=.27 if w < .85 else .32, head=.11 if w < .85 else .125); wall_shelf(m, T(X - .30 if w < 1 else .10, h, .008)); return m
@model
def shower_80x80(): return shower('shower_80x80', .80, .80, False)
@model
def shower_90x90(): return shower('shower_90x90', .90, .90, False)
@model
def shower_120x80(): return shower('shower_120x80', 1.20, .80, True)
@model
def shower_screen_100():
    m = Model('shower_screen_100', 'bathroom', 'floor', 'bathroom shower screen glass walk-in', proxy=300, note='Panel in the XY plane, 1.00 wide, wall at its -X end; the brace runs to that wall 0.36 m behind (-Z).')
    glass_panel(m, .985, .004, 2.05, T(.0075, 0, 0), bars=0); m.add(bx(-.5, 0, -.013, -.476, 2.054, .013, .0015), BLK); m.add(bx(-.476, 0, -.013, .5, .012, .013, .0015), BLK)
    m.add(cyl((-.5, 2.030, -.36), (-.14, 2.030, 0), .0075, n=14), BLK); m.add(cyl((-.5, 2.030, -.36), (-.494, 2.030, -.36), .022, n=22), BLK); m.add(box(.034, .038, .028, (-.14, 2.011, 0), .002), BLK); return m
@model
def shower_fittings():
    m = Model('shower_fittings', 'bathroom', 'wall', 'bathroom shower fittings', proxy=300, note='Column with rain head, hand shower and mixer for fully tiled wet rooms; y=0 is the finished floor.'); fittings(m, Matrix(), reach=.36); wall_shelf(m, T(.33, 0, 0)); return m

# ---------------------------------------------------------------- baths
@model
def bath_170():
    m = Model('bath_170', 'bathroom', 'wall', 'bathroom bath tub built-in', {'b': '#e4e1da'}, top=.56, proxy=400, note='1.70 x 0.75 m, tiled front and ends; the sloped back is at +X, taps at -X.')
    W, D, y = 1.70, .75, .56; k, mm = 8, 6; R = lambda w, d, r, yy, x=0, z=D / 2: at_y(rrect(w, d, r, k, mm), yy, x, z); iw, idd = 1.54, .585
    rs = [R(W - .02, D - .02, .01, y - .045), R(W, D, .012, y - .040), R(W, D, .012, y - .006), R(W - .003, D - .003, .012, y - .002), R(W - .012, D - .012, .010, y), R(iw + .03, idd + .03, .15, y - .001), R(iw + .012, idd + .012, .145, y - .003), R(iw + .002, idd + .002, .14, y - .010), R(iw - .006, idd - .006, .138, y - .025)]
    for t in (.12, .28, .45, .6, .74, .85, .93, .98, 1):
        a = max(0, (t - .55) / .45)**2.5; s = .055 * t + .10 * a; back = .20 * t**1.3; rs.append(R(iw - .006 - 2 * s - back, idd - .006 - 1.7 * s, .138 - .02 * t, y - .025 - .405 * t, -back / 2))
    rs.append(R(1.0, .28, .10, y - .434, -.10)); m.add(loft(rs, cap0=None, cap1='ngon'), 'lib_ceramic_white', smooth=60)
    m.add(bx(-W / 2 + .004, .0, D - .024, W / 2 - .004, y - .042, D - .006, .001), TILE); [m.add(bx(q * (W / 2 - .013) - .009, 0, .0, q * (W / 2 - .013) + .009, y - .042, D - .024, .001), TILE) for q in (-1, 1)]; m.add(bx(-W / 2 + .003, 0, D - .0062, W / 2 - .003, .012, D - .0052, 0), BLK)
    drain(m, -.52, y - .434, D / 2, .034); m.add(cyl((-iw / 2 + .025, y - .13, D / 2), (-iw / 2 + .037, y - .13, D / 2), .036, n=32, bev=.003), BLK)
    x0 = -W / 2 + .042; m.add(cyl((x0, y, D / 2 - .09), (x0, y + .075, D / 2 - .09), .021, n=24, bev=.0015), BLK); m.add(tube([(x0, y + .072, D / 2 - .09), (x0, y + .080, D / 2 - .09), (x0 + .05, y + .088, D / 2 - .09)], .0045, n=10), BLK)
    m.add(cyl((x0, y, D / 2), (x0, y + .005, D / 2), .028, n=28), BLK); m.add(tube([(x0, y, D / 2), (x0, y + .15, D / 2), (x0 + .17, y + .15, D / 2), (x0 + .17, y + .125, D / 2)], .0135, n=16, fil=.035, seg=6), BLK)
    m.add(cyl((x0, y, D / 2 + .09), (x0, y + .035, D / 2 + .09), .017, n=20, bev=.0015), BLK); m.add(tube([(x0, y + .03, D / 2 + .09), (x0, y + .16, D / 2 + .095), (x0 + .004, y + .20, D / 2 + .097)], .0095, n=12), BLK); m.add(lathe([(0, -.012), (.022, -.010), (.034, -.002), (.034, .004), (0, .006)], 24, (x0 + .012, y + .212, D / 2 + .098), (.9, -.45, 0)), BLK)
    cx = .13; m.add(bx(cx - .085, y + .003, .035, cx + .085, y + .021, D - .035, .003, 2), OAK, grain='z'); [m.add(bx(cx - .07, y - .012, z - .008, cx + .07, y + .003, z + .008, .002), OAK) for z in (.10, D - .10)]
    bottle(m, cx - .02, y + .021, .16, r=.027, h=.105, rot=10); m.add(lathe([(0, 0), (.036, 0), (.038, .003), (.038, .072), (.0365, .073), (.035, .072), (.035, .058), (0, .057)], 28, (cx + .02, y + .021, .26)), CER, smooth=50); m.add(cyl((cx + .02, y + .078, .26), (cx + .021, y + .086, .26), .0012, n=6, bev=0), 'soot')
    hang_towel(m, .50, y + .002, D - .012, .30, .30, .001, .010, seed=4, sheets=2); return m
@model
def bath_freestanding_160():
    m = Model('bath_freestanding_160', 'bathroom', 'floor', 'bathroom bath tub freestanding', top=.58, proxy=450, note='Oval tub 1.60 x 0.75 m; floor-standing tap behind it (-Z).'); n = 72; zc = .055; O = lambda hw, hd, y, e=2.5, lift=0: np.array([(p[0], y + lift * abs(p[0] / hw)**2.4, p[1] + zc) for p in dshape(n, hw, hd, hd, e, e)])
    ks = np.array([(0, .585, .235, 2.9, 0), (.004, .592, .242, 2.9, 0), (.05, .608, .255, 2.8, 0), (.18, .660, .290, 2.65, .004), (.34, .725, .328, 2.5, .014), (.48, .778, .358, 2.4, .026), (.545, .7975, .3725, 2.35, .035)]); q = pchip([0, .01, .08, .30, .60, .85, 1], ks, np.linspace(0, 1, 14)); rs = [O(b, c, a, e, l) for a, b, c, e, l in q]
    t = .0115; rs += [O(.80 - t * (1 - math.cos(a)), .375 - t * (1 - math.cos(a)), .550 + t * math.sin(a), 2.35, .036) for a in np.linspace(0, pi, 7)]
    ki = np.array([(.540, .776, .351, 2.35, .035), (.44, .752, .334, 2.4, .02), (.30, .70, .305, 2.5, .008), (.18, .635, .27, 2.6, 0), (.135, .575, .235, 2.7, 0), (.118, .50, .19, 2.6, 0)]); rs += [O(b, c, a, e, l) for a, b, c, e, l in pchip([0, .2, .5, .78, .9, 1], ki, np.linspace(0, 1, 13))]
    m.add(loft(rs, cap0='ngon', cap1='fan'), CER, smooth=70); drain(m, 0, .118, zc, .036); m.add(cyl((0, .44, zc + .330), (0, .441, zc + .318), .030, n=28), BLK)
    z = -.40; m.add(cyl((0, 0, z), (0, .010, z), .045, n=32, bev=.002), BLK); m.add(tube([(0, .008, z), (0, .92, z), (0, .92, z + .23), (0, .885, z + .23)], .0165, n=18, fil=.05, seg=7), BLK); m.add(cyl((-.045, .74, z), (.045, .74, z), .021, n=24, bev=.002), BLK); m.add(cyl((.046, .74, z), (.075, .74, z), .022, n=24, bev=.002), BLK); m.add(tube([(.062, .755, z), (.062, .80, z)], .004, n=8), BLK)
    m.add(tube([(-.055, .60, z + .015), (-.055, .72, z + .012), (-.055, .80, z + .03)], .010, n=12), BLK); m.add(lathe([(0, -.012), (.022, -.010), (.036, -.002), (.036, .004), (0, .006)], 24, (-.055, .815, z + .043), (0, -.45, .9)), BLK); m.add(tube([(-.055, .60, z + .015), (-.075, .45, z + .03), (-.09, .33, z + .025), (-.06, .27, z + .02), (-.025, .36, z + .012), (-.012, .60, z + .008), (-.01, .72, z)], .0066, n=8), 'lib_chrome')
    x, zz = .42, zc; hang_towel(m, -.36, .585, zc + .335, .30, .34, .22, .012, seed=9); return m

# ---------------------------------------------------------------- mirrors
def led_mirror(name, w, h, r):
    m = Model(name, 'bathroom', 'wall', 'bathroom mirror led light', proxy=60); K = dict(k=12, m=1); c = (0, h / 2)
    P = lambda ww, hh, rr, z: [(c[0] + p[0], c[1] + p[1], z) for p in rrect(ww, hh, rr, **K)]
    m.add(loft([P(w - .10, h - .10, max(.01, r - .05), 0), P(w - .10, h - .10, max(.01, r - .05), .026)], cap0='ngon', cap1='ngon'), BLK)  # box behind, LED strip glows round it
    m.add(loft([P(w - .076, h - .076, max(.012, r - .038), .012), P(w - .076, h - .076, max(.012, r - .038), .024), P(w - .098, h - .098, max(.011, r - .049), .024), P(w - .098, h - .098, max(.011, r - .049), .012)], close_v=True), 'emit_led')
    z0, z1 = .026, .032; m.add(loft([P(w, h, r, z0), P(w, h, r, z1 - .001), P(w - .002, h - .002, r - .001, z1)], cap0='ngon'), BLK, smooth=30)
    a = .012; m.add(loft([P(w - .002, h - .002, r - .001, z1), P(w - 2 * a, h - 2 * a, r - a, z1)]), 'mirror_main'); b = a + .011; m.add(loft([P(w - 2 * a, h - 2 * a, r - a, z1), P(w - 2 * b, h - 2 * b, max(.002, r - b), z1)]), 'emit_led'); m.add(loft([P(w - 2 * b, h - 2 * b, max(.002, r - b), z1), P(.01, .01, .004, z1)], cap1='ngon'), 'mirror_main')
    m.light((0, h / 2, .12), 450 if w < .7 else 600, 3000); return m
@model
def mirror_round_60(): return led_mirror('mirror_round_60', .60, .60, .2999)
@model
def mirror_rect_60(): return led_mirror('mirror_rect_60', .60, .80, .030)
@model
def mirror_rect_90(): return led_mirror('mirror_rect_90', .90, .70, .030)
@model
def mirror_cabinet_60():
    m = Model('mirror_cabinet_60', 'bathroom', 'wall', 'bathroom mirror cabinet storage led', top=.16, proxy=150, note='Two mirrored doors above an open shelf.'); w, h, d = .60, .78, .13; t = .016; X = w / 2
    for q in (-1, 1): m.add(bx(q * X - (t if q > 0 else 0), 0, 0, q * X + (0 if q > 0 else t), h, d, .001), OAK, grain='y')
    for y in (0, .152, h - t): m.add(bx(-X + t, y, 0, X - t, y + t, d, .001), OAK, grain='x')
    m.add(bx(-X + t, t, 0, X - t, h - t, .006, 0), OAK, grain='x'); m.add(bx(-X + t, .150, d - .040, X - t, .1525, d - .025, 0), 'emit_led')
    for q, nm in ((-1, 'hinge_left'), (1, 'hinge_right')):
        x = q * (X / 2 - .0005); ww = X - .003; m.pivot[nm] = (q * (X - .002), .16, d + .001); m.add(bx(x - ww / 2, .160, d + .001, x + ww / 2, h + .004, d + .017, .001), OAK, grain='y', node=nm); m.add(plate(ww, h - .156, .001, .004, .0012, k=1, at=(x, (h + .164) / 2, d + .017), seg=1), 'mirror_main', node=nm)
    bottle(m, -.20, t, .065, r=.024, h=.09, rot=10); bottle(m, -.14, t, .06, r=.02, h=.075, glass=CER, label=False, pump=False); tumbler(m, .19, t, .065); m.light((0, .14, .13), 250, 3000); return m

# ---------------------------------------------------------------- accessories
def sim_towel(w, h, seed, nu=36, nv=66, pin=1, z=.052, frames=130, bend=18):
    """Real cloth simulation: a towel hanging by its loop at the origin (0,0,z), against the wall z=0. Returns the grid (nu,nv,3)."""
    sc = bpy.context.scene; sc.gravity = (0, -9.81, 0); rg = random.Random(seed); bm = bmesh.new(); V = []
    ic = nu // 2 + rg.randint(-2, 2)
    for i in range(nu):
        for j in range(nv):
            sx = (i - ic) / (nu - 1) * w; v = j / (nv - 1) * h; r = math.hypot(sx, v); th = math.atan2(sx, max(v, 1e-6)); c = min(1, r / .12)  # start close to rest: limp cloth hangs radially from the loop, in pleats
            V.append(bm.verts.new((r * (.20 * th + .035 * math.sin(th * 5 + seed)) , -r * .985, z + c * (.018 + .10 * r * (.5 + .5 * math.sin(th * 9 + seed)) + .01 * n3((i * .2, j * .1, seed))))))
    for i in range(nu - 1):
        for j in range(nv - 1): bm.faces.new((V[i * nv + j], V[i * nv + j + 1], V[(i + 1) * nv + j + 1], V[(i + 1) * nv + j]))
    me = bpy.data.meshes.new('cl'); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new('cl', me); sc.collection.objects.link(ob); vg = ob.vertex_groups.new(name='pin'); vg.add([(ic + k) * nv for k in range(-pin, pin + 1)], 1, 'REPLACE')
    wl = bpy.data.meshes.new('wall'); b2 = bx(-1, -2, -.3, 1, 1, .012, 0); b2.to_mesh(wl); b2.free(); wo = bpy.data.objects.new('wall', wl); sc.collection.objects.link(wo); wo.modifiers.new('c', 'COLLISION'); wo.collision.thickness_outer = .004
    md = ob.modifiers.new('cloth', 'CLOTH'); s = md.settings; s.quality = 8; s.mass = .5; s.tension_stiffness = s.compression_stiffness = 25; s.shear_stiffness = 6; s.bending_stiffness = bend; s.air_damping = 6; s.vertex_group_mass = 'pin'; c = md.collision_settings; c.use_collision = True; c.collision_quality = 3; c.distance_min = .004; c.use_self_collision = True; c.self_distance_min = .010
    md.point_cache.frame_start = 1; md.point_cache.frame_end = frames; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); P = np.array([v.co for v in ev.data.vertices]).reshape(nu, nv, 3); sc.frame_set(1); bpy.data.objects.remove(ob); bpy.data.objects.remove(wo); return P
def relax(P, k=2):
    for _ in range(k): Q = P.copy(); Q[1:-1, 1:-1] = P[1:-1, 1:-1] * .5 + .125 * (P[2:, 1:-1] + P[:-2, 1:-1] + P[1:-1, 2:] + P[1:-1, :-2]); P = Q
    return P
@model
def towel_hooks():
    m = Model('towel_hooks', 'bathroom', 'wall', 'bathroom towel hooks', {'c': '#d8cfc0', 'b': '#8a9a8c'}, proxy=300); Y = 0; m.add(bx(-.30, -.045, 0, .30, .045, .018, .003, 2), OAK)
    for x in (-.225, -.075, .075, .225): m.add(cyl((x, 0, .017), (x, 0, .024), .016, n=22), BLK); m.add(tube([(x, 0, .02), (x, .001, .052), (x, .012, .066), (x, .024, .068)], .0055, n=12), BLK); m.add(cyl((x, .020, .068), (x, .031, .0685), .010, n=16, bev=.003), BLK)
    for x, w, h, s, mat in ((-.225, .62, .92, 3, TOW), (.075, .48, .70, 8, 'lib_towel@b')):
        P = relax(sim_towel(w, h, s)) + np.array([x, -.014, 0]); P = P[::2, ::2] if P.shape[0] % 2 else np.concatenate([P[::2, ::2], P[-1:, ::2]]); m.add(cloth(P, .0095), mat, keep_uv=True, smooth=85); m.add(tube([P[P.shape[0] // 2, 0], (x - .006, .004, .058), (x, .0085, .056), (x + .006, .004, .058), P[P.shape[0] // 2 + 1, 0]], .002, n=6), mat)
    lo = min(v.co.y for ps in m.nodes.values() for me, _ in ps for v in me.vertices); m_shift(m, -lo); return m
@model
def toilet_roll():
    m = Model('toilet_roll', 'bathroom', 'wall', 'bathroom toilet paper holder', proxy=60); y, z = .17, .072; m.add(cyl((.075, y, 0), (.075, y, .008), .024, n=26, bev=.002), BLK); m.add(tube([(.075, y, .005), (.075, y, z), (-.068, y, z)], .0065, n=12, fil=.014), BLK); m.add(cyl((-.068, y, z), (-.074, y, z), .0095, n=16), BLK)
    R, r, x0, x1 = .054, .021, -.052, .048; cy = y - r + .0065; n = 40; circ = lambda q, x: [(x, cy + q * math.sin(2 * pi * j / n), z + q * math.cos(2 * pi * j / n)) for j in range(n)]
    m.add(loft([circ(R - .0025, x0), circ(R, x0 + .0025), circ(R, x1 - .0025), circ(R - .0025, x1), circ(r + .001, x1), circ(r, x1 - .001), circ(r, x0 + .001), circ(r + .001, x0)], close_v=True), 'lib_paper', smooth=50)
    a = np.linspace(rad(70), 0, 6); path = [(cy + (R + .0008) * math.sin(q), z + (R + .0008) * math.cos(q)) for q in a] + [(cy - t, z + R + .0008 + .010 * t / .1 * math.sin(t * 40)) for t in np.linspace(.01, cy - .001, 8)]; P = np.array([[(x, yy + (.002 * math.sin(x * 60) if j == len(path) - 1 else 0), zz + .0012 * math.sin(x * 50) * j / len(path)) for j, (yy, zz) in enumerate(path)] for x in np.linspace(x1 - .001, x0 + .001, 6)]); m.add(cloth(P, .0008), 'lib_paper', keep_uv=True, smooth=80); return m
@model
def toilet_brush():
    m = Model('toilet_brush', 'bathroom', 'floor', 'bathroom toilet brush', proxy=60); m.add(lathe([(.036, 0), (.041, .003), (.044, .02), (.044, .130), (.0425, .133), (.041, .130), (.040, .10), (0, .09)], 32), CER, smooth=50); m.add(lathe([(0, .128), (.040, .128), (.0415, .133), (.039, .137), (.012, .140), (.0065, .150), (.006, .330), (.0085, .336), (.0085, .392), (.006, .398), (0, .399)], 24), BLK, smooth=40); return m
@model
def bath_stool():
    m = Model('bath_stool', 'bathroom', 'floor', 'bathroom stool oak towel', {'c': '#d8cfc0'}, top=.44, proxy=200); W, D, H = .42, .28, .44
    for i in range(5): z = -D / 2 + .028 + i * (D - .056) / 4; m.add(bx(-W / 2, H - .020, z - .025, W / 2, H, z + .025, .003, 2), OAK, grain='x')
    legs = {(q, s): (Vector((q * (W / 2 - .055), H - .020, s * (D / 2 - .045))), Vector((q * (W / 2 - .018), 0, s * (D / 2 - .012)))) for q in (-1, 1) for s in (-1, 1)}
    for a, b in legs.values(): m.add(loft([[a.lerp(b, t) + Vector((x * k, 0, y * k)) for x, y in rrect(.034, .034, .008, 3, 1)] for t, k in ((0, 1), (1, .72))], cap0='ngon', cap1='ngon'), OAK, grain='y', smooth=50)
    for q in (-1, 1): m.add(bx(q * (W / 2 - .055) - .011, H - .048, -D / 2 + .03, q * (W / 2 - .055) + .011, H - .020, D / 2 - .03, .002), OAK, grain='z'); a = legs[(q, -1)][0].lerp(legs[(q, -1)][1], .68); b = legs[(q, 1)][0].lerp(legs[(q, 1)][1], .68); m.add(cyl(a, b, .009, n=12), OAK, grain='z')
    a = legs[(-1, 1)][0].lerp(legs[(-1, 1)][1], .68); b = legs[(1, 1)][0].lerp(legs[(1, 1)][1], .68); m.add(cyl((a.x, a.y, 0), (b.x, b.y, 0), .009, n=12), OAK, grain='x')
    folded_towel(m, -.055, H, 0, .25, .22, .05, seed=4, yaw=3); folded_towel(m, -.057, H + .048, .002, .245, .215, .046, seed=7, yaw=-2); bottle(m, .135, H, .02, r=.029, h=.115, rot=10); m.add(slab(lambda i: rrect(.075 - 2 * i, .05 - 2 * i, .016, 5, 1), 0, .024, .008, 3), 'soap_bar', M=T(-.05, H + .092, .02) @ RY(24)); return m
def leaf(bm, p, d, up, s):
    """One heart-shaped leaf: folded along the midrib, tip drooping."""
    d = d.normalized(); w = d.cross(up).normalized(); u = w.cross(d); L = [(0, 0, 0), (.32, .0, .03), (.68, 0, .01), (1, 0, -.12)]; E = [(-.08, .22, .05), (.22, .44, .10), (.62, .30, .06)]; f = lambda x, y, z: p + (d * x + w * y + u * z) * s; c = [bm.verts.new(f(*q)) for q in L]
    for sg in (1, -1):
        e = [bm.verts.new(f(x, y * sg, z)) for x, y, z in E]; q = [(c[0], e[0], e[1], c[1]), (c[1], e[1], e[2], c[2]), (c[2], e[2], c[3])]
        for vs in q: bm.faces.new(vs if sg < 0 else vs[::-1])
def trailing_plant(m, x, y, z, stems, length, seed=1, s=.045, front=1):
    """Pothos-like plant: a mound at (x,y,z) with stems spilling forward and down."""
    rg = random.Random(seed); bm = bmesh.new()
    for i in range(stems):
        a = rg.uniform(-1.35, 1.35) if front else rg.uniform(-pi, pi); L = length * rg.uniform(.35, 1); d = Vector((math.sin(a), 0, math.cos(a))); p = Vector((x, y, z)); reach = rg.uniform(.055, .10); pts = [p, p + d * reach * .5 + Vector((0, .035, 0)), p + d * reach + Vector((0, .012, 0))]; q = pts[-1].copy(); k = 3
        while (pts[1].y - q.y) < L: q = q + Vector((rg.uniform(-.014, .014), -.042, rg.uniform(-.004, .006))); q.z = max(q.z, .02); pts.append(q.copy())
        m.add(tube(pts, .0016, n=5), 'leaf_stem')
        for j, pt in enumerate(pts[1:]):
            side = 1 if (i + j) % 2 else -1; dd = Vector((side * rg.uniform(.5, 1), rg.uniform(-.5, .15), rg.uniform(.35, .9))) if j else d + Vector((0, .5, 0)); sz = s * rg.uniform(.75, 1.2) * (1 - .35 * j / len(pts)); leaf(bm, pt + dd * .012, dd, Vector((0, 1, .5)) + Vector((rg.uniform(-.3, .3), 0, 0)), sz)
    for i in range(stems + 6): a = rg.uniform(-pi, pi); d = Vector((math.sin(a), rg.uniform(.3, 1.1), math.cos(a))); c = Vector((x, y - .005, z)) + d * rg.uniform(.02, .05); c.z = max(c.z, .035); leaf(bm, c, d + Vector((0, -.2, 0)), Vector((0, 1, 0)) - d * .3, s * rg.uniform(.8, 1.25))
    m.add(bm, 'leaf', smooth=60)
MATS['leaf_stem'] = ((.12, .17, .05), .6, 0)
@model
def bath_plant_shelf():
    m = Model('bath_plant_shelf', 'bathroom', 'wall', 'bathroom shelf plant decor', {'c': '#d8cfc0'}, proxy=250); Y = .52; m.add(bx(-.30, Y, 0, .30, Y + .022, .15, .002, 2), OAK, grain='x')
    for x in (-.22, .22): m.add(bx(x - .010, Y - .10, 0, x + .010, Y, .004, .001), BLK); m.add(bx(x - .010, Y - .004, 0, x + .010, Y, .13, .001), BLK); m.add(bar([(x, Y - .094, .002), (x, Y - .003, .10)], .012, .004, .0008, up=(0, .7, -.7)), BLK)
    y = Y + .022; m.add(lathe([(0, 0), (.040, 0), (.043, .003), (.055, .095), (.055, .10), (.051, .10), (.049, .090), (0, .088)], 28, (.17, y, .078)), 'stoneware', smooth=45); trailing_plant(m, .17, y + .10, .078, 9, .55, seed=6)
    bottle(m, -.045, y, .075, r=.026, h=.10, rot=10); rolled_towel(m, (-.21, y + .040, .018), (-.21, y + .040, .145), .040, seed=3); m.add(lathe([(0, 0), (.028, 0), (.030, .003), (.030, .055), (.0285, .056), (.027, .055), (.026, .045), (0, .044)], 22, (-.115, y, .085)), CER, smooth=50); lo = min(v.co.y for ps in m.nodes.values() for me, _ in ps for v in me.vertices); m_shift(m, -lo); return m
@model
def composting_toilet():
    m = Model('composting_toilet', 'bathroom', 'wall', 'bathroom toilet composting off-grid', proxy=250, note='Dry urine-diverting toilet in a birch plywood box; vent pipe leaves through the wall at y=1.02.'); W, D, H = .46, .60, .43; t = .018; PLY = 'lib_plywood_birch'
    for q in (-1, 1): m.add(bx(q * W / 2 - (t if q > 0 else 0), .0, .0, q * W / 2 + (0 if q > 0 else t), H - t, D, .0015), PLY, grain='y')
    m.add(bx(-W / 2 + t + .002, .055, D - t, W / 2 - t - .002, H - t - .004, D - .001, .0015), PLY, grain='x'); m.add(bx(-W / 2 + t, 0, D - .05, W / 2 - t, .055, D - .035, .001), 'lib_plastic_black'); m.add(bx(-W / 2 + t, H - .10, D - t - .010, W / 2 - t, H - t, D - t - .004, 0), 'lib_plastic_black')
    m.add(cyl((0, H - .072, D - .0012), (0, H - .072, D + .0008), .017, n=24, bev=.0003), 'soot'); zc = .335; sl = lambda i, f=1: rrect(W + .012 - 2 * i, D + .012 - 2 * i, .012, 6, 9) + [0, D / 2]
    hole = lambda i: dshape(60, .118 - i, .165 - i, .125 - i, 2.2, 2.4) + [0, zc]; m.add(bx(-W / 2 - .005, H - t, .0, W / 2 + .005, H, zc - .128, .002), PLY, grain='x'); m.add(bx(-W / 2 - .005, H - t, zc + .168, W / 2 + .005, H, D + .006, .002), PLY, grain='x'); [m.add(bx(q * (W / 2 + .005) - (W / 2 - .115 if q > 0 else 0), H - t, zc - .1281, q * (W / 2 + .005) + (0 if q > 0 else W / 2 - .115), H, zc + .1681, .0005), PLY, grain='x') for q in (-1, 1)]
    m.add(loft([at_y(hole(-.012), H + .001), at_y(hole(-.004), H + .002), at_y(hole(.004), H - .012), at_y(hole(.02), H - .08), at_y(hole(.05), H - .15), at_y(dshape(60, .05, .07, .055, 2, 2) + [0, zc], H - .19)], cap1='ngon'), 'lib_plastic_white', smooth=50)
    so = lambda i: dshape(60, .182 - i, .222 - i, .185 - i, 2.25, 6) + [0, zc]; si = lambda i: dshape(60, .115 + i, .162 + i, .122 + i, 2.15, 2.6) + [0, zc]; y0, y1, b = H + .003, H + .019, .005
    m.add(loft([at_y(so(b * .5), y0), at_y(so(0), y0 + b * .5), at_y(so(0), y1 - b), at_y(so(b * .3), y1 - b * .3), at_y(so(b), y1), at_y(si(b), y1), at_y(si(b * .3), y1 - b * .3), at_y(si(0), y1 - b), at_y(si(0), y0 + b * .4), at_y(si(b * .4), y0)], close_v=True), 'lib_plastic_white', smooth=60); m.pivot['hinge_lid'] = (0, y1 + .004, zc - .19); m.add(slab(lambda i: so(i - .001), y1 + .003, y1 + .017, .0055, 3, dome=.004), 'lib_plastic_white', node='hinge_lid', smooth=60)
    for q in (-1, 1): m.add(cyl((q * .055, H + .012, zc - .195), (q * .09, H + .012, zc - .195), .008, n=14), 'lib_chrome')
    m.add(tube([(.165, H - .01, .058), (.165, 1.02, .058), (.165, 1.02, 0)], .0375, n=24, fil=.055, seg=7), 'lib_plastic_black', smooth=45); m.add(pipe_wall(.046, .010, H - .0005, H + .010, 28, .001, (.165, .058)), 'lib_plastic_black'); m.add(cyl((.165, 1.02, 0), (.165, 1.02, .006), .055, n=30), 'lib_plastic_black')
    m.add(lathe([(0, 0), (.060, 0), (.063, .003), (.068, .118), (.0695, .121), (.067, .121), (.064, .10), (0, .092)], 28, (-.130, H, .078)), 'lib_steel_galvanized', smooth=45); m.add(tube([(-.150, H + .10, .085), (-.115, H + .165, .070), (-.100, H + .195, .064)], .007, n=10), PLY); return m

# ---------------------------------------------------------------- sauna
@model
def sauna_bench_180():
    m = Model('sauna_bench_180', 'bathroom', 'wall', 'sauna bench wood', top=.90, proxy=350, note='Two tiers, 1.80 wide and 1.02 deep, with backrest; back against the wall.'); W = 1.80; X = W / 2
    def tier(y, z0, z1, n):
        p = (z1 - z0 + .012) / n
        for i in range(n): m.add(bx(-X, y - .028, z0 + i * p, X, y, z0 + i * p + p - .012, .005, 2), OAK, grain='x')
        for x in (-X + .10, 0, X - .10): m.add(bx(x - .022, y - .098, z0 + .01, x + .022, y - .028, z1 - .035, .002), OAK, grain='z')
        m.add(bx(-X + .02, y - .092, z1 - .042, X - .02, y - .030, z1 - .020, .003), OAK, grain='x')
    tier(.90, .03, .60, 6); tier(.45, .56, 1.02, 5)
    for x in (-X + .055, X - .055):
        for z, y in ((.05, .80), (.545, .80), (.965, .352)): m.add(bx(x - .022, 0, z - .022, x + .022, y, z + .022, .002), OAK, grain='y')
        m.add(bx(x - .018, .10, .07, x + .018, .145, .95, .002), OAK, grain='z')
    for i in range(3): m.add(bx(-X, 1.08 + i * .115, .032, X, 1.08 + i * .115 + .085, .054, .005, 2), OAK, grain='x')
    for x in (-.65, 0, .65): m.add(bx(x - .022, 1.06, 0, x + .022, 1.42, .032, .002), OAK, grain='y')
    x, y, z = -.55, .45, .82; n = 18  # stave bucket, ladle, rolled towel, head rest
    for i in range(n):
        a0, a1 = 2 * pi * i / n + .012, 2 * pi * (i + 1) / n - .012; m.add(prism([(math.sin(a) * r, math.cos(a) * r) for a, r in ((a0, .115), (a1, .115), (a1, .100), (a0, .100))], y, y + .20, 'xz'), OAK, grain='y', M=T(x, 0, z))
    m.add(cyl((x, y + .012, z), (x, y + .13, z), .101, n=24, bev=0), 'water_bowl'); [m.add(pipe_wall(.1175, .004, y + a, y + a + .014, 36, .0005, (x, z)), BLK) for a in (.03, .155)]
    m.add(tube([(x + .10, y + .19, z), (x + .09, y + .30, z), (x - .09, y + .30, z), (x - .10, y + .19, z)], .006, n=10, fil=.07, seg=6), BLK); m.add(tube([(x + .03, y + .10, z + .02), (x + .10, y + .28, z + .05), (x + .17, y + .44, z + .08)], .008, n=10), OAK); rolled_towel(m, (.42, .947, .10), (.42, .947, .42), .046, seed=5)
    for i in range(6): a = i / 5; m.add(bx(.60 + i * .042, .905 + .10 * a - .008, .12, .632 + i * .042, .905 + .10 * a + .010, .48, .003), OAK, grain='z')
    m.add(bx(.80, .90, .16, .822, .995, .19, .002), OAK); m.add(bx(.80, .90, .41, .822, .995, .44, .002), OAK); return m
def stone(bm, c, s, seed, sub=2):
    t = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); rg = random.Random(seed); R = Matrix.Rotation(rg.random() * 6, 3, Vector((rg.random() - .5, rg.random() - .5, rg.random() + .1)).normalized()); k = Vector((1, rg.uniform(.62, .85), rg.uniform(.75, .95)))
    for v in t['verts']: d = v.co.copy(); q = max(-.10, min(.16, .42 * mnoise.noise(d * 1.1 + Vector((seed * 3.1, 0, 0))))); f = min(1, .93 / max(abs(d.x), abs(d.y), abs(d.z), .6)); v.co = Vector(c) + R @ Vector((d.x * k.x, d.y * k.y, d.z * k.z)) * s * (1 + q) * (f * .5 + .5)
@model
def sauna_heater():
    m = Model('sauna_heater', 'bathroom', 'floor', 'sauna heater stones', top=None, proxy=300, note='Electric stone heater; keep 0.10 m clear.'); W, D, H = .42, .36, .62
    for x in (-1, 1):
        for z in (-1, 1): m.add(cyl((x * .15, 0, z * .12), (x * .15, .06, z * .12), .016, n=16), BLK)
    R = lambda w, d, r, y: at_y(rrect(w, d, r, 6, 1), y); m.add(loft([R(W, D, .05, .06), R(W, D, .05, .16), R(W - .004, D - .004, .048, .162), R(W - .004, D - .004, .048, .17), R(W, D, .05, .172), R(W, D, .05, H - .003), R(W - .004, D - .004, .048, H), R(W - .05, D - .05, .03, H), R(W - .054, D - .054, .03, H - .16)], cap0='ngon', cap1='ngon'), BLK, smooth=35)
    for i in range(11): m.add(bx(-.13 + i * .026 - .004, .235, D / 2 - .001, -.13 + i * .026 + .004, .47, D / 2 + .0006, 0), 'soot')
    for x in (-.05, .05): m.add(cyl((x, .115, D / 2 - .001), (x, .115, D / 2 + .018), .019, n=26, bev=.002), 'lib_steel_brushed')
    rg = random.Random(4); bm = bmesh.new(); pts = []
    for k in range(4000):
        x, z = rg.uniform(-.155, .155), rg.uniform(-.125, .125); lv = rg.choice((0, 1, 2)); y = H - .035 + lv * .042; q = (1 - lv * .27)
        if abs(x) > .155 * q or abs(z) > .125 * q or any((x - a)**2 + (z - b)**2 + (y - c)**2 < .054**2 for a, c, b in pts): continue
        pts.append((x, y, z))
        if len(pts) > 52: break
    for i, p in enumerate(pts): stone(bm, p, rg.uniform(.033, .043), i)
    m.add(bm, 'lib_soapstone', smooth=38); return m
