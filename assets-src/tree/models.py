# Models of the Christmas Tree House: what hangs on the tree, what stands in the workshop, and what the toys are made on. All made here, nothing downloaded.
# assets-src/tree/make.sh name...|all
import sys, os, traceback; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../bath'))
import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import kit; from kit import *
kit.RAW = os.path.join(ROOT, 'assets-src/cache/raw/tree'); os.makedirs(kit.RAW, exist_ok=True)
kit.MATS.update({'toy_red': ((.48, .015, .02), .3, 0), 'toy_green': ((.02, .20, .06), .3, 0), 'toy_blue': ((.02, .09, .36), .3, 0), 'toy_yellow': ((.78, .42, .03), .3, 0), 'toy_white': ((.80, .77, .70), .35, 0), 'toy_black': ((.02, .02, .022), .35, 0), 'toy_pink': ((.62, .20, .22), .35, 0), 'toy_wood': ((.52, .34, .17), .5, 0),
 'wrap_red': ((.42, .015, .02), .45, 0), 'wrap_green': ((.015, .16, .06), .45, 0), 'wrap_blue': ((.03, .10, .26), .45, 0), 'wrap_white': ((.78, .75, .68), .5, 0), 'wrap_kraft': ((.40, .26, .14), .8, 0), 'wrap_gold': ((.62, .40, .12), .35, .5), 'ribbon_red': ((.50, .012, .02), .35, 0), 'ribbon_gold': ((.72, .47, .13), .3, .6), 'ribbon_white': ((.82, .80, .75), .4, 0), 'ribbon_green': ((.02, .22, .08), .35, 0),
 'velvet_red': ((.30, .008, .014), .9, 0), 'fur_white': ((.80, .77, .72), 1, 0), 'fur_brown': ((.24, .12, .05), 1, 0), 'fur_tan': ((.50, .33, .18), 1, 0), 'gilt': ((.70, .44, .13), .28, 1), 'skin_paint': ((.66, .38, .26), .4, 0), 'canvas': ((.46, .37, .25), .95, 0), 'ink': ((.03, .03, .05), .8, 0), 'wax_red': ((.35, .01, .015), .4, 0), 'hay': ((.55, .40, .14), 1, 0), 'leaf_fir': ((.018, .085, .028), .7, 0), 'grass_mat': ((.05, .15, .04), 1, 0), 'snow_mat': ((.82, .84, .87), .9, 0), 'emit_bulb': ((1, .62, .25), .5, 0, 1, 7), 'emit_win': ((1, .66, .30), .5, 0, 1, 3)})
OAK, WAL, BLK, BRS, PINE, PLY = 'lib_oak_light', 'lib_walnut', 'lib_steel_black', 'lib_brass', 'lib_pine_boards', 'lib_plywood_birch'; COL = ['toy_red', 'toy_green', 'toy_blue', 'toy_yellow', 'toy_white']; REG = {}
def model(f): REG[f.__name__] = f; return f
CAP = [99]; _l, _c, _p = lathe, cyl, pipe_wall  # round things on crowded shelves get few sides
def lathe(prof, n=32, *a, **k): return _l(prof, min(n, CAP[0]), *a, **k)
def cyl(p0, p1, r, r1=None, n=20, bev=.001): return _c(p0, p1, r, r1, min(n, CAP[0]), bev if CAP[0] > 50 else 0)
def pipe_wall(r, th, y0, y1, n=48, **k): return _p(r, th, y0, y1, min(n, CAP[0]), **k)
def ball(r, at=(0, 0, 0), n=16, s=(1, 1, 1), k=8): bm = lathe([(r * math.sin(pi * i / k), -r * math.cos(pi * i / k)) for i in range(k + 1)], n); bm.transform(T(*at) @ Matrix.Diagonal((*s, 1))); return bm
def star2(r, k=.42, n=5): return [(r * (1 if i % 2 == 0 else k) * math.sin(pi * i / n), r * (1 if i % 2 == 0 else k) * math.cos(pi * i / n)) for i in range(2 * n)]
def bow(m, M, s, mat):
    """A tied bow in the xy plane, `s` = half its width; the knot at the origin."""
    for q in (-1, 1):
        for a, l in ((18, 1.0), (-14, .8)): m.add(pipe_wall(.30 * s, .030 * s, -.17 * s, .17 * s, n=18, bev=.004 * s), mat, M=M @ RZ(q * a) @ T(q * .50 * s * l, 0, 0) @ Matrix.Diagonal((1.65 * l, .85, 1, 1)) @ RX(90))
        m.add(bar([(0, -.05 * s, .02 * s), (q * .22 * s, -.40 * s, .05 * s), (q * .48 * s, -.75 * s, .02 * s)], .22 * s, .02 * s, 0, (0, 0, 1)), mat, M=M.copy())
    m.add(ball(.17 * s, (0, 0, .04 * s), 12, (1, 1, .8)), mat, M=M.copy())
def gift(m, M, w, h, d, col, rib, flat=True):
    """A wrapped present on its bottom, ribbon both ways, a bow on top."""
    m.add(box(w, h, d, r=.006, seg=2), col, M=M.copy()); t = .003; b = max(.018, min(w, d) * .11)
    for a, c in ((w, b), (b, d)): m.add(bx(-a / 2 - (t if a == w else 0), .001, -c / 2 - (t if c == d else 0), a / 2 + (t if a == w else 0), h + t, c / 2 + (t if c == d else 0), 0), rib, M=M.copy())
    if flat: bow(m, M @ T(0, h + .012, 0) @ RY(35) @ RX(-78), min(w, d, .5) * .36, rib)
WR = [('wrap_red', 'ribbon_gold'), ('wrap_green', 'ribbon_red'), ('wrap_white', 'ribbon_red'), ('wrap_blue', 'ribbon_white'), ('wrap_kraft', 'ribbon_green'), ('wrap_gold', 'ribbon_red'), ('wrap_red', 'ribbon_white'), ('wrap_green', 'ribbon_gold')]

# ---------------------------------------------------------------- on the tree
@model
def tree_star():
    m = Model('tree_star', 'decor', 'floor', 'christmas star tree top gold bulbs', proxy=200, note='Gold star for the top of the tree house, 2.4 m across with bulbs along its edges, on a mast; 3.6 m high over all, foot plate 0.5 m.')
    c = Vector((0, 2.35, 0)); m.add(cyl((0, 0, 0), (0, .03, 0), .25, n=24, bev=.004), BLK); m.add(cyl((0, .03, 0), (0, 1.75, 0), .055, .040, n=16), BLK)
    for a in (0, 120, 240): m.add(cyl(RY(a) @ Vector((.21, .03, 0)), (0, .75, 0), .014, n=8, bev=0), BLK)
    P = star2(1.22, .44); n = len(P)
    for f in (1, -1):
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; bm = bmesh.new(); q = [bm.verts.new((c.x + a[0], c.y + a[1], 0)), bm.verts.new((c.x + b[0], c.y + b[1], 0)), bm.verts.new((c.x, c.y, .30 * f))]; bm.faces.new(q if f < 0 else q[::-1]); bm.normal_update(); [fa.normal_flip() for fa in bm.faces if fa.normal.z * f < 0]; m.add(bm, 'gilt', smooth=5)
    for i in range(n):
        a, b = Vector((*P[i], 0)) + c, Vector((*P[(i + 1) % n], 0)) + c; m.add(cyl(a, b, .022, n=8, bev=0), 'gilt')
        for k in range(5): m.add(ball(.038, a + (b - a) * (k + .5) / 5, 8, k=5), 'emit_bulb')
    m.light((0, 2.35, .75), 1500, 2300); m.light((0, 2.35, -.75), 1500, 2300); return m
def bauble(name, col, r, bands):
    m = Model(name, 'decor', 'ceiling', 'christmas ornament ball bauble outside', tints={'a': col}, proxy=60, note=f'Glass-like ball {2 * r:.2f} m across that hangs {2 * r + .34:.2f} m down from its hook, for outside.')
    y = -.34 - r; m.add(ball(r, (0, y, 0), 26, k=13), 'lib_enamel@a', smooth=60); m.add(lathe([(0, 0), (.09, 0), (.10, .01), (.10, .10), (.085, .12), (.03, .13), (.028, .16), (0, .16)], 20, (0, y + r - .02, 0)), 'gilt'); m.add(cyl((0, y + r + .12, 0), (0, 0, 0), .008, n=8, bev=0), BLK)
    for h, w in bands: a = math.asin(h); m.add(lathe([(r * math.cos(b) * 1.006, r * math.sin(b) * 1.006) for b in np.linspace(a - w, a + w, 3)] , 26, (0, y, 0)), 'gilt', smooth=60)
    return m
@model
def bauble_large(): return bauble('bauble_large', '#a30f1c', .40, [(0, .10), (.42, .03), (-.42, .03)])
@model
def bauble_small(): return bauble('bauble_small', '#c99a3a', .27, [(0, .06)])
@model
def garland_200():
    m = Model('garland_200', 'decor', 'wall', 'christmas garland fir bow red', proxy=60, note='Fir garland 2.0 m long that hangs 0.35 m in a bow between two points on a wall, with a red bow at each end; the origin is the middle at the height of its ends.')
    rnd = random.Random(4); f = lambda t: Vector((t, -.32 * (1 - t * t), .07)); N = 34; m.add(tube([f(-1 + 2 * i / 12) for i in range(13)], .022, n=4), 'leaf_fir'); bm = bmesh.new()
    for i in range(N * 17):
        t = rnd.uniform(-1, 1); p = f(t); a = rnd.uniform(0, 2 * pi); d = Vector((rnd.choice((-1, 1)) * rnd.uniform(.4, 1), math.cos(a), math.sin(a) if math.sin(a) > -.3 else .2)).normalized(); l = rnd.uniform(.07, .12); s = d.cross(Vector((rnd.random(), rnd.random(), rnd.random()))).normalized() * .009; bm.faces.new([bm.verts.new(v) for v in (p - s, p + s, p + d * l)])
    m.add(bm, 'leaf_fir', smooth=180); [m.add(ball(.026, f(t) + Vector((0, -.03, .06)), 7, k=4), ('toy_red', 'gilt')[i % 2]) for i, t in enumerate(np.linspace(-.8, .8, 9))]
    CAP[0] = 8; [bow(m, T(q, -.01, .11), .15, 'ribbon_red') for q in (-1, 1)]; CAP[0] = 99
    return m
@model
def candy_cane_120():
    m = Model('candy_cane_120', 'decor', 'floor', 'christmas candy cane striped', proxy=60, note='Striped stick of candy with a crook, 1.2 m high, on a small foot.'); P = [Vector((0, y, 0)) for y in np.linspace(.02, .95, 40)] + [Vector((.16 - .16 * math.cos(a), .95 + .16 * math.sin(a), 0)) for a in np.linspace(0, pi * 1.05, 26)[1:]]; r = .036; n = 16
    for w, col in ((0, 'toy_red'), (1, 'toy_white')):
        bm = bmesh.new(); L = 0; R = []; u = Vector((1, 0, 0))
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); L += (p - P[i - 1]).length if i else 0; z = Vector((0, 0, 1)); x = t.cross(z); R.append([p + (x * math.cos(2 * pi * j / n + L * 22) + z * math.sin(2 * pi * j / n + L * 22)) * r for j in range(n + 1)])
        V = [[bm.verts.new(q) for q in ring] for ring in R]
        for i in range(len(P) - 1):
            for j in range(n):
                if (j // 4) % 2 == w: bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); c = R[5][0] - P[5]; fa = min(bm.faces, key=lambda q: abs(q.calc_center_median().y - .3)); out = fa.calc_center_median() - Vector((0, fa.calc_center_median().y, 0))
        if fa.normal.dot(out) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        m.add(bm, col, smooth=70)
    m.add(ball(r * .98, P[-1], 12, k=6), 'toy_white'); m.add(cyl((0, 0, 0), (0, .025, 0), .13, n=28, bev=.005), 'lib_enamel@a'); m.meta['tints'] = {'a': '#1c4a2c'}; return m

# ---------------------------------------------------------------- presents
@model
def gifts_a():
    m = Model('gifts_a', 'decor', 'floor', 'christmas gifts presents stack', proxy=80, note='A heap of seven presents, about 1.1 x 0.8 m, 0.75 high.')
    for i, (x, y, z, w, h, d, a) in enumerate(((-.28, 0, -.10, .46, .34, .40, 6), (.24, 0, -.14, .42, .26, .34, -8), (.02, 0, .24, .36, .18, .26, 14), (-.24, .345, -.10, .32, .22, .28, -12), (.24, .265, -.14, .30, .30, .26, 10), (.44, 0, .20, .22, .22, .22, 25), (-.42, 0, .26, .20, .14, .24, -20))): gift(m, T(x, y, z) @ RY(a), w, h, d, *WR[i])
    return m
@model
def gifts_b():
    m = Model('gifts_b', 'decor', 'floor', 'christmas gifts presents tower', proxy=60, note='Four presents on each other, 0.5 x 0.45 m, 1.05 high.')
    y = 0
    for i, (w, h, d, a) in enumerate(((.48, .34, .42, 4), (.40, .26, .36, -9), (.32, .20, .28, 12), (.20, .16, .18, -20))): gift(m, T(0, y, 0) @ RY(a), w, h, d, *WR[(i * 3 + 1) % 8], flat=i == 3); y += h + .003
    return m
@model
def gift_giant():
    m = Model('gift_giant', 'decor', 'floor', 'christmas gift giant present outside', tints={'a': '#a3121e', 'b': '#e2b34c'}, proxy=40, note='A present as big as a shed: 1.6 x 1.6 m, 1.5 high with a bow on top, for under the tree. Painted boards and sheet metal ribbon.')
    m.add(bx(-.78, .02, -.78, .78, 1.22, .78, .02, 2), 'lib_paint_satin@a'); m.add(bx(-.83, 1.10, -.83, .83, 1.28, .83, .02, 2), 'lib_paint_satin@a')
    for a in (0, 90): M = RY(a); m.add(bx(-.14, .02, -.79, .14, 1.12, .79, .004), 'lib_enamel@b', M=M.copy()); m.add(bx(-.14, 1.09, -.842, .14, 1.292, .842, .004), 'lib_enamel@b', M=M.copy())
    for a in (45, -45): bow(m, T(0, 1.40, 0) @ RY(a) @ RX(-35), .46, 'lib_enamel@b')
    return m

# ---------------------------------------------------------------- toys
def teddy(m, M, s, fur='fur_brown', muz='fur_tan', rib='ribbon_red', seg=(18, 10)):
    M = M @ Matrix.Scale(s, 4); A = lambda r, at, k=(1, 1, 1), c=fur: m.add(roughen(ball(r, at, seg[0], k, seg[1]), .006, 30), c, M=M.copy(), smooth=80)  # sitting, 1 high
    A(.27, (0, .27, 0), (1, 1.1, .92)); A(.16, (0, .30, .15), (1.05, 1.15, .8), muz); A(.215, (0, .73, .02), (1.08, .98, 1)); A(.095, (0, .68, .20), (1.15, .85, .9), muz); A(.105, (0, .97, 0), (0, 0, 0)) if 0 else None
    for q in (-1, 1): A(.080, (q * .175, .90, .0), (1, 1, .55)); A(.048, (q * .178, .895, .035), (1, 1, .5), muz); A(.105, (q * .27, .42, .12), (.85, 1.5, .85)); A(.115, (q * .20, .10, .26), (.9, .9, 1.75)); A(.082, (q * .205, .11, .455), (1, 1.1, .3), muz); m.add(ball(.024, (q * .080, .775, .205), 10, k=6), 'toy_black', M=M.copy())
    m.add(ball(.032, (0, .715, .285), 10, (1.3, .8, .8), 6), 'toy_black', M=M.copy()); bow(m, M @ T(0, .53, .205) @ RX(-10), .14, rib)
def car(m, M, s, c):
    M = M @ Matrix.Scale(s, 4); m.add(prism([(-.5, .12), (.5, .12), (.5, .32), (.28, .36), (.12, .58), (-.30, .58), (-.44, .36), (-.5, .34)], -.21, .21, 'xy', .04, 2), c, M=M.copy())
    for x in (-.29, .29):
        for z in (-.22, .22): m.add(cyl((x, .13, z - .04), (x, .13, z + .04), .13, n=18, bev=.01), 'toy_black', M=M.copy()); m.add(cyl((x, .13, z - .045), (x, .13, z + .045), .06, n=12, bev=.004), 'toy_yellow', M=M.copy())
    for z in (-.213, .213): m.add(bx(-.24, .38, z - .002, .06, .53, z + .002, 0), 'toy_white', M=M.copy())
def loco(m, M, s, c='toy_red'):
    M = M @ Matrix.Scale(s, 4); m.add(bx(-.5, .13, -.16, .5, .20, .16, .01), 'toy_black', M=M.copy()); m.add(cyl((-.12, .37, 0), (.46, .37, 0), .15, n=20, bev=.015), c, M=M.copy()); m.add(bx(-.48, .20, -.17, -.12, .68, .17, .015), 'toy_green', M=M.copy()); m.add(bx(-.53, .68, -.21, -.07, .73, .21, .012, 2), 'toy_yellow', M=M.copy()); m.add(lathe([(0, 0), (.045, 0), (.04, .10), (.075, .20), (.075, .22), (0, .22)], 14, (.33, .50, 0)), 'toy_black', M=M.copy()); m.add(ball(.055, (.10, .52, 0), 12, k=6), 'gilt', M=M.copy()); m.add(cyl((.46, .37, 0), (.48, .37, 0), .10, n=16), 'gilt', M=M.copy())
    for x, r in ((-.34, .13), (-.05, .13), (.20, .09), (.40, .09)):
        for z in (-.18, .18): m.add(cyl((x, r, z - .025), (x, r, z + .025), r, n=18, bev=.006), 'toy_yellow' if r > .1 else 'toy_blue', M=M.copy())
def wagon(m, M, s, c, load=None):
    M = M @ Matrix.Scale(s, 4); m.add(bx(-.40, .13, -.16, .40, .19, .16, .01), 'toy_black', M=M.copy()); m.add(bx(-.38, .19, -.17, .38, .42, .17, .012), c, M=M.copy()); [m.add(ball(.075, (x, .44, z), 10, k=6), COL[i % 5], M=M.copy()) for i, (x, z) in enumerate(((-.25, .05), (-.08, -.05), (.10, .06), (.26, -.04)))]
    for x in (-.25, .25):
        for z in (-.18, .18): m.add(cyl((x, .09, z - .025), (x, .09, z + .025), .09, n=14, bev=.006), 'toy_yellow', M=M.copy())
    m.add(cyl((.38, .15, 0), (.56, .15, 0), .015, n=6, bev=0), 'toy_black', M=M.copy())
def blocks(m, M, s, rnd, n=6):
    k = 0
    for lv, c in enumerate((3, 2, 1)):
        for i in range(c):
            if k < n: m.add(box(.98, .98, .98, ((i - (c - 1) / 2) * 1.04, lv, 0), .07, 2), COL[rnd.randrange(5)], M=M @ Matrix.Scale(s, 4) @ T(0, 0, rnd.uniform(-.1, .1)) @ RY(rnd.uniform(-6, 6))); k += 1
def drum(m, M, s, c='toy_red'):
    M = M @ Matrix.Scale(s, 4); m.add(cyl((0, .06, 0), (0, .60, 0), .46, n=28, bev=0), c, M=M.copy())
    for y in (.0, .56): m.add(pipe_wall(.49, .05, y, y + .10, n=28), 'toy_yellow', M=M.copy())
    m.add(cyl((0, .05, 0), (0, .625, 0), .44, n=28), 'toy_white', M=M.copy()); [m.add(cyl(RY(a) @ Vector((.475, .10, 0)), RY(a + 22.5) @ Vector((.475, .56, 0)), .012, n=5, bev=0), 'toy_white', M=M.copy()) for a in np.arange(0, 360, 45)]; [m.add(cyl(RY(a + 22.5) @ Vector((.475, .56, 0)), RY(a + 45) @ Vector((.475, .10, 0)), .012, n=5, bev=0), 'toy_white', M=M.copy()) for a in np.arange(0, 360, 45)]
def top(m, M, s): M = M @ Matrix.Scale(s, 4) @ RZ(12); m.add(lathe([(0, 0), (.03, .05), (.40, .42), (.42, .50), (.30, .60)], 24), 'toy_blue', M=M.copy()); m.add(lathe([(0, .60), (.30, .60), (.10, .70), (.05, .74), (.04, 1.0), (.07, 1.03), (0, 1.06)], 24), 'toy_yellow', M=M.copy()); m.add(lathe([(.415, .40), (.435, .45), (.425, .51)], 24), 'toy_red', M=M.copy())
def rocket(m, M, s): M = M @ Matrix.Scale(s, 4); m.add(lathe([(0, .10), (.12, .10), (.17, .35), (.15, .70), (.08, .92), (0, 1.02)], 18), 'toy_white', M=M.copy(), smooth=50); m.add(lathe([(.155, .70), (.085, .92), (0, 1.04)], 18), 'toy_red', M=M.copy(), smooth=50); [m.add(prism([(.12, .40), (.32, .12), (.32, 0), (.12, .14)], -.015, .015, 'xy', .005), 'toy_red', M=M @ RY(a)) for a in (0, 120, 240)]; m.add(cyl((0, .58, .13), (0, .58, .17), .055, n=14), 'toy_blue', M=M.copy())
def boat(m, M, s): M = M @ Matrix.Scale(s, 4); m.add(loft([[(x * k, y, z * k) for x, z in ((-.5, 0), (-.42, .13), (.1, .19), (.38, .12), (.55, 0), (.38, -.12), (.1, -.19), (-.42, -.13))] for y, k in ((0, .72), (.16, 1), (.18, 1))], cap0='ngon', cap1='ngon'), 'toy_blue', M=M.copy()); m.add(cyl((.02, .16, 0), (.02, .98, 0), .018, n=8, bev=0), 'toy_wood', M=M.copy()); m.add(prism([(.05, .26), (.44, .26), (.05, .92)], -.006, .006, 'xy', 0), 'toy_white', M=M.copy()); m.add(prism([(-.01, .26), (-.36, .26), (-.01, .78)], -.006, .006, 'xy', 0), 'toy_red', M=M.copy())
def nutcracker(m, M, s, coat='toy_red', legs='toy_blue'):
    M = M @ Matrix.Scale(s, 4); A = lambda bm, c, **k: m.add(bm, c, M=M.copy(), **k)  # 1 high
    A(cyl((0, 0, 0), (0, .05, 0), .17, n=28, bev=.008), 'toy_green')
    for q in (-1, 1):
        A(bx(q * .06 - .042, .05, -.05, q * .06 + .042, .085, .095, .012, 2), 'toy_black'); A(cyl((q * .06, .07, 0), (q * .06, .23, 0), .042, .046, n=16), 'toy_black'); A(cyl((q * .06, .23, 0), (q * .06, .36, 0), .043, .050, n=16), legs)
        A(cyl((q * .155, .58, 0), (q * .175, .40, .015), .036, .030, n=14, bev=.006), coat); A(ball(.032, (q * .177, .375, .018), 10, k=6), 'toy_white'); A(lathe([(0, 0), (.055, 0), (.058, .012), (.03, .035), (0, .04)], 16, (q * .15, .585, 0)), 'gilt'); A(cyl((q * .168, .435, .011), (q * .171, .415, .013), .036, n=14), 'gilt')
    A(lathe([(0, .34), (.118, .345), (.112, .42), (.105, .45), (.122, .56), (.10, .605), (0, .61)], 24), coat, smooth=45); A(lathe([(.108, .425), (.114, .43), (.114, .455), (.106, .46)], 24), 'toy_black'); A(bx(-.022, .422, .100, .022, .462, .118, .003), 'gilt'); [A(ball(.010, (x, y, .112 + (.004 if y > .52 else 0)), 8, k=5), 'gilt') for x in (-.035, .035) for y in (.49, .525, .56)]
    A(cyl((0, .605, 0), (0, .765, 0), .082, .086, n=24, bev=.006), 'skin_paint'); A(ball(.018, (0, .70, .088), 10, k=6), 'skin_paint'); [A(ball(.012, (q * .034, .722, .080), 8, k=5), 'toy_white') for q in (-1, 1)]; [A(ball(.007, (q * .034, .722, .0895), 8, k=5), 'toy_black') for q in (-1, 1)]; [A(bx(q * .034 - .018, .742, .078, q * .034 + .018, .750, .090, .002), 'toy_black') for q in (-1, 1)]
    A(prism([(-.045, .678), (0, .690), (.045, .678), (.030, .664), (0, .672), (-.030, .664)], .078, .096, 'xy', .003), 'fur_white'); A(bx(-.034, .640, .074, .034, .660, .0885, .002), 'toy_white'); [A(bx(x - .0008, .640, .088, x + .0008, .660, .0892, 0), 'toy_black') for x in (-.022, -.011, 0, .011, .022)]; A(prism([(-.036, .635), (.036, .635), (.018, .56), (0, .545), (-.018, .56)], .066, .098, 'xy', .006), 'fur_white')
    A(lathe([(.083, .620), (.098, .63), (.100, .76), (.084, .77)], 24, a0=0), 'fur_white') if 0 else None; A(bx(-.092, .625, -.092, .092, .765, -.030, .02, 2), 'fur_white'); A(cyl((0, .762, 0), (0, .965, 0), .090, .104, n=24, bev=.006), 'toy_black'); A(pipe_wall(.100, .02, .758, .782, n=24), 'gilt'); A(prism([(-.07, .775), (.07, .775), (.06, .785), (-.06, .785)], .08, .145, 'xy', .002), 'toy_black'); A(prism([(x, y + .88) for x, y in star2(.036)], .096, .112, 'xy', .002), 'gilt'); A(lathe([(0, .96), (.03, .97), (.036, 1.03), (0, 1.09)], 12), 'toy_red', smooth=60)
@model
def teddy_big():
    m = Model('teddy_big', 'decor', 'floor', 'toy teddy bear plush', proxy=120, note='A big teddy bear that sits, 0.75 m high, with a red bow.'); teddy(m, T(0, 0, -.06), .75); return m
@model
def nutcracker_150():
    m = Model('nutcracker_150', 'decor', 'floor', 'christmas nutcracker soldier', proxy=120, note='Painted wooden nutcracker soldier, 1.63 m high on a round base of 0.51 m.'); nutcracker(m, T(), 1.5); return m
@model
def rocking_horse():
    m = Model('rocking_horse', 'decor', 'floor', 'toy rocking horse', proxy=120, note='Painted rocking horse on green rockers, 1.05 m long, 0.36 wide, 0.92 high.')
    for z in (-.15, .15):
        arc = [(math.sin(a) * 1.05, 1.05 - math.cos(a) * 1.05) for a in np.linspace(-.50, .50, 15)]; m.add(prism(arc + [(x * .965, y + .045) for x, y in arc[::-1]], z - .018, z + .018, 'xy', .004), 'toy_green')
        for x0, x1 in ((-.24, -.34), (.20, .32)): m.add(cyl((x0, .50, z * .55), (x1, .06, z), .045, .024, n=12), 'toy_white')
    for x in (-.40, .40): m.add(cyl((x, .115, -.17), (x, .115, .17), .014, n=10), OAK)
    m.add(ball(.17, (-.02, .56, 0), 20, (1.75, .92, .82), 12), 'toy_white', smooth=70); m.add(prism([(.12, .58), (.27, .52), (.36, .72), (.42, .82), (.38, .93), (.28, .92), (.16, .76)], -.062, .062, 'xy', .03, 3), 'toy_white', smooth=50); m.add(prism([(.33, .92), (.30, .82), (.50, .68), (.56, .70), (.55, .76), (.42, .92)], -.052, .052, 'xy', .025, 3), 'toy_white', smooth=50)
    for q in (-1, 1): m.add(prism([(.31, .91), (.35, .91), (.335, .985)], q * .032 - .009, q * .032 + .009, 'xy', .003), 'toy_white'); m.add(ball(.012, (.43, .835, q * .050), 8, k=5), 'toy_black')
    m.add(prism([(.10, .72), (.25, .93), (.30, .985), (.34, .96), (.30, .93), (.20, .78), (.13, .66)], -.02, .02, 'xy', .006, 2), 'fur_brown'); m.add(tube([(-.30, .62, 0), (-.40, .62, 0), (-.46, .50, 0), (-.45, .34, 0)], .03, n=10, fil=.06, prof=lambda t: .018 + .024 * math.sin(pi * min(1, t * 1.1))), 'fur_brown'); m.add(prism([(-.17, .70), (-.14, .745), (-.02, .715), (.08, .755), (.11, .70), (.08, .58), (-.14, .58)], -.146, .146, 'xy', .012, 2), 'velvet_red'); m.add(cyl((.33, .84, -.16), (.33, .84, .16), .012, n=10), OAK); [m.add(tube([(.36, .84, q * .058), (.46, .80, q * .056), (.53, .72, q * .056)], .005, n=6), 'toy_red') for q in (-1, 1)]; return m

# ---------------------------------------------------------------- the workshop
def tools(m, M, rnd=None):
    pass
@model
def toy_bench_200():
    m = Model('toy_bench_200', 'furniture', 'floor', 'workshop bench toys tools elf', top=.86, proxy=400, note='Workbench 2.0 x 0.75 m, 0.86 high, with a vice, half made toys, brushes and paint. One stands on the +Z side.'); rnd = random.Random(2); y = .86
    for x in (-.88, .88):
        for z in (-.28, .28): m.add(bx(x - .045, 0, z - .045, x + .045, .79, z + .045, .004), OAK, grain='y')
        m.add(bx(x - .035, .16, -.24, x + .035, .24, .24, .003), OAK, grain='z')
    for z in (-.30, .30): m.add(bx(-.84, .68, z - .02, .84, .79, z + .02, .003), OAK, grain='x')
    m.add(bx(-.90, .24, -.27, .90, .265, .27, .003), OAK, grain='x'); m.add(bx(-1.0, .79, -.375, 1.0, y, .375, .006, 2), 'lib_pine_boards', grain='x'); m.add(bx(-1.0, y, -.375, 1.0, y + .09, -.355, .003), OAK, grain='x')
    m.add(bx(.62, .66, .376, .92, .85, .43, .006), OAK); m.add(cyl((.77, .74, .43), (.77, .74, .56), .014, n=10), BLK); m.add(cyl((.66, .74, .55), (.88, .74, .55), .008, n=8), OAK)
    for i in range(5): m.add(box(.18, .16, .24, (-.72 + i * .34, .266, rnd.uniform(-.05, .05)), .004), rnd.choice(['wrap_kraft', PINE, 'toy_green', 'wrap_kraft']))
    loco(m, T(-.62, y, -.10) @ RY(12), .34); wagon(m, T(-.25, y, -.04) @ RY(8), .32, 'toy_wood')  # one engine painted, one wagon still bare
    nutcracker(m, T(.15, y, -.18) @ RY(-10), .34); m.add(ball(.05, (.36, y + .05, -.05), 14), 'toy_wood'); car(m, T(.62, y, -.14) @ RY(-22), .28, 'toy_blue'); blocks(m, T(.40, y, .20) @ RY(20), .052, rnd)
    for i, c in enumerate(('toy_red', 'toy_green', 'toy_yellow', 'toy_blue')): x = -.12 + .10 * i; m.add(cyl((x, y, .16), (x, y + .075, .16), .036, n=18, bev=.002), 'lib_steel_galvanized'); m.add(cyl((x, y + .066, .16), (x, y + .0765, .16), .033, n=18, bev=0), c)
    m.add(cyl((-.31, y, .20), (-.31, y + .10, .20), .038, n=18), 'lib_ceramic_white')
    for i in range(6): a = i * 60; d = Vector((math.cos(rad(a)) * .03, .16 + .02 * (i % 3), math.sin(rad(a)) * .03)); p = Vector((-.31, y + .06, .20)); m.add(cyl(p, p + d, .004, n=6, bev=0), 'toy_wood'); m.add(cyl(p + d, p + d * 1.16, .006, .002, n=6, bev=0), COL[i % 5])
    m.add(cyl((-.80, y + .013, .22), (-.52, y + .013, .28), .013, n=10), OAK); m.add(bx(-.045, -.016, -.014, .045, .020, .014, .003), BLK, M=T(-.51, y + .015, .283) @ RY(-12) @ RY(90)); m.add(prism([(-.13, 0), (.13, -.02), (.13, .055), (-.13, .035)], 0, .002, 'xz', 0), 'lib_steel_brushed', M=T(.72, y + .001, .22)); m.add(bx(.86, y, .18, .95, y + .02, .27, .008, 2), 'toy_red')
    for i in range(26): m.add(tube([(0, 0, 0), (.012, .010, 0), (.024, 0, .004), (.012, .002, .010)], .002, n=4), 'toy_wood', M=T(rnd.uniform(-.9, .9), y + .001, rnd.uniform(.05, .34)) @ RY(rnd.uniform(0, 360)))
    return m
@model
def tool_wall_180():
    m = Model('tool_wall_180', 'decor', 'wall', 'workshop tools pegboard saw hammer', proxy=120, note='Birch board 1.80 x 0.90 m with hand tools hung on it; the origin is the middle of its lower edge.'); rnd = random.Random(5); z = .018
    m.add(bx(-.90, 0, 0, .90, .90, .016, .003), PLY); m.add(bx(-.88, .10, .016, .88, .125, .11, .003), OAK, grain='x')
    for i in range(9): x = -.80 + i * .10; h = .10 + .012 * (i % 4); c = COL[i % 5]; m.add(cyl((x, .125, .065), (x, .125 + .10, .065), .015, .012, n=10), c); m.add(cyl((x, .225, .065), (x, .225 + h, .065), .004, n=6, bev=0), 'lib_steel_brushed')
    for i in range(6): x = .18 + i * .12; m.add(cyl((x, .125, .06), (x, .20, .06), .034, n=16, bev=.002), 'lib_steel_galvanized'); m.add(cyl((x, .20, .06), (x, .205, .06), .032, n=16, bev=0), COL[(i * 2) % 5])
    saw = lambda x, y, a, l: (m.add(prism([(0, 0), (l, .035), (l, .075), (0, .13)], 0, .003, 'xy', 0), 'lib_steel_brushed', M=T(x, y, z + .01) @ RZ(a)), m.add(prism([(-.13, -.01), (.01, -.02), (.02, .14), (-.05, .16), (-.12, .11)], -.004, .016, 'xy', .006, 2), WAL, M=T(x, y, z + .01) @ RZ(a)))
    saw(-.62, .68, 0, .42); saw(-.62, .46, 0, .34)
    for i in range(4): x = .02 + i * .115; l = .26 + .03 * (i % 2); m.add(cyl((x, .80 - l, .045), (x, .82, .045), .012, n=10), OAK if i % 2 else 'toy_red'); m.add(bx(x - .055, .80, .030, x + .045, .835, .060, .005), BLK)
    for i in range(5): x = .52 + i * .075; l = .16 + .03 * i; m.add(bx(x - .010, .80 - l, z, x + .010, .82, z + .006, .002), 'lib_steel_brushed'); m.add(pipe_wall(.022, .009, 0, .006, n=14), 'lib_steel_brushed', M=T(x, .80 - l, z) @ RX(90)); m.add(pipe_wall(.020, .008, 0, .006, n=14), 'lib_steel_brushed', M=T(x, .825, z) @ RX(90))
    m.add(prism([(-.16, 0), (.16, 0), (-.16, .24)], 0, .006, 'xy', 0), 'toy_wood', M=T(.70, .30, z)) if 0 else None; m.add(pipe_wall(.075, .012, 0, .02, n=24), 'toy_yellow', M=T(-.02, .40, z) @ RX(90)); m.add(pipe_wall(.060, .010, 0, .03, n=24), 'toy_green', M=T(.19, .40, z) @ RX(90)); return m
def toy_shelf(name, W, seed, note):
    m = Model(name, 'storage', 'wall', 'toys shelf workshop christmas', tints={'a': '#7c1520'}, proxy=600, note=note); CAP[0] = 9; D, HH = .36, 2.10; t = .026; rnd = random.Random(seed); F = 'lib_paint_satin@a'
    for q in (-1, 1): x = q * (W / 2 - t / 2); m.add(bx(x - t / 2, 0, 0, x + t / 2, HH, D, .003), F, grain='y')
    m.add(bx(-W / 2 + t, .06, .002, W / 2 - t, HH - .02, .012, 0), PINE, grain='y'); m.add(bx(-W / 2 - .02, HH, 0, W / 2 + .02, HH + .04, D + .02, .006, 2), F); ys = [.06, .50, .92, 1.32, 1.70]
    for y in ys: m.add(bx(-W / 2 + t, y, .012, W / 2 - t, y + t, D - .004, .002), F)
    m.add(bx(-W / 2 + t, 0, D - .05, W / 2 - t, .06, D - .03, .002), F)
    for si, y in enumerate(ys):
        hh = (ys + [HH])[si + 1] - y - t - .02; x = -W / 2 + t + .03
        while x < W / 2 - t - .10:
            k = rnd.choice(['teddy', 'car', 'loco', 'blocks', 'drum', 'top', 'rocket', 'boat', 'nut', 'gift', 'balls', 'gift']); s = min(hh, .34); w = {'teddy': .62 * s, 'car': .30, 'loco': .32, 'blocks': .20, 'drum': .24, 'top': .20, 'rocket': .60 * s, 'boat': .30, 'nut': .42 * s, 'gift': .24, 'balls': .24}[k]
            if x + w > W / 2 - t - .02: break
            M = T(x + w / 2, y + t + .001, .18) @ RY(rnd.uniform(-10, 10)); c = rnd.choice(COL[:4])
            if k == 'teddy': teddy(m, M @ T(0, 0, -.04), min(s, .33) * .95, *rnd.choice([('fur_brown', 'fur_tan'), ('fur_tan', 'fur_white'), ('fur_white', 'fur_tan')]), rnd.choice(['ribbon_red', 'ribbon_green']), (10, 6))
            elif k == 'car': car(m, M, .28, c)
            elif k == 'loco': loco(m, M, .30, c)
            elif k == 'blocks': blocks(m, M, .060, rnd)
            elif k == 'drum': drum(m, M, .22, c)
            elif k == 'top': top(m, M, .22)
            elif k == 'rocket': rocket(m, M, s * .92)
            elif k == 'boat': boat(m, M, .28)
            elif k == 'nut': nutcracker(m, M, s * .88, rnd.choice(['toy_red', 'toy_blue', 'toy_green']), rnd.choice(['toy_white', 'toy_blue']))
            elif k == 'gift': gift(m, M, .20, min(.18, hh - .06), .20, *rnd.choice(WR))
            else: [m.add(ball(.052, (dx, .052 + dy, dz), 14), COL[rnd.randrange(5)], M=M.copy()) for dx, dy, dz in ((-.055, 0, 0), (.055, 0, 0), (0, 0, .09), (0, .085, .03))]
            x += w + rnd.uniform(.02, .05)
    CAP[0] = 99; return m
@model
def toy_shelf_120(): return toy_shelf('toy_shelf_120', 1.2, 3, 'Painted shelves 1.20 x 0.36 x 2.14 m full of toys.')
@model
def toy_shelf_180(): return toy_shelf('toy_shelf_180', 1.8, 8, 'Painted shelves 1.80 x 0.36 x 2.14 m full of toys.')
@model
def conveyor_300():
    m = Model('conveyor_300', 'furniture', 'floor', 'workshop conveyor belt gifts', top=.80, proxy=150, note='Belt 3.0 x 0.62 m, 0.80 high, with presents on their way; it runs along x.')
    for x in (-1.25, 0, 1.25): [m.add(bx(x - .03, 0, z - .03, x + .03, .74, z + .03, .003), 'toy_green') for z in (-.26, .26)]; m.add(bx(x - .02, .20, -.24, x + .02, .25, .24, .003), 'toy_green')
    for z in (-.29, .29): m.add(bx(-1.5, .68, z - .02, 1.5, .80, z + .02, .006), 'toy_red'); [m.add(cyl((x, .74, z - .024), (x, .74, z + .024), .020, n=12), BRS) for x in np.arange(-1.4, 1.41, .20)]
    m.add(loft([[(1.44 * math.copysign(1, math.cos(a)) + .045 * math.cos(a) if abs(math.cos(a)) > 1e-6 else 0, .745 + .045 * math.sin(a), z) for a in np.linspace(0, 2 * pi, 24, endpoint=False) + .13] for z in (-.262, .262)], cap0='ngon', cap1='ngon'), 'toy_black', smooth=50)
    for x in (-1.44, 1.44): m.add(cyl((x, .745, -.31), (x, .745, .31), .030, n=16), 'lib_steel_brushed')
    m.add(bx(1.05, .30, .30, 1.30, .60, .36, .01), 'toy_yellow'); [m.add(cyl((1.11 + .065 * i, .50, .36), (1.11 + .065 * i, .50, .375), .018, n=12), c) for i, c in enumerate(('toy_red', 'toy_green', 'toy_blue'))]
    for i, (x, w, h, d, a) in enumerate(((-1.10, .34, .24, .30, 5), (-.55, .26, .34, .26, -9), (0, .40, .18, .30, 8), (.52, .28, .28, .28, -4), (1.05, .34, .22, .32, 12))): gift(m, T(x, .791, 0) @ RY(a), w, h, d, *WR[i])
    return m
@model
def letter_wall_180():
    m = Model('letter_wall_180', 'storage', 'wall', 'mail letters pigeonholes post', proxy=300, note='Pigeonholes for the letters to Santa, walnut, 1.80 x 0.32 x 2.10 m, 8 x 9 holes over a counter with drawers.'); rnd = random.Random(9); W, D, HH = 1.8, .32, 2.10; t = .016
    m.add(bx(-W / 2, 0, 0, W / 2, .72, D + .06, .004), WAL, grain='x'); m.add(bx(-W / 2 - .015, .72, 0, W / 2 + .015, .755, D + .08, .006, 2), OAK, grain='x')
    for i in range(6):
        for j in range(2): x0 = -W / 2 + .02 + i * (W - .04) / 6; y0 = .08 + j * .32; m.add(bx(x0 + .008, y0, D + .058, x0 + (W - .04) / 6 - .008, y0 + .30, D + .074, .004), WAL); m.add(ball(.014, (x0 + (W - .04) / 12, y0 + .15, D + .086), 10, k=6), BRS)
    m.add(bx(-W / 2, .755, 0, W / 2, HH, .012, 0), PINE, grain='y'); m.add(bx(-W / 2 - .02, HH, 0, W / 2 + .02, HH + .04, D * .8 + .02, .006, 2), WAL, grain='x'); nx, ny = 8, 9; cw, ch = W / nx, (HH - .755) / ny; d = D * .8
    for i in range(nx + 1): x = -W / 2 + i * cw; x = min(max(x, -W / 2 + t / 2), W / 2 - t / 2); m.add(bx(x - t / 2, .755, .012, x + t / 2, HH, d, .002), WAL, grain='y')
    for j in range(1, ny): m.add(bx(-W / 2 + t, .755 + j * ch - .006, .012, W / 2 - t, .755 + j * ch + .006, d - .003, .001), WAL, grain='x')
    for i in range(nx):
        for j in range(ny):
            for k in range(rnd.choice([0, 2, 3, 5, 6])): w = rnd.uniform(.13, .17); x = -W / 2 + (i + .5) * cw + rnd.uniform(-.012, .012); y = .755 + j * ch + .008 + k * .0075; m.add(box(w, .005, .20, (0, 0, 0), 0), rnd.choice(['lib_paper', 'lib_paper', 'wrap_white', 'toy_pink', 'wrap_kraft', 'wrap_red', 'wrap_green']), M=T(x, y, d - .115 + rnd.uniform(-.02, .035)) @ RY(rnd.uniform(-4, 4)))
    return m
@model
def mail_sack():
    m = Model('mail_sack', 'decor', 'floor', 'mail sack letters post canvas', proxy=100, note='Canvas sack that runs over with letters, 0.55 m across, 0.85 high.'); rnd = random.Random(3)
    m.add(roughen(lathe([(0, 0), (.20, .005), (.27, .08), (.275, .28), (.245, .50), (.235, .62), (.265, .70), (.25, .705), (.215, .63), (.20, .56), (0, .55)], 30), .022, 7, 2), 'canvas', smooth=70)
    for i in range(34): a = rnd.uniform(0, 2 * pi); r = rnd.uniform(0, .17); M = T(r * math.cos(a), .58 + rnd.uniform(0, .20) * (1 - r / .22), r * math.sin(a)) @ RY(rnd.uniform(0, 360)) @ RX(rnd.uniform(20, 85)) @ RZ(rnd.uniform(-40, 40)); m.add(box(.17, .115, .004, (0, -.05, 0), 0), rnd.choice(['lib_paper', 'lib_paper', 'wrap_white', 'toy_pink', 'wrap_kraft']), M=M.copy()); m.add(cyl((0, 0, .002), (0, 0, .0045), .012, n=10, bev=0), 'wax_red', M=M.copy())
    for i in range(6): a = rnd.uniform(-.9, .9); m.add(box(.17, .004, .115, r=0), rnd.choice(['lib_paper', 'wrap_white', 'toy_pink']), M=T(math.sin(a) * .38, .001 + i * .0012, .10 + math.cos(a) * .26) @ RY(rnd.uniform(0, 180)))
    return m
@model
def santa_chair():
    m = Model('santa_chair', 'seating', 'floor', 'santa chair throne velvet red gold armchair', top=.46, proxy=300, note='High-backed chair of walnut with red velvet and gilt, 0.86 x 0.82 m, 1.55 high. The seat is at 0.47 m, it faces +Z.'); V = 'velvet_red'
    for q in (-1, 1):
        m.add(lathe([(0, 0), (.035, 0), (.045, .03), (.025, .07), (.045, .14), (.035, .20), (.05, .28), (0, .28)], 18, (q * .34, 0, .32)), WAL, smooth=45); m.add(prism([(-.34, 0), (-.28, 0), (-.22, .30), (-.24, .60), (-.33, 1.36), (-.39, 1.36), (-.31, .60), (-.29, .30)], q * .34 - .030, q * .34 + .030, 'zy', .008, 2), WAL, grain='y'); m.add(ball(.045, (q * .34, 1.40, -.36), 16), 'gilt')
        m.add(tube([(q * .37, .70, -.24), (q * .385, .715, .10), (q * .39, .70, .30), (q * .39, .64, .36), (q * .39, .58, .33)], .030, n=12, fil=.06), WAL); m.add(cyl((q * .38, .30, .27), (q * .385, .70, .27), .028, .022, n=12), WAL); m.add(slab(lambda i: rrect(.085 - 2 * i, .36 - 2 * i, .04, 4) + np.array([q * .378, .02]), .725, .775, .018, 3, dome=.008), V, smooth=60)
    m.add(bx(-.36, .27, -.27, .36, .36, .36, .012, 2), WAL, grain='x'); m.add(bx(-.33, .285, .358, .33, .30, .368, .002), 'gilt'); m.add(slab(lambda i: rrect(.70 - 2 * i, .64 - 2 * i, .06, 5) + np.array([0, .05]), .36, .47, .035, 4, dome=.035, rings=4), V, smooth=60)
    B = T(0, .50, -.265) @ RX(-7.5); out = [(-.30, 0), (.30, 0), (.31, .70)] + [(.31 * math.cos(a), .70 + .24 * math.sin(a)) for a in np.linspace(0, pi, 15)[1:-1]] + [(-.31, .70)]; m.add(prism(out, -.045, .015, 'xy', .010, 2), WAL, M=B.copy(), grain='y')
    inn = lambda k: [(x * k, .46 + (y - .46) * k) for x, y in out]; m.add(loft([[(x, y, z) for x, y in inn(k)] for k, z in ((.90, .012), (.88, .045), (.80, .068), (.55, .085), (.25, .092))], cap1='fan'), V, M=B.copy(), smooth=60); [m.add(ball(.011, (x, y, .080), 8, k=5), 'gilt', M=B.copy()) for x, y in ((0, .32), (-.13, .46), (.13, .46), (0, .60), (-.13, .74), (.13, .74), (-.13, .20), (.13, .20))]
    m.add(prism([(x, y + 1.02) for x, y in star2(.10)], -.03, .03, 'xy', .008, 2), 'gilt', M=B.copy()); [m.add(ball(.03, (q * .39, .575, .335), 12), 'gilt') for q in (-1, 1)]; return m
@model
def nice_list():
    m = Model('nice_list', 'decor', 'wall', 'santa list scroll paper names', proxy=60, note='The list: a roll of paper 0.62 m wide on a brass bar 1.95 m up, down the wall and 0.9 m out over the floor. The origin is on the floor at the wall.'); rnd = random.Random(12)
    path = [(1.90, .05), (1.2, .045), (.5, .05), (.16, .08), (.05, .16), (.012, .28), (.008, .50), (.010, .75), (.020, .86)]; ts = np.linspace(0, len(path) - 1, 60); xs = list(range(len(path))); P = pchip(xs, path, ts); bm = bmesh.new(); A = [(bm.verts.new((-.31, y, z)), bm.verts.new((.31, y, z))) for y, z in P]; [bm.faces.new((a[0], b[0], b[1], a[1])) for a, b in zip(A, A[1:])]; bm.normal_update(); bm.faces.ensure_lookup_table()
    if bm.faces[0].normal.z < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bk = bm.copy(); bmesh.ops.reverse_faces(bk, faces=bk.faces); m.add(bm, 'lib_paper', smooth=80); m.add(bk, 'lib_paper', smooth=80)
    S = [0]; [S.append(S[-1] + math.dist(P[i], P[i + 1])) for i in range(len(P) - 1)]; at = lambda s: np.array([np.interp(s, S, P[:, 0]), np.interp(s, S, P[:, 1])]); bm = bmesh.new(); s = .20
    while s < S[-1] - .10:
        x = -.25
        for w in range(rnd.choice([1, 2, 2])):
            l = rnd.uniform(.08, .16); a, b = at(s), at(s + .018); d = b - a; n = np.array([d[1], -d[0]]); n = n / (np.linalg.norm(n) + 1e-9) * .0015; n = n if n[1] > 0 or n[0] > 0 else -n; q = [bm.verts.new((X, p[0] + n[0], p[1] + n[1])) for X, p in ((x, b), (x + l, b), (x + l, a), (x, a))]; bm.faces.new(q); x += l + .02
        a, b = at(s - .004), at(s + .022); d = b - a; n = np.array([d[1], -d[0]]); n = n / np.linalg.norm(n) * .0015; q = [bm.verts.new((X, p[0] + n[0], p[1] + n[1])) for X, p in ((.21, b), (.235, b), (.235, a), (.21, a))]; bm.faces.new(q); s += .046
    bm.normal_update(); [f.normal_flip() for f in bm.faces if f.normal.z + f.normal.y < 0]; m.add(bm, 'ink')
    m.add(cyl((-.36, 1.94, .05), (.36, 1.94, .05), .030, n=18), 'lib_paper'); m.add(cyl((-.42, 1.94, .05), (.42, 1.94, .05), .011, n=12), BRS); [m.add(ball(.024, (q * .43, 1.94, .05), 12), BRS) for q in (-1, 1)]; [m.add(bx(q * .39 - .010, 1.92, 0, q * .39 + .010, 1.96, .05, .002), BRS) for q in (-1, 1)]; m.add(lathe([(0, 0), (.055, 0), (.06, .02), (.055, .055), (0, .055)], 20, (-.31, .018, .88), (1, 0, 0)), 'lib_paper') if 0 else None; m.add(cyl((-.31, .035, .885), (.31, .035, .885), .034, n=18), 'lib_paper'); return m
@model
def sleigh():
    m = Model('sleigh', 'outdoor', 'floor', 'santa sleigh red gold sack gifts', proxy=300, note='The sleigh: 2.7 x 1.25 m, 1.65 high, red with gilt scrolls, a velvet bench and a sack of presents; it faces +X.')
    side = [(-1.05, .55), (-1.12, .95), (-1.22, 1.30), (-1.12, 1.42), (-.95, 1.36), (-.78, 1.10), (-.55, .92), (-.10, .84), (.35, .84), (.70, .92), (.90, 1.10), (1.02, 1.28), (1.16, 1.30), (1.22, 1.16), (1.10, .90), (.85, .62), (.55, .48), (-.70, .46)]
    t = np.linspace(0, len(side), 72, endpoint=False); n = len(side); cr = lambda p0, p1, p2, p3, u: .5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u**3); S = np.array(side); poly = [tuple(cr(S[(int(a) - 1) % n], S[int(a) % n], S[(int(a) + 1) % n], S[(int(a) + 2) % n], a - int(a))) for a in t]
    for q in (-1, 1):
        m.add(prism(poly, q * .50 - .022, q * .50 + .022, 'xy', .006, 2), 'lib_enamel@a'); m.add(tube([(x, y, q * .522) for x, y in poly], .016, n=8, closed=True), 'gilt')
        sp = lambda cx, cy, r, d: m.add(tube([(cx + d * r * (1 - k / 22) * math.cos(k * .42), cy + r * (1 - k / 22) * math.sin(k * .42), q * .530) for k in range(20)], .010, n=6), 'gilt'); sp(-.72, .72, .17, 1); sp(.62, .70, .15, -1); sp(-.05, .64, .11, 1)
        m.add(tube([(-1.30, .03, q * .52), (-.4, .025, q * .52), (.8, .025, q * .52), (1.25, .10, q * .52), (1.42, .34, q * .52), (1.36, .56, q * .52), (1.20, .58, q * .52), (1.16, .46, q * .52)], .026, n=12, fil=.16, seg=8), 'gilt')
        for x in (-.80, -.05, .65): m.add(cyl((x, .03, q * .52), (x * .92, .50, q * .50), .018, n=10), 'gilt')
    m.add(bx(-.95, .46, -.48, .80, .52, .48, .006), 'lib_enamel@a'); m.add(prism([(-1.03, .50), (-1.10, .95), (-1.20, 1.30), (-1.10, 1.38), (-1.02, 1.30), (-.98, .95), (-.90, .50)], -.48, .48, 'xy', .01), 'lib_enamel@a'); m.add(prism([(.70, .50), (.92, .72), (1.10, 1.02), (1.16, 1.26), (1.10, 1.28), (1.00, 1.08), (.84, .80), (.62, .54)], -.48, .48, 'xy', .01), 'lib_enamel@a')
    m.add(bx(-.35, .52, -.46, .15, .80, .46, .01), 'lib_enamel@a'); m.add(slab(lambda i: rrect(.54 - 2 * i, .92 - 2 * i, .07, 5) + np.array([-.10, 0]), .80, .92, .035, 4, dome=.03), 'velvet_red', smooth=60); m.add(prism([(-.40, .80), (-.30, .82), (-.38, 1.30), (-.48, 1.32)], -.46, .46, 'xy', .03, 3), 'velvet_red', smooth=60)
    M = T(-.72, .53, 0); m.add(roughen(ball(.42, (0, .45, 0), 30, (.80, 1.15, 1.0), 16), .035, 4, 3), 'velvet_red', M=M.copy(), smooth=80); m.add(roughen(pipe_wall(.20, .05, .88, .97, n=28, bev=.01), .012, 12), 'fur_white', M=M.copy(), smooth=70)
    gift(m, M @ T(.05, .84, .05) @ RZ(14) @ RY(20), .22, .26, .20, *WR[1]); gift(m, M @ T(-.08, .86, -.10) @ RZ(-10) @ RY(-10), .18, .22, .18, *WR[2]); teddy(m, M @ T(.02, .88, -.02) @ RY(80), .30, 'fur_tan', 'fur_white'); gift(m, T(.42, .52, .12) @ RY(8), .34, .26, .30, *WR[0]); gift(m, T(.42, .52, -.24) @ RY(-10), .28, .34, .26, *WR[3])
    m.meta['tints'] = {'a': '#8f101b'}; return m
@model
def train_table_240():
    m = Model('train_table_240', 'furniture', 'floor', 'toy train table railway village model', top=.62, proxy=400, note='Model railway on a table 2.40 x 1.20 m, 0.62 high: an oval of track, a train, a hill with a tunnel, a village in the snow.'); rnd = random.Random(21); y = .62
    for x in (-1.08, 1.08):
        for z in (-.48, .48): m.add(bx(x - .04, 0, z - .04, x + .04, .54, z + .04, .004), 'toy_green', grain='y')
    m.add(bx(-1.2, .54, -.60, 1.2, .64, .60, .008, 2), 'toy_green'); m.add(bx(-1.17, .60, -.57, 1.17, y + .001 + .02, .57, .002), 'snow_mat'); y = .641
    def tr(s):  # along the oval, 0..1
        a, b, r = .62, 0, .42; L = 4 * a + 2 * pi * r; s = (s % 1) * L
        if s < 2 * a: return Vector((-a + s, y, r)), 0
        s -= 2 * a
        if s < pi * r: g = s / r; return Vector((a + r * math.sin(g), y, r * math.cos(g))), math.degrees(g)
        s -= pi * r
        if s < 2 * a: return Vector((a - s, y, -r)), 180
        s -= 2 * a; g = s / r; return Vector((-a - r * math.sin(g), y, -r * math.cos(g))), 180 + math.degrees(g)
    for i in range(96): p, a = tr(i / 96); m.add(bx(-.012, 0, -.045, .012, .006, .045, 0), 'fur_brown', M=T(*p) @ RY(a))
    for o in (-.028, .028): m.add(tube([(T(*p) @ RY(a)) @ Vector((0, .010, o)) for p, a in (tr(i / 120) for i in range(120))], .004, n=5, closed=True), 'lib_steel_brushed')
    for i, s in enumerate((.115, .083, .055, .027)): p, a = tr(s); M = T(p.x, p.y + .012, p.z) @ RY(a); loco(m, M, .19) if i == 0 else wagon(m, M, .19, COL[i])
    hill = roughen(lathe([(.40, 0), (.36, .12), (.27, .25), (.15, .34), (0, .37)], 26), .05, 5, 4); hill.transform(T(.72, y - .01, -.36) @ Matrix.Diagonal((1.0, 1, .62, 1))); m.add(hill, 'snow_mat', smooth=70)
    for q in (-1, 1): m.add(prism([(-.085, 0), (-.085, .11)] + [(.085 * math.cos(a), .11 + .07 * math.sin(a)) for a in np.linspace(pi, 0, 9)] + [(.085, .11), (.085, 0), (.06, 0), (.06, .10)] + [(.06 * math.cos(a), .10 + .05 * math.sin(a)) for a in np.linspace(0, pi, 9)] + [(-.06, .10), (-.06, 0)], -.02, .02, 'zy', 0), 'lib_stone_stack', M=T(.72 + q * .36, y, -.42))
    for i, (x, z, a, c) in enumerate(((-.42, .02, 20, 'toy_red'), (-.10, -.12, -15, 'toy_yellow'), (.22, .10, 8, 'toy_blue'), (-.70, -.10, 40, 'toy_white'), (.52, .06, -30, 'toy_pink'))):
        M = T(x, y, z) @ RY(a); m.add(bx(-.075, 0, -.055, .075, .10, .055, .002), c, M=M.copy()); m.add(prism([(-.068, .10), (.068, .10), (0, .17)], -.085, .085, 'zy', 0), 'snow_mat', M=M.copy()); m.add(bx(.03, .10, -.045, .055, .20, -.02, 0), 'toy_red', M=M.copy()); [m.add(bx(q * .04 - .014, .040, .0552, q * .04 + .014, .072, .0562, 0), 'emit_win', M=M.copy()) for q in (-1, 1)]; m.add(bx(-.012, .0, .0552, .012, .05, .0565, 0), 'fur_brown', M=M.copy())
    for i in range(24):
        x, z = rnd.uniform(-1.1, 1.1), rnd.uniform(-.52, .52); ox = max(abs(x) - .62, 0); d = abs(math.hypot(ox, z) - .42)
        if d < .10 or (abs(x) < .8 and abs(z) < .20): continue
        h = rnd.uniform(.09, .17); [m.add(lathe([(.040 * (1 - k * .28) * h / .13, h * (.18 + .26 * k)), (0, h * (.55 + .26 * k))], 10, (x, y, z)), 'leaf_fir') for k in range(3)]; m.add(cyl((x, y, z), (x, y + h * .3, z), .006, n=5, bev=0), 'fur_brown')
    return m
@model
def stall_180():
    m = Model('stall_180', 'furniture', 'floor', 'stable stall reindeer hay harness bells', proxy=200, note='Front of a reindeer stall: boards 1.80 x 0.10 m, 1.25 high, with a half door, a rack of hay 0.45 deep behind it, and a harness with bells. The front is +Z.'); rnd = random.Random(6)
    for x in (-.87, -.05, .87): m.add(bx(x - .035, 0, -.035, x + .035, 1.30, .035, .005), WAL, grain='y'); m.add(ball(.045, (x, 1.33, 0), 14), 'gilt')
    for j in range(8): y = .06 + j * .145; m.add(bx(-.835, y, -.014, -.085, y + .135, .014, .004), OAK, grain='x'); m.add(bx(-.012, y, -.014 + .02, .835, y + .135, .014 + .02, .004), OAK, grain='x') if j < 7 else None
    m.add(bar([(.02, .10, .045), (.80, .98, .045)], .08, .018, .002, (0, 0, 1)), WAL); [m.add(bx(.70, y, .034, .86, y + .035, .052, .003), BLK) for y in (.22, .86)]; m.add(bx(-.085, 1.215, -.03, -.835, 1.25, .03, .004), WAL)
    m.add(bx(-.72, .92, .016, -.20, 1.08, .034, .004, 2), 'toy_red'); m.add(bx(-.70, .935, .034, -.22, 1.065, .036, 0), 'toy_white'); m.add(prism([(x - .62, y + 1.0) for x, y in star2(.045)], .036, .042, 'xy', 0), 'gilt'); [m.add(bx(-.54 + .036 * i, .975, .036, -.54 + .036 * i + (.022 if i != 3 else .012), 1.025, .0385, 0), 'ink') for i in range(8)]
    P = [(-.70 + .10 * i, .80 - .16 * math.sin(pi * i / 5), .045) for i in range(6)]; m.add(tube(P, .013, n=6), 'velvet_red'); [m.add(ball(.026, (p[0], p[1] - .03, .055), 12, k=6), 'gilt') for p in P[1:-1]]
    for i in range(420): x = rnd.uniform(-.80, .80); z = rnd.uniform(-.42, -.06); y = rnd.uniform(0, .30) * (1 - abs(z + .24) * 2.2); a = rnd.uniform(0, 360); m.add(cyl((-.10, 0, 0), (.10, rnd.uniform(-.03, .05), 0), .0035, n=3, bev=0), 'hay', M=T(x, .02 + y, z) @ RY(a))
    bm = roughen(ball(1, (0, .02, -.24), 24, (.78, .24, .17), 10), .05, 6); [setattr(v.co, 'y', max(v.co.y, 0)) for v in bm.verts]; m.add(bm, 'hay', smooth=80); return m
@model
def reindeer_wood():
    m = Model('reindeer_wood', 'decor', 'floor', 'reindeer carved wood practice harness', proxy=250, note='Reindeer carved of oak, life size: 1.65 m long, 0.55 wide, 1.75 high to the antlers, with a red harness and bells, on a low board. It looks towards +X.')
    m.add(bx(-.75, 0, -.24, .62, .04, .24, .01, 2), WAL, grain='x'); O = OAK
    body = [(-.62, .98, .10, .13), (-.55, .98, .17, .20), (-.35, .97, .20, .235), (-.05, .94, .205, .245), (.20, .96, .20, .25), (.36, 1.00, .165, .22), (.44, 1.05, .11, .15)]; m.add(loft([[(x, y + b * math.sin(2 * pi * j / 20), a * math.cos(2 * pi * j / 20)) for j in range(20)] for x, y, a, b in body], cap0='fan', cap1='fan'), O, smooth=60, grain='x')
    neck = [(.30, 1.02, .13, .17), (.42, 1.16, .105, .13), (.53, 1.30, .085, .105), (.60, 1.40, .075, .09)]; d = Vector((.55, .84, 0)); u = Vector((-.84, .55, 0)); m.add(loft([[Vector((x, y, 0)) + u * b * math.sin(2 * pi * j / 18) + Vector((0, 0, 1)) * a * math.cos(2 * pi * j / 18) for j in range(18)] for x, y, a, b in neck], cap0='fan', cap1='fan'), O, smooth=60, grain='y')
    head = [(.52, 1.44, .05, .06), (.58, 1.45, .078, .088), (.68, 1.42, .072, .078), (.80, 1.36, .050, .055), (.90, 1.315, .046, .048), (.935, 1.30, .030, .030)]; m.add(loft([[(x + b * .35 * math.sin(2 * pi * j / 18), y + b * math.sin(2 * pi * j / 18), a * math.cos(2 * pi * j / 18)) for j in range(18)] for x, y, a, b in head], cap0='fan', cap1='fan'), O, smooth=60, grain='x'); m.add(ball(.030, (.935, 1.315, 0), 14), 'toy_red')
    for q in (-1, 1):
        for x0, x1, x2, x3 in ((.26, .29, .27, .28), (-.46, -.40, -.52, -.48)): m.add(tube([(x0, .90, q * .10), (x1, .62, q * .115), (x2, .36, q * .115), (x3, .10, q * .115)], .05, n=12, fil=.10, prof=lambda t: .078 - .050 * min(1, t * 1.5)), O, smooth=60); m.add(cyl((x3 + .01, .04, q * .115), (x3 + .005, .11, q * .115), .040, .028, n=12), WAL)
        m.add(ball(.012, (.655, 1.46, q * .068), 8, k=5), 'toy_black'); m.add(ball(.05, (.535, 1.49, q * .115), 12, (.45, .55, 1.25), 6), O)
        A = lambda pts, r: m.add(tube(pts, r, n=8, fil=.05, prof=lambda t: r * (1.05 - .65 * t)), WAL); A([(.57, 1.52, q * .04), (.50, 1.64, q * .15), (.42, 1.80, q * .27), (.52, 1.98, q * .30), (.60, 2.06, q * .27)], .017); A([(.53, 1.59, q * .10), (.66, 1.66, q * .12), (.76, 1.76, q * .10)], .012); A([(.44, 1.76, q * .24), (.34, 1.90, q * .30), (.33, 2.00, q * .29)], .011); A([(.44, 1.84, q * .275), (.56, 1.84, q * .33)], .010)
    m.add(ball(.05, (-.66, 1.04, 0), 12, (1.2, 1.4, .8), 6), O); hoop = lambda x, y, a, b, w: m.add(loft([[(x + dx, y + (b + e) * math.sin(2 * pi * j / 28), (a + e) * math.cos(2 * pi * j / 28)) for j in range(28)] for dx, e in ((-w, .004), (-w, .014), (w, .014), (w, .004))]), 'velvet_red', smooth=50); hoop(.14, .952, .203, .250, .03); hoop(-.12, .943, .206, .246, .03)
    for a in np.linspace(-60, 240, 11): m.add(ball(.022, (.14, .952 + .272 * math.sin(rad(a)), .225 * math.cos(rad(a))), 10, k=6), 'gilt')
    for q in (-1, 1): m.add(tube([(.14, .98, q * .215), (-.12, .98, q * .218), (-.40, 1.0, q * .205)], .011, n=6), 'velvet_red')
    return m

if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:]; names = list(REG) if names == ['all'] else names; bad = 0
    for n in names:
        try: REG[n]().export()
        except Exception: traceback.print_exc(); print('FAILED', n); bad += 1
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    sys.exit(1 if bad else 0)
