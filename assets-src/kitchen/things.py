# Counter things. Origin: centre of the footprint, standing on y = 0.
from cab import *; import props as pr
from props import NC, G, MT, CER, ph, reuv
MODELS = {}; WAL, OAKW, BB = 'lib_walnut', 'lib_oak_light', 'lib_butcher_block'
def counter(tag, *tags, **k):
    def deco(f):
        name = 'c_' + tag
        def g(): m = Kit(name); m.meta = dict(category='kitchen', anchor='counter', tags=['kitchen', 'counter', tag, *tags], **k); f(m); return m
        MODELS[name] = g; return f
    return deco
@counter('kettle')
def kettle(m):
    K = 'lib_steel_black'
    m.lathe(BLACK, [(0, 0), (.080, 0), (.083, .003), (.083, .011), (.079, .015), (0, .0155)], 36); m.lathe(K, [(.060, .0165), (.076, .0165), (.0785, .019), (.078, .030), (.0655, .150), (.0625, .157), (.055, .1595), (.0545, .163), (.050, .168), (.022, .1735), (0, .174)], 40, caps=(True, False))
    m.lathe_at(OAKW, (0, .1735, 0), [(0, 0), (.006, 0), (.0075, .006), (.0125, .012), (.0135, .019), (.010, .0255), (0, .0265)], 20, uv='box')
    p = fillet([(.055, .045, 0), (.118, .050, 0), (.122, .135, 0), (.150, .170, 0), (.176, .168, 0)], .040, 7); n = len(p); m.tube(K, p, np.interp(np.linspace(0, 1, n), [0, .15, .5, 1], [.0135, .0110, .0068, .0056]), 12)
    p = fillet([(-.058, .148, 0), (-.120, .158, 0), (-.124, .062, 0), (-.112, .040, 0)], .030, 6); m.tube(K, p[:4], .0065, 10); m.tube(OAKW, p[3:], np.interp(np.linspace(0, 1, len(p) - 3), [0, .3, .8, 1], [.0085, .0115, .0115, .008]), 12, squash=(1.0, 1.15))
@counter('toaster')
def toaster(m):
    c = '#e4dccb'; m.rbox(G, (-.145, .145), (.012, .190), (-.085, .085), r=.034, k=4, col=c); m.box(BLACK, (-.128, .128), (0, .014), (-.068, .068), r=.003)
    m.plate('lib_chrome', rrect(.232, .098, .014, 4), .1895, .1915, r=.0008)
    for s in (-1, 1):
        z = s * .023; m.box(BLACK, (-.098, .098), (.1912, .1919), (z - .0125, z + .0125), r=0, skip='-y')
        with m.at(tr(.004 * s, 0, z)): m.rbox(MT, (-.055, .055), (.13, .2185), (-.0065, .0065), r=.0065, k=2, col='#b9793f'); m.rbox(MT, (-.047, .047), (.135, .2105), (-.0072, .0072), r=.0012, k=1, col='#dcae74')
    m.box(BLACK, (.1445, .1458), (.055, .150), (-.004, .004), r=0, skip='-x'); m.rbox('lib_chrome', (.146, .172), (.128, .140), (-.017, .017), r=.004, k=2)
    with m.at(tr(.1445, .048, 0), rot('z', -90)): m.lathe('lib_chrome', [(.017, 0), (.017, .003), (.0155, .012), (.014, .0135), (0, .0137)], 24, flip=False, **NC); m._up2('lib_chrome'); m.box(BLACK, (-.012, -.004), (.0135, .0142), (-.0007, .0007), r=0)
@counter('coffee', 'espresso')
def coffee(m):
    S = 'metal_steel'; w = .132   # plain: the shared brushed set is too coarse this close
    m.rbox(S, (-w, w), (.012, .058), (-.150, .135), r=.006, k=2); m.rbox(S, (-w, w), (.050, .335), (-.150, -.020), r=.008, k=2); m.rbox(S, (-w, w), (.232, .335), (-.030, .092), r=.008, k=2)
    for x in (-.11, .11):
        for z in (-.125, .110): m.lathe_at('lib_rubber_black', (x, 0, z), [(0, 0), (.013, 0), (.014, .013), (0, .013)], 14)
    m.box(BLACK, (-.112, .112), (.0575, .0586), (-.012, .125), r=0, skip='-y')
    for i in range(17): x = -.108 + .0135 * i; m.box('lib_chrome', (x - .0027, x + .0027), (.0586, .0612), (-.010, .123), r=.0006, skip='-y')
    m.lathe_at('lib_chrome', (0, .205, .034), [(0, 0), (.032, 0), (.034, .002), (.034, .018), (.038, .020), (.038, .029), (0, .029)], 32)
    m.lathe_at('lib_chrome', (0, .176, .034), [(0, 0), (.026, 0), (.0295, .003), (.0305, .024), (.033, .026), (.033, .031), (0, .031)], 32)
    m.tube('lib_chrome', [(0, .190, .064), (0, .189, .100)], .0065, 12); m.tube(WAL, [(0, .1891, .098), (0, .1888, .104), (0, .188, .150), (0, .187, .200), (0, .187, .206)], [.0088, .0105, .0118, .0128, .0095], 14)
    for s in (-1, 1): m.tube('lib_chrome', fillet([(0, .178, .034), (s * .011, .170, .034), (s * .013, .158, .034)], .006, 3), .0045, 8)
    m.tube('lib_chrome', fillet([(.106, .240, .060), (.110, .205, .078), (.112, .150, .092), (.112, .100, .108)], .03, 5), .0042, 10); m.lathe_at('lib_chrome', (.112, .094, .1095), [(0, 0), (.0045, .001), (.0052, .010), (0, .012)], 10)
    with m.at(tr(-.072, .285, .092), rot('x', 90)): m.lathe('lib_chrome', [(.0265, 0), (.0265, .005), (.0235, .0065), (.0225, .003)], 32, flip=False, **NC); m._up2('lib_chrome'); m.lathe(G, [(.0228, .0030), (0, .0030)], 28, flip=False, col='#f2efe6', **NC); m.face(G, (0, 1, 0)); m.box(MT, (-.0007, .0007), (.0031, .0037), (-.016, .003), r=0, col='#a5321e'); [m.box(MT, (.0185 * math.sin(a) - .0006, .0185 * math.sin(a) + .0006), (.0031, .0034), (-.0185 * math.cos(a) - .0018, -.0185 * math.cos(a) + .0018), r=0, col='#222222') for a in np.linspace(-2.2, 2.2, 9)]
    for i in range(3):
        with m.at(tr(.000 + .038 * i, .285, .0915), rot('x', 90)): m.lathe('lib_chrome', [(.0120, 0), (.0120, .003), (.0105, .0042), (.0095, .003), (0, .003)], 24, flip=False, **NC); m._up2('lib_chrome')
    with m.at(tr(-w, .275, -.02), rot('z', 90)): m.lathe(WAL, [(0, 0), (.010, 0), (.010, .010), (.021, .012), (.022, .026), (.019, .030), (0, .031)], 24, uv='box')
    m.tube('lib_chrome', fillet([(-w + .012, .335, -.138), (-w + .012, .362, -.138), (-w + .012, .362, .078), (w - .012, .362, .078), (w - .012, .362, -.138), (w - .012, .335, -.138)], .012, 4), .003, 8)
    for i, (x, z) in enumerate(((-.075, -.075), (.0, -.085), (.075, -.07), (-.035, .015), (.045, .02))):
        with m.at(tr(x, .336, z)): cup(m, '#ebe5d8' if i % 3 else '#6d7f86', up=False, deg=70 * i)
    with m.at(tr(0, .0613, .034)): cup(m, '#ebe5d8', deg=-30)
def cup(m, col, up=True, deg=0, n=14):
    h, r = .056, .031; q = [(0, .002), (r * .55, .001), (r * .60, 0), (r * .82, h * .25), (r, h - .001), (r - .0016, h), (r - .003, h - .002), (r * .74, h * .24), (0, .006)]
    with m.at(rot('y', deg), tr(0, 0, 0) if up else tr(0, h, 0) @ rot('z', 180)): m.lathe(G, q, n, col=col, **NC); m.tube(G, fillet([(r * .95, h * .80, 0), (r + .018, h * .76, 0), (r * .84, h * .26, 0)], .010, 4), .0034, 6, caps=False, col=col, squash=(1.2, .8))
@counter('microwave')
def microwave(m):
    m.rbox('appliance_dark', (-.235, .235), (.010, .275), (-.170, .155), r=.006, k=2); m.glasspanel('micro_face', -.234, .234, .012, .273, .150, .168, (0, 0, 1, 1), r=.002); m.rod(STEEL, (.086, .045, .196), (.086, .240, .196), .006, 12)
    for y in (.068, .217): m.rod(STEEL, (.086, y, .167), (.086, y, .195), .0045, 8)
    for x in (-.20, .20):
        for z in (-.14, .13): m.lathe_at('lib_rubber_black', (x, 0, z), [(0, 0), (.012, 0), (.012, .012), (0, .012)], 12)
@counter('knife_block')
def knife_block(m):
    a = 22; z0 = -.045; c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); H_, D = .215, .105; P0 = lambda d, h: (z0 + d * c - h * s, d * s + h * c)   # d across, h along the lean
    p = [(z0, 0), P0(0, H_), P0(D, H_), (P0(D, H_)[0] + P0(D, H_)[1] * s / c, 0)]
    with m.at(rot('z', 90)): m.plate(WAL, [(y, z) for z, y in p], -.055, .055, r=.002, grain='x')
    with m.at(tr(0, 0, z0), rot('x', -a)):
        for x, d, w, t, ln in ((-.032, .022, .030, .0165, .125), (-.004, .022, .028, .0160, .118), (.028, .022, .022, .0150, .108), (-.032, .058, .024, .0150, .112), (-.004, .058, .020, .0140, .100), (.028, .058, .020, .0140, .100), (-.030, .087, .016, .0125, .085), (-.008, .087, .016, .0125, .085), (.014, .087, .016, .0125, .085)):
            q = lambda y, k, sh=0: [(x + u, y, d + v + sh) for u, v in rrect(t * k, w * k, t * k * .42, 2)]; y0 = H_; m.box(BLACK, (x - .0016, x + .0016), (y0 - .001, y0 + .0008), (d - w * .55, d + w * .55), r=0, skip='-y'); m.loft('lib_chrome', [q(y0 + .003, .80), q(y0 + .013, .90)], smooth=50); m.loft(BLACK, [q(y0 + .013, .90), q(y0 + .03, .92), q(y0 + ln * .55, .86), q(y0 + ln * .88, 1.0, .002), q(y0 + ln, .86, .003), q(y0 + ln + .002, .7, .003)], smooth=60)
            for k in (.32, .68): m.box('lib_chrome', (x - t * .47, x + t * .47), (y0 + ln * k - .002, y0 + ln * k + .002), (d - .002, d + .002), r=0)
@counter('utensils')
def utensils(m):
    m.lathe(G, [(0, .002), (.050, .002), (.053, 0), (.058, .002), (.060, .008), (.061, .148), (.0625, .152), (.0625, .159), (.0605, .162), (.0575, .160), (.0565, .010), (0, .008)], 40, col='#d9d2c2', **NC); m.lathe(MT, [(.0612, .040), (.0616, .041), (.0616, .052), (.0612, .053)], 40, flip=False, col='#5b6d74', **NC); m._out(MT)
    def put(ang, lean, y=.012, r0=.022): return m.at(rot('y', ang), tr(0, y, -r0), rot('x', lean))
    with put(20, 15): m.tube(OAKW, [(0, 0, 0), (0, .10, 0), (0, .20, 0), (0, .235, 0)], [.0055, .0060, .0060, .0075], 10); spoon(m, OAKW, .235)
    with put(105, 17): m.tube(WAL, [(0, 0, 0), (0, .12, 0), (0, .215, 0)], [.0055, .0062, .0062], 10); m.plate_up(WAL, [(-.008, .205), (.008, .205), (.030, .245), (.031, .310), (.020, .318), (-.028, .306), (-.030, .245)], .0055)
    with put(190, 14): m.tube(STEEL, [(0, 0, 0), (0, .14, 0), (0, .20, 0)], .0055, 10); whisk(m, .195)
    with put(275, 18): m.tube(OAKW, [(0, 0, 0), (0, .10, 0), (0, .215, 0)], [.0055, .0062, .0070], 10); spoon(m, OAKW, .215, .85)
    with put(330, 11): m.tube(BLACK, [(0, 0, 0), (0, .16, 0), (0, .225, 0)], [.0065, .0065, .0045], 10); m.plate_up(BLACK, rrect(.062, .085, .012, 3, (0, .268)), .0028)
def plate_up(m, mat, o, t):
    with m.at(rot('x', 90)): m.plate(mat, [(x, -y) for x, y in o], -t / 2, t / 2, r=min(.0012, t * .3), grain='z')
Kit.plate_up = plate_up
def spoon(m, mat, y, k=1.):
    r = lambda t: math.sin(pi * min(1, t) ** .8) ** .6; R = []; n = 10
    for t in np.linspace(0, 1, 9): w = max(.004, .027 * k * r(.06 + .9 * t)); yy = y + .075 * k * t; dz = -.006 * math.sin(pi * t); R.append([(w * math.cos(a), yy, dz + .0046 * math.sin(a) - (.0026 * (1 - math.cos(a) ** 2) if math.sin(a) > 0 else 0)) for a in np.arange(n) / n * 2 * pi])
    m.loft(mat, R, smooth=70, uv='box', grain='y')
def whisk(m, y):
    for i in range(5):
        with m.at(rot('y', 36 * i)): m.tube(STEEL, [(.030 * math.sin(t) * (1 - .25 * math.cos(t)), y + .055 - .055 * math.cos(t), 0) for t in np.linspace(.12, 2 * pi - .12, 17)], .0009, 4, caps=False)
@counter('boards')
def boards(m):
    a = 9
    def b(z, y=0): return m.at(tr(0, y, z), rot('x', -a))
    with b(-.005): m.at_plate(OAKW, rrect(.30, .42, .022, 5, (-.02, .21)), [circle(.011, 20, (-.02, .385))], .020)
    with b(.018): m.at_plate(WAL, np.concatenate([rrect(.21, .24, .03, 5, (.055, .12))[:6], [(.082, .245), (.078, .33), (.070, .345), (.040, .345), (.032, .33), (.028, .245)], rrect(.21, .24, .03, 5, (.055, .12))[6:]]), [circle(.0065, 16, (.055, .328))], .018)
    with b(.040): m.at_plate('lib_marble_white', circle(.10, 48, (-.075, .10)), [], .012)
def at_plate(m, mat, o, holes, t):
    """Upright plate drawn in (x, y), its back at z = 0."""
    with m.at(rot('x', 90)): m.plate(mat, [(x, -y) for x, y in o], 0, t, holes=[[(x, -y) for x, y in h] for h in holes], r=.0025, grain='z', off=(o[0][0], .3))
Kit.at_plate = at_plate
@counter('fruit_bowl')
def fruit_bowl(m):
    ph(m, 'wooden_bowl_01')
    def f(id, x, y, z, *r, only=None):
        with m.at(tr(x, y, z), *[rot(a, d) for a, d in r]): ph(m, id, only)
    f('food_apple_01', -.052, .020, .030, ('z', 14)); f('food_apple_01', .048, .021, -.040, ('y', 120), ('x', 16)); f('food_apple_01', .012, .064, .020, ('y', 200), ('z', -22)); f('lemon', .062, .052, .044, ('y', 35), ('x', 84)); f('lemon', -.052, .068, -.046, ('y', -50), ('x', 96)); f('lemon', -.095, .066, .050, ('y', 120), ('x', 88))
    f('food_lime_01', -.006, .022, .088, ('y', 60), ('x', 20)); f('food_lime_01', .100, .058, -.020, ('y', 150), ('z', 40)); f('food_pears_asian_01', .008, .060, -.066, ('x', -20), only='_c'); f('food_pears_asian_01', .058, .092, -.004, ('z', -60), ('y', 40), only='_e')
@counter('jars')
def jars(m):
    for x, z, r, h, f, l in ((-.115, .0, .050, .255, 0, .90), (0, -.012, .050, .185, 3, .78), (.112, .004, .046, .130, 2, .72)):
        with m.at(tr(x, 0, z)): pr.jar(m, r, h, f, l)
@counter('dish_rack')
def dish_rack(m):
    W = STEEL; x, z = .21, .15
    m.plate('lib_plastic_white', rrect(.45, .33, .02, 4), .004, .010, r=.002); m.loft('lib_plastic_white', [[(p[0], y, p[1]) for p in rrect(.45 - i, .33 - i, .02, 4)] for i, y in ((.004, 0), (0, .004), (0, .020), (.002, .022), (.006, .021), (.008, .010))], caps=(True, False), smooth=50, flip=None)
    for y in (.040, .130): m.tube(W, [(p[0], y, p[1]) for p in rrect(2 * x, 2 * z, .03, 4)], .003, 6, closed=True)
    for sx in (-1, 1):
        for zz in (-.09, .09): m.tube(W, [(sx * x, .0205, zz), (sx * x, .130, zz)], .0028, 6)
    for i in range(11): xx = -.185 + .037 * i; m.tube(W, fillet([(xx, .130, -z), (xx, .040, -z), (xx, .040, z), (xx, .130, z)], .02, 3), .0018, 5, caps=False)
    for i in range(5):
        with m.at(tr(-.172 + .037 * i, .040, -.012), rot('z', -82)):
            with m.at(tr(-.128, 0, 0)): pr.plate(m, .128, CER if i % 3 else G, None if i % 3 else '#7f8f83', n=24)
    with m.at(tr(.075, .046, -.06), rot('x', 180), tr(0, -.092, 0)): pr.mug(m, '#5d7280', deg=70)
    with m.at(tr(.140, .046, .055), rot('x', 180), tr(0, -.092, 0)): pr.mug(m, '#e6ddcb', deg=200)
    with m.at(tr(.150, .044, -.075)): m.lathe(W, [(0, 0), (.034, 0), (.036, .002), (.037, .105), (.035, .107), (.034, .104), (.033, .004), (0, .003)], 24, **NC); [m.tube('lib_chrome', [(.012 * math.cos(q), .006, .012 * math.sin(q)), (.028 * math.cos(q), .165 + .012 * (k % 3), .028 * math.sin(q))], [.0022, .0042], 6, squash=(1.5, .6)) for k, q in enumerate(np.arange(6) * 1.05)]
@counter('plates')
def plates(m):
    pr.plates(m, 6, .135); 
    with m.at(tr(0, 6 * .0085 + .002, 0)): pr.plates(m, 4, .100, G, '#7f8f83', step=.0072)
    for i in range(2):
        with m.at(tr(.004 * i, .086 + .019 * i, .003 * i)): pr.bowl(m, .076, .060, G, '#e2d8c4' if i else '#c8b494')
@counter('mugs')
def mugs(m):
    m.plate(OAKW, rrect(.30, .17, .025, 5), 0, .012, r=.003)
    for x, z, c, d in ((-.085, -.022, '#5d7280', 140), (.008, .026, '#e6ddcb', 40), (.092, -.018, '#8f5f4a', -25)):
        with m.at(tr(x, .012, z)): pr.mug(m, c, deg=d)
    with m.at(tr(-.083, .104, -.020)): pr.mug(m, '#cbb99a', deg=100)
@counter('cookbook')
def cookbook(m):
    a = 24; m.box(OAKW, (-.16, .16), (0, .016), (-.035, .070), r=.002)
    with m.at(tr(0, .016, .028), rot('x', -a)):
        m.box(OAKW, (-.15, .15), (.000, .235), (-.016, -.004), r=.002, off=(.1, .2)); xs = np.linspace(-.178, .178, 27); th = lambda x: .013 * (1 - math.exp(-abs(x) / .011)) * (1 - .28 * (abs(x) / .178) ** 2) + .0025; h = .250; b = .004
        m.box('books', (-.183, .183), (b - .003, b + h + .003), (-.004, -.0008), r=.0008); reuv(m, 'books', lambda q, U: np.full(U.shape, (.30, .80)))
        m.surf('books', [[(x, y, th(x)) for x in xs] for y in (b, b + h)], smooth=70); m.face('books', (0, 0, 1)); reuv(m, 'books', lambda q, U: np.stack([.252 + .746 * (q[..., 0] / .356 + .5), .003 + .494 * (q[..., 1] - b) / h], 2))
        for y, d in ((b, -1), (b + h, 1)): m.surf(MT, [[(x, y, 0) for x in xs], [(x, y, th(x)) for x in xs]], col='#e9e3d4'); m.face(MT, (0, d, 0))
        for s in (-1, 1): m.surf(MT, [[(s * .178, y, 0) for y in (b, b + h)], [(s * .178, y, th(.178)) for y in (b, b + h)]], col='#e9e3d4'); m.face(MT, (s, 0, 0))
    for s in (-1, 1): m.rod('lib_brass', (s * .10, .014, .058), (s * .10, .034, .058), .0025, 8)
def pan(m, r=.135, h=.048):
    K = 'lib_steel_black'; m.lathe(K, [(0, 0), (r * .78, 0), (r * .82, .002), (r * .97, h - .006), (r + .003, h), (r + .001, h + .002), (r - .003, h), (r * .93, h - .008), (r * .79, .0055), (0, .0045)], 44, **NC); m.tube(K, [(r - .004, h - .012, 0), (r + .020, h - .006, 0), (r + .050, h + .006, 0)], .0075, 10, squash=(1, 1.5)); m.tube(WAL, [(r + .042, h + .003, 0), (r + .050, h + .006, 0), (r + .11, h + .020, 0), (r + .175, h + .032, 0), (r + .186, h + .034, 0)], [.009, .011, .0118, .0128, .008], 14, squash=(.8, 1.15))
@counter('pan', 'hob', note='stands on the hob glass, 6 mm above the worktop')
def c_pan(m):
    with m.at(rot('y', -65)): pan(m)
@counter('pot', 'hob', note='stands on the hob glass, 6 mm above the worktop')
def c_pot(m):
    r, h, c = .105, .115, '#2f4a45'
    m.lathe(G, [(0, 0), (r * .86, 0), (r * .94, .005), (r, .018), (r + .002, h - .004), (r + .004, h - .002), (r + .004, h + .001)], 44, flip=False, col=c, **NC); m._out(G); m.lathe(G, [(r + .004, h + .001), (r + .0045, h + .004), (r + .002, h + .008), (r * .9, h + .016), (r * .5, h + .026), (.02, h + .030), (0, h + .030)], 44, flip=False, col=c, **NC); m.face(G, (0, 1, 0))
    m.lathe_at('lib_brass', (0, h + .029, 0), [(0, 0), (.009, 0), (.008, .008), (.017, .014), (.018, .019), (.015, .023), (0, .024)], 24)
    for s_ in (-1, 1): m.tube(G, fillet([(s_ * r, h - .024, -.042), (s_ * (r + .030), h - .020, -.034), (s_ * (r + .030), h - .020, .034), (s_ * r, h - .024, .042)], .018, 5), .0072, 10, col=c, squash=(1, 1.25))
def wine(m, cell, glass, cap):
    m.lathe(G, [(0, .004), (.020, .001), (.034, 0), (.0365, .003), (.0370, .010), (.0370, .185), (.0345, .203), (.0240, .222), (.0160, .236), (.0142, .250), (.0140, .290), (.0156, .291), (.0156, .299), (.0140, .300), (0, .300)], 32, col=glass, **NC); m.lathe(MT, [(.0146, .238), (.0150, .240), (.0148, .289), (.0162, .2905), (.0162, .2998), (.0140, .3015), (0, .3015)], 24, flip=False, col=cap, **NC); m._out(MT); pr.label(m, .0374, .060, .150, cell, 170, 16)
def wineglass(m, red=False):
    m.lathe('glass_clear', [(0, 0), (.034, 0), (.0345, .0012), (.012, .0045), (.0040, .012), (.0034, .040), (.0036, .082), (.010, .092), (.028, .108), (.0385, .130), (.0395, .150), (.0335, .200), (.0330, .2005), (.0325, .200), (.0383, .150), (.0372, .131), (.027, .110), (.008, .095), (0, .094)], 28, **NC)
    if red: m.lathe(G, [(0, .0945), (.008, .0955), (.0265, .1105), (.0365, .1305), (.0366, .1330), (0, .1330)], 28, col='#3d0a10', **NC)
@counter('wine')
def c_wine(m):
    with m.at(tr(-.085, 0, -.030), rot('y', 12)): wine(m, 6, '#10180f', '#6d1f1f')
    with m.at(tr(.000, 0, -.048), rot('y', -14)): wine(m, 7, '#2c3818', '#cdbb8a')
    with m.at(tr(.095, 0, -.005)): wineglass(m, True)
    with m.at(tr(.030, 0, .052)): wineglass(m)
def loaf(m, L=.135, W=.060, H=.072, seed=3):
    g = np.random.default_rng(seed); nu, nv = 62, 26; R, C = [], []; crust, dark, flour, crumb = (A(*lin(c)) for c in ('#9a5a26', '#5f3112', '#dcc59a', '#e9c78d'))
    for i in range(nu):
        t = -1 + 2 * i / (nu - 1); u = math.sin(t * pi / 2); w = max(1e-3, (1 - abs(u) ** 2.6)) ** .5; ring = []; cr = []
        for j in range(nv):
            a = 2 * pi * j / nv; y = math.cos(a); z = math.sin(a); s = (u * L * 1.0 + z * .030 + .5) / .062; sl = abs((s % 1) - .5) * 2; top = max(0, y) ** .7 * (1 if abs(u) < .80 else 0); cut = min(1, max(0, 1 - sl / .36) * 2.2) * top; ear = max(0, 1 - abs(sl - .46) / .16) * top; n = .0012 * (math.sin(17 * u + 5 * z) + math.sin(29 * z + 11 * u) + g.uniform(-.7, .7))
            yy = y * H * .62 * w * (1 if y > 0 else .55) - cut * .0055 + ear * .0022 + n; ring.append((u * L, yy, z * W * w * (1 + .10 * (y < -.2)) + n)); f = .5 + .5 * math.sin(41 * u + 7 * z) * math.sin(23 * z + 3); q = crust * (1 - .55 * ear) + dark * .55 * ear; q = q * (1 - .22 * f) + flour * .22 * f * (y > -.2) + q * .22 * f * (y <= -.2); q = q * (1 - cut) + crumb * cut; cr.append(q * g.uniform(.88, 1.1) * (.75 if y < -.3 else 1))
        R.append(ring); C.append(cr)
    R = np.array(R); lo = R[..., 1].min(); R[..., 1] = np.maximum(R[..., 1] - lo - .004, 0); C = np.array(C).reshape(-1, 3); k = nv; T = []
    for i in range(nu - 1):
        for j in range(nv): j2 = (j + 1) % nv; T += [(i * k + j, i * k + j2, (i + 1) * k + j2), (i * k + j, (i + 1) * k + j2, (i + 1) * k + j)]
    T = np.array(T); V = R.reshape(-1, 3); P_ = V[T]; ok = np.linalg.norm(np.cross(P_[:, 1] - P_[:, 0], P_[:, 2] - P_[:, 0]), axis=1) > 1e-12; T = T[ok]; m.add(MT, V, T, smooth=75, orient=True); P, N, U, _ = m.parts[(None, MT)].pop(); fl = np.allclose(P[0, 0], (m.M[:3, :3] @ V[T[0, 0]]) + m.M[:3, 3]) and np.allclose(P[0, 1], (m.M[:3, :3] @ V[T[0, 1]]) + m.M[:3, 3]); m.parts[(None, MT)].append((P, N, U, C[T if fl else T[:, ::-1]]))
@counter('bread')
def bread(m):
    m.plate(BB, rrect(.42, .25, .02, 5), 0, .022, r=.003)
    with m.at(tr(-.055, .0215, -.028), rot('y', 14)): loaf(m)
    for x, z, d, y in ((.120, -.040, 70, 0), (.118, .052, 20, 0)):
        with m.at(tr(x, .022, z), rot('y', d), sc(.80)): ph(m, 'croissant')
    with m.at(tr(-.06, .0225, .085), rot('y', 4)): m.plate(STEEL, [(-.03, -.013), (.15, -.013), (.172, -.004), (.165, .012), (-.03, .013)], .0, .0018, r=.0004); m.tube(WAL, [(-.032, .006, 0), (-.045, .007, 0), (-.10, .008, 0), (-.142, .007, 0), (-.147, .007, 0)], [.0062, .0085, .0090, .0095, .0065], 10, squash=(1.3, .7))
@counter('plants')
def plants_(m):
    for i, (x, s, c) in enumerate(((-.075, 5, '#c9c0b0'), (.075, 9, '#8a9a8c'))):
        with m.at(tr(x, 0, 0)): pr.trailing(m, .052, .095, n=34, seed=s, trail=0, col=c)
