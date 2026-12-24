# Washer, dryer and laundry room pieces.
from cab import *; import props as pr
MODELS = {}; NC = pr.NC; WH, DK = 'appliance_white', 'appliance_dark'
def meta(m, *tags, anchor='floor', **k): m.meta = dict(category='laundry', anchor=anchor, tags=['laundry', *tags], **k); return m
def machine(m, dryer=False, d=.58, x=0, y=0, node='hinge_door'):
    """Front loader 0.595 x 0.845, back at z = 0. The glass door is a separate node on its hinge."""
    with m.at(tr(x, y, 0)):
        w, h, cy, r = .2975, .845, .405, .178; zf = d - .004
        m.box(WH, (-w, w), (.012, h - .022), (0, zf - .012), r=.002, skip='+z'); m.rbox(WH, (-w, w), (h - .022, h), (0, d), r=.006, k=2)
        for sx in (-1, 1):
            for z in (.06, d - .07): m.lathe_at(BLACK, (sx * (w - .05), 0, z), [(0, 0), (.02, 0), (.02, .013), (0, .013)], 14)
        with m.at(tr(0, 0, zf - .012), rot('x', 90)):   # plates drawn flat: local (x, z) = (x, -y), local y = towards the front
            m.plate(WH, rrect(2 * w, .610, .004, 2, (0, -.410)), 0, .012, holes=[circle(r + .006, 48, (0, -cy))], r=.0015); m.plate(WH, rrect(2 * w, .088, .003, 2, (0, -.058)), 0, .012, r=.0015)
        m.box(BLACK, (-w + .002, w - .002), (.7135, .7205), (zf - .014, zf - .006), r=0, skip='-z'); m.box(BLACK, (-w + .002, w - .002), (.100, .107), (zf - .014, zf - .006), r=0, skip='-z')
        m.box(WH, (.12, .23), (.030, .086), (zf - .001, zf + .0015), r=.001, skip='-z')   # filter flap
        y0, y1 = .7185, h - .024; m.glasspanel('machine_panel', -w, w, y0, y1, zf - .012, zf + .002, (0, .01, 1, .49) if dryer else (0, .51, 1, .99), r=.002);
        yk = y1 - 55 * (y1 - y0) / (190 / 1024 * 595)   # the painted dial marks sit 55 mm below the top of a 110 mm strip
        if not dryer: m.box(BLACK, (-.276, -.096), (y0 + .014, y1 - .014), (zf + .001, zf + .0024), r=0, skip='-z'); m.box(WH, (-.2745, -.0975), (y0 + .0155, y1 - .0155), (zf - .002, zf + .0042), r=.002, skip='-z'); m.box(BLACK, (-.215, -.157), (y0 + .0155, y0 + .026), (zf + .0030, zf + .0046), r=0, skip='-z')
        with m.at(tr(.300 - w, yk, zf + .002), rot('x', 90)): m.lathe('lib_chrome', [(.0275, 0), (.0275, .003), (.0255, .004)], 32, flip=False, **NC); m._up2('lib_chrome'); m.lathe(WH, [(.0255, .003), (.0245, .020), (.0230, .0225), (0, .023)], 32, flip=False, **NC); m._up2(WH); m.box(DK, (-.0009, .0009), (.0225, .0234), (-.021, -.008), r=0)
        with m.at(tr(0, cy, zf), rot('x', 90)):  # local Y points out of the front
            m.lathe(DK, [(r + .008, -.004), (r - .004, -.004), (r - .020, -.018), (r - .024, -.040), (r - .016, -.052), (r - .016, -.062)], 48, flip=False, **NC); m._in(DK); R = .236
            m.lathe('drum', [(r - .016, -.055), (R - .006, -.058), (R, -.066), (R, -.330)], 40, flip=False, **NC); m._in('drum'); pr.reuv(m, 'drum', lambda q, U: np.stack([U[..., 0] / (2 * pi * R), np.clip(.98 + (q[..., 1] + .055) * 2.2, .02, .98)], 2))
            m.lathe('drum', [(R, -.330), (.16, -.345), (.06, -.335), (.055, -.325), (0, -.322)], 40, flip=False, **NC); m.face('drum', (0, 1, 0)); pr.reuv(m, 'drum', lambda q, U: np.stack([.5 + q[..., 0] * .9, .13 + .10 * q[..., 2] / R], 2))
            for k in range(3):  # paddles
                with m.at(rot('y', 120 * k + 40)): m.loft('drum', [[(sx * a, -.075 - .24 * t, R - b) for sx, b in ((-1, 0), (-.55, .034), (.55, .034), (1, 0))] for t, a in ((0, .020), (1, .026))], caps=(True, True)); pr.reuv(m, 'drum', lambda q, U: np.stack([.5 + q[..., 0] * .02, np.clip(.90 + (q[..., 1] + .075) * 2.0, .2, .95)], 2))
        with m.hinge(node, (-r - .018, cy, zf)):
            with m.at(tr(0, cy, zf), rot('x', 90)):
                c1 = DK if dryer else 'lib_chrome'; o = r + .022; m.lathe(c1, [(o - .004, .001), (o, .004), (o, .018), (o - .004, .026), (o - .014, .031), (o - .022, .032)], 56, flip=False, **NC); m._up2(c1)
                m.lathe(DK, [(o - .022, .032), (o - .036, .030), (o - .046, .022), (o - .050, .012), (o - .052, -.004)], 56, flip=False, **NC); m.face(DK, (0, 1, 0))
                gl = 'glass_clear'; m.lathe(gl, [(o - .046, .020), (o - .070, .0245), (.06, .031), (0, .032)], 44, flip=False, **NC); m.face(gl, (0, 1, 0))
                if not dryer: m.lathe(gl, [(o - .051, .004), (o - .060, -.050), (o - .078, -.078), (.06, -.090), (0, -.092)], 44, flip=False, **NC); m.face(gl, (0, 1, 0))
                m.rbox(DK, (o - .020, o + .004), (.018, .037), (-.045, .045), r=.006, k=2)
def solo(name, dryer):
    def f(): m = meta(Kit(name), 'dryer' if dryer else 'washer', top=.845); machine(m, dryer); return m
    return f
def stack(): m = meta(Kit('washer_dryer_stack'), 'washer', 'dryer'); machine(m); m.box(DK, (-.296, .296), (.8455, .8615), (.02, .575), r=.002); machine(m, True, y=.861, node='hinge_door2'); return m
MODELS.update(washer=solo('washer', False), dryer=solo('dryer', True), washer_dryer_stack=stack)
OAKW = 'lib_oak_light'; PT = P
def bottle(m, h=.24, r=.042, cell=1, col='e9e4d8', cap='5d6f63', squash=1.):
    """Refill bottle with a paper label and a screw cap."""
    with m.at(sc(1, 1, squash)):
        m.lathe('det_gloss', [(0, 0), (r - .004, 0), (r, .004), (r, h * .72), (r * .93, h * .78), (r * .5, h * .87), (r * .40, h * .89), (r * .40, h * .91), (0, h * .91)], 26, col=col); m.lathe('det_matte', [(0, h * .885), (r * .50, h * .885), (r * .50, h * .985), (r * .45, h), (0, h)], 18, col=cap); pr.label(m, r + .0007, h * .16, h * .62, cell, 140)
def rope_basket(m, r0=.17, r1=.205, h=.36, n=28, coils=17):
    """Coiled jute basket with two loop handles; open, with a wall."""
    p = [(0, .004)]; ph_ = lambda t: r0 + (r1 - r0) * t ** .8
    for i in range(coils): y = h * i / coils; a = h / coils; q = ph_((i + .5) / coils); p += [(q - .004, y + a * .02), (q + .0035, y + a * .28), (q + .0035, y + a * .72)]
    p += [(ph_(1) - .001, h + .002), (ph_(1) - .012, h + .001), (ph_(1) - .016, h - .01), (r0 - .012, .03), (0, .02)]; m.lathe('lib_jute', p, n, smooth=75, **NC)
    for sx in (-1, 1): m.tube('lib_jute', fillet([(sx * (r1 - .004), h - .07, -.055), (sx * (r1 + .012), h - .02, -.055), (sx * (r1 + .020), h + .045, -.045), (sx * (r1 + .020), h + .045, .045), (sx * (r1 + .012), h - .02, .055), (sx * (r1 - .004), h - .07, .055)], .03, 4), .0075, 8)
def clothes(m, cols=(None, '#54687a', '#b98a6a'), scale=1.):
    """Crumpled clothes from a cloth simulation (sim.py), three pieces."""
    d = np.load(os.path.join(RAW, 'heap.npz'))
    for i, c in enumerate(cols):
        e = d[f'c{i}'].astype(float)
        for _ in range(3): Q = np.pad(e, ((1, 1), (1, 1), (0, 0)), 'edge'); e = e * .4 + .15 * (Q[2:, 1:-1] + Q[:-2, 1:-1] + Q[1:-1, 2:] + Q[1:-1, :-2])   # soften to cloth, then keep fewer points
        t = np.linspace(0, len(e) - 1, 17); lo = np.minimum(t.astype(int), len(e) - 2); f = (t - lo)[:, None, None]; e = e[lo] * (1 - f) + e[lo + 1] * f; f = f.reshape(1, -1, 1); e = e[:, lo] * (1 - f) + e[:, lo + 1] * f; w = np.hypot(e[..., 0], e[..., 2]); k = np.minimum(1, np.where(e[..., 1] < .37, .150 + .030 * np.clip(e[..., 1] / .36, 0, 1), .26) / np.maximum(w, 1e-6))[..., None]; e = e * np.concatenate([k, np.ones_like(k), k], 2)   # stay inside the basket wall
        m.sheet('lib_linen' if c is None else 'det_matte', e * scale, .003, col=c, smooth=180)
def basket(m, id='wicker_basket_01', s=1.):
    with m.at(sc(s)): pr.ph(m, id)
def laundry_basket():
    m = meta(Kit('laundry_basket'), 'basket'); rope_basket(m); clothes(m); return m
def shelf(m, x, y, D, brk=True):
    m.box(OAKW, (-x, x), (y, y + .028), (0, D), r=.0015, off=(.2, y))
    for sx in (-1, 1): q = sx * (x - .12); m.box(H, (q - .012, q + .012), (y - .005, y), (0, D - .03), r=.0008); m.box(H, (q - .012, q + .012), (y - .14, y), (0, .005), r=.0008)
def laundry_counter():
    m = meta(Kit('laundry_counter_130'), 'washer', 'dryer', 'counter', top=TOP, tints=dict(a='#6d7a6a', c='#3a3835')); W = .65
    for sx in (-1, 1): m.box(PT, sorted((sx * W, sx * (W - .02))), (0, .88), (0, .60), r=.0015, grain='y', skip='-y')
    m.box(PT, (-W + .02, W - .02), (.86, .88), (.02, .56), r=0)
    with m.at(tr(0, 0, .015)): machine(m, x=-.312); machine(m, True, x=.312, node='hinge_door2')
    m.box(OAKW, (-W - .005, W + .005), (.88, TOP), (0, .625), r=.002); shelf(m, W, 1.45, .27)
    at = lambda x, y, z, *r: m.at(tr(x, y, z), *r); s0 = 1.478
    with at(-.44, s0, .138): basket(m, s=.86)
    with at(-.08, s0, .13): pr.towels(m, (None, '#8fa09a', None, '#c9b79c'), w=.27, d=.21, t=.040, seed=4)
    with at(.17, s0, .13): bottle(m, .25, .042, 0)
    with at(.275, s0, .125): bottle(m, .20, .038, 1, '#6d4a2c', '#1c1c1c')
    with at(.50, s0, .135): pr.trailing(m, .058, .11, seed=11, trail=.34, side=(.4, 1), col='#d8d0c0')
    with at(.42, TOP, .30, rot('y', -8)): pr.towels(m, (None, None, '#7d8f9c'), w=.32, d=.25, seed=9)
    return m
def laundry_cabinet():
    m = meta(Kit('laundry_cabinet_70'), 'washer', 'dryer', 'cupboard', tints=dict(a='#6d7a6a')); W, D, t = .35, .66, .02
    for sx in (-1, 1): m.box(PT, sorted((sx * W, sx * (W - t))), (0, TALL), (0, D), r=.0015, grain='y', skip='-y')
    m.box(PT, (-W + t, W - t), (TALL - t, TALL), (0, D), r=.001); m.box(PT, (-W + t, W - t), (0, TALL - t), (0, .012), r=0, grain='y', skip='-y+y'); m.box(OAKW, (-W + t, W - t), (1.765, 1.790), (.012, D - .02), r=.0015)
    with m.at(tr(0, 0, .05)): machine(m); m.box(DK, (-.296, .296), (.8455, .8615), (.02, .575), r=.002); machine(m, True, y=.861, node='hinge_door2')
    at = lambda x, z, *r: m.at(tr(x, 1.790, z), *r)
    with at(-.205, .47): bottle(m, .25, .042, 0)
    with at(-.105, .50): bottle(m, .21, .038, 1, '#6d4a2c', '#1c1c1c')
    with at(-.150, .36): bottle(m, .23, .040, 2, '#b9c4bd', '#e9e4d8')
    with at(.135, .45): pr.towels(m, (None, '#8fa09a', None), w=.30, d=.24, t=.046, seed=5)
    return m
def utility_sink():
    m = meta(Kit('utility_sink_60'), 'sink', top=TOP, tints=dict(a='#6d7a6a', c='#3a3835')); D = .52; y0 = .655; dz = D - TOPZ
    m.box(PT, (-.3, .3), (KICK, y0), (0, D - .042), r=0, grain='y', skip='+z'); m.card(BLACK, (-.3, .3), (KICK, y0), D - .042); m.box(PT, (-.3, .3), (0, KICK), (0, D - .09), r=0, skip='-y+y'); m.door(-.3, 0, F0, y0 - .002, 'r', z=D - .02); m.door(0, .3, F0, y0 - .002, 'l', z=D - .02)
    f = lambda w, d, r, y, z=D / 2: [(p[0], y, p[1]) for p in rrect(w, d, r, 5, (0, z))]; a, b = .598, D - .004; zi = .305; m.loft('lib_ceramic_white', [f(a - .006, b - .006, .014, y0), f(a, b, .016, y0 + .004), f(a, b, .016, TOP - .010), f(a - .003, b - .003, .015, TOP - .004), f(a - .010, b - .010, .012, TOP), f(.532, .378, .038, TOP, zi), f(.520, .366, .034, TOP - .005, zi), f(.514, .360, .034, TOP - .014, zi), f(.500, .346, .040, TOP - .19, zi), f(.470, .316, .045, TOP - .214, zi), f(.10, .10, .03, TOP - .219, zi)], smooth=60)
    with m.at(tr(0, TOP - .2185, zi)): m.lathe('lib_chrome', [(.040, 0), (.039, .003), (.030, .002), (.028, -.001), (0, -.0015)], 24, flip=False, **NC); m._up('lib_chrome')
    m.tap(0, .062, .30, .20); m.soap(.20, .062, 'e4ded0', 'cfd6cc'); m.drape('lib_linen', [(D + .012, .70), (D + .012, .905), (D + .002, .9175), (.500, .9175), (.480, .900), (.478, .82)], -.16, .19, folds=1.3, amp=.003, t=.0035, nu=30, nv=16, seed=6, stripes=('#a4553c', ((.02, .008), (.034, .003)))); return m
def drying_rack():
    m = meta(Kit('drying_rack_wall'), 'rack', anchor='wall', place_y=1.35, tints=dict(c='#3a3835')); x, y, D = .38, .44, .46
    for sx in (-1, 1):
        m.box(H, (sx * x - .014, sx * x + .014), (.02, y + .03), (0, .006), r=.001); m.tube(H, [(sx * x, y, .004), (sx * x, y, D)], .008, 10); m.tube(H, [(sx * x, .05, .006), (sx * x, y - .004, .33)], .006, 8)
        for q in (.04, y + .015): m.lathe_at(STEEL, (sx * x, q, .006), [(0, -.004), (.005, -.004), (.005, .004), (0, .004)], 8)
    zs = [.07, .15, .23, .31, .39, D - .008]
    for z in zs: m.rod(OAKW, (-x + .002, y, z), (x - .002, y, z), .0075, 10)
    m.tea_towel(-.14, y, zs[5], w=.36, front=.40, back=.34, mat='lib_towel', gap=.0095, seed=12, stripes=('#4c6172', ((.03, .02), (.06, .006)))); m.tea_towel(.20, y, zs[3], w=.26, front=.27, back=.25, gap=.0095, seed=21, stripes=('#a4553c', ((.02, .008), (.034, .003), (.044, .003)))); return m
def iron(m):
    out = lambda s, k=1.: [(x * s, z * s * k) for x, z in [(0, .125), (.018, .105), (.034, .070), (.045, .025), (.050, -.030), (.050, -.085), (.042, -.105), (.018, -.112), (-.018, -.112), (-.042, -.105), (-.050, -.085), (-.050, -.030), (-.045, .025), (-.034, .070), (-.018, .105)]]
    f = lambda s, y, k=1., dz=0: [(p[0], y, p[1] + dz) for p in out(s, k)]; m.loft('lib_chrome', [f(.97, 0), f(1, .002), f(1, .010), f(.95, .012)], smooth=60); m.loft('det_gloss', [f(.95, .012), f(.96, .020), f(.88, .040, 1, -.004), f(.66, .058, 1.0, -.012), f(.40, .066, 1.2, -.02)], smooth=60, col='#4d6a72'); m.tube(BLACK, fillet([(0, .052, .045), (0, .085, .055), (0, .122, .020), (0, .118, -.085), (0, .050, -.100)], .03, 5), .0125, 12, squash=(1.15, .9))
    m.lathe_at('det_gloss', (0, .066, .015), [(0, 0), (.016, 0), (.015, .010), (0, .012)], 18, col='#e8e4da')
def ironing_board():
    m = meta(Kit('ironing_board'), 'iron', top=.90); y = .90
    o = [(-.60, -.11), (-.57, -.165), (-.50, -.185), (.10, -.185), (.30, -.165), (.46, -.115), (.57, -.05), (.60, 0)]; o = o + [(x, -z) for x, z in o[-2::-1]]; o = fillet([(a, 0, b) for a, b in o + o[:1]], .05, 3)[:-1][:, [0, 2]]
    m.plate('lib_cotton', o, y - .022, y, r=.007, smooth=60); m.plate(DK, offset(ccw(o), .012), y - .034, y - .022, r=.001); TB = 'appliance_white'
    for z, a, b in ((-.105, -.42, .40), (.105, -.42, .40), (-.075, .36, -.36), (.075, .36, -.36)): m.tube(TB, [(a, .012, z * 1.0), (b, y - .040, z)], .0095, 10)
    for x0, z in ((-.42, .16), (.36, .15)): m.tube(TB, [(x0, .012, -z), (x0, .012, z)], .0105, 10); [m.rod('lib_rubber_black', (x0, .0125, s * z), (x0, .0125, s * (z + .022)), .0125, 10) for s in (-1, 1)]
    for x0, z in ((.40, .105), (-.36, .075)): m.tube(TB, [(x0, y - .040, -z), (x0, y - .040, z)], .0095, 8)
    m.rod(STEEL, (-.01, .43, -.112), (-.01, .43, .112), .006, 8)
    m.tube(STEEL, fillet([(-.58, y - .028, -.09), (-.79, y - .028, -.09), (-.79, y - .028, .09), (-.58, y - .028, .09)], .02, 4), .0035, 8)
    for i in range(3): m.tube(STEEL, [(-.64 - .05 * i, y - .026, -.09), (-.64 - .05 * i, y - .026, .09)], .0025, 6)
    with m.at(tr(-.40, y, .02), rot('y', 118)): iron(m)
    with m.at(tr(.05, y, 0), rot('y', 90)): pr.towels(m, ('#8ba3b5',), w=.27, d=.32, t=.030, seed=2)
    return m
MODELS.update(laundry_counter_130=laundry_counter, laundry_cabinet_70=laundry_cabinet, utility_sink_60=utility_sink, drying_rack_wall=drying_rack, laundry_basket=laundry_basket, ironing_board=ironing_board)
