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
            for z in (.06, d - .07): m.lathe_at('lib_rubber_black', (sx * (w - .05), 0, z), [(0, 0), (.02, 0), (.02, .013), (0, .013)], 14)
        with m.at(tr(0, 0, zf - .012), rot('x', 90)):   # plates drawn flat: local (x, z) = (x, -y), local y = towards the front
            m.plate(WH, rrect(2 * w, .610, .004, 2, (0, -.410)), 0, .012, holes=[circle(r + .006, 48, (0, -cy))], r=.0015); m.plate(WH, rrect(2 * w, .088, .003, 2, (0, -.058)), 0, .012, r=.0015)
        m.box(BLACK, (-w + .002, w - .002), (.7135, .7205), (zf - .014, zf - .006), r=0, skip='-z'); m.box(BLACK, (-w + .002, w - .002), (.100, .107), (zf - .014, zf - .006), r=0, skip='-z')
        m.box(WH, (.12, .23), (.030, .086), (zf - .001, zf + .0015), r=.001, skip='-z')   # filter flap
        n = 'dryer_panel' if dryer else 'washer_panel'; y0, y1 = .7185, h - .024; m.glasspanel(n, -w, w, y0, y1, zf - .012, zf + .002, (0, 0, 1, 1), r=.002);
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
                gl = 'glass_smoke' if dryer else 'glass_clear'; m.lathe(gl, [(o - .046, .020), (o - .070, .0245), (.06, .031), (0, .032)], 44, flip=False, **NC); m.face(gl, (0, 1, 0))
                if not dryer: m.lathe(gl, [(o - .051, .004), (o - .060, -.050), (o - .078, -.078), (.06, -.090), (0, -.092)], 44, flip=False, **NC); m.face(gl, (0, 1, 0))
                m.rbox(DK, (o - .020, o + .004), (.018, .037), (-.045, .045), r=.006, k=2)
def solo(name, dryer):
    def f(): m = meta(Kit(name), 'dryer' if dryer else 'washer', top=.845); machine(m, dryer); return m
    return f
def stack(): m = meta(Kit('washer_dryer_stack'), 'washer', 'dryer'); machine(m); m.box(DK, (-.296, .296), (.8455, .8615), (.02, .575), r=.002); machine(m, True, y=.861, node='hinge_door2'); return m
MODELS.update(washer=solo('washer', False), dryer=solo('dryer', True), washer_dryer_stack=stack)
