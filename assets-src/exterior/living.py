"""Outdoor living: seating, tables, fire, hot tub, planters."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from plants import *
G = 'lib_steel_galvanized'; K = 'lib_rubber_black'; B = 'lib_steel_black'; PB = 'lib_plastic_black'; BR = 'lib_steel_brushed'; O = 'lib_oak_light'; FB = 'lib_linen@b'; CO = 'lib_corten'
CUSH = {'b': '#d3ccbd'}

def lounge(m, W, D=.80, seats=1):
    """Teak lounge frame with loose cushions; centred, front +z."""
    hx = W / 2; x0 = hx - .024
    for s in (-1, 1):
        x = s * x0; m.box(.046, .555, .060, O, x, 0, .335, b=.005, base=True); m.beam((x, 0, -.270), (x, .70, -.392), .046, .058, O, b=.005, up=(0, 0, 1))
        m.extrude(rpoly([(x - .038, .400), (x + .038, .400), (x + .038, -.350), (x - .038, -.350)], .016, 3), .026, O, 'y', at=(0, .555, 0), b=.005, grain='z')
        m.box(.030, .080, .60, O, x, .235, .02, b=.004); m.box(.026, .030, .60, O, x, .43, .015, b=.004)
        for k in range(4): m.box(.018, .15, .032, O, x, .345, -.17 + k * .125, b=.003)
    m.box(W - .09, .085, .028, O, 0, .235, .335, b=.005); m.box(W - .09, .085, .028, O, 0, .225, -.288, b=.005)
    n = 7
    for k in range(n): m.box(W - .07, .016, .058, O, 0, .268 - .010 * (n - 1 - k) / n, -.235 + k * .088, b=.003)
    for k in range(4): y = .40 + k * .083; m.beam((-x0 + .02, y, -.340 - (y - .4) * .174), (x0 - .02, y, -.340 - (y - .4) * .174), .050, .018, O, b=.004, up=(0, .17, 1))
    cw = (W - .125) / seats
    for i in range(seats):
        x = (i - (seats - 1) / 2) * cw; m.cushion(cw - .008, .135, .655, FB, x, .272, .035, r=.042, crown=.022, n=7, pipe=.0045, dent=.010)
        with m.at(T(x, .385, -.205), R('X', -14)): m.cushion(cw - .014, .150, .440, FB, 0, 0, 0, r=.055, crown=.030, n=7, pipe=.0045) if False else back(m, cw - .016, .44, .155)
def back(m, w, h, t):
    with m.at(T(0, h / 2, 0), R('X', 90)): m.cushion(w, t, h, FB, 0, 0, 0, r=.055, crown=.026, n=7, pipe=.0045, base=False)
@model
def lounge_chair_out(): m = Model('lounge_chair_out', 'outdoor', 'floor', ['seat', 'outdoor'], tints=CUSH, top=.42, proxy=140); lounge(m, .74); return m
@model
def sofa_out_200(): m = Model('sofa_out_200', 'outdoor', 'floor', ['seat', 'sofa', 'outdoor'], tints=dict(CUSH, c='#4d6a68'), top=.42, proxy=700); lounge(m, 2.0, seats=3); return m
@model
def coffee_table_out():
    m = Model('coffee_table_out', 'outdoor', 'floor', ['table', 'outdoor'], top=.36, proxy=80); w, d, h = 1.10, .60, .36
    for i in range(6): m.box(w, .024, .094, O, 0, h - .012, -.25 + i * .100, b=.004)
    for s in (-1, 1): m.box(.025, .025, d - .03, B, s * .40, h - .0365, 0, b=.0025); [m.box(.025, h - .049, .025, B, s * .40, 0, t * (d / 2 - .0275), b=.0025, base=True) for t in (-1, 1)]; m.box(.025, .025, d - .08, B, s * .40, .0125, 0, b=.0025)
    m.box(.775, .025, .025, B, 0, .0125, 0, b=.0025); return m
def chair_out(m):
    """Steel frame, timber slats, a thin pad; faces +z."""
    for s in (-1, 1):
        x = s * .215; m.tube(fillet([(x, 0, .215), (x, .435, .200), (x, .435, -.175), (x, .85, -.265)], .035, 4), .0115, B, seg=8); m.tube([(x, 0, -.250), (x, .43, -.155)], .0115, B, seg=8)
        m.tube(fillet([(x, .435, .165), (x * 1.13, .640, .165), (x * 1.13, .645, -.215)], .05, 4), .0105, B, seg=7); m.box(.040, .018, .27, O, x * 1.13, .658, -.02, b=.006)
        for z in (.215, -.250): m.cyl(.0145, .012, K, x, 0, z, seg=8, b=.002)
    for z in (.165, -.150): m.tube([(-.215, .428, z), (.215, .428, z)], .009, B, seg=6, caps=False)
    for i in range(6): m.box(.445, .015, .056, O, 0, .4535 - .006 * sin(i / 5 * pi), .175 - i * .068, b=.004)
    for i in range(4): y = .555 + i * .082; z = -.175 - (y - .435) * .217 + .017; m.beam((-.228, y, z), (.228, y, z), .056, .013, O, b=.004, up=(0, .21, 1))
    m.cushion(.415, .032, .385, FB, 0, .461, .005, r=.014, crown=.007, n=5)
@model
def dining_set_out():
    m = Model('dining_set_out', 'outdoor', 'floor', ['table', 'seat', 'dining', 'outdoor'], tints=CUSH, top=.75, proxy=900); w, d, h = 1.70, .86, .75; n = 8; p = d / n
    for i in range(n): m.box(w, .027, p - .005, O, 0, h - .0135, -d / 2 + p * (i + .5), b=.004)
    for s in (-1, 1):
        x = s * (w / 2 - .20); m.box(.045, .025, d - .06, B, x, h - .0395, 0, b=.003); m.box(.045, .025, d - .06, B, x, .0125, 0, b=.003)
        for t in (-1, 1): m.box(.045, h - .052, .025, B, x, .0, t * (d / 2 - .0425), b=.003, base=True)
    m.box(w - .42, .045, .022, B, 0, h - .060, 0, b=.003)
    for sx in (-1, 1):
        for sz in (-1, 1):
            with m.at(T(sx * .39 + m.r.uniform(-.02, .02), 0, sz * (.70 + m.r.uniform(0, .05))), R('Y', (180 if sz > 0 else 0) + m.r.uniform(-7, 7))): chair_out(m)
    return m
@model
def dining_set_out_2():
    m = Model('dining_set_out_2', 'outdoor', 'floor', ['table', 'seat', 'dining', 'outdoor', 'small'], top=.72, proxy=600, tex=1024)
    for o in import_gltf(ph('outdoor_table_chair_set_01')):
        if o.type == 'MESH':
            with m.at(R('Y', 90)): m.add_object(o)
    return m.ground()
@model
def adirondack():
    m = Model('adirondack', 'outdoor', 'floor', ['seat', 'outdoor'], tints={'c': '#47655f'}, top=.34, proxy=140); P = 'lib_paint_satin@c'; W = P
    st = rpoly([(.365, .245), (.365, .372, .02), (.30, .385, .05), (-.04, .285, .10), (-.52, .055, .02), (-.52, 0, .006), (-.36, 0, .02)], .01, 3)
    for s in (-1, 1):
        m.extrude(st, .022, W, 'x', at=(s * .262 - .011, 0, 0), b=.003, ang=30)
        m.box(.022, .545, .095, W, s * .286, 0, .315, b=.003, base=True); m.extrude(rpoly([(.36, .545), (.36, .43), (.27, .545)], .004, 2), .0, W) if False else None
        m.extrude(rpoly([(.355, .545), (.275, .545), (.300, .40), (.330, .40)], .008, 2), .022, W, 'x', at=(s * .308 - .011, 0, 0), b=.003)
        a = [(.232, .445), (.262, .465), (.350, .465), (.385, .435), (.385, .20), (.360, -.05), (.345, -.345), (.262, -.345), (.268, -.05), (.232, .12)]; m.extrude(rpoly([(s * x, z) for x, z in a], .035, 4), .022, W, 'y', at=(0, .545, 0), b=.004, ang=40, grain='z')
        m.beam((s * .286, .24, -.30), (s * .286, .545, -.30), .022, .06, W, b=.003) if False else m.box(.022, .40, .060, W, s * .286, .345, -.285, b=.003)
    for i in range(6): t = i / 5; z = .325 - t * .345; y = .392 - (0 if z > .28 else (.28 - z) * .305); m.beam((-.273, y, z), (.273, y, z), .062, .020, W, b=.004, up=(0, 1, .30 if z < .28 else 0))
    m.box(.546, .09, .022, W, 0, .32, .372, b=.004)
    L = rad(24); base = Vec((0, .235, -.075)); up = Vec((0, cos(L), -sin(L)))
    with m.at(T(*base), R('X', -24)):
        for i in range(7):
            k = i - 3; f = [.83, .815, .765, .67][abs(k)]; wd = .070; ang = -k * 2.0
            with m.at(T(k * .0735, 0, 0), R('Z', ang)): m.extrude(rpoly([(-wd / 2, 0), (wd / 2, 0), (wd / 2 + .006, f, .034), (-wd / 2 - .006, f, .034)], .003, 5), .018, W, 'z', b=.0035, grain='y', ang=40)
        m.box(.56, .075, .022, W, 0, .06, -.013, b=.004); m.box(.63, .070, .022, W, 0, .335, -.013, b=.004); m.extrude(rpoly([(-.26, .60), (.26, .60), (.24, .655), (-.24, .655)], .015, 3), .020, W, at=(0, 0, -.022), b=.003)
        for i in range(7):
            for y in (.06, .335): m.screw((i - 3) * .0735, y, .018, .004, .0015, G)
    return m
@model
def sun_lounger():
    m = Model('sun_lounger', 'outdoor', 'floor', ['seat', 'outdoor'], tints=CUSH, top=.36, proxy=140); L = 2.0; w = .68
    # lies along z, head at -z
    for s in (-1, 1): m.box(.036, .085, L, O, s * (w / 2 - .018), .245, 0, b=.006); m.box(.055, .22, .055, O, s * (w / 2 - .045), 0, .80, b=.005, base=True); m.box(.055, .15, .055, O, s * (w / 2 - .045), .13, -.62, b=.005)
    for z in (.985, -.985): m.box(w - .07, .075, .030, O, 0, .245, z, b=.005)
    m.box(w - .10, .05, .03, O, 0, .11, .80, b=.004)
    for s in (-1, 1):
        with m.at(T(s * (w / 2 + .004), .10, -.62), R('Z', 90)): m.lathe([(0, -.018), (.090, -.018), (.100, -.010), (.100, .010), (.090, .018), (0, .018)], O, 24, ang=40, swap=True); m.lathe([(.099, -.012), (.106, -.007), (.106, .007), (.099, .012)], K, 24); m.cyl(.018, .044, G, 0, -.022, 0, seg=12)
    m.cyl(.010, w, G, -w / 2, .10, -.62, seg=8, axis='x')
    for i in range(13): m.box(w - .075, .016, .068, O, 0, .278, .945 - i * .083, b=.004)
    with m.at(T(0, .280, -.12), R('X', 36)):
        for s in (-1, 1): m.box(.030, .035, .80, O, s * .26, -.022, -.40, b=.004)
        for i in range(10): m.box(w - .085, .016, .068, O, 0, 0, -.045 - i * .083, b=.004)
        cush2(m, w - .10, .80, -.40)
    m.beam((0, .20, -.70), (0, .52, -.60), .30, .022, O, up=(0, 0, 1), b=.004) if False else [m.beam((s * .20, .215, -.80), (s * .20, .545, -.545), .028, .020, O, b=.004) for s in (-1, 1)]
    cush2(m, w - .10, 1.06, .42, y=.286); return m
def cush2(m, w, l, zc, y=.009):
    """Quilted mattress: rolls across the width."""
    n = max(3, round(l / .20)); k = l / n
    for i in range(n): m.cushion(w, .062, k + .004, FB, 0, y, zc - l / 2 + k * (i + .5), r=.026, crown=.010, n=5)
@model
def hammock():
    m = Model('hammock', 'outdoor', 'floor', ['seat', 'outdoor'], tints=CUSH, top=.50, proxy=220); X, H = 1.72, 1.28
    arc = [(-X + 2 * X * i / 24, .075 + (H - .075) * abs(-1 + 2 * i / 24) ** 2.5, 0) for i in range(25)]; m.tube(arc, 1, O, prof=rpoly(rect(.10, .062), .010, 2), up=(0, 0, 1), ang=35)
    for s in (-1, 1): m.extrude(rpoly([(-.55, 0), (-.42, 0), (-.38, .02), (.38, .02), (.42, 0), (.55, 0), (.55, .035, .01), (.12, .085, .03), (-.12, .085, .03), (-.55, .035, .01)], .004, 2), .07, O, 'x', at=(s * .62 - .035, 0, 0), b=.006)
    for s in (-1, 1): m.beam((s * .62, .06, 0), (s * .80, .175, 0), .09, .05, O, b=.006, up=(0, 1, 0)); m.tube(fillet([(s * X * .985, H - .05, 0), (s * (X - .09), H - .06, 0)], .02), .006, G, seg=6); m.tube([(s * (X - .11) + .022 * cos(2 * pi * k / 14), H - .062 + .022 * sin(2 * pi * k / 14), 0) for k in range(14)], .004, G, seg=5, closed=True)
    a = 1.02; ye = .86; yf = lambda x, z: ye - .40 * (1 - (x / a) ** 2) + .10 * (z / .60) ** 2 * (1 - (x / a) ** 2) + .012 * sin(z * 22) * (1 - abs(x / a)) * .5
    hw = lambda x: .60 - .05 * (1 - (x / a) ** 2)
    m.grid(lambda u, v: ((2 * u - 1) * a, yf((2 * u - 1) * a, (1 - 2 * v) * .60), (1 - 2 * v) * hw((2 * u - 1) * a)), 28, 14, FB, thick=.004, ang=80)
    for s in (-1, 1): m.cyl(.016, 1.28, O, s * a, ye, -.64, seg=10, axis='z', b=.004); [m.tube([(s * a, ye, -.58 + 1.16 * k / 10), (s * 1.34, ye + .16, (-.58 + 1.16 * k / 10) * .28), (s * (X - .13), H - .064, 0)], .0028, 'lib_jute', seg=4, caps=False) for k in range(11)]
    for s in (-1, 1): m.tube([((2 * i / 28 - 1) * a, yf((2 * i / 28 - 1) * a, .6) + .002, s * hw((2 * i / 28 - 1) * a)) for i in range(29)], .007, 'lib_jute', seg=5)
    with m.at(T(-.78, yf(-.78, 0) + .015, 0), R('Z', -27)): m.cushion(.30, .085, .50, 'lib_cotton', 0, 0, 0, r=.036, crown=.030, n=6)
    return m
def flames(m, x, y, z, r, h):
    m.lathe([(0, 0), (r * .8, h * .02), (r, h * .16), (r * .82, h * .42), (r * .42, h * .75), (0, h)], 'fire_flames', 12, at=(x, y, z), ang=80)
matdef('ash', '8f8b86', 1.); matdef('char', '1d1a18', .95); matdef('emit_embers', 'ff5a18', emit=3.)
def burning_logs(m, y, R0):
    for i in range(6): a = i * 1.047 + .3; m.at(T(0, 0, 0)); log(m, (cos(a) * R0 * .66, y + .02, sin(a) * R0 * .66), (cos(a + .25) * R0 * .10, y + .20 + .02 * (i % 2), sin(a + .25) * R0 * .10), .038 + .008 * (i % 3), seg=9, mat='char' if i % 2 else 'bark')
    for i in range(9): a = i * 2.4; q = R0 * .42 * math.sqrt((i + .5) / 9); m.blob(.026, 'emit_embers' if i % 3 else 'char', cos(a) * q, y + .008, sin(a) * q, sub=1, amp=.3, sq=(1, .6, 1))
def fire_light(y, lm=1500, k=1900): return [{'p': [0, round(y, 3), 0], 'lm': lm, 'k': k, 'type': 'point', 'fire': True}]
@model
def firepit():
    m = Model('firepit', 'outdoor', 'floor', ['fire', 'outdoor'], lights=fire_light(.52), proxy=160, top=.38, tex=512); r = .46
    out = [(.10, .085), (.24, .112), (.36, .185), (.43, .280), (r, .375)]; m.lathe(out + [(r + .035, .378), (r + .035, .384), (r - .004, .384)] + [(x - .006, y + .006) for x, y in reversed(out)][1:] + [(0, .091)], CO, 40, ang=30)
    m.lathe([(.20, 0), (.21, .0), (.21, .085), (.20, .10), (.194, .10), (.194, 0)], CO, 32)
    for s in (-1, 1): m.tube(fillet([(s * .455, .335, -.07), (s * .53, .335, -.07), (s * .53, .335, .07), (s * .455, .335, .07)], .025, 3), .008, B, seg=7)
    m.lathe([(.33, .175), (.20, .185), (0, .195)], 'ash', 24, ang=60); burning_logs(m, .19, .40); flames(m, 0, .20, 0, .22, .56); return m
@model
def firepit_stone():
    m = Model('firepit_stone', 'outdoor', 'floor', ['fire', 'outdoor', 'rustic'], lights=fire_light(.42), proxy=220, tex=512)
    for o in import_gltf(ph('stone_fire_pit')):
        if o.type == 'MESH': m.add_object(o)
    m.ground(); burning_logs(m, .06, .44); flames(m, 0, .08, 0, .24, .60); return m
@model
def firepit_seats():
    m = Model('firepit_seats', 'outdoor', 'floor', ['seat', 'outdoor', 'fire'], top=.43, proxy=220, tex=512); H = .43; r = .20
    for i in range(4):
        with m.at(R('Y', 45 + 90 * i + m.r.uniform(-4, 4)), T(0, 0, 1.42)):
            L = 1.15; n = 11; o = [(r * cos(pi + pi * k / n) * (1 + .03 * sin(k * 2 + i)), H - .012 + r * .92 * sin(pi + pi * k / n)) for k in range(n + 1)]
            pts = [(z, y) for z, y in o]; V = [Vec((sx * L / 2, y, z)) for sx in (-1, 1) for z, y in pts]; k = n + 1; c = pi * r / n; F = [(j, j + 1, k + j + 1, k + j) for j in range(n)]; U = [[(j * c, 0), ((j + 1) * c, 0), ((j + 1) * c, L), (j * c, L)] for j in range(n)]
            m.mesh(V, F, 'bark', ang=70, uv=U); e = [(.5 + z / r * .49, .75 + (y - H) / r * .49) for z, y in pts]
            m.mesh(V[:k], [tuple(range(k - 1, -1, -1))], 'log_end', uv=[[e[j] for j in range(k - 1, -1, -1)]]); m.mesh(V[k:], [tuple(range(k))], 'log_end', uv=[e])
            m.box(L - .004, .016, 2 * r - .004, O, 0, H - .009, 0, b=.007)
            for s in (-1, 1): log(m, (s * .36, .118, -.21), (s * .36 + .01, .118, .21), .118, seg=11)
    return m
@model
def hot_tub():
    m = Model('hot_tub', 'outdoor', 'floor', ['water', 'spa', 'outdoor'], proxy=320, top=1.0, extra=dict(note='Water surface at y=0.86.')); C = O; r, h, n = .885, .98, 40; o = []
    for i in range(n):
        for f, d in ((.03, -.007), (.10, 0), (.90, 0), (.97, -.007)): a = 2 * pi * (i + f) / n; o.append(((r + d) * cos(a), (r + d) * sin(a)))
    V = [Vec((x, y, z)) for y in (.03, h) for x, z in o]; k = len(o); F = [(j, k + j, k + (j + 1) % k, (j + 1) % k) for j in range(k)]; U = []
    for j in range(k): s = j // 4 * .37; w = (j % 4) * .045; U.append([(.03 + s, w + s * 3), (h + s, w + s * 3), (h + s, w + .045 + s * 3), (.03 + s, w + .045 + s * 3)])
    m.mesh(V, F, C, ang=50, uv=U); ri = r - .045; m.lathe([(0, .30), (ri, .30), (ri, h)][::-1], C, 40, ang=40, swap=True)
    for i in range(16):
        a0, a1 = 2 * pi * i / 16 + .002, 2 * pi * (i + 1) / 16 - .002; q = [((r + .035) * sin(a0), (r + .035) * cos(a0)), ((r + .035) * sin((a0 + a1) / 2) * 1.003, (r + .035) * cos((a0 + a1) / 2) * 1.003), ((r + .035) * sin(a1), (r + .035) * cos(a1)), ((ri - .02) * sin(a1), (ri - .02) * cos(a1)), ((ri - .02) * sin(a0), (ri - .02) * cos(a0))]
        with m.at(R('Y', math.degrees((a0 + a1) / 2))): m.extrude([(x * cos((a0 + a1) / 2) - z * sin((a0 + a1) / 2), x * sin((a0 + a1) / 2) + z * cos((a0 + a1) / 2)) for x, z in q], .034, C, 'y', at=(0, h - .004, 0), b=.005, grain='x', ang=50)
    for y in (.16, .50, .84): m.lathe([(r + .0005, y), (r + .004, y + .002), (r + .004, y + .034), (r + .0005, y + .036)], G, 40); m.box(.05, .024, .018, G, r * sin(.5) + .004, y + .018, r * cos(.5) + .004, b=.003)
    m.lathe([(ri - .001, .86), (0, .86)], 'water_surface', 40); m.lathe([(ri, .52), (ri - .34, .52), (ri - .34, .30)], C, 32, ang=30)
    for i in range(3): a = 2.1 * i + .6; m.at(R('Y', math.degrees(a))).__enter__(); m.cyl(.034, .012, BR, 0, .62, ri - .004, seg=14, axis='-z' if False else 'z'); m.stack.pop()
    with m.at(T(0, 0, r + .03)):   # steps
        for s in (-1, 1): m.extrude(rpoly([(.02, 0), (.62, 0), (.62, .20), (.33, .20), (.33, .44), (.02, .44)], .006, 1), .034, C, 'x', at=(s * .34 - .017, 0, 0), b=.004)
        for y, z in ((.20, .475), (.44, .18)):
            for q in (-.075, .075): m.box(.80, .030, .142, C, 0, y + .016, z + q, b=.005)
        for y, z in ((.10, .605), (.32, .318)): m.box(.64, .15, .020, C, 0, y, z, b=.003)
        m.tube(fillet([(.41, 0, .50), (.41, .92, .50), (.41, 1.12, .18), (.41, 1.12, .02), (.41, .95, -.03)], .10, 4), .019, B, seg=10)
    return m
@model
def bbq():
    m = Model('bbq', 'outdoor', 'floor', ['cooking', 'outdoor'], top=.90, proxy=160); w, d = .66, .50; ST = BR
    m.box(w, .62, d - .03, B, 0, .12, 0, b=.006, base=True)
    for s in (-1, 1): m.box(w / 2 - .012, .56, .016, B, s * (w / 4 - .001), .43, d / 2 - .010, b=.004); m.tube(fillet([(s * .045, .50, d / 2 - .002), (s * .045, .50, d / 2 + .030), (s * .045, .70, d / 2 + .030), (s * .045, .70, d / 2 - .002)], .012, 3), .007, ST, seg=8)
    for sx in (-1, 1):
        for sz in (-1, 1): m.at(T(sx * (w / 2 - .06), .045, sz * (d / 2 - .07)), R('Z', 90)).__enter__(); m.lathe([(0, -.014), (.040, -.014), (.045, -.008), (.045, .008), (.040, .014), (0, .014)], K, 16); m.stack.pop(); m.box(.045, .04, .05, G, sx * (w / 2 - .06), .10, sz * (d / 2 - .07), b=.003)
    m.extrude(rpoly([(-.25, .74), (.27, .74), (.30, .765), (.285, .865), (.25, .90), (-.25, .90)], .012, 3), w + .02, ST, 'x', at=(-w / 2 - .01, 0, 0), b=.004)
    for i in range(4):
        with m.at(T(-.225 + i * .15, .815, .292), R('X', 90 - 8)): m.lathe([(.030, 0), (.031, .006), (.024, .010), (.023, .030), (.019, .034), (0, .034)], PB, 18); m.box(.004, .003, .018, ST, 0, .035, -.010, b=0)
    lid = rpoly([(-.255, .905), (.262, .905), (.262, .975, .05), (.205, 1.12, .12), (.05, 1.195, .15), (-.14, 1.165, .12), (-.255, 1.02, .08)], .004, 5); m.extrude(lid, w - .05, B, 'x', at=(-w / 2 + .025, 0, 0), ang=35)
    for s in (-1, 1): m.extrude(lid, .030, G, 'x', at=(s * (w / 2 - .010) - .015, 0, 0), b=.006, ang=50)
    for s in (-1, 1): m.beam((s * .235, .985, .255), (s * .235, 1.005, .315), .016, .016, ST, b=.002)
    m.cyl(.013, .56, ST, -.28, 1.005, .318, seg=12, axis='x', b=.003)
    with m.at(T(0, 1.075, .2265), R('X', 90 - 24)): m.lathe([(.036, -.004), (.038, .004), (.034, .008), (0, .008)], ST, 20); m.cyl(.031, .001, 'lib_paper', 0, .008, 0, seg=18, b=0); m.box(.003, .001, .024, 'lib_plastic_black', .004, .0098, -.004, b=0)
    for s in (-1, 1):
        x = s * (w / 2 + .155); m.extrude(rpoly(rect(.29, d - .06, .02, 3)), .028, ST, 'y', at=(x, .868, 0), b=.004); m.beam((s * (w / 2 - .01), .76, .16), (s * (w / 2 + .20), .87, .16), .02, .012, G); m.beam((s * (w / 2 - .01), .76, -.16), (s * (w / 2 + .20), .87, -.16), .02, .012, G)
    for i in range(3): x = w / 2 + .09 + i * .06; m.tube(fillet([(x, .872, d / 2 - .035), (x, .872, d / 2 - .012), (x, .845, d / 2 - .012), (x, .845, d / 2 + .005)], .006, 2), .003, ST, seg=5)
    m.tube([(w / 2 + .15, .845, d / 2 + .001), (w / 2 + .15, .60, d / 2 + .004)], .005, ST, seg=6); m.box(.07, .10, .003, ST, w / 2 + .15, .545, d / 2 + .004, b=.001); return m
@model
def umbrella_out():
    m = Model('umbrella_out', 'outdoor', 'floor', ['shade', 'outdoor'], tints=CUSH, proxy=220); R0 = 1.42; yt, ye = 2.58, 2.06; n = 8
    def f(u, v):
        a = 2 * pi * u; k = (a * n / (2 * pi)) % 1; sg = 4 * k * (1 - k); edge = cos(pi / n) / cos((k - .5) * 2 * pi / n); r = .035 + (R0 - .035) * v * edge; y = yt - (yt - ye) * (v ** 1.08) * 1.0 - .045 * sg * v * (1 - .35 * v) - .02 * sin(pi * v); return (r * sin(a), y, r * cos(a))
    m.grid(f, n * 4, 7, FB, thick=.0025, ang=28) if False else m.grid(lambda u, v: f(u, 1 - v), n * 4, 7, FB, thick=.0025, ang=26)
    def val(u, v): p = Vec(f(u, 1)); k = (u * n) % 1; return (p.x * (1 + .006 * v), p.y - .115 * v * (1 - .22 * (1 - abs(2 * k - 1)) ** 2 * 0) + .0, p.z * (1 + .006 * v))
    m.grid(lambda u, v: val(u, 1 - v), n * 4, 1, FB, thick=.0025, ang=26)
    m.cyl(.024, yt - .06, O, 0, .06, 0, seg=14, b=0); m.lathe([(.030, yt - .02), (.034, yt + .01), (.018, yt + .045), (.022, yt + .07), (0, yt + .09)], O, 14)
    m.cyl(.040, .07, O, 0, 1.78, 0, seg=14, b=.006); m.cyl(.040, .06, O, 0, yt - .09, 0, seg=14, b=.006); m.cyl(.034, .05, 'lib_brass', 0, 1.18, 0, seg=14, b=.003)
    for i in range(n):
        a = 2 * pi * i / n; s, c = sin(a), cos(a); m.beam((.035 * s, yt - .055, .035 * c), ((R0 - .01) * s, ye - .022, (R0 - .01) * c), .016, .024, O, b=.003); q = .55; m.beam((.035 * s, 1.82, .035 * c), (R0 * q * s, yt - (yt - ye) * q ** 1.0 - .05, R0 * q * c), .014, .020, O, b=.003)
    m.extrude(rpoly(rect(.52, .52, .04, 4)), .065, 'lib_concrete_smooth', 'y', b=.010); m.lathe([(.075, .065), (.070, .075), (.034, .085), (.034, .32), (.030, .325), (.024, .325)], B, 18); m.cyl(.008, .05, B, .02, .25, 0, seg=8, axis='x'); m.cyl(.018, .014, PB, .068, .25, 0, seg=10, axis='x', b=.003); return m
def boxpot(m, w, h, d, mat, t=.012, lip=.0, foot=.02, soil=.045):
    """Open box planter with real wall thickness and soil."""
    m.box(w - .06, foot + .004, d - .06, B, 0, 0, 0, b=0, base=True); y0 = foot; o = rect(w, d, .006, 2); i = rect(w - 2 * t, d - 2 * t, .003, 1)
    V = []; F = []; m.extrude(rect(w, d, .006, 2), h - foot, mat, 'y', at=(0, y0, 0), b=.0025, holes=[rect(w - 2 * t, d - 2 * t)])
    m.mesh([(-w / 2 + t, h - soil, -d / 2 + t), (w / 2 - t, h - soil, -d / 2 + t), (w / 2 - t, h - soil, d / 2 - t), (-w / 2 + t, h - soil, d / 2 - t)], [(3, 2, 1, 0)], 'soil'); m.box(w - .02, .01, d - .02, mat, 0, y0 + .006, 0, b=0)
    q = m.r
    for _ in range(int(w * d * 90)): m.blob(q.uniform(.006, .014), 'soil', q.uniform(-1, 1) * (w / 2 - t - .015), h - soil + .003, q.uniform(-1, 1) * (d / 2 - t - .015), sub=1, amp=.3)
@model
def planter_long_120():
    m = Model('planter_long_120', 'outdoor', 'floor', ['plant', 'outdoor'], proxy=260); boxpot(m, 1.20, .46, .36, CO)
    for i in range(6): x = -.47 + i * .188; z = .035 * (-1) ** i; k = i % 3; grass(m, x, .415, z, n=[70, 58, 78][k], r=.055, h=[.62, .78, .42][k] * m.r.uniform(.9, 1.1), w=.0062, lean=[.55, .42, .8][k], seg=4, cols=[(0, 2), (2, 2, 0), (1, 3)][k])
    for i in range(5): sprigs(m, -.38 + i * .19, .415, .11, n=6, r=.03, h=.10, leaves=6, l=.018, w=.010, cols=(1, 2), spread=1.1)
    return m
@model
def planter_square():
    m = Model('planter_square', 'outdoor', 'floor', ['plant', 'outdoor'], proxy=240); boxpot(m, .46, .50, .46, B, soil=.03); m.tube(spline([(0, .46, 0), (.01, .58, .005), (0, .72, 0)], 4), .016, 'stem', seg=8)
    shrub(m, 0, .83, 0, .30, .285, .30, n=3300, l=.030, w=.019, cols=(0, 1, 1), noisy=.05); return m
@model
def planter_herbs():
    m = Model('planter_herbs', 'outdoor', 'floor', ['plant', 'outdoor', 'kitchen'], top=.78, proxy=260); w, d, h = .92, .36, .78; t = .022
    for sx in (-1, 1):
        for sz in (-1, 1): m.box(.045, h - .01, .045, O, sx * (w / 2 - .0225), 0, sz * (d / 2 - .0225), b=.004, base=True)
        for k in range(3): m.box(t, .072, d - .05, O, sx * (w / 2 - .018), .605 + k * .075 - .02, 0, b=.003)
    for sz in (-1, 1):
        for k in range(3): m.box(w - .05, .072, t, O, 0, .605 + k * .075 - .02, sz * (d / 2 - .018), b=.003)
        m.box(w - .06, .045, .022, O, 0, .20, sz * (d / 2 - .035), b=.003)
    for k in range(4): m.box(w - .05, .016, .072, O, 0, .225, -.114 + k * .076, b=.003)
    m.box(w - .08, .012, d - .08, 'soil', 0, .725, 0, b=0); y = .73
    shrub(m, -.35, y + .055, .01, .085, .075, .10, n=380, l=.030, w=.024, cols=(1, 1, 0), noisy=.2, core=False); sprigs(m, -.35, y, 0, n=8, r=.05, h=.12, leaves=7, l=.03, w=.02)                 # basil
    grass(m, -.17, y, .0, n=70, r=.045, h=.24, w=.0035, lean=.35, seg=3, cols=(1, 1, 0), droop=.1)                                                                                             # chives
    sprigs(m, .02, y, 0, n=16, r=.06, h=.22, leaves=30, l=.027, w=.0085, cols=(2, 0, 0), spread=.35)                                                                                            # rosemary
    sprigs(m, .20, y, .01, n=26, r=.06, h=.10, leaves=12, l=.014, w=.010, cols=(2, 1), spread=1.4)                                                                                                # thyme
    shrub(m, .36, y + .06, 0, .075, .08, .11, n=420, l=.022, w=.016, cols=(1, 0), noisy=.25, core=False); sprigs(m, .36, y, 0, n=8, r=.05, h=.13, leaves=7, l=.022, w=.016)                      # parsley
    for i, x in enumerate((-.26, -.09, .11, .28)): m.at(T(x, y, .115), R('X', -8)).__enter__(); m.box(.018, .10, .0025, 'lib_plywood_birch', 0, .03, 0, b=.0006); m.stack.pop()
    return m
matdef('terracotta', 'b0694a', .9); matdef('glaze_dark', '2f3d42', .25); matdef('glaze_sand', 'cbbfa8', .45)
def pot(m, x, z, r, h, mat, soil='soil', foot=.7, rim=.0):
    p = [(0, .004), (r * foot, .004), (r * foot + .004, 0), (r * foot + .008, .006), (r * (.5 * foot + .52), h * .5), (r * .98, h * .86), (r, h * .87 if rim else h * .9), (r + rim, h * .875), (r + rim, h - .004), (r + rim - .004, h), (r - .014, h), (r - .018, h - .006), (r - .024, h * .84), (0, h * .84)]
    m.lathe(p[:-1], mat, 28, at=(x, 0, z), ang=40); m.lathe([(r - .020, h * .87), (r * .5, h * .885), (0, h * .89)], soil, 20, at=(x, 0, z), ang=60)
@model
def pots_group():
    m = Model('pots_group', 'outdoor', 'floor', ['plant', 'outdoor'], proxy=340); pot(m, -.16, -.08, .20, .40, 'terracotta', rim=.014); m.tube(spline([(-.16, .33, -.08), (-.15, .5, -.075), (-.17, .66, -.085)], 4), .012, 'stem', seg=6)
    for x, y, z, r in ((-.17, .80, -.08, .19), (-.07, .70, -.02, .12), (-.27, .72, -.10, .12)): shrub(m, x, y, z, r, r * .95, r, n=int(6000 * r), l=.045, w=.015, cols=(2, 2, 1), noisy=.25, core=.66)
    pot(m, .22, .02, .15, .28, 'glaze_dark', foot=.6); grass(m, .22, .24, .02, n=110, r=.07, h=.46, w=.006, lean=.7, seg=4, cols=(1, 3, 3)); pot(m, .02, .23, .115, .19, 'glaze_sand', foot=.8); sprigs(m, .02, .16, .23, n=30, r=.06, h=.24, leaves=18, l=.027, w=.0085, cols=(2, 2, 0), spread=.55, flower=3, stem='leaf_core'); return m
@model
def doormat():
    m = Model('doormat', 'outdoor', 'floor', ['entry'], proxy=12); w, d = .75, .45; q = m.r
    m.extrude(rect(w, d, .012, 3), .008, K, 'y', b=.002); m.extrude(rect(w - .02, d - .02, .008, 2), .016, 'lib_jute', 'y', at=(0, .004, 0), b=.005)
    for k in (0, 1): o = .035 + k * .022; [m.box(w - 2 * o if a else .007, .003, .007 if a else d - 2 * o, 'lib_plastic_black', 0 if a else s * (w / 2 - o), .0205, s * (d / 2 - o) if a else 0, b=.001) for a in (0, 1) for s in (-1, 1)]
    return m
@model
def bench_out():
    m = Model('bench_out', 'outdoor', 'floor', ['seat', 'outdoor'], top=.45, proxy=60); w = 1.40
    for i in range(4): m.box(w, .036, .088, O, 0, .432, -.141 + i * .094, b=.005)
    for s in (-1, 1): x = s * (w / 2 - .16); m.box(.050, .012, .34, B, x, .408, 0, b=.002); m.box(.050, .012, .34, B, x, .006, 0, b=.002); [m.box(.050, .39, .012, B, x, .207, t * .164, b=.002) for t in (-1, 1)]
    m.box(w - .37, .040, .008, B, 0, .385, 0, b=.0015); return m
@model
def outdoor_shower():
    m = Model('outdoor_shower', 'outdoor', 'floor', ['water', 'outdoor'], proxy=160, extra=dict(note='Free standing; back of the panel at z=-0.45.')); w = .92; zb = -.43
    for i in range(7): m.box(w / 7 - .006, 2.12, .022, O, -w / 2 + w / 7 * (i + .5), 1.13, zb + .02, b=.003)
    for y in (.20, 1.15, 2.05): m.box(w, .06, .03, B, 0, y, zb - .008, b=.003)
    for s in (-1, 1): m.box(.05, 2.18, .05, B, s * (w / 2 - .06), 0, zb - .045, b=.003, base=True)
    n = 9
    for i in range(n): m.box(.95, .024, .092, O, 0, .062, -.40 + i * .100, b=.004)
    for x in (-.40, 0, .40): m.box(.05, .045, .90, O, x, .025, 0, b=.004)
    CU = 'lib_copper'; z = zb + .055; m.tube(fillet([(0, .95, z), (0, 2.08, z), (0, 2.08, z + .36)], .07, 5), .0095, CU, seg=10); m.cyl(.012, .05, CU, 0, 2.035, z + .36, seg=10, b=0); m.lathe([(.10, 0), (.102, .004), (.095, .010), (.02, .018), (.012, .03), (0, .03)], CU, 28, at=(0, 2.015, z + .36)); m.cyl(.094, .001, PB, 0, 2.0145, z + .36, seg=24, b=0)
    m.box(.17, .034, .034, CU, 0, 1.08, z, b=.006)
    for s in (-1, 1): m.cyl(.021, .012, CU, s * .085 - (0 if s > 0 else .012), 1.08, z, seg=12, axis='x', b=.002); m.at(T(s * .115, 1.08, z)).__enter__(); [m.beam((0, 0, 0), (0, .034 * cos(a), .034 * sin(a)), .009, .009, CU, b=.002) for a in (0, pi / 2, pi, 3 * pi / 2)]; m.stack.pop()
    for y in (1.35, 1.85): m.cyl(.018, .035, CU, 0, y, zb + .031, seg=10, axis='z')
    m.box(.30, .016, .10, O, .24, 1.35, zb + .082, b=.004); m.lathe([(0, 0), (.026, 0), (.027, .004), (.027, .12), (.022, .13), (.010, .135), (.010, .16), (0, .16)], 'glaze_dark', 14, at=(.18, 1.358, zb + .085)); m.box(.075, .03, .05, 'lib_cotton', .30, 1.374, zb + .085, b=.008)
    for i in range(3): m.at(T(-.25 - i * .06, 1.72, zb + .031)).__enter__(); m.cyl(.007, .05, CU, 0, 0, 0, seg=8, axis='z'); m.cyl(.012, .008, CU, 0, 0, .046, seg=10, axis='z'); m.stack.pop()
    m.grid(lambda u, v: (-.36 + .20 * u + .012 * sin(v * 6), 1.72 - .72 * (1 - v), zb + .062 + .016 * sin(u * 22 + 1) * (1 - .5 * v) + .010 * sin(v * 5)), 16, 6, 'lib_towel@b', thick=.006); m.meta['tints'] = {'b': '#d3ccbd'}; return m
@model
def string_pole():
    m = Model('string_pole', 'outdoor', 'floor', ['light', 'outdoor'], proxy=60, extra=dict(hook=[0, 2.52, .035], note='Hang the wire of the string lights from "hook".')); boxpot(m, .36, .36, .36, O, t=.022)
    m.box(.060, 2.30, .060, B, 0, .26, 0, b=.004, base=True); m.box(.064, .006, .064, B, 0, 2.562, 0, b=.002); m.tube(fillet([(0, 2.52, .028), (0, 2.52, .052), (0, 2.485, .052), (0, 2.485, .035)], .010, 3), .004, G, seg=6); grass(m, .09, .315, .08, n=36, r=.05, h=.28, w=.006, lean=.7, seg=3, cols=(0, 1)); grass(m, -.09, .315, -.07, n=36, r=.05, h=.32, w=.006, lean=.7, seg=3, cols=(1, 3)); grass(m, -.08, .315, .09, n=30, r=.04, h=.22, w=.006, lean=.8, seg=3, cols=(0, 2)); return m
if __name__ == '__main__': run()
