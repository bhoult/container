"""Shelves, cabinets, wardrobes, hall furniture, televisions."""
from props import *; from tables import OAK, WAL, BLK, PLY, leg, top_slab, pull, knob, front
def small_frame(m, x, y, z, w=.15, h=.20, yaw=0, fr=OAK):
    from art import framed
    with m.at(x, y, z, -9, yaw, 0): framed(m, w, h, 'art_print_c', .75, fr, .010, .014, .014)
def thing(m, aid, x, y, z, h=None, yaw=0, tris=700, size=256, w=None):
    """A Poly Haven object scaled to a height (or width) and put on a shelf."""
    p = ph1(aid, tris=tris, size=size); lo, hi = p.bounds(); k = h / (hi[1] - lo[1]) if h else (w / (hi[0] - lo[0]) if w else 1); return m.add(p, 'lib_paint_matte', at=(x, y, z), rot=(0, yaw, 0), scale=k, smooth=60)
def box_storage(m, x, y, z, w, h, d, mt='lib_linen@b'): m.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, mt, .004); m.box(x - w / 2 - .002, x + w / 2 + .002, y + h - .03, y + h + .002, z - d / 2 - .002, z + d / 2 + .002, mt, .003)
def trailing(m, x, y, z, r=.055, n=5, L=.34, face=0, spread=130, mt='ceramic_cream', leaves=8):
    """Small pot with hanging pothos strands."""
    vessel(m, [(r * .78, 0), (r, r * 1.5), (r, r * 1.62)], mt, (x, y, z), 24, .004, .004); soil(m, r - .004, y + r * 1.45, (x, 0, z), .006, 10, 'soil_dark')
    for i in range(n):
        a = rad(face + (i - (n - 1) / 2) * spread / max(1, n - 1) + random.uniform(-9, 9)); l = L * random.uniform(.45, 1.1); q = lambda s: (x + sin(a) * (r * .2 + min(1, s / .10) * (r * .95) + .02 * sin(s * 9 + i)), y + r * 1.5 + .045 * sin(min(1, s / .11) * pi) - max(0, s - .07) * .97, z + cos(a) * (r * .2 + min(1, s / .10) * (r * .95)) + .008 * sin(s * 14 + i)); ss = np.linspace(0, l + .07, 14); P = [q(s) for s in ss]; m.add(tube(P, .0014, 4), 'stem_green', smooth=70)
        for j in range(int(leaves * l / L) + 1): s = .03 + (l + .03) * j / max(1, int(leaves * l / L)); b = q(s); W = random.uniform(.045, .07) * (1 - .3 * s / (L + .07)); place_leaf(m, leaf(W * 1.25, W, 'heart', .5, .22, 0, .02, 4, 2), 'leaf_pothos', b, math.degrees(a) + random.uniform(-75, 75), random.uniform(-50, 10) if s > .1 else random.uniform(5, 45), random.uniform(-20, 20))
def shelf_plan(m, x0, x1, y, h, zb, zf, plan):
    """plan: list of (kind, width or None). Books take what the other things leave."""
    fixed = sum(w for _, w in plan if w); nb = sum(1 for _, w in plan if not w); free = (x1 - x0 - fixed) / max(1, nb); x = x0
    for kind, w in plan:
        w = w or free; c = x + w / 2; zc = (zb + zf) / 2
        if kind.startswith('books'): books_row(m, x + .002, x + w - .004, y, zf - .012, min(.23, zf - zb - .015), h, {'books': ALL, 'books_l': LIGHT, 'books_d': DARK + LIGHT[:5]}[kind], lean=True)
        elif kind == 'gap': pass
        elif kind.startswith('stack'): n = int(kind[5:] or 3); t = books_stack(m, c, y, zc + .01, n, ALL, 5); m.top = t
        elif callable(getattr(m, 'x_' + kind, None)): getattr(m, 'x_' + kind)(c, y, zc)
        else: SMALL[kind](m, c, y, zc)
        x += w
SMALL = dict(
    vase=lambda m, x, y, z: vessel(m, curve_prof([(.036, 0), (.062, .04), (.070, .09), (.048, .145), (.026, .175), (.024, .20), (.031, .215)], 3), 'ceramic_sand', (x, y, z), 24),
    ink=lambda m, x, y, z: vessel(m, curve_prof([(.045, 0), (.074, .035), (.078, .075), (.052, .115), (.040, .125)], 3), 'ceramic_ink', (x, y, z), 24),
    bottle=lambda m, x, y, z: vessel(m, curve_prof([(.034, 0), (.044, .02), (.045, .10), (.030, .145), (.014, .17), (.013, .225), (.018, .235)], 3), 'ceramic_ink', (x, y, z), 24),
    elephant=lambda m, x, y, z: thing(m, 'carved_wooden_elephant', x - .01, y, z, h=.115, yaw=-25, tris=900), cat=lambda m, x, y, z: thing(m, 'concrete_cat_statue', x, y, z, h=.17, yaw=15, tris=900), shell=lambda m, x, y, z: thing(m, 'lambis_shell', x, y, z, w=.17, yaw=20, tris=900),
    camera=lambda m, x, y, z: thing(m, 'Camera_01', x, y, z, w=.15, yaw=12, tris=1500), whale=lambda m, x, y, z: thing(m, 'bronze_whale_statue', x, y, z, h=.17, yaw=-15, tris=1200),
    box=lambda m, x, y, z: box_storage(m, x, y, z, .24, .17, .22), pic=lambda m, x, y, z: small_frame(m, x, y + .003, z - .02, yaw=8), picw=lambda m, x, y, z: small_frame(m, x, y + .003, z - .02, yaw=-8, fr=WAL), pothos=lambda m, x, y, z: trailing(m, x, y, z + .03),
    bowl=lambda m, x, y, z: vessel(m, curve_prof([(.030, 0), (.034, .008), (.070, .035), (.092, .068)], 3), 'ceramic_sand', (x, y, z), 24), clay=lambda m, x, y, z: vessel(m, curve_prof([(.040, 0), (.052, .05), (.060, .11), (.046, .15), (.050, .165)], 3), 'ceramic_terracotta', (x, y, z), 24))
@model('bookshelf_80', 'floor', 'storage', '--tex 1024 --proxy 700', tags=['bookshelf', 'oak', 'styled'], tints={'b': '#cbbfa8'})
def _(m):
    W, H, D, t = .80, 2.10, .30, .022; zb, zf = -D / 2, D / 2; [m.box(a, a + t, 0, H, zb, zf, OAK, .0015, 'y') for a in (-W / 2, W / 2 - t)]; x0, x1 = -W / 2 + t, W / 2 - t; m.box(x0, x1, .05, H - .01, zb + .004, zb + .010, OAK, .0005, 'y'); m.box(x0, x1, 0, .06, zf - .035, zf - .017, OAK, .001, 'x'); ys = [.06, .46, .815, 1.15, 1.475, 1.785]
    for y in ys: m.box(x0, x1, y, y + t, zb + .010, zf - .003, OAK, .0015, 'x')
    m.box(x0, x1, H - t, H, zb + .004, zf, OAK, .0015, 'x'); P = [[('box', .27), ('books_l', None), ('gap', .02)], [('books', None), ('ink', .20)], [('stack3', .27), ('books', None)], [('pic', .19), ('books_d', None), ('elephant', .17)], [('books_l', None), ('vase', .18)], [('pothos', .20), ('gap', .05), ('books', None), ('gap', .10)]]
    for i, (y, pl) in enumerate(zip(ys, P)): top = (ys + [H - t])[i + 1]; shelf_plan(m, x0 + .004, x1 - .004, y + t, top - y - t, zb + .012, zf - .005, pl)
from soft import *
@model('bookshelf_120', 'floor', 'storage', '--tex 512 --proxy 800', tags=['bookshelf', 'walnut', 'steel', 'open', 'styled'], tints={'b': '#bfb49c'})
def _(m):
    W, D = 1.2, .30; ys = [.10, .52, .92, 1.31, 1.69, 2.075]
    for x in (-.588, 0, .588):
        for z in (-.138, .138): m.box(x - .010, x + .010, 0, 2.10, z - .010, z + .010, BLK, .0015, 'y')
        for y in ys: m.box(x - .008, x + .008, y - .012, y, -.13, .13, BLK, .001, 'z')
    for y in ys:
        for a, b in ((-.577, -.011), (.011, .577)): m.box(a, b, y, y + .020, -.148, .148, WAL, .002, 'x')
        m.box(-.578, .578, y - .012, y, -.146, -.134, BLK, .001)
    m.add(tube([(-.588, 1.68, -.142), (0, .53, -.142)], .003, 6), BLK); m.add(tube([(0, 1.68, -.142), (-.588, .53, -.142)], .003, 6), BLK); h = .37
    L = [[('box', .26), ('box', .26)], [('books', None), ('gap', .04)], [('whale', .20), ('books_l', None)], [('books_d', None), ('clay', .14)], [('gap', .03), ('pothos', .20), ('stack4', .27)]]; R = [[('stack4', .30), ('ink', .20)], [('bowl', .22), ('books_d', None)], [('books', None), ('picw', .20)], [('stack2', .28), ('vase', .18)], [('books_l', None), ('bottle', .13)]]
    for i in range(5): t = ys[i + 1] - .012 - ys[i] - .02; shelf_plan(m, -.572, -.014, ys[i] + .02, t, -.145, .145, L[i]); shelf_plan(m, .014, .572, ys[i] + .02, t, -.145, .145, R[i])
@model('shelf_wall_90', 'wall', 'storage', '--tex 512', tags=['shelf', 'oak', 'styled'], mount=1.35)
def _(m):
    m.box(-.45, .45, .12, .142, 0, .22, OAK, .002, 'x')
    for s in (-1, 1): m.box(s * .33 - .0125, s * .33 + .0125, 0, .12, 0, .004, BLK, .001); m.box(s * .33 - .0125, s * .33 + .0125, .116, .12, 0, .20, BLK, .001); m.add(tube([(s * .33, .012, .004), (s * .33, .116, .16)], .004, 6), BLK)
    books_row(m, -.42, -.17, .142, .19, .17, .27, ALL); SMALL['vase'](m, .02, .142, .11); small_frame(m, .22, .145, .05, .17, .23, -4); SMALL['clay'](m, .365, .142, .12)
@model('shelf_wall_120', 'wall', 'storage', '--tex 512', tags=['shelf', 'walnut', 'two tiers', 'styled'], mount=1.15)
def _(m):
    for y in (0, .40): m.box(-.6, .6, y, y + .034, 0, .24, WAL, .002, 'x')
    books_row(m, -.36, .10, .034, .205, .18, .33, LIGHT + DARK); SMALL['bowl'](m, .40, .034, .12); SMALL['ink'](m, -.49, .034, .12); trailing(m, .43, .434, .12, .06, 5, .40); SMALL['bottle'](m, -.46, .434, .11); y = books_stack(m, -.10, .434, .12, 3, ALL, 6); SMALL['elephant'](m, -.09, y, .11)
@model('shelf_cube_80', 'floor', 'storage', '--tex 512', tags=['shelf', 'cubes', 'painted'], tints={'a': '#efece4', 'b': '#a68d68'})
def _(m):
    P, W, D, t = 'lib_paint_satin@a', .77, .39, .036; [m.box(x, x + t, 0, W, -D / 2, D / 2, P, .002, 'y') for x in (-W / 2, W / 2 - t)]; [m.box(-W / 2 + t, W / 2 - t, y, y + t, -D / 2, D / 2, P, .002, 'x') for y in (0, W - t)]; m.box(-.009, .009, t, W - t, -D / 2, D / 2 - .001, P, .001, 'y'); c = W / 2; [m.box(a, b, c - .009, c + .009, -D / 2, D / 2 - .001, P, .001, 'x') for a, b in ((-W / 2 + t, -.009), (.009, W / 2 - t))]; m.box(-W / 2 + t, W / 2 - t, t, W - t, -D / 2 + .002, -D / 2 + .006, P, .0005)
    q = (W / 2 - t + .009) / 2; h = c - .009 - t
    def bas(x, y):   # soft storage box with a leather tab
        m.add(cushion(.315, .31, .34, .020, 5, .010, .003, 3), 'lib_linen@b', at=(x, y + .001, .005), smooth=70); m.add(tube(catmull([(x - .05, y + .245, .181), (x - .025, y + .222, .190), (x + .025, y + .222, .190), (x + .05, y + .245, .181)], 4), .008, 6, flat=.3, up=(0, 0, 1)), 'tan')
    bas(-q, t); books_row(m, .014, .345, t, .175, .26, .31, ALL); r = random.Random(4)
    x = -.335
    while x < -.10: d = r.uniform(.003, .0055); m.add(rbox(d, .306, .306, .0006), r.choice(['cream', 'black', 'rust', 'navy', 'white', 'teal', 'sky', 'ochre', 'red', 'stone', 'brown', 'olive']), at=(x + d / 2, c + .009 + .1535, .025 + r.uniform(-.006, .008)), smooth=0); x += d + .0004
    SMALL['vase'](m, .10, c + .009, .06); SMALL['clay'](m, .25, c + .009, .02)

# ---------------------------------------------------------------- closed cabinets
def door(m, name, x0, x1, y0, y1, z, mt, side, style='flat', t=.019, handle=None, hm=BLK):
    """Hinged door, front face at z. side: 'l' or 'r' = where the hinge is."""
    with m.hinge(name, (x0 if side == 'l' else x1, y0, z - t), 'y', -105 if side == 'l' else 105):
        if style == 'flat': m.box(x0, x1, y0, y1, z - t, z, mt, .002, 'y')
        if style in ('shaker', 'cane'):
            f = .065 if style == 'shaker' else .045; m.box(x0, x0 + f, y0, y1, z - t, z, mt, .0015, 'y'); m.box(x1 - f, x1, y0, y1, z - t, z, mt, .0015, 'y'); cuts = [y0, y1 - f] + ([(y0 + y1) / 2 - f / 2] if y1 - y0 > 1.5 else [])
            for y in cuts: m.box(x0 + f, x1 - f, y, y + f, z - t, z, mt, .0015, 'x')
            m.box(x0 + f - .002, x1 - f + .002, y0 + f - .002, y1 - f + .002, z - t + .002, z - .009, mt if style == 'shaker' else 'lib_wicker', .0005, 'y')
        if style == 'tambour':
            m.box(x0, x1, y0, y1, z - t, z - .010, mt, .001, 'y'); n = round((x1 - x0) / .020); w = (x1 - x0) / n
            for i in range(n): c = x0 + w * (i + .5); p = Part([(c + w * .47 * cos(a), y, z - .010 + .010 * sin(a) ** .7) for a in np.linspace(pi, 0, 6) for y in (y0 + .001, y1 - .001)], [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1) for k in range(5)] + [tuple(range(1, 12, 2))]).uvbox('y'); m.add(p, mt, smooth=60)
        hx = x1 - .035 if side == 'l' else x0 + .035
        if handle == 'bar': y = 1.02; m.add(tube(fillet([(hx, y - .10, z), (hx, y - .10, z + .03), (hx, y + .10, z + .03), (hx, y + .10, z)], .009, 3), .005, 8), hm)
        if handle == 'long': y = 1.05; m.box(hx - .006, hx + .006, y - .32, y + .32, z + .018, z + .030, hm, .002, 'y'); [m.box(hx - .005, hx + .005, q - .005, q + .005, z, z + .019, hm, .001) for q in (y - .26, y + .26)]
        if handle == 'knob': knob(m, hx, y1 - .10 if y1 < 1 else 1.02, z, .012, hm)
        if handle == 'edge': m.box((x1 - .004 if side == 'l' else x0), (x1 if side == 'l' else x0 + .004), .75, 1.35, z - .003, z + .012, hm, .001, 'y')
def wardrobe(m, W, n, style, handle, hm=BLK, body='lib_paint_satin@a', H=2.35, D=.60, wood=None):
    t = .019; P = body; zf = D - .021; [m.box(x, x + t, 0, H, 0, zf, P, .0015, 'y') for x in (-W / 2, W / 2 - t)]; x0, x1 = -W / 2 + t, W / 2 - t; m.box(x0, x1, H - t, H, 0, zf, P, .001, 'x'); m.box(x0, x1, .08, .08 + t, 0, zf, P, .001, 'x'); m.box(x0, x1, 0, .08, zf - .07, zf - .052, P, .001, 'x'); m.box(x0, x1, .08 + t, H - t, 0, .008, P, .0005)
    m.box(x0, x1, 1.98, 1.98 + t, .008, zf - .03, P, .001, 'x'); m.add(tube([(x0, 1.90, .30), (x1, 1.90, .30)], .0125, 10), 'lib_steel_brushed'); w = W / n; g = .0016
    if n > 2: xm = -W / 2 + 2 * w if n == 4 else -W / 2 + w; m.box(xm - t / 2, xm + t / 2, .08 + t, 1.98, .008, zf - .004, P, .001, 'y')
    for i in range(n): side = 'l' if i % 2 == 0 and not (n % 2 and i == n - 1) else 'r'; door(m, f'door_{i + 1}', -W / 2 + w * i + g, -W / 2 + w * (i + 1) - g, .083, H - .002, D, wood or P, side, style, handle=handle, hm=hm)
@model('wardrobe_100', 'back', 'storage', '--proxy 200', tags=['wardrobe', 'painted', 'two doors'], tints={'a': '#e9e5dc'})
def _(m): wardrobe(m, 1.0, 2, 'flat', 'long', 'lib_oak_light')
@model('wardrobe_150', 'back', 'storage', '--proxy 200', tags=['wardrobe', 'painted', 'shaker', 'three doors'], tints={'a': '#8d9a8c'})
def _(m): wardrobe(m, 1.5, 3, 'shaker', 'knob', 'lib_brass')
@model('wardrobe_200', 'back', 'storage', '--proxy 200', tags=['wardrobe', 'painted', 'four doors'], tints={'a': '#e4e0d6'})
def _(m): wardrobe(m, 2.0, 4, 'flat', 'edge', BLK)
@model('wardrobe_open_120', 'back', 'storage', '--proxy 900', tags=['wardrobe', 'open', 'clothes', 'oak'], tints={'a': '#d9cfbd', 'b': '#7d8a78'})
def _(m):
    H, D = 2.10, .56; X = .589
    for x in (-X, X):
        for z in (.012, D - .012): m.box(x - .011, x + .011, 0, H, z - .011, z + .011, BLK, .002, 'y')
        for y in (.13, H - .02): m.box(x - .009, x + .009, y - .009, y + .009, .02, D - .02, BLK, .001, 'z')
    m.box(-.58, .58, .14, .162, 0.004, D - .004, OAK, .002, 'x'); m.box(-.58, .58, H - .012, H + .010, .004, D - .004, OAK, .002, 'x'); m.box(-.6 + .02, .58, .122, .14, .006, .020, BLK, .001); xs = .18
    m.box(xs - .009, xs + .009, .162, H - .012, .02, D - .02, OAK, .0015, 'y'); [m.box(xs + .009, .578, y, y + .018, .02, D - .02, OAK, .0015, 'x') for y in (.62, 1.0, 1.38, 1.74)]
    ry = 1.93; m.add(tube([(-.578, ry, D / 2), (xs - .009, ry, D / 2)], .011, 12), 'lib_steel_brushed'); y = ry + .012; r = random.Random(5); A, B = 'lib_linen@a', 'lib_cotton@b'
    items = [('coat', 'charcoal:cloth', 1.08), ('coat', 'camel:cloth', 1.02), ('shirt', 'white:cloth', .74), ('shirt', A, .76), ('shirt', 'sky:cloth', .74), ('trousers', 'navy:cloth', .5), ('shirt', B, .72), ('knit', 'cream:cloth', .64), ('dress', 'rust:cloth', 1.12), ('shirt', 'stone:cloth', .74), ('shirt', 'denim:cloth', .76), ('trousers', 'tan:cloth', .5), ('coat', 'olive:cloth', .86)]; x = -.545
    for k, mt, L in items:
        th = {'coat': .062, 'knit': .055, 'dress': .046}.get(k, .040); w = {'coat': .058, 'knit': .052, 'trousers': .034}.get(k, .045); x += w / 2; at = (x, y, D / 2); yaw = r.uniform(-5, 5)
        if k == 'trousers': trousers(m, at, L, .16, mt, yaw)
        else: garment(m, at, {'coat': .47, 'dress': .40}.get(k, .44), L, k, mt, {'dress': 0, 'coat': .60, 'knit': .52}.get(k, .56), yaw, th, seed=r.uniform(0, 99), collar=k not in ('dress', 'knit'), nu=10, nv=18)
        x += w / 2
    c = (xs + .009 + .578) / 2; zc = .30; folded(m, c, .638, zc, .32, .36, [(.045, 'lib_knit@a'), (.05, 'charcoal:cloth'), (.042, 'lib_knit@a'), (.045, 'camel:cloth')]); folded(m, c, 1.018, zc, .33, .36, [(.03, 'denim:cloth'), (.03, 'navy:cloth'), (.03, 'denim:cloth'), (.028, 'stone:cloth'), (.028, 'olive:cloth')]); folded(m, c, 1.398, zc, .30, .34, [(.02, 'white:cloth'), (.02, A), (.02, 'sky:cloth'), (.02, 'white:cloth'), (.02, 'blush:cloth'), (.02, 'black_matte:cloth')])
    box_storage(m, c, 1.759, .29, .34, .20, .38, A); pair(m, -.44, .162, .30, 'chelsea', 'brown', 'black'); pair(m, -.18, .162, .30, 'sneaker', 'white', 'white'); pair(m, .07, .162, .29, 'loafer', 'black', 'black', L=.27); pair(m, .29, .162, .30, 'sneaker', 'navy', 'white'); pair(m, .48, .162, .30, 'loafer', 'tan', 'brown', L=.27, gap=.10)
@model('dresser_120', 'floor', 'storage', tags=['dresser', 'drawers', 'oak', 'painted'], tints={'a': '#d9d3c5'}, top=.80)
def _(m):
    W, D = 1.2, .45; m.box(-.6, .6, .778, .80, -D / 2, D / 2, OAK, .003, 'x'); m.box(-.6, .6, .16, .18, -D / 2, D / 2 - .004, OAK, .002, 'x'); [m.box(x, x + .02, .18, .778, -D / 2, D / 2 - .004, OAK, .002, 'y') for x in (-.6, .58)]; m.box(-.58, .58, .18, .778, -D / 2, -D / 2 + .008, OAK, .0005, 'x'); m.box(-.01, .01, .18, .778, -D / 2, D / 2 - .03, OAK, .001, 'y'); m.box(-.58, .58, .18, .778, D / 2 - .05, D / 2 - .04, 'lib_plastic_black', .0005); y = .183
    for h in (.226, .200, .160):
        for a, b in ((-.578, -.0018), (.0018, .578)): front(m, a, b, y, y + h, D / 2 - .004, 'lib_paint_satin@a', .020, r=.0025); [knob(m, a + (b - a) * q, y + h / 2, D / 2 - .004, .012, OAK) for q in (.22, .78)]
        y += h + .0035
    for s in (-1, 1):
        for q in (-1, 1): leg(m, (s * .52, .161, q * .165), (s * .555, q * .19), .019, .012)
@model('tv_console_160', 'floor', 'storage', '--tex 512', tags=['media', 'oak', 'tambour'], top=.46)
def _(m):
    W, D, t = 1.6, .40, .020; top_slab(m, W, D, .44, t, rc=.006, n=3, corner=2); m.box(-.8, .8, .14, .16, -D / 2, D / 2 - .022, OAK, .002, 'x'); [m.box(x, x + t, .16, .44, -D / 2, D / 2 - .022, OAK, .001, 'y') for x in (-.8, -.27 - t, .27, .8 - t)]; m.box(-.78, .78, .16, .44, -D / 2, -D / 2 + .008, OAK, .0005, 'x'); m.box(-.27, .27, .292, .306, -.19, D / 2 - .03, OAK, .001, 'x')
    door(m, 'door_l', -.798, -.272, .143, .438, D / 2 - .001, OAK, 'l', 'tambour'); door(m, 'door_r', .272, .798, .143, .438, D / 2 - .001, OAK, 'r', 'tambour')
    for s in (-1, 1):
        for q in (-1, 1): leg(m, (s * .70, .141, q * .14), (s * .73, q * .165), .017, .011)
    m.box(-.18, .10, .306, .352, -.12, .12, 'black', .003); m.box(-.176, .096, .325, .327, .1195, .1204, 'grey', .0002); books_stack(m, -.08, .1602, .02, 3, LIGHT, 5)
@model('tv_console_200', 'floor', 'storage', tags=['media', 'walnut', 'low'], top=.42)
def _(m):
    W, D, t = 2.0, .40, .022; m.box(-1, 1, .398, .42, -D / 2, D / 2, WAL, .002, 'x'); m.box(-1, 1, .13, .152, -D / 2, D / 2, WAL, .002, 'x'); [m.box(x, x + t, .152, .398, -D / 2, D / 2, WAL, .001, 'y') for x in (-1, 1 - t)]; m.box(-.978, .978, .152, .398, -D / 2, -D / 2 + .008, WAL, .0005, 'x'); o = (3.1, .9); m.box(-.978, .978, .152, .398, .150, .156, 'lib_plastic_black', .0005); w = 1.956 / 4
    for i in range(4): a = -.978 + w * i; front(m, a + .0015, a + w - .0015, .154, .384, .186, WAL, off=o)
    for s in (-1, 1): P = fillet([(0, .128, -.17), (0, .007, -.17), (0, .007, .17), (0, .128, .17)], .02, 3); m.add(tube(P, .007, 8), BLK, at=(s * .78, 0, 0)); m.box(s * .78 - .015, s * .78 + .015, .126, .13, -.18, .18, BLK, .0008)
@model('cabinet_low_120', 'floor', 'storage', tags=['sideboard', 'cane', 'painted'], tints={'a': '#39463f'}, top=.76)
def _(m):
    P, W, D, t = 'lib_paint_satin@a', 1.2, .40, .02; m.box(-.6, .6, .74, .76, -D / 2, D / 2, P, .003, 'x'); m.box(-.6, .6, .14, .16, -D / 2, D / 2 - .022, P, .002, 'x'); [m.box(x, x + t, .16, .74, -D / 2, D / 2 - .022, P, .001, 'y') for x in (-.6, -.2 - t / 2, .2 - t / 2, .6 - t)]; m.box(-.58, .58, .16, .74, -D / 2, -D / 2 + .008, P, .0005); m.box(-.58, .58, .43, .445, -.19, .15, P, .001)
    for i in range(3): door(m, f'door_{i + 1}', -.6 + .4 * i + .0018, -.2 + .4 * i - .0018, .143, .738, D / 2 - .002, P, 'l' if i != 2 else 'r', 'cane', handle='knob', hm='lib_brass')
    for s in (-1, 1):
        for q in (-1, 1): leg(m, (s * .53, .141, q * .14), (s * .555, q * .165), .017, .011, WAL)

# ---------------------------------------------------------------- televisions
mat('screen_tv', '050607', .12)
def tv(m, w, h):
    m.add(prism(rrect(w, h, .006, 2), .012, .002, 'z'), 'lib_plastic_black', at=(0, h / 2, .038)); m.add(prism(rrect(w * .62, h * .55, .02, 3), .030, .003, 'z'), 'lib_plastic_black', at=(0, h * .36, .010)); m.box(-.14, .14, h * .28, h * .62, 0, .012, BLK, .001); m.add(quad(w - .012, h - .020), 'screen_tv', at=(0, .013, .0502)); m.box(-.03, .03, .0035, .0065, .0495, .0508, 'grey', .0003); m.box(-w / 2 + .002, w / 2 - .002, .0004, .0016, .040, .0504, 'grey', .0002)
@model('tv_55', 'wall', 'electronics', '--proxy 120', tags=['television'], mount=.98)
def _(m): tv(m, 1.23, .71)
@model('tv_43', 'wall', 'electronics', '--proxy 120', tags=['television', 'small home'], mount=1.02)
def _(m): tv(m, .965, .56)

# ---------------------------------------------------------------- the hall
def peg(m, x, y, mt=OAK, l=.085): m.add(lathe([(0, 0), (.011, 0), (.0085, l * .35), (.0085, l * .72), (.0145, l * .88), (.0145, l * .96), (.012, l), (0, l)], 14).rot(72, 0, 0), mt, at=(x, y, .018))
def hat(m, x, y, z, mt='camel:cloth', rx=62):
    q = m.add(lathe([(.152, .004), (.148, .0), (.10, .006), (.088, .014), (.084, .055), (.074, .092), (.045, .104), (0, .100)], 32).warp(lambda a, b, c: (a * .92, b + .012 * (a * a - c * c) / .02 * (hypot(a, c) > .09) - .014 * math.exp(-(a / .02) ** 2) * (b > .08), c * 1.06)), mt, at=(x, y, z), rot=(rx, 0, 0), smooth=75); m.add(lathe([(.0885, .012), (.0862, .034)], 32).warp(lambda a, b, c: (a * .925, b, c * 1.065)), 'black_matte:cloth', at=(x, y, z), rot=(rx, 0, 0), smooth=75)
@model('coat_hooks', 'wall', 'storage', '--proxy 500', tags=['hall', 'coats', 'pegs', 'oak'], mount=.62)
def _(m):
    y = 1.05; m.add(prism(rrect(.90, .09, .012, 3), .020, .003, 'z', 'x', top_r=.003), OAK, at=(0, y, 0)); X = [-.36, -.18, 0, .20, .36]; [peg(m, x, y - .002) for x in X]
    coat_hooked(m, (-.36, y + .012, .032), .98, .37, 'olive:cloth', 1.3); coat_hooked(m, (0, y + .012, .032), .84, .35, 'navy:cloth', 5.1, .52); tote(m, (.20, y + .015, .036), .31, .35, 'cream:cloth', .30); scarf(m, (.36, y + .022, .030), .72, 'ochre:cloth'); hat(m, .355, y + .035, .075, 'camel:cloth', 78)
@model('shoe_bench_90', 'floor', 'storage', '--proxy 400', tags=['hall', 'bench', 'shoes', 'oak'], tints={'b': '#8f8878'}, top=.47)
def _(m):
    W, D = .90, .35; [m.box(x, x + .022, 0, .42, -D / 2, D / 2, OAK, .002, 'y') for x in (-.45, .428)]; m.box(-.428, .428, .398, .42, -D / 2, D / 2, OAK, .002, 'x'); m.box(-.428, .428, .34, .398, D / 2 - .03, D / 2 - .012, OAK, .001, 'x')
    for yy in (.05, ): [m.box(-.428, .428, yy, yy + .014, z - .026, z + .026, OAK, .0015, 'x') for z in (-.14, -.07, 0, .07, .14)]
    m.add(cushion(.88, .05, .345, .022, 10, .006, .0025, 4, pinch=.0), 'lib_linen@b', at=(0, .420, 0), smooth=75); pair(m, -.31, .064, .01, 'sneaker', 'white', 'white'); pair(m, -.04, .064, 0, 'chelsea', 'tan', 'brown', .112); pair(m, .27, .064, .01, 'sneaker', 'forest', 'cream')
@model('shoe_rack', 'floor', 'storage', '--proxy 400', tags=['hall', 'shoes', 'steel', 'oak'], top=.52)
def _(m):
    m.box(-.38, .38, .50, .52, -.15, .15, OAK, .002, 'x')
    for s in (-1, 1): P = fillet([(0, .50, -.13), (0, .008, -.13), (0, .008, .13), (0, .50, .13)], .02, 3); m.add(tube(P, .008, 8), BLK, at=(s * .355, 0, 0))
    for y in (.10, .30): [m.add(tube([(-.355, y + (.02 if z < 0 else 0) * .0 + .045 * (z < 0), z), (.355, y + .045 * (z < 0), z)], .006, 8), BLK) for z in (-.09, .08)]; [m.add(tube([(s * .355, y + .045, -.125), (s * .355, y + .045 - .0, -.09), (s * .355, y, .08), (s * .355, y, .125)], .005, 6), BLK) for s in (-1, 1)]
    for y, row in ((.10, [('chelsea', 'black', 'black'), ('sneaker', 'grey', 'white'), ('loafer', 'brown', 'black')]), (.30, [('sneaker', 'white', 'cream'), ('loafer', 'tan', 'brown'), ('sneaker', 'navy', 'white')])):
        for i, (k, c, s) in enumerate(row):
            if k == 'chelsea' and y > .2: continue
            with m.at(-.235 + .235 * i, y + .0285, -.004, 14.8, 0, 0): pair(m, 0, 0, 0, k, c, s, .104, L=.27)
@model('mudroom_120', 'back', 'storage', '--proxy 900 --tex 512', tags=['hall', 'bench', 'hooks', 'shelf', 'coats'], tints={'a': '#6f7d72', 'b': '#b9a88a'}, top=.46)
def _(m):
    P, W, H = 'lib_paint_satin@a', 1.2, 2.10; m.box(-.6, .6, .46, 2.10, 0, .018, P, .002, 'y'); n = 10
    for i in range(1, n): x = -.6 + 1.2 * i / n; m.box(x - .0012, x + .0012, .48, 2.08, .0175, .0184, 'black_matte', .0003)
    m.box(-.6, .6, 1.74, 1.762, .018, .30, OAK, .002, 'x'); m.box(-.6, .6, 1.52, 1.62, .018, .036, P, .003, 'x'); [m.add(prism([(.018, 1.62), (.018, 1.74), (.26, 1.74), (.24, 1.72), (.05, 1.62)], .02, .002, 'x', 'z'), P, at=(x, 0, 0)) for x in (-.6, .58)]
    m.box(-.6, .6, .43, .46, 0, .42, OAK, .003, 'x'); [m.box(x, x + .02, 0, .43, 0, .40, P, .002, 'y') for x in (-.6, -.01, .58)]; m.box(-.58, .58, .02, .04, .01, .39, P, .001); m.box(-.58, .58, .04, .43, .01, .018, P, .001)
    X = [-.385, -.19, 0, .24, .48]; [peg(m, x, 1.575, 'lib_brass', .07) for x in X]
    with m.at(0, 0, .016): coat_hooked(m, (-.385, 1.585, .032), .94, .375, 'camel:cloth', 2.2, .54); coat_hooked(m, (.0, 1.585, .032), .80, .37, 'forest:cloth', 7.7, .50); tote(m, (.24, 1.590, .036), .32, .34, 'stone:cloth', .32); scarf(m, (.48, 1.592, .030), .66, 'rust:cloth', seed=2)
    for x in (-.30, .30): weave_box(m, x, .040, .20, .50, .26, .33)
    for x, w in ((-.36, .34), (.02, .30)): weave_box(m, x, 1.762, .155, w, .20, .25)
    hat(m, .40, 1.764, .16, 'straw:cloth', 0); m.add(cushion(.52, .045, .36, .02, 8, .008, .003, 9), 'lib_linen@b', at=(.31, .46, .20), smooth=75)
def weave_box(m, x, y, z, w, h, d, mt='basket_weave'):
    """Lidless wicker box: slightly bulging walls with a thick rim."""
    t = .012
    def side(off): return lambda u, v: (lambda a: (x + (w / 2 - off) * math.copysign(min(1, abs(cos(a)) ** .22), cos(a)) * (.95 + .05 * u) * (1 + .008 * sin(v * 60)), y + .002 + (h - .01) * u, z + (d / 2 - off) * math.copysign(min(1, abs(sin(a)) ** .22), sin(a)) * (.95 + .05 * u)))(tau * v + pi / 4)
    K = 32; q0 = [np.array(side(0)(.5, i / K)) for i in range(K + 1)]; cl = np.concatenate([[0], np.cumsum([np.linalg.norm(b - a) for a, b in zip(q0, q0[1:])])]); cl *= round(cl[-1] * BK * 6) / 6 / cl[-1]; U = lambda u, v: (cl[round(v * K)], u * h * BK); m.add(grid(side(0), 4, K, U, closed_v=True).flip(), mt, smooth=60); m.add(grid(side(t), 1, K, U, closed_v=True), mt, smooth=60); m.add(uvk(prism(rrect(w * .93, d * .93, .02, 3), .012, .001), BK), mt, at=(x, y, z)); s = side(t / 2); m.add(tube([s(1., v) for v in np.linspace(0, 1, 28, endpoint=False)], .0085, 7, closed=True, uvk=BK), mt)
@model('room_divider_slats_120', 'floor', 'storage', '--proxy 600', tags=['divider', 'slats', 'oak', 'floor to ceiling'])
def _(m):
    for y in (0, 2.458): m.box(-.6, .6, y, y + .022, -.045, .045, OAK, .002, 'x')
    n = 17
    for i in range(n): x = -.584 + 1.168 * i / (n - 1); m.box(x - .015, x + .015, .022, 2.458, -.040, .040, OAK, .002, 'y')
