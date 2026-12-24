"""Shelves, cabinets, wardrobes, hall furniture, televisions."""
from props import *; from tables import OAK, WAL, BLK, PLY, leg, top_slab, pull, knob, front
def small_frame(m, x, y, z, w=.15, h=.20, yaw=0):
    from art import framed
    with m.at(x, y, z, -9, yaw, 0): framed(m, w, h, 'art_print_c', .75, OAK, .010, .014, .014)
def thing(m, aid, x, y, z, h=None, yaw=0, tris=700, size=256, w=None):
    """A Poly Haven object scaled to a height (or width) and put on a shelf."""
    p = ph1(aid, tris=tris, size=size); lo, hi = p.bounds(); k = h / (hi[1] - lo[1]) if h else (w / (hi[0] - lo[0]) if w else 1); return m.add(p, 'lib_paint_matte', at=(x, y, z), rot=(0, yaw, 0), scale=k, smooth=60)
def box_storage(m, x, y, z, w, h, d, mt='lib_linen@b'): m.box(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, mt, .004); m.box(x - w / 2 - .002, x + w / 2 + .002, y + h - .03, y + h + .002, z - d / 2 - .002, z + d / 2 + .002, mt, .003)
def trailing(m, x, y, z, r=.055, n=5, L=.34, face=0, spread=150, mt='ceramic_cream', leaves=9):
    """Small pot with hanging pothos strands."""
    vessel(m, [(r * .78, 0), (r, r * 1.5), (r, r * 1.62)], mt, (x, y, z), 24, .004, .004); soil(m, r - .004, y + r * 1.45, (x, 0, z), .006, 12)
    for i in range(n):
        a = rad(face + (i - (n - 1) / 2) * spread / max(1, n - 1) + random.uniform(-9, 9)); l = L * random.uniform(.45, 1.1); q = lambda s: (x + sin(a) * (r * .2 + min(1, s / .10) * (r * .95) + .02 * sin(s * 9 + i)), y + r * 1.5 + .045 * sin(min(1, s / .11) * pi) - max(0, s - .07) * .97, z + cos(a) * (r * .2 + min(1, s / .10) * (r * .95)) + .008 * sin(s * 14 + i)); ss = np.linspace(0, l + .07, 14); P = [q(s) for s in ss]; m.add(tube(P, .0014, 4), 'stem_green', smooth=70)
        for j in range(int(leaves * l / L) + 1): s = .03 + (l + .03) * j / max(1, int(leaves * l / L)); b = q(s); W = random.uniform(.045, .07) * (1 - .3 * s / (L + .07)); place_leaf(m, leaf(W * 1.25, W, 'heart', .5, .22, 0, .02, 5, 4), 'leaf_pothos', b, math.degrees(a) + random.uniform(-75, 75), random.uniform(-50, 10) if s > .1 else random.uniform(5, 45), random.uniform(-20, 20))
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
    vase=lambda m, x, y, z: vessel(m, curve_prof([(.036, 0), (.062, .04), (.070, .09), (.048, .145), (.026, .175), (.024, .20), (.031, .215)], 4), 'ceramic_sand', (x, y, z), 28),
    ink=lambda m, x, y, z: vessel(m, curve_prof([(.045, 0), (.074, .035), (.078, .075), (.052, .115), (.040, .125)], 4), 'ceramic_ink', (x, y, z), 28),
    bottle=lambda m, x, y, z: vessel(m, curve_prof([(.034, 0), (.044, .02), (.045, .10), (.030, .145), (.014, .17), (.013, .225), (.018, .235)], 4), 'ceramic_ink', (x, y, z), 24),
    elephant=lambda m, x, y, z: thing(m, 'carved_wooden_elephant', x, y, z, h=.13, yaw=-25, tris=900), cat=lambda m, x, y, z: thing(m, 'concrete_cat_statue', x, y, z, h=.17, yaw=15, tris=900), shell=lambda m, x, y, z: thing(m, 'lambis_shell', x, y, z, w=.17, yaw=20, tris=900),
    camera=lambda m, x, y, z: thing(m, 'Camera_01', x, y, z, w=.15, yaw=12, tris=1500), whale=lambda m, x, y, z: thing(m, 'bronze_whale_statue', x, y, z, h=.17, yaw=-15, tris=1200),
    box=lambda m, x, y, z: box_storage(m, x, y, z, .24, .17, .22), pic=lambda m, x, y, z: small_frame(m, x, y + .003, z - .02, yaw=8), pothos=lambda m, x, y, z: trailing(m, x, y, z + .03),
    bowl=lambda m, x, y, z: vessel(m, curve_prof([(.030, 0), (.034, .008), (.070, .035), (.092, .068)], 4), 'ceramic_sand', (x, y, z), 28), clay=lambda m, x, y, z: vessel(m, curve_prof([(.040, 0), (.052, .05), (.060, .11), (.046, .15), (.050, .165)], 4), 'ceramic_terracotta', (x, y, z), 28))
@model('bookshelf_80', 'floor', 'storage', '--tex 1024 --proxy 700', tags=['bookshelf', 'oak', 'styled'], tints={'b': '#cbbfa8'})
def _(m):
    W, H, D, t = .80, 2.10, .30, .022; zb, zf = -D / 2, D / 2; [m.box(a, a + t, 0, H, zb, zf, OAK, .0015, 'y') for a in (-W / 2, W / 2 - t)]; x0, x1 = -W / 2 + t, W / 2 - t; m.box(x0, x1, .05, H - .01, zb + .004, zb + .010, OAK, .0005, 'y'); m.box(x0, x1, 0, .06, zf - .035, zf - .017, OAK, .001, 'x'); ys = [.06, .46, .815, 1.15, 1.475, 1.785]
    for y in ys: m.box(x0, x1, y, y + t, zb + .010, zf - .003, OAK, .0015, 'x')
    m.box(x0, x1, H - t, H, zb + .004, zf, OAK, .0015, 'x'); P = [[('box', .27), ('books_l', None), ('gap', .02)], [('books', None), ('ink', .20)], [('stack3', .27), ('books', None)], [('pic', .19), ('books_d', None), ('elephant', .17)], [('books_l', None), ('vase', .18)], [('pothos', .20), ('gap', .05), ('books', None), ('gap', .10)]]
    for i, (y, pl) in enumerate(zip(ys, P)): top = (ys + [H - t])[i + 1]; shelf_plan(m, x0 + .004, x1 - .004, y + t, top - y - t, zb + .012, zf - .005, pl)
    m.add(ph1('lambis_shell', tris=700, size=256), 'x', at=(x0 + .14, m.top + .0005, .02), scale=.10 / .25, rot=(0, 30, 0), smooth=60) if False else None
