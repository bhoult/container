# Corner, wall units, open shelves, hood, tall units, fridges, islands, peninsula, end panels, washer unit.
from base import *; import props as pr
from laundry import machine
MODELS = {}
def both(name, f): MODELS[name] = lambda: f(name, False); MODELS[name + '_wood'] = lambda: f(name + '_wood', True)
KT = dict(a='#6d7a6a', b='#ffffff', c='#3a3835')
def meta(m, *tags, anchor='floor', **k): m.meta = dict(category='kitchen', anchor=anchor, tags=['kitchen', *tags], **k); return m
def corner_90(n, wd):
    m = meta(Kit(n, wd), 'base', 'corner', top=TOP, tints=KT, footprint='L in 0.90 x 0.90 with the room corner at (-0.45, 0). Runs continue at x = +0.45 facing +Z, and at z = 0.90 turned +90 degrees, facing +X. For a right-hand corner turn the model by -90 degrees.')
    L = lambda c: [(-.45, 0), (.45, 0), (.45, c), (-.45 + c, c), (-.45 + c, .90), (-.45, .90)]
    m.plate(m.fm, L(CARC), KICK, UND, r=0, grain='y'); m.plate(BLACK if wd else m.fm, L(KICK_Z), 0, KICK, r=0, bottom=False); q = -.45 + FRONT; c = -.45 + CARC
    m.card(BLACK, (c, .45), (KICK, UND), CARC + .0004); m.box(m.fm, (q - .02, q), (F0 + .0015, F1 - .0015), (FRONT - .02, FRONT), r=.0008, grain='y'); m.door(q, .45, F0, F1, 'r')
    with m.at(tr(-.45, 0, 0), rot('y', 90)): m.card(BLACK, (-.90, -CARC), (KICK, UND), CARC + .0004); m.front(-.90, -FRONT, F0, F1)
    r = .0025; e = lambda i, y: [(.45, y, TOPZ - i), (-.45 + TOPZ - i, y, TOPZ - i), (-.45 + TOPZ - i, y, .90)]; t4 = np.linspace(0, pi / 2, 4); arc = [(r - r * math.sin(t), UND + r - r * math.cos(t)) for t in t4] + [(r - r * math.cos(t), TOP - r + r * math.sin(t)) for t in t4]
    m.surf(T_, [e(i, y) for i, y in arc]); m.face(T_, (1, 0, 1))
    for y, up in ((TOP, 1), (UND, -1)): l = ccw(L(TOPZ - r)); m.add(T_, np.stack([l[:, 0], np.full(6, y), l[:, 1]], 1), tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l]])); m.face(T_, (0, up, 0))
    for l, d in (([(.45, 0), (.45, TOPZ - r)], (1, 0, 0)), ([(-.45, .90), (-.45 + TOPZ - r, .90)], (0, 0, 1)), ([(-.45, 0), (.45, 0)], (0, 0, -1)), ([(-.45, 0), (-.45, .90)], (-1, 0, 0))): m.surf(T_, [[(x, y, z) for x, z in l] for y in (UND, TOP)]); m.face(T_, d)   # flat ends where the runs join
    return m
both('k_corner_90', corner_90)
def wall_unit(w, doors):
    def f(n, wd):
        m = meta(Kit(n, wd), 'wall unit', anchor='wall', place_y=1.40, tints=dict(a=KT['a'], c=KT['c'])); x = w / 2; c = WALL_D - .022
        m.box(m.fm, (-x, x), (.016, .80), (0, c), r=0, grain='y', skip='+z'); m.card(BLACK, (-x, x), (.016, .80), c); m.box('emit_strip', (-x, x), (.0125, .0165), (.262, .274), r=0, skip='+y'); m.light((0, .005, .268), lm=round(420 * w), k=2900, type='spot', dir=[0, -1, 0], cone=120)
        if doors == 1: m.door(-x, x, 0, .80, 'r', 'bottom', WALL_D)
        else: m.door(-x, 0, 0, .80, 'r', 'bottom', WALL_D); m.door(0, x, 0, .80, 'l', 'bottom', WALL_D)
        return m
    return f
both('k_wall_60', wall_unit(.6, 1)); both('k_wall_90', wall_unit(.9, 2))
def wall_open(w):
    def f(n, wd):
        m = meta(Kit(n, wd), 'wall unit', 'open shelf', anchor='wall', place_y=1.40, tints=dict(a=KT['a'], c=KT['c'])); x = w / 2; D = .27
        for y in (0, .37):
            m.box(m.fm, (-x, x), (y, y + .028), (0, D), r=.0015, off=(.4, y))
            for sx in (-1, 1): q = sx * (x - .085); m.box(H, (q - .015, q + .015), (y - .005, y), (0, D - .03), r=.0008); m.box(H, (q - .015, q + .015), (y - .115, y), (0, .005), r=.0008)
        s0, s1 = .028, .398; at = lambda a, b, z=.135: m.at(tr(a, b, z))
        with at(-x + .15, s0): pr.plates(m, 7)
        for i in range(3):
            with at(-x + .15, s1 + i * .019): pr.bowl(m, .078, .062, pr.G, '#cbb99a' if i % 2 else '#e6ddcb', n=28)
        with at(x - .075, s0, .15): pr.jar(m, .046, .20, 0, .86)
        with at(x - .18, s0, .12): pr.jar(m, .046, .145, 1, .75)
        with at(x - .105, s1, .14): pr.trailing(m, .056, .10, seed=3 if w < .7 else 8, trail=.26, side=(.25, 1))
        with at(.02 if w < .7 else -.10, s1, .15): pr.mug(m, '#5d7280', deg=35)
        if w > .7:
            for i in range(4):
                with at(-.075, s0 + i * .0075, .13): pr.plate(m, .095, pr.G, '#7f8f83', n=30, rim=0 < i < 3)
            with at(.08, s0, .15): pr.jar(m, .046, .145, 3, .8)
            with at(-.005, s1, .13): pr.mug(m, '#e6ddcb', deg=50)
            for i, b in enumerate((0, 1, 3)):
                with at(.115 + .029 * i, s1, .22): pr.book(m, b, h=(.24, .225, .245)[i])
        return m
    return f
both('k_wall_open_60', wall_open(.6)); both('k_wall_open_90', wall_open(.9))
def hood(n):
    m = meta(Kit(n), 'hood', anchor='wall', place_y=1.55, tints=dict(c=KT['c'])); x = .2985
    m.box(H, (-x, x), (0, .045), (0, .48), r=.002, skip='-y'); m.plate(H, rect(-x + .002, x - .002, .002, .478), .0005, .004, holes=[rect(-.255, .255, .045, .40)], r=0)
    for i in range(2):  # grease filters, slightly recessed, with slots
        a = -.255 + .255 * i; m.box(STEEL, (a + .001, a + .254), (.005, .012), (.045, .40), r=.001, skip='+y')
        for k in range(9): zz = .068 + .0385 * k; m.box(BLACK, (a + .016, a + .239), (.0046, .006), (zz, zz + .012), r=0, skip='+y')
        m.tube(STEEL, fillet([(a + .10, .005, .385), (a + .10, -.008, .385), (a + .155, -.008, .385), (a + .155, .005, .385)], .006, 3), .0025, 6, caps=False)
    for sx in (-1, 1):
        with m.at(tr(sx * .20, 0, .44)):
            m.lathe(STEEL, [(.030, .0005), (.029, -.002), (.024, -.002), (.023, .001)], 24, flip=False, **pr.NC); m.face(STEEL, (0, -1, 0)); m.lathe('emit_hood', [(.0235, -.0008), (0, -.0008)], 20, flip=False, **pr.NC); m.face('emit_hood', (0, -1, 0)); m.light((0, -.01, 0), lm=260, k=3000, type='spot', dir=[0, -1, 0], cone=100)
    m.box(H, (-.13, .13), (.045, .52), (0, .245), r=.0015, skip='-y'); m.box(H, (-.1275, .1275), (.52, .95), (0, .2425), r=.0015)
    for i in range(4): m.box(BLACK, (-.052 + .03 * i, -.038 + .03 * i), (.0155, .0295), (.479, .4812), r=.0006)
    return m
for n_ in ('k_hood_60', 'k_hood_60_wood'): MODELS[n_] = lambda n_=n_: hood(n_)   # no fronts: the _wood names are the same thing, so that a design can add _wood to every module
def tall(n, wd, *tags): m = meta(Kit(n, wd), 'tall', *tags, tints=dict(a=KT['a'], c=KT['c'])); m.body(-.3, .3, KICK, TALL, lid=True); return m
def tall_pantry(n, wd): m = tall(n, wd, 'pantry'); m.door(-.3, .3, F0, 1.40, 'r', 'mid'); m.door(-.3, .3, 1.40, TALL, 'r', 'bottom'); return m
def tall_oven(n, wd):
    m = tall(n, wd, 'oven', 'microwave'); h = (.725 - F0) / 2
    for i in range(2): m.front(-.3, .3, F0 + h * i, F0 + h * (i + 1), off=(.3, .1)); m.grip(0, F0 + h * (i + 1), .6)
    m.oven_face(.7265); y = 1.3245; m.box(BLACK, (-.2975, .2975), (y, y + .382), (.58, .5975), r=.001, skip='-z'); m.glasspanel('micro_face', -.297, .297, y, y + .382, .5975, .604, (0, 0, 1, 1)); m.rod(STEEL, (.108, y + .05, .640), (.108, y + .332, .640), .0065, 12)
    for q in (y + .08, y + .302): m.rod(STEEL, (.108, q, .603), (.108, q, .639), .005, 8)
    m.door(-.3, .3, 1.709, TALL, 'r', 'bottom'); return m
both('k_tall_pantry_60', tall_pantry); both('k_tall_oven_60', tall_oven)
def steel_fridge(name, w, h, d, cells):
    m = meta(Kit(name), 'fridge', tints={}); x = w / 2; zb = d - .068; m.box('appliance_dark', (-x, x), (.03, h - .002), (.012, zb), r=.003, grain='y'); m.box(BLACK, (-x + .01, x - .01), (0, .055), (.04, zb - .02), r=0); m.vents(-x + .05, x - .05, zb - .02, .028)
    for sx in (-1, 1): m.box('appliance_dark', sorted((sx * x, sx * (x - .07))), (h - .004, h + .010), (zb - .05, zb + .035), r=.003)
    for x0, x1, y0, y1, (dr, at, a, b) in cells:
        g = .002; m.rbox(STEEL, (x0 + g, x1 - g), (y0 + g, y1 - g), (zb + .006, d), r=.007, k=3, grain='y', off=(x0, y0)); m.box(BLACK, (x0 + .008, x1 - .008), (y0 + .008, y1 - .008), (zb, zb + .012), r=0, skip='-z+z'); z = d + .034; f = (lambda t, z: (at, t, z)) if dr == 'v' else (lambda t, z: (t, at, z)); m.rod(STEEL, f(a, z), f(b, z), .0085, 14)
        for q in (a + .035, b - .035): m.rod(STEEL, f(q, d - .001), f(q, z), .006, 10)
    return m
MODELS['k_fridge_60'] = lambda: steel_fridge('k_fridge_60', .595, 2.01, .655, [(-.2975, .2975, .062, .735, ('v', -.252, .30, .685)), (-.2975, .2975, .735, 2.008, ('v', -.252, .785, 1.38))])
for n_ in ('k_fridge_90', 'k_fridge_90_wood'): MODELS[n_] = lambda n_=n_: steel_fridge(n_, .90, 1.80, .70, [(-.45, 0, .74, 1.798, ('v', -.038, .82, 1.50)), (0, .45, .74, 1.798, ('v', .038, .82, 1.50)), (-.45, .45, .405, .74, ('h', .695, -.33, .33)), (-.45, .45, .062, .405, ('h', .36, -.33, .33))])
def fridge_int(n, wd): m = tall(n, wd, 'fridge'); m.door(-.3, .3, F0, .80, 'l', 'top'); m.door(-.3, .3, .80, TALL, 'l', 'mid'); m.vents(-.2, .2); return m
MODELS['k_fridge_60_panel'] = lambda: fridge_int('k_fridge_60_panel', False); MODELS['k_fridge_60_wood'] = lambda: fridge_int('k_fridge_60_wood', True)
def island(w, cols, attach=False):
    def f(n, wd):
        """Centre of the footprint. Seats on +Z (0.30 overhang), drawers and doors on -Z. The peninsula's -X end goes against a wall or the end of a run."""
        m = meta(Kit(n, wd), 'peninsula' if attach else 'island', top=TOP, tints=KT); b = w / 2 - .02; D = .92; a = -b - (.02 if attach else 0); lo = a + (0 if attach else .02)
        with m.at(tr(0, 0, .16), rot('y', 180)):
            m.body(-b, -a); c = np.linspace(-b + .02, -lo, len(cols) + 1)
            for i, k in enumerate(cols):
                if k == 'd': m.drawers(c[i], c[i + 1])
                else: h = (c[i] + c[i + 1]) / 2; m.door(c[i], h, F0, F1, 'r'); m.door(h, c[i + 1], F0, F1, 'l')
        for sx in ((1,) if attach else (-1, 1)): m.box(m.fm, sorted((sx * b, sx * (b - .02))), (0, UND), (-.442, .180), r=.0012, grain='y', off=(.8 * sx, .3))   # end panels to the floor
        k = 2 if w < 1.5 else 3; e = np.linspace(lo, b - .02, k + 1); m.box(m.fm, (lo, b - .02), (0, .10), (.16, .172), r=.001)
        for i in range(k): m.front(e[i], e[i + 1], .10, UND - .002, z=.180, t=.018)
        m.plate(T_, rrect(w, D, .004, 3), UND, TOP, r=.0025, smooth=50)
        return m
    return f
both('k_island_180', island(1.8, 'ddo')); both('k_island_120', island(1.2, 'do')); both('k_peninsula_120', island(1.2, 'od', True))
def end_panel(side):
    def f(n, wd): m = meta(Kit(n, wd), 'base', 'end', top=TOP, tints=KT); m.box(m.fm, (-.01, .01), (0, UND), (0, FRONT), r=.0012, grain='y', skip='-y'); m.top(-.01, .01, ends='r' if side > 0 else 'l'); return m
    return f
both('k_end_panel', end_panel(1)); both('k_end_panel_left', end_panel(-1))
def base_washer(n):
    m = meta(Kit(n), 'base', 'washer', top=TOP, tints=dict(b=KT['b'])); m.top(-.3, .3); m.box(BLACK, (-.3, .3), (.84, UND), (.02, .55), r=0)
    with m.at(tr(0, 0, .02)): machine(m)
    return m
for n_ in ('k_base_washer_60', 'k_base_washer_60_wood'): MODELS[n_] = lambda n_=n_: base_washer(n_)
