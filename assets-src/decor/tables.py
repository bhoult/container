"""Tables, desks and nightstands."""
from props import *
OAK, WAL, BLK, PLY = 'lib_oak_light', 'lib_walnut', 'lib_steel_black', 'lib_plywood_birch'
def leg(m, top, foot, r0, r1, mt=OAK, n=14, sq=False):
    """Tapered leg from top (x, y, z) to foot (x, z): sheared, so that it stands flat."""
    x, y, z = top; dx, dz = foot[0] - x, foot[1] - z; p = lathe([(0, 0), (r1 - .002, 0), (r1, .003), (r1 + (r0 - r1) * .6, y * .62), (r0, y)], n) if not sq else rbox(2 * r0, y, 2 * r0, .003, grain='y').move(0, y / 2, 0)
    if sq: p.warp(lambda a, b, c: (a * (r1 + (r0 - r1) * b / y) / r0, b, c * (r1 + (r0 - r1) * b / y) / r0))
    return m.add(p.warp(lambda a, b, c: (a + x + dx * (1 - b / y), b, c + z + dz * (1 - b / y))), mt)
def top_slab(m, w, d, y0, t, mt=OAK, rc=.03, r=.004, tr=.003, n=6, corner=5, seg=2):
    cuts = [-d / 2 + d * (i + random.uniform(-.12, .12)) / n for i in range(1, n)]; return m.add(staves(prism(rrect(w, d, rc, corner), t, r, seg=seg, top_r=tr), 'z', cuts, 'x'), mt, at=(0, y0, 0))
def pull(m, x, y, z, w=.12, mt=BLK, r=.004): m.add(tube(fillet([(x - w / 2, y, z), (x - w / 2, y, z + .026), (x + w / 2, y, z + .026), (x + w / 2, y, z)], .008, 3), r, 8), mt)
def knob(m, x, y, z, r=.013, mt='lib_brass'): m.add(lathe([(0, 0), (r * .55, 0), (r * .42, r * .7), (r * .95, r * 1.2), (r, r * 1.6), (r * .8, r * 1.95), (0, r * 2.05)], 16).rot(90, 0, 0), mt, at=(x, y, z))
def front(m, x0, x1, y0, y1, z, mt, t=.018, off=None, r=.0015): return m.box(x0, x1, y0, y1, z - t, z, mt, r, 'x', off, world=off is not None)

@model('dining_table_160', 'floor', 'table', tags=['dining', 'oak', 'scandinavian'], top=.74)
def _(m):
    top_slab(m, 1.6, .85, .712, .028, rc=.05, r=.012, tr=.003, n=7, corner=6, seg=3); X, Z = .62, .295
    for s in (-1, 1):
        for q in (-1, 1): leg(m, (s * X, .713, q * Z), (s * (X + .075), q * (Z + .055)), .0265, .0155)
        m.box(s * X - .010, s * X + .010, .635, .712, -Z + .02, Z - .02, OAK, .002, 'z'); m.box(-X + .02, X - .02, .635, .712, s * Z - .010, s * Z + .010, OAK, .002, 'x')
@model('dining_table_120', 'floor', 'table', tags=['dining', 'plywood', 'steel'], top=.74)
def _(m):
    top_slab(m, 1.2, .80, .716, .024, PLY, .025, .002, .002, 1)
    for s in (-1, 1):
        P = fillet([(0, .706, -.30), (0, .011, -.36), (0, .011, .36), (0, .706, .30)], .035, 4); m.add(tube(P, .0105, 10), BLK, at=(s * .50, 0, 0)); m.box(s * .50 - .02, s * .50 + .02, .708, .716, -.325, .325, BLK, .001)
        for q in (-1, 1): m.add(cyl(.010, .003, 10, .0005), 'lib_rubber_black', at=(s * .5, -.0002, q * .30))
    m.add(tube([(-.5, .60, 0), (.5, .60, 0)], .008, 10), BLK)
    for s in (-1, 1): m.add(tube([(s * .5, .60, -.31), (s * .5, .60, .31)], .008, 10), BLK)
@model('dining_table_200', 'floor', 'table', tags=['dining', 'walnut', 'live edge'], top=.74)
def _(m):
    n = 34; e = lambda x, s: s * (.432 + .010 * sin(x * 3.1 + s) + .007 * noise.noise(Vector((x * 5, s * 7, 1))) + .004 * noise.noise(Vector((x * 17, s * 9, 2)))); xs = [-.985 + 1.97 * i / n for i in range(n + 1)]
    out = [(-1., e(-1, -1) * .985)] + [(x, e(x, -1)) for x in xs] + [(1., e(1, -1) * .985)] + [(1., e(1, 1) * .985)] + [(x, e(x, 1)) for x in xs[::-1]] + [(-1., e(-1, 1) * .985)]
    m.add(staves(prism(out, .042, .014, seg=2, top_r=.004), 'z', [-.13, .17], 'x'), WAL, at=(0, .698, 0))
    for s in (-1, 1):   # flat steel bar, trapezoid loop
        for a, b in (((-.33, .690), (-.25, .006)), ((.33, .690), (.25, .006))): m.bar((s * .72, a[1], a[0]), (s * .72, b[1], b[0]), .080, .010, BLK, .0015)
        m.box(s * .72 - .04, s * .72 + .04, 0, .010, -.256, .256, BLK, .0015); m.box(s * .72 - .06, s * .72 + .06, .690, .698, -.36, .36, BLK, .001)
@model('dining_table_round_90', 'floor', 'table', tags=['dining', 'round', 'pedestal'], tints={'a': '#e9e4da'}, top=.74)
def _(m):
    m.add(staves(lathe([(0, 0), (.425, 0), (.446, .012), (.45, .020), (.448, .026), (.444, .028), (0, .028)], 72, 'box'), 'z', [-.27, -.15, -.02, .10, .24, .35], 'x'), OAK, at=(0, .712, 0), smooth=40)
    P = curve_prof([(.262, .012), (.235, .024), (.13, .062), (.066, .15), (.048, .30), (.046, .45), (.060, .60), (.105, .682), (.150, .706)], 5); m.add(lathe([(0, 0), (.258, 0), (.264, .004)] + P + [(.155, .712), (0, .712)], 48), 'lib_paint_satin@a', smooth=60)
@model('table_foldown_90', 'wall', 'table', tags=['folding', 'small home', 'plywood'], top=.44, mount=.30)
def _(m):   # shown open: wall rail, hinged leaf, two swing brackets; surface 0.44 above the bottom of the wall panel
    m.box(-.45, .45, .0, .46, 0, .018, PLY, .002, 'x'); m.box(-.45, .45, .40, .422, .018, .118, PLY, .002, 'x'); m.box(-.45, .45, .422, .44, .0, .118, PLY, .002, 'x')
    m.add(tube([(-.44, .431, .121), (.44, .431, .121)], .0045, 8), 'lib_steel_brushed')
    with m.hinge('leaf', (0, .431, .121)): m.add(prism(fillet([(-.45, .124), (.45, .124), (.45, .60), (-.45, .60)], [0, 0, .05, .05], 6, True), .018, .002), PLY, at=(0, .422, 0))
    for s in (-1, 1):
        with m.hinge(f'bracket_{"lr"[s > 0]}', (s * .30, .2, .026)): m.add(prism([(.020, .06), (.020, .418), (.46, .418), (.46, .385), (.052, .06)], .018, .002, 'x', 'z'), PLY, at=(s * .30 - .009, 0, 0)); [m.add(tube([(s * .30, y, .022), (s * .30, y + .05, .022)], .005, 8), 'lib_steel_brushed') for y in (.09, .33)]

@model('coffee_table_a', 'floor', 'table', tags=['coffee', 'round', 'walnut', 'fluted'], top=.36)
def _(m):
    R = .37; m.add(prism(ellipse(R + .008, R + .008, 64), .026, .006, seg=2, top_r=.004), WAL, at=(0, .334, 0)); m.add(cyl(R - .016, .31, 64, .002), WAL, at=(0, .024, 0)); m.add(cyl(R - .05, .024, 40, .001), 'lib_plastic_black'); n = 72
    for i in range(n): a = 360 * i / n; w = tau * R / n * .5 * .96; p = lathe([(w, 0), (w, .306)], 6, arc=pi); p.rot(0, -90, 0); m.add(p.flip() if False else p, WAL, at=(R - .016) and tuple(np.array([sin(rad(a)), 0, cos(rad(a))]) * (R - .016) + np.array([0, .027, 0])), rot=(0, a + 180, 0))
@model('coffee_table_b', 'floor', 'table', tags=['coffee', 'oak', 'shelf'], top=.38)
def _(m):
    top_slab(m, 1.0, .52, .352, .028, rc=.02, r=.004, n=4, corner=4)
    for s in (-1, 1):
        for q in (-1, 1): m.box(s * .455 - .021, s * .455 + .021, 0, .352, q * .215 - .021, q * .215 + .021, OAK, .004, 'y')
        m.box(-.435, .435, .300, .345, s * .215 - .010, s * .215 + .010, OAK, .002, 'x'); m.box(s * .455 - .010, s * .455 + .010, .300, .345, -.195, .195, OAK, .002, 'z'); m.box(s * .455 - .010, s * .455 + .010, .095, .125, -.195, .195, OAK, .002, 'z')
    for i in range(9): z = -.18 + .045 * i; m.box(-.462, .462, .125, .137, z - .0155, z + .0155, OAK, .0015, 'x')
    books_stack(m, .22, .1372, .02, 3, LIGHT, 7)
@model('coffee_table_nest', 'floor', 'table', tags=['coffee', 'nest', 'round'], top=.44)
def _(m):
    for R, h, x, z, mt, t in ((.29, .44, -.13, -.06, 'lib_marble_white', .018), (.21, .355, .24, .13, OAK, .020)):
        with m.at(x, 0, z):
            m.add(lathe([(0, 0), (R - .004, 0), (R, .004), (R, t - .003), (R - .003, t), (0, t)], 56, 'box'), mt, at=(0, h - t, 0)); r = R - .035; m.add(tube(arc_pts((0, h - t - .006, 0), r, 0, 360, 48, 'xz')[:-1], .006, 8, closed=True), BLK); m.add(tube(arc_pts((0, .006, 0), r, 0, 360, 48, 'xz')[:-1], .006, 8, closed=True), BLK)
            for a in (20, 110, 200, 290): m.add(tube([(r * cos(rad(a)), .006, r * sin(rad(a))), (r * cos(rad(a)), h - t - .004, r * sin(rad(a)))], .006, 8), BLK)
@model('side_table_a', 'floor', 'table', tags=['side', 'tray', 'steel'], tints={'a': '#2f3a36'}, top=.50)
def _(m):
    M = 'lib_paint_satin@a'; R = .20; m.add(lathe([(0, 0), (R - .004, 0), (R, .004), (R + .002, .030), (R - .001, .031), (R - .004, .006), (R - .008, .003), (0, .003)], 56), M, at=(0, .497, 0)); m.add(tube([(0, .02, 0), (0, .497, 0)], .011, 14), M); m.add(lathe([(0, 0), (.130, 0), (.133, .003), (.133, .009), (.129, .012), (.018, .016), (.0115, .024), (0, .024)], 48), M)
    m.add(tube(arc_pts((0, .560, 0), .032, 0, 180, 14, 'xy'), .005, 8), M); [m.add(tube([(s * .032, .4985, 0), (s * .032, .562, 0)], .005, 8), M) for s in (-1, 1)]
@model('side_table_b', 'floor', 'table', tags=['side', 'walnut', 'turned'], top=.46)
def _(m): m.add(lathe([(0, 0), (.150, 0), (.155, .005)] + curve_prof([(.155, .012), (.150, .09), (.112, .19), (.104, .24), (.118, .31), (.162, .40), (.172, .440)], 5) + [(.172, .452), (.167, .459), (.160, .460), (0, .460)], 48), WAL, smooth=40)
@model('console_100', 'floor', 'table', tags=['console', 'hall', 'oak'], top=.82)
def _(m):
    top_slab(m, 1.0, .30, .796, .024, rc=.012, n=2, corner=3)
    for s in (-1, 1):
        for q in (-1, 1): m.box(s * .475 - .015, s * .475 + .015, 0, .796, q * .13 - .015, q * .13 + .015, OAK, .004, 'y')
        m.box(s * .475 - .009, s * .475 + .009, .150, .176, -.115, .115, OAK, .002, 'z')
    m.box(-.46, .46, .176, .194, -.140, .140, OAK, .003, 'x'); m.box(-.46, .46, .700, .796, -.140, -.126, OAK, .002, 'x'); m.box(-.460, -.446, .700, .796, -.126, .118, OAK, .001, 'z'); m.box(.446, .460, .700, .796, -.126, .118, OAK, .001, 'z'); m.box(-.446, .446, .700, .710, -.126, .118, OAK, .001, 'x'); o = (2.2, .4)
    for a, b in ((-.458, -.0015), (.0015, .458)): front(m, a, b, .702, .793, .136, OAK, off=o); knob(m, (a + b) / 2, .748, .136, .010)
@model('desk_120', 'floor', 'table', tags=['desk', 'oak', 'steel'], top=.74)
def _(m):
    top_slab(m, 1.2, .60, .716, .024, rc=.015, n=4, corner=4); m.box(-.46, .46, .610, .618, -.26, .27, OAK, .001, 'x'); m.box(-.46, .46, .618, .716, -.27, -.256, OAK, .001, 'x'); [m.box(x - .007, x + .007, .610, .716, -.256, .262, OAK, .001, 'z') for x in (-.453, 0, .453)]; o = (.7, 1.3)
    for a, b in ((-.458, -.0015), (.0015, .458)): front(m, a, b, .612, .713, .280, OAK, off=o); m.box((a + b) / 2 - .05, (a + b) / 2 + .05, .7055, .7135, .2795, .286, BLK, .001)
    for s in (-1, 1):
        P = fillet([(0, .712, -.25), (0, .009, -.25), (0, .009, .25), (0, .712, .25)], .03, 4); m.add(tube(P, .009, 10), BLK, at=(s * .555, 0, 0)); m.box(s * .555 - .012, s * .555 + .012, .710, .716, -.27, .27, BLK, .001)
    m.add(tube([(-.555, .20, -.25), (.555, .20, -.25)], .007, 8), BLK)
@model('desk_wall_120', 'wall', 'table', tags=['desk', 'floating', 'small home'], tints={'a': '#e8e4da'}, top=.13, mount=.61)
def _(m):
    m.box(-.6, .6, .106, .13, 0, .50, OAK, .003, 'x'); m.box(-.6, .6, 0, .016, 0, .44, OAK, .002, 'x'); m.box(-.6, .6, .016, .106, 0, .012, OAK, .001, 'x'); [m.box(x - .008, x + .008, .016, .106, .012, .44, OAK, .001, 'z') for x in (-.592, -.2, .2, .592)]
    for a, b in ((-.582, -.210), (.210, .582)): front(m, a, b, .018, .104, .434, 'lib_paint_satin@a'); knob(m, (a + b) / 2, .061, .434, .009)
    m.box(-.6, .6, .560, .582, 0, .20, OAK, .003, 'x')
    for s in (-1, 1): m.box(s * .56 - .003, s * .56 + .003, .13, .562, .004, .034, BLK, .001); m.box(s * .56 - .003, s * .56 + .003, .554, .560, .004, .17, BLK, .001)
    books_row(m, -.55, -.27, .582, .165, .16, .24, LIGHT + DARK[:4]); y = books_stack(m, .08, .0162, .30, 2, LIGHT, 4); vessel(m, curve_prof([(.030, 0), (.044, .03), (.046, .08), (.030, .13), (.022, .15), (.026, .17)], 4), 'ceramic_sage', (.34, .582, .10), 24)
@model('nightstand_a', 'floor', 'table', tags=['bedside', 'oak'], top=.52)
def _(m):
    top_slab(m, .45, .38, .500, .020, rc=.01, n=3, corner=3); m.box(-.225, .225, .175, .193, -.19, .18, OAK, .002, 'x'); [m.box(s * .225 - s * .018 if s > 0 else -.225, .225 if s > 0 else -.207, .193, .500, -.19, .19, OAK, .002, 'y') for s in (-1, 1)]; m.box(-.207, .207, .193, .500, -.19, -.180, OAK, .001, 'x'); m.box(-.207, .207, .345, .357, -.18, .178, OAK, .001, 'x')
    front(m, -.205, .205, .359, .497, .184, OAK); m.box(-.205, .205, .195, .197, -.18, .17, OAK, .0005, 'x'); knob(m, 0, .43, .184, .011)
    for s in (-1, 1):
        for q in (-1, 1): leg(m, (s * .175, .176, q * .145), (s * .205, q * .165), .017, .011)
    books_stack(m, -.03, .1972, .02, 2, ALL, 9)
@model('nightstand_b', 'floor', 'table', tags=['bedside', 'round', 'painted'], tints={'a': '#5f6b5c'}, top=.50)
def _(m):
    P, R = 'lib_paint_satin@a', .20; m.add(cyl(R, .022, 48, .003, uv='box'), P, at=(0, .478, 0)); m.add(cyl(R, .020, 48, .003, uv='box'), P, at=(0, .10, 0)); m.add(cyl(R - .004, .012, 48, .001, uv='box'), P, at=(0, .315, 0))
    m.add(lathe([(R - .012, 0), (R - .003, 0), (R - .003, .358), (R - .012, .358), (R - .012, 0)], 36, arc=pi * 1.12).rot(0, 180 - 11, 0), P, at=(0, .12, 0), smooth=35)
    q = [(.003 + (R - .016) * cos(t), (R - .016) * sin(t)) for t in np.linspace(rad(11), rad(169), 24)]; m.add(prism([(-(R - .02), .03)][:0] + [(x - .003, z) for x, z in q], .152, .002, seg=1), P, at=(0, .325, 0)); knob(m, 0, .40, R - .018, .012)
    for i in range(3): a = rad(90 + 120 * i); leg(m, (.14 * cos(a), .102, .14 * sin(a)), (.155 * cos(a), .155 * sin(a)), .014, .010, OAK)
@model('nightstand_wall', 'wall', 'table', tags=['bedside', 'floating', 'small home'], top=.18, mount=.36)
def _(m):
    m.box(-.21, .21, .162, .18, 0, .32, WAL, .002, 'x'); m.box(-.21, .21, 0, .016, 0, .32, WAL, .002, 'x'); m.box(-.21, -.194, .016, .162, 0, .32, WAL, .001, 'z'); m.box(.194, .21, .016, .162, 0, .32, WAL, .001, 'z'); m.box(-.194, .194, .016, .162, 0, .010, WAL, .001, 'x'); front(m, -.192, .192, .018, .146, .316, WAL)
