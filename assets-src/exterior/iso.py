"""ISO container hardware: corner casting, cargo doors, markings, vent, piers. Sizes from ISO 1161 and a dry-freight container specification
(door panel 36 mm deep with 72 mm troughs and 68 mm slopes, 100x50 door members, 150x50 rails, four hinges a leaf, two locking bars a leaf)."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
P = 'lib_steel_painted@a'; G = 'lib_steel_galvanized'; K = 'lib_rubber_black'; B = 'lib_steel_black'
W, H = 1.219, 2.896

# ---- corner casting --------------------------------------------------------------------------------------------------------
def arcs(w, l, r, rc):
    """Outline w wide (x) and l long (y) whose two ends are arcs of radius r, corners eased by rc."""
    a = math.asin(w / 2 / r); top = [(r * sin(t), l / 2 - r + r * cos(t)) for t in [a - 2 * a * i / 4 for i in range(5)]]
    p = top + [(-x, -y) for x, y in top]; k = {0, 4, 5, 9}; return rpoly([(x, y, rc if i in k else 0) for i, (x, y) in enumerate(p)], 0, 1)
def cutter(outline, frame, ch=.003, deep=.045):
    """Hole cutter: outline in the local xy plane, going to -z, flared at the mouth. No ring lies in the surface itself: coplanar cuts confuse the solver."""
    def f(m):
        L = ccw(outline); n = len(L); O = inset(L, -ch - .004); rings = [(L, -deep), (L, -ch), (O, .004)]; V = [Vec((p[0], p[1], z)) for q, z in rings for p in q]
        F = [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in range(2) for i in range(n)] + [tuple(range(n - 1, -1, -1)), tuple(2 * n + i for i in range(n))]
        with m.at(frame): m.mesh(V, F, 'x')
    return solid(f)
_cast = None
def casting():
    """Vertices and faces of the bottom corner fitting: x 0..0.162 from the side face inwards, y 0..0.118 up, z 0..-0.178 from the end face inwards."""
    global _cast
    if _cast: return _cast
    body = solid(lambda m: m.extrude(rpoly([(0, 0, .0145), (.162, 0, .004), (.162, -.178, .004), (0, -.178, .004)], 0, 3), .118, 'x', 'y', b=.0045))
    cav = solid(lambda m: m.box(.136, .079, .150, 'x', .081, .0675, -.0905, b=0))
    bot = cutter(arcs(.0635, .124, .062, .0065), T(.089, 0, -.1015) @ R('X', 90)); side = cutter(rpoly(rect(.051, .0795), .0252, 4), T(0, .06825, -.1015) @ R('Y', -90)); end = cutter(arcs(.0635, .073, .051, .0125), T(.089, .070, 0))
    o = cut(body, bot, side, end, cav); m = Model('_c', ''); m.add_object(o, 'x', yup=True, ang=38); _cast = (m.parts[0][2], m.parts[0][3]); return _cast
def add_casting(m, mat=P):
    V, F = casting(); m.mesh(V, F, mat, ang=38)
@model
def iso_corner():
    m = Model('iso_corner', 'container', 'floor', ['iso'], extra=dict(axes='bottom corner fitting at the left end of a face towards +Z: x 0..0.162 from the side face inwards, y 0..0.118 up, z 0..-0.178 from the end face inwards. Mirror with x*-1 for the right corner, y*-1 (then y+height) for the top, z*-1 for the far end; flip the winding when an odd number of axes is mirrored.'), proxy=60)
    add_casting(m); return m

# ---- cargo doors -----------------------------------------------------------------------------------------------------------
PX, PZ = 1.197, -.026          # hinge pin
Y0, Y1 = .168, 2.737           # leaf
ZF, ZP = -.070, -.076          # front of the leaf frame, front of the panel
RZ = -.034; RODS = (.17, .84)  # locking bar axis, distances from the middle
YP0, YP1 = Y0 + .148, Y1 - .148; NC = 5; TR, SL, DP = .072, .068, .036; FL = (YP1 - YP0 - NC * (TR + 2 * SL)) / (NC + 1)
def flat(k): return YP0 + FL / 2 + k * (FL + TR + 2 * SL)     # height of the middle of panel flat k
HY = (flat(2) - .062, flat(2) + .062)
def frame(m):
    for sx in (-1, 1):
        with m.at(T(sx * W, 0, 0), S(-sx, 1, 1)): add_casting(m)
        with m.at(T(sx * W, H, 0), S(-sx, -1, 1)): add_casting(m)
        with m.at(S(sx, 1, 1)):
            m.extrude(rpoly([(1.168, -.036), (1.2155, -.036), (1.2155, -.150), (1.168, -.150)], .009, 3), H - .236, P, 'y', at=(0, .118, 0), ang=40)
            m.extrude(rpoly([(1.176, -.149), (1.2125, -.149), (1.2125, -.178), (1.176, -.178)], .003, 1), H - .236, P, 'y', at=(0, .118, 0))
            for y in (.118, H - .118): m.tube([(1.1675, y, -.0365), (1.2155, y, -.0365), (1.2155, y, -.15)], .0045, P, seg=6)   # weld beads
            # the recess in the sill beside the fitting, a 75 mm channel let into it
            m.box(.200, .075, .009, P, .957, .0545, -.125, b=.001); m.box(.200, .009, .066, P, .957, .0875, -.093, b=.001); m.box(.009, .084, .066, P, .8615, .050, -.093, b=.001)
            for yh in (.36, 1.02, 1.86, 2.52): lugs(m, yh)
    m.extrude(rpoly([(-1.168, 2.745), (1.168, 2.745), (1.168, 2.779), (1.056, 2.779), (1.056, 2.889), (-1.056, 2.889), (-1.056, 2.779), (-1.168, 2.779)]), .112, P, at=(0, 0, -.178), b=.004)
    m.box(2.112, .008, .126, P, 0, 2.885, -.115, b=.002)                                                      # header plate folded over the top
    m.extrude([(-.178, .017), (-.060, .017), (-.060, .100), (-.178, .100)], 1.714, P, 'x', at=(-.857, 0, 0), b=.004)
    m.extrude(rpoly([(-.178, .0915), (-.060, .0915), (-.060, .136, .006), (-.178, .150)], 0, 3), 2.112, P, 'x', at=(-1.056, 0, 0), ang=40)
    for sx in (-1, 1): m.extrude(rpoly([(-.178, .117), (-.060, .117), (-.060, .136, .006), (-.178, .150)], 0, 3), .114, P, 'x', at=(1.055 if sx > 0 else -1.169, 0, 0), ang=40)
    for x in (-RODS[1], -RODS[0], RODS[0], RODS[1]):
        keeper(m, x, .098, -.060, 1); keeper(m, x, 2.808, -.066, -1)
def lugs(m, y):
    o = [(1.170, -.040), (1.2155, -.040), (1.2155, -.026)] + [(PX + .0172 * cos(rad(a)), PZ + .0172 * sin(rad(a))) for a in (0, 36, 72, 108, 144)] + [(1.176, -.036)]
    o = [(PX + .0185, -.040), (PX + .0182, PZ), (PX + .013, PZ + .013), (PX, PZ + .0182), (PX - .013, PZ + .013), (PX - .0185, PZ - .002), (PX - .026, -.040)]
    for d in (-.0515, .0405): m.extrude(o, .011, P, 'y', at=(0, y + d, 0), ang=50)
    for d in (.0515, -.0595): m.cyl(.0095, .008, G, PX, y + d, PZ, seg=8, b=0)
def keeper(m, x, y, z, up):
    """Forged cam keeper welded to sill or header, the bar's cam locked in it."""
    with m.at(T(x, y, z), S(1, up, 1)):
        m.box(.118, .058, .008, G, 0, 0, .004, b=.003)
        for sx in (-1, 1): m.extrude([(.006, -.026), (.040, -.018), (.040, .012), (.032, .024), (.006, .026)], .015, G, 'x', at=(sx * .043 - .0075, 0, 0), ang=30)
        m.box(.030, .016, .010, G, .034, -.002, .037, b=.003)
def rod(m, x, d):
    """A locking bar with its cams, brackets, handle (reaching towards d) and handle catch; x from the middle of the door."""
    m.cyl(.0168, 2.700, G, x, .100, RZ, seg=12, b=0, open=True)
    for y, up in ((.098, 1), (2.808, -1)):
        with m.at(T(x, y, RZ), S(1, up, 1)):
            m.cyl(.0215, .052, G, 0, -.022, 0, seg=10, b=0); m.extrude(rpoly([(-.034, -.010), (.034, -.012), (.030, .013), (-.018, .015)], .006, 1), .026, G, 'y', at=(0, -.012, 0), b=.003, ang=50); m.cyl(.0235, .010, G, 0, .052, 0, seg=10, b=0)
    for y, z in ((Y0 + .078, ZF), (Y1 - .078, ZF), (flat(1), ZP), (flat(4) if NC > 4 else flat(3), ZP)):
        zz = RZ - z; m.box(.104, .046, .006, G, x, y, z + .003, b=.0015)
        o = [(-.031, .004), (-.0265, zz - .006), (-.0245, zz + .008), (-.0135, zz + .0205), (.0135, zz + .0205), (.0245, zz + .008), (.0265, zz - .006), (.031, .004)]
        m.extrude(o, .034, G, 'y', at=(x, y - .017, z), ang=50); m.cyl(.0205, .044, K, x, y - .022, RZ, seg=8, b=0)
        for sx in (-1, 1): m.screw(x + sx * .042, y, z + .006, .0075, .006, G)
    y = HY[0] if d > 0 else HY[1]
    with m.at(T(x, y, 0), S(d, 1, 1)):
        m.cyl(.0225, .056, G, 0, -.028, RZ, seg=10, b=.003)
        for dy in (-.0165, .0165): m.extrude(rpoly([(.012, RZ - .013), (.052, RZ - .006), (.058, RZ + .004), (.050, RZ + .016), (.010, RZ + .018)], 0, 1), .007, G, 'y', at=(0, dy - .0035, 0))
        m.cyl(.0065, .050, G, .042, -.025, RZ + .005, seg=6, b=0)
        pth = [(.034, 0, RZ + .005), (.075, 0, RZ + .007), (.13, 0, RZ + .011), (.33, 0, RZ + .011), (.40, 0, RZ + .013), (.445, 0, RZ + .021), (.475, 0, RZ + .026)]
        m.tube(pth, [.92, 1, 1, 1, 1, .95, .82], G, prof=rpoly(rect(.034, .0085), .003, 1), up=(0, 0, 1), ang=50)
        # catch: plate on the leaf, a shelf under the bar, a lip in front and the swinging cover with its seal hole
        cx = .335; m.box(.066, .104, .005, G, cx, .004, ZP + .0025, b=.0015)
        m.box(.040, .006, .058, G, cx, -.0215, ZP + .029, b=.001); m.box(.040, .020, .005, G, cx, -.0145, ZP + .0605, b=.001)
        with m.at(T(cx, .030, ZP + .004), R('X', -7)): m.box(.032, .006, .058, G, 0, 0, .030, b=.0015); m.extrude(rpoly(rect(.032, .046, cy=-.016), .006, 1), .005, G, at=(0, 0, .055), holes=[circle(.0065, 6, 0, -.026)])
        for q in ((-.022, .044), (.022, -.038)): m.screw(cx + q[0], q[1] + .002, ZP + .005, .0065, .005, G)
def leaf(m, right):
    """Right-hand leaf in its own place; the left one is the mirror image (the caller mirrors) without the middle seal."""
    x0, x1 = .010, 1.158
    for x in (x0 + .05, x1 - .05): m.box(.100, Y1 - Y0, .050, P, x, (Y0 + Y1) / 2, ZF - .025, b=.0055)
    for y in (Y0 + .075, Y1 - .075): m.box(x1 - x0 - .198, .150, .048, P, (x0 + x1) / 2, y, ZF - .026, b=.0045)
    f = [(ZP, YP0)]; y = YP0
    for i in range(NC): y += FL; f += [(ZP, y), (ZP - DP, y + SL), (ZP - DP, y + SL + TR), (ZP, y + 2 * SL + TR)]; y += 2 * SL + TR
    f.append((ZP, YP1)); bk = [(z - .003, y) for z, y in reversed(f)]; o = f + bk; n = len(o); r = rpoly([(z, y, 0 if i in (0, n - 1, len(f) - 1, len(f)) else .016) for i, (z, y) in enumerate(o)], 0, 2)
    m.extrude(r, x1 - x0 - .196, P, 'x', at=(x0 + .098, 0, 0), ang=25)
    for y in (YP0 + .001, YP1 - .001): m.tube([(x0 + .1, y, ZP), (x1 - .1, y, ZP)], .0045, P, seg=6, caps=False)
    for x in (x0 + .1, x1 - .1): m.tube([(x, y, z) for z, y in f], .0045, P, seg=6, caps=False)
    # seals: the outer lip fills the gap to the frame, the inner lip lies behind the leaf under a steel strip
    yc, hh = (Y0 + Y1) / 2, Y1 - Y0
    m.box(.014, hh + .016, .040, K, x1 + .0055, yc, ZF - .029, b=.005)
    for y in (Y0 - .0045, Y1 + .0045): m.box(x1 - x0, .012, .040, K, (x0 + x1) / 2, y, ZF - .029, b=.005)
    m.box(.040, hh + .016, .010, K, x1 - .008, yc, ZF - .056, b=.004); m.box(.016, hh, .002, G, x1 - .032, yc, ZF - .0515, b=.0005)
    for y, s in ((Y0 + .007, 1), (Y1 - .007, -1)): m.box(x1 - x0, .040, .010, K, (x0 + x1) / 2, y, ZF - .056, b=.004); m.box(x1 - x0 - .06, .016, .002, G, (x0 + x1) / 2, y + s * .025, ZF - .0515, b=.0005)
    if right: m.box(.034, hh + .012, .009, K, -.002, yc, ZF - .0065, b=.0035); m.box(.018, hh, .040, K, .003, yc, ZF - .030, b=.004); m.box(.040, hh, .010, K, .012, yc, ZF - .056, b=.004)
    # hinges: forged blades welded to the outer member, curling round the pin
    for yh in (.36, 1.02, 1.86, 2.52):
        o = [(1.080, ZF + .001), (1.160, ZF + .001), (PX + .008, PZ - .012), (PX - .006, PZ + .013), (1.176, PZ - .010), (1.150, ZF + .014), (1.080, ZF + .008)]
        m.extrude(o, .076, P, 'y', at=(0, yh - .038, 0), b=.002, ang=50); m.cyl(.0155, .078, P, PX, yh - .039, PZ, seg=10, b=0)
    rod(m, RODS[0], 1); rod(m, RODS[1], -1)
def leaves(m, deg):
    m.hinge('hinge_door_r', PX, 0, PZ)
    with m.at(T(PX, 0, PZ), R('Y', deg), T(-PX, 0, -PZ)): leaf(m, True)
    m.hinge('hinge_door_l', -PX, 0, PZ)
    with m.at(T(-PX, 0, PZ), R('Y', -deg), T(PX, 0, -PZ), S(-1, 1, 1)): leaf(m, False)
    m.endhinge()
DOC = 'origin bottom centre; z=0 is the outermost plane of the end (face of the corner fittings, the four fittings are included); the end frame is 0.178 deep, so rails and walls start at z=-0.178 (or behind the posts from z=-0.15). Clear opening x +-1.168, y 0.150..2.745. The leaves are the nodes hinge_door_r and hinge_door_l.'
@model
def iso_doors_hc():
    m = Model('iso_doors_hc', 'container', 'floor', ['iso', 'doors'], extra=dict(note=DOC + ' Open them by turning hinge_door_r about +Y (0..264 degrees) and hinge_door_l about -Y.'), proxy=500); frame(m); leaves(m, 0); return m
@model
def iso_doors_open():
    m = Model('iso_doors_open', 'container', 'floor', ['iso', 'doors'], extra=dict(note=DOC + ' Leaves folded back 264 degrees along the side walls: they cover the walls from z=-0.03 to z=-1.23 and reach x +-1.42.'), proxy=600); frame(m); leaves(m, 264); return m
# ---- markings ---------------------------------------------------------------------------------------------------------------
GEN = os.path.join(CACHE, 'gen')
matdef('stencil@text', 'ffffff', .55, tex=os.path.join(GEN, 'stencil.png'), blend='BLEND'); matdef('signs', 'ffffff', .4, .15, tex=os.path.join(GEN, 'signs.png')); matdef('hazard', 'ffffff', .5, tex=os.path.join(GEN, 'hazard.png'))
def quad(m, mat, x, y, z, w, h, uv, normal='z'):
    """One quad facing +z (centre x, y); uv = (u0, v0, u1, v1) in pixels of a square image, v down."""
    s = 128 if mat == 'hazard' else 512 if mat == 'signs' else 1024; a, b, c, d = uv; U = [(a / s, 1 - d / s), (c / s, 1 - d / s), (c / s, 1 - b / s), (a / s, 1 - b / s)]
    m.mesh([(x - w / 2, y - h / 2, z), (x + w / 2, y - h / 2, z), (x + w / 2, y + h / 2, z), (x - w / 2, y + h / 2, z)], [(0, 1, 2, 3)], mat, uv=[U])
@model
def iso_decals():
    m = Model('iso_decals', 'container', 'floor', ['iso', 'decal'], extra=dict(note='Markings for iso_doors_hc: place at the same transform. White lettering, tint slot "text" for dark letters on a pale container. Do not use with open doors.'), noproxy=True, tex=1024)
    z = ZP + .001; k = .98 / 1024
    quad(m, 'stencil@text', .215 + 435 * k, flat(5), z, 870 * k, 152 * k, (0, 2, 870, 154)); quad(m, 'stencil@text', .215 + 170 * k, flat(4), z, 340 * k, 130 * k, (0, 174, 340, 304)); quad(m, 'stencil@text', .215 + 306 * k * .95, flat(3), z, 612 * k * .95, 190 * k * .95, (0, 322, 612, 512))
    quad(m, 'signs', -.505, flat(1), z, .23, .23 * 300 / 512, (0, 0, 512, 300)); quad(m, 'signs', -.505, flat(5), z, .26, .26 * 212 / 512, (0, 300, 512, 512))
    for sx in (-1, 1): quad(m, 'hazard', sx * .955, 2.846, -.0652, .19, .058, (0, 0, 420, 128))
    return m
@model
def iso_decals_side():
    m = Model('iso_decals_side', 'container', 'wall', ['iso', 'decal'], extra=dict(note='Stacked number for one 72 mm outer face of a side wall corrugation; origin at the bottom centre, 1 mm proud. Tint slot "text".'), noproxy=True, tex=1024)
    quad(m, 'stencil@text', 0, .47, .001, .064, .064 * 976 / 68, (926, 4, 994, 980)); return m

# ---- small steel parts, piers -------------------------------------------------------------------------------------------------
@model
def iso_vent():
    m = Model('iso_vent', 'container', 'wall', ['iso'], proxy=40); w, h, d = .235, .100, .026
    m.extrude(rpoly(rect(w, h, .008, 2, 0, h / 2)), .005, P, b=.0012)
    m.extrude(rpoly(rect(w - .022, h - .022, .006, 2, 0, h / 2)), d - .008, P, at=(0, 0, .004), b=.002, holes=[rect(w - .036, h - .036, 0, 1, 0, h / 2)])
    m.box(w - .034, h - .034, .002, K, 0, h / 2, .006, b=0)
    for i in range(5):
        with m.at(T(0, .0225 + i * .0145, .0145), R('X', 38)): m.box(w - .034, .017, .002, P, b=.0006)
    for sx in (-1, 1):
        for sy in (-1, 1): m.screw(sx * (w / 2 - .0065), h / 2 + sy * (h / 2 - .0065), .005, .0032, .002, G)
    return m
def pier(h):
    m = Model(f'pier_{round(h * 100)}', 'foundation', 'floor', ['foundation'], top=h, proxy=60); C = 'lib_concrete_smooth'; t = h - .036
    # precast pad and pier, cast in one: the pad stays 6 cm above the ground
    m.box(.35, .110, .35, C, 0, -.05, 0, b=.010, base=True); a, b = .125, .112; V = []
    for q, y in ((a, .058), (a, .064), (b, t - .012), (b - .012, t)):
        V += [Vec((x * q / 1., y, z * q / 1.)) for x, z in [(-1, -.86), (-.86, -1), (.86, -1), (1, -.86), (1, .86), (.86, 1), (-.86, 1), (-1, .86)]]
    F = [(r * 8 + (i + 1) % 8, r * 8 + i, (r + 1) * 8 + i, (r + 1) * 8 + (i + 1) % 8) for r in range(3) for i in range(8)] + [tuple(24 + i for i in range(7, -1, -1))]; m.mesh(V, F, C, ang=50)
    m.box(.200, .006, .200, K, 0, t + .003, 0, b=.001)                                  # rubber isolation pad
    m.box(.190, .012, .190, G, 0, t + .012, 0, b=.002); m.box(.165, .018, .165, G, 0, t + .027, 0, b=.002)
    for sx in (-1, 1):
        for sz in (-1, 1): m.screw(sx * .0835, t + .018, sz * .0835, .0085, .011, G, 'y')
    return m
@model
def pier_30(): return pier(.30)
@model
def pier_45(): return pier(.45)
@model
def pier_screw_45():
    m = Model('pier_screw_45', 'foundation', 'floor', ['foundation', 'steel'], top=.45, proxy=80)
    m.cyl(.0445, .40, G, 0, -.05, 0, seg=20, b=0, open=True); m.cyl(.052, .11, G, 0, .315, 0, seg=20, b=.002); m.cyl(.0165, .05, G, 0, .40, 0, seg=12, b=0)
    m.box(.200, .012, .200, G, 0, .444, 0, b=.002); m.cyl(.029, .012, G, 0, .425, 0, seg=6, b=0)
    for a in range(4):
        with m.at(R('Y', 90 * a)): m.extrude([(.050, .350), (.092, .426), (.092, .432), (.030, .432), (.050, .40)], .006, G, 'x', at=(-.003, 0, 0), b=0)
    for y in (.345, .385): m.screw(0, y, .0515, .009, .008, G)
    return m
@model
def skid_beam_100():
    m = Model('skid_beam_100', 'foundation', 'floor', ['foundation', 'steel'], top=.20, proxy=40, extra=dict(note='One metre of 200x150 steel beam along X, open ends: repeat to length.')); w, h, tf, tw, r = .075, .20, .012, .0045, .012
    o = rpoly([(-w, 0, .0015), (w, 0, .0015), (w, tf, .003), (tw, tf, r), (tw, h - tf, r), (w, h - tf, .003), (w, h, .0015), (-w, h, .0015), (-w, h - tf, .003), (-tw, h - tf, r), (-tw, tf, r), (-w, tf, .003)], 0, 2)
    m.extrude(o, 1.0, B, 'x', at=(-.5, 0, 0), ang=50); return m
if __name__ == '__main__': run()
