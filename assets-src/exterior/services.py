"""Services: heat pump, solar, battery, meter, tanks, rainwater goods."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from plants import *
G = 'lib_steel_galvanized'; K = 'lib_rubber_black'; B = 'lib_steel_black'; PB = 'lib_plastic_black'; PW = 'lib_plastic_white'; BR = 'lib_steel_brushed'; EN = 'lib_enamel@a'
matdef('pv_glass', 'ffffff', .12, tex=os.path.join(GEN, 'pv.png')); matdef('meter_face', 'ffffff', .4, tex=os.path.join(GEN, 'meter.png')); matdef('emit_led', '66e39a', emit=3.); matdef('copper_line', 'e8e8e6', .7)

@model
def heat_pump():
    m = Model('heat_pump', 'service', 'floor', ['outdoor', 'hvac'], tints={'a': '#dcdad2'}, proxy=160); w, h, d, y0 = .94, .70, .33, .075; f = d / 2; cx, cy, r = -.125, y0 + .355, .272
    for sx in (-1, 1): m.extrude(rpoly([(-.19, 0), (.19, 0), (.19, .012), (.17, y0), (-.17, y0), (-.19, .012)], .004, 1), .05, B, 'x', at=(sx * .31 - .025, 0, 0), b=.002); m.box(.062, .014, .40, K, sx * .31, .005, 0, b=.003)
    m.extrude(rpoly(rect(w, h - .02, .018, 3, 0, y0 + (h - .02) / 2)), .012, EN, at=(0, 0, f - .012), b=.003, holes=[circle(r, 40, cx, cy)])              # front panel
    m.box(w, h - .02, .012, EN, 0, y0 + (h - .02) / 2, -f + .006, b=.003)
    for sx in (-1, 1): m.box(.012, h - .025, d - .02, EN, sx * (w / 2 - .007), y0 + (h - .02) / 2, 0, b=.003)
    m.extrude(rpoly(rect(w + .018, d + .022, .022, 3)), .024, EN, 'y', at=(0, y0 + h - .022, 0), b=.004); m.box(w - .01, .02, d - .01, EN, 0, y0 + .008, 0, b=.003)
    m.lathe([(r + .012, 0), (r + .004, .012), (r, .012), (r, -.09), (.0, -.09)], PB, 40, ang=40) if False else None
    with m.at(T(cx, cy, f - .001), R('X', 90)):                                                                                                       # shroud, fan, guard
        m.lathe([(0, -.115), (r, -.115), (r, 0)][::-1], PB, 40, ang=40); m.lathe([(r - .002, .0), (r + .010, .0015), (r + .010, .007), (r - .004, .010), (r - .004, 0)][::1], EN, 40, ang=50)
        m.cyl(.055, .06, PB, 0, -.10, 0, seg=20, b=.012)
        for k in range(3):
            with m.at(R('Y', k * 120)): m.grid(lambda u, v: ((.04 + .215 * v) * sin((u - .35) * (1.25 - .3 * v)), -.082 + .052 * u * (1 - .35 * v), (.04 + .215 * v) * cos((u - .35) * (1.25 - .3 * v))), 6, 5, PB, thick=.003)
        for i in range(11): q = .045 + (r - .05) * (i + .3) / 10.3; m.tube([(q * sin(2 * pi * k / 36), .008, q * cos(2 * pi * k / 36)) for k in range(36)], .0017, PB, seg=4, closed=True)
        for i in range(8): a = pi * i / 4 + .2; m.tube([(.04 * sin(a), .0055, .04 * cos(a)), (r * sin(a), .0055, r * cos(a))], .0024, PB, seg=4, caps=False)
        m.cyl(.048, .009, EN, 0, .002, 0, seg=24, b=.003)
    for i in range(12): m.box(.19, .010, .008, EN, .345, y0 + .40 + i * .019, f + .001, b=.0035)                                                          # pressed louvres on the service side
    m.box(.004, h - .06, .002, PB, .222, y0 + h / 2 - .01, f + .0002, b=0)
    m.extrude(rpoly([(.02, y0 + .05), (.15, y0 + .05), (.15, y0 + .30), (.06, y0 + .30), (.02, y0 + .26)], .012, 2), .055, EN, 'x', at=(w / 2 - .003, 0, 0), b=.006)   # valve cover
    for i, (y, z) in enumerate(((y0 + .10, -.10), (y0 + .17, -.10))):
        m.cyl(.011, .05, 'lib_brass', w / 2 - .003, y, z, seg=10, axis='x'); m.tube(fillet([(w / 2 + .03, y, z), (w / 2 + .075 + i * .02, y, z), (w / 2 + .075 + i * .02, y, -.21), (w / 2 + .075 + i * .02, y + .28, -.21), ], .04), .012 if i else .016, 'copper_line', seg=8)
    for i in range(7): m.box(.0012, .52, d - .10, PB, -w / 2 - .0004, y0 + .33, 0, b=0) if i == 0 else m.box(.005, .012, d - .09, EN, -w / 2, y0 + .08 + i * .075, 0, b=.002)
    m.box(.075, .022, .0015, 'lib_steel_brushed', .345, y0 + .09, f + .0008, b=0)
    return m
@model
def mini_split():
    m = Model('mini_split', 'service', 'wall', ['hvac', 'indoor'], tints={'a': '#f1f0ec'}, proxy=60); w, W = .80, 'lib_plastic_white'
    prof = rpoly([(0, .03, .004), (0, .29, .010), (.150, .29, .022), (.198, .245, .05), (.205, .10, .06), (.172, .048, .02), (.150, .036, .003), (.100, .060, .004), (.060, .03, .004)], .004, 4)
    m.extrude(prof, w - .024, W, 'x', at=(-w / 2 + .012, 0, 0), ang=30)
    for sx in (-1, 1): m.extrude(prof, .012, W, 'x', at=(-w / 2 if sx < 0 else w / 2 - .012, 0, 0), b=.005, ang=60)
    m.box(w - .09, .003, .042, PB, 0, .0475, .126, b=0)                                    # dark outlet
    with m.at(T(0, .0385, .150), R('X', 34)): m.box(w - .10, .0045, .062, W, 0, 0, .008, b=.002)
    for i in range(6): m.box(.0025, .014, .035, PB, -.28 + i * .112, .044, .125, b=0)
    m.tube([(-w / 2 + .012, .238, .2022), (w / 2 - .012, .238, .2022)], .0012, PB, seg=4, caps=False)       # panel joint
    for i in range(9): m.box(w - .10, .002, .006, PB, 0, .2905, .022 + i * .0135, b=0)
    m.box(.012, .0035, .001, 'emit_led', .33, .118, .2045, b=0); return m

def panel(m, w=1.13, l=1.72, t=.035):
    """Framed module lying in xz, underside at y=0, lower edge at z=0, running to z=-l."""
    fr = .011; m.box(w - .012, .006, l - .012, 'lib_plastic_black', 0, t - .010, -l / 2, b=0)
    y = t - .0035; m.mesh([(-w / 2 + fr, y, -fr), (w / 2 - fr, y, -fr), (w / 2 - fr, y, -l + fr), (-w / 2 + fr, y, -l + fr)], [(0, 1, 2, 3)], 'pv_glass', uv=[[(0, 0), (1, 0), (1, 1), (0, 1)]])
    for sx in (-1, 1): m.box(fr, t, l, B, sx * (w - fr) / 2, t / 2, -l / 2, b=.0012)
    for z in (-fr / 2, -l + fr / 2): m.box(w - 2 * fr, t, fr, B, 0, t / 2, z, b=.0012)
def rail(m, a, b, s=.04):
    m.beam(a, b, s, s, BR, b=.002, up=(0, 1, 0)); 
@model
def solar_panel():
    m = Model('solar_panel', 'service', 'floor', ['solar', 'roof'], proxy=30, extra=dict(note='Lies flat: lower edge at z=0, runs to z=-1.72; underside of the mounting at y=0. Rotate about X to tilt; place side by side every 1.15 m.'))
    for z in (-.36, -1.36):
        m.box(1.15, .040, .040, BR, 0, .075, z, b=.002, grain='x')
        for x in (-.42, .42): m.box(.045, .055, .006, BR, x, .0275, z + .023, b=.001); m.box(.045, .006, .075, BR, x, .003, z + .045, b=.001); m.screw(x, .006, z + .06, .007, .006, G, 'y'); m.box(.07, .003, .09, K, x, .0015, z + .045, b=0)
        for x in (-.572, .572): m.box(.022, .040, .040, B, x, .115, z, b=.0015); m.screw(x, .135, z, .006, .006, G, 'y')
    with m.at(T(0, .095, 0)): panel(m)
    return m
@model
def solar_rack_tilted():
    m = Model('solar_rack_tilted', 'service', 'floor', ['solar', 'ground'], proxy=80); w, l, t = 1.13, 1.72, rad(25); y0, zf = .30, l * cos(t) / 2; pt = lambda s, x, o=0: Vec((x, y0 + s * sin(t) + o * cos(t), zf - s * cos(t) + o * sin(t)))
    for i in (-1, 0, 1):
        with m.at(T(i * (w + .02), y0 + .04 * cos(t), zf + .04 * sin(t)), R('X', 25)): panel(m)
    for s in (.36, 1.36): m.beam(pt(s, -1.74, .02), pt(s, 1.74, .02), .04, .04, BR, grain='y', up=(0, cos(t), sin(t)))
    for x in (-1.25, 0, 1.25):
        a, b = pt(.18, x, -.02), pt(1.60, x, -.02); m.beam(a, b, .045, .045, G, up=(1, 0, 0)); f, k = pt(.30, x, -.04), pt(1.42, x, -.04)
        for p in (f, k): m.box(.05, p.y - .10, .05, G, x, .10, p.z, b=.002, base=True); m.box(.12, .008, .12, G, x, .104, p.z, b=.001); m.extrude(rpoly(rect(.34, .34, .02, 2)), .10, 'lib_concrete_smooth', 'y', at=(x, 0, p.z), b=.010)
        m.beam((x, .16, f.z - .02), (x, k.y - .08, k.z + .02), .035, .035, G, up=(1, 0, 0))
        for p in (f, k): m.screw(x + .025, p.y - .02, p.z, .009, .007, G, 'x')
    m.beam((-1.25, .16, pt(1.42, 0).z - .03), (0, pt(1.42, 0).y - .12, pt(1.42, 0).z - .03), .035, .006, G, up=(0, 0, 1)); m.beam((1.25, .16, pt(1.42, 0).z - .036), (0, pt(1.42, 0).y - .12, pt(1.42, 0).z - .036), .035, .006, G, up=(0, 0, 1))
    m.box(.16, .11, .05, PB, .5, y0 + .33, -.18, b=.006); m.tube(fillet([(.5, y0 + .28, -.18), (.5, .02, -.2), (.9, .02, -.35)], .08), .012, PB, seg=6); return m
def conduit(m, pts, r=.0135, mat=G, f=.06, clips=()):
    m.tube(fillet(pts, f, 4), r, mat, seg=10)
    for x, y, z in clips: m.box(.055, .018, .003, mat, x, y, .0015, b=.0008); m.tube([(x - r - .002, y, .001), (x - r - .002, y, z), (x, y, z + r + .002), (x + r + .002, y, z), (x + r + .002, y, .001)], .0025, mat, seg=4)
@model
def battery_box():
    m = Model('battery_box', 'service', 'wall', ['energy'], tints={'a': '#f0f0ee'}, proxy=60); w, h, d = .62, 1.02, .155
    m.box(w - .06, .06, d - .03, PB, 0, .03, .012 + (d - .03) / 2, b=.003); m.extrude(rpoly(rect(w, h, .035, 5, 0, .06 + h / 2)), d - .012, EN, at=(0, 0, .010), b=.008, ang=50); m.extrude(rpoly(rect(w - .006, h - .006, .033, 5, 0, .06 + h / 2)), .010, EN, at=(0, 0, d - .003), b=.004, ang=50)
    m.box(.0045, .30, .0015, 'emit_led', -w / 2 + .055, .06 + h * .62, d + .0072, b=0); m.box(w - .10, .05, .004, PB, 0, .06 + h + .001, .08, b=0) if False else None
    for i in range(16): m.box(.004, .05, .0015, PB, w / 2 - .20 + i * .010, .135, d + .0071, b=0)
    conduit(m, [(.20, .06 + h - .01, .075), (.20, 1.55, .075), (.20, 1.55, .02), (.20, 1.85, .02)], .016, G, .05, [(.20, 1.72, .02)]); m.cyl(.026, .03, G, .20, .06 + h - .003, .075, seg=12); return m
@model
def meter_box():
    m = Model('meter_box', 'service', 'wall', ['energy'], tints={'a': '#9b9f9f'}, proxy=60); P = 'lib_steel_painted@a'; w, h, d = .30, .56, .125; y0 = .35
    m.extrude(rpoly(rect(w, h, .012, 2, 0, y0 + h / 2)), d, P, b=.004); m.extrude(rpoly(rect(w + .012, h - .05, .010, 2, 0, y0 + h / 2 - .012)), .012, P, at=(0, 0, d - .002), b=.003); m.extrude([(0, y0 + h - .004), (d + .028, y0 + h - .014), (d + .028, y0 + h - .006), (0, y0 + h + .014)], w + .03, P, 'x', at=(-w / 2 - .015, 0, 0), b=.0015)
    with m.at(T(0, y0 + .36, d + .010), R('X', 90)):
        m.lathe([(.100, 0), (.100, .014), (.094, .020), (.086, .020), (.086, .004)], G, 32); m.lathe([(.083, .002), (.083, .055), (.074, .070), (.055, .077), (0, .079)], 'glass_meter', 32, ang=60); m.lathe([(.080, .0), (.080, .030), (0, .030)], PB, 24)
    s = .056; m.mesh([(-s, y0 + .36 - s, d + .0415), (s, y0 + .36 - s, d + .0415), (s, y0 + .36 + s, d + .0415), (-s, y0 + .36 + s, d + .0415)], [(0, 1, 2, 3)], 'meter_face', uv=[[(0, 0), (1, 0), (1, 1), (0, 1)]])
    m.box(.10, .10, .008, P, 0, y0 + .13, d + .012, b=.003); m.box(.020, .012, .012, G, 0, y0 + .065, d + .014, b=.002); m.tube(fillet([(-.008, y0 + .068, d + .018), (-.008, y0 + .040, d + .022), (.008, y0 + .040, d + .022), (.008, y0 + .068, d + .018)], .006, 3), .0025, 'lib_brass', seg=6); m.box(.024, .022, .010, 'lib_brass', 0, y0 + .045, d + .022, b=.002)
    m.box(.10, .16, .085, P, .235, y0 + .32, .0425, b=.004); m.box(.016, .06, .022, 'lib_plastic_black', .293, y0 + .34, .045, b=.003); m.tube([(.15, y0 + .30, .045), (.19, y0 + .30, .045)], .014, G, seg=10)
    conduit(m, [(0, y0 + .01, .055), (0, 0, .055)], .024, G, .02); m.cyl(.033, .022, G, 0, y0 - .022, .055, seg=12); conduit(m, [(0, y0 + h - .01, .055), (0, 1.62, .055)], .024, G, .02, [(0, 1.3, .055)]); m.cyl(.033, .022, G, 0, y0 + h + .006, .055, seg=12)
    m.lathe([(.024, 0), (.040, .02), (.046, .055), (.034, .085), (0, .092)], G, 14, at=(0, 1.61, .055)); return m
@model
def water_tank_2000():
    m = Model('water_tank_2000', 'service', 'floor', ['water'], proxy=160); r, h, y0 = .68, 1.42, .08; P = []; n = 18
    for i in range(n * 4 + 1): P.append((r + .0085 * sin(i * pi / 2), y0 + h * i / (n * 4)))
    m.extrude(rpoly(rect(1.62, 1.62, .03, 2)), .08, 'lib_concrete_smooth', 'y', b=.012); m.lathe([(r - .02, y0)] + P, G, 44, ang=60)
    for y in (y0 + .012, y0 + h): m.tube([(( r + .006) * sin(2 * pi * k / 44), y, (r + .006) * cos(2 * pi * k / 44)) for k in range(44)], .015, G, seg=6, closed=True)
    m.lathe([(r + .035, y0 + h - .03), (r + .038, y0 + h + .012), (r + .02, y0 + h + .026), (.30, y0 + h + .17), (.29, y0 + h + .175), (0, y0 + h + .18)], G, 44, ang=30)
    for k in range(11): a = 2 * pi * k / 11 + .1; m.tube([((r + .02) * sin(a), y0 + h + .030, (r + .02) * cos(a)), (.30 * sin(a), y0 + h + .174, .30 * cos(a))], .009, G, seg=5)
    m.lathe([(.235, 0), (.235, .05), (.222, .062), (.10, .075), (0, .078)], PB, 28, at=(0, y0 + h + .165, 0)); m.box(.10, .02, .03, PB, 0, y0 + h + .245, 0, b=.006)
    a = rad(22); m.box(.05, h - .02, .010, G, -.30, y0 + h / 2, sqrt_(r, .30) + .012, b=.002) if False else None
    with m.at(T(0, y0 + .10, r)): m.cyl(.045, .03, 'lib_brass', 0, 0, -.005, seg=8, axis='z', b=.003); m.cyl(.017, .06, 'lib_brass', 0, 0, .02, seg=10, axis='z'); m.box(.046, .046, .04, 'lib_brass', 0, 0, .085, b=.008); m.tube(fillet([(0, 0, .09), (0, 0, .125), (0, -.05, .135)], .03), .013, 'lib_brass', seg=8); m.cyl(.007, .03, 'lib_brass', 0, .02, .085, seg=8); m.box(.10, .008, .018, PB, .025, .052, .085, b=.003)
    m.tube([(.42, y0 + .16, .575), (.42, y0 + h - .08, .575)], .009, 'glass_gauge', seg=8); m.box(.03, .03, .06, 'lib_brass', .42, y0 + .15, .56, b=.004); m.box(.03, .03, .06, 'lib_brass', .42, y0 + h - .07, .56, b=.004); m.cyl(.0092, .012, 'lib_paint_satin@c', .42, y0 + .95, .575, seg=8)
    m.tube(fillet([(-.15, y0 + h + .02, -.60), (-.15, y0 + h + .02, -.78), (-.15, .02, -.78)], .05), .045, PW, seg=12); m.cyl(.052, .05, PW, -.15, .55, -.78, seg=14, b=.003); return m
@model
def rain_barrel():
    m = Model('rain_barrel', 'service', 'floor', ['water', 'garden'], proxy=120, tex=512, ratio=.75); D = 'lib_oak_light'
    for sx in (-1, 1):
        for sz in (-1, 1): m.box(.085, .30, .085, D, sx * .24, 0, sz * .24, b=.004, base=True)
        m.box(.045, .11, .66, D, sx * .305, .245, 0, b=.004); m.box(.66, .11, .045, D, 0, .235, sx * .305, b=.004)
    for i in range(5): m.box(.128, .028, .72, D, -.272 + i * .136, .314, 0, b=.004)
    for o in import_gltf(ph('wine_barrel_01')):
        if o.type == 'MESH': m.at(T(0, .328, 0)).__enter__(); m.add_object(o); m.stack.pop()
    y = .328 + .13; z = .335
    m.cyl(.022, .02, 'lib_brass', 0, y, z - .012, seg=8, axis='z'); m.cyl(.011, .05, 'lib_brass', 0, y, z, seg=10, axis='z'); m.box(.028, .028, .028, 'lib_brass', 0, y, z + .055, b=.006); m.tube(fillet([(0, y, z + .055), (0, y, z + .085), (0, y - .035, z + .092)], .02), .010, 'lib_brass', seg=8); m.cyl(.005, .02, 'lib_brass', 0, y + .012, z + .055, seg=6); m.box(.055, .006, .012, 'lib_brass', 0, y + .034, z + .055, b=.002)
    return m
@model
def propane_tanks():
    m = Model('propane_tanks', 'service', 'floor', ['gas'], tints={'a': '#e2e1dc'}, proxy=120); C = 'lib_paint_satin@a'; r = .188
    m.extrude(rpoly(rect(.98, .52, .02, 2)), .07, 'lib_concrete_smooth', 'y', b=.010)
    for i, x in enumerate((-.235, .235)):
        with m.at(T(x, .07, 0), R('Y', 40 * i - 15)):
            m.lathe([(r - .03, 0), (r - .022, 0), (r - .022, .055)], C, 28); m.lathe([(0, .035), (.10, .040), (r - .03, .062), (r - .005, .10), (r, .14), (r, .98), (r - .008, 1.03), (r - .035, 1.075), (.10, 1.108), (.03, 1.115), (0, 1.115)], C, 32, ang=60); m.tube([(r * sin(2 * pi * k / 32), .56, r * cos(2 * pi * k / 32)) for k in range(32)], .0035, C, seg=5, closed=True)
            m.lathe([(.108, 1.10), (.108, 1.225), (.102, 1.232), (.096, 1.225), (.096, 1.10)], C, 24, a0=35, a1=325); m.lathe([(.016, 1.10), (.016, 1.135), (.011, 1.14), (.011, 1.165), (0, 1.165)], 'lib_brass', 10); m.box(.03, .026, .05, 'lib_brass', 0, 1.150, .012, b=.004); m.lathe([(.027, 1.165), (.030, 1.172), (.027, 1.184), (0, 1.186)], 'lib_plastic_black', 12)
    m.box(.05, .11, .012, G, 0, 1.36, -.21, b=.002); m.box(.03, 1.40, .03, G, 0, .07, -.225, b=.002, base=True)
    with m.at(T(0, 1.34, -.165), R('X', 90)): m.lathe([(.045, -.03), (.052, -.015), (.052, .0), (.040, .020), (0, .026)], 'lib_steel_brushed', 18)
    for s in (-1, 1): m.tube(spline([(s * .235, 1.22, .055), (s * .215, 1.29, .05), (s * .15, 1.31, -.03), (s * .07, 1.335, -.12), (s * .03, 1.34, -.165)], 5), .005, 'lib_copper', seg=6)
    m.tube(fillet([(0, 1.30, -.165), (0, 1.20, -.165), (0, 1.20, -.27), (0, .30, -.27)], .03), .011, 'lib_copper', seg=8); m.tube([(-.42, .75, .13), (-.20, .75, .205), (.20, .75, .205), (.42, .75, .13)], .004, G, seg=5); return m
@model
def downpipe_290():
    m = Model('downpipe_290', 'service', 'wall', ['water', 'roof'], proxy=40); r = .040; z = .062
    m.tube(fillet([(0, 2.90, z + .075), (0, 2.80, z + .075), (0, 2.62, z), (0, .16, z), (0, .07, z + .075)], .09, 5), r, B, seg=16)
    for y in (2.55, 1.35): m.lathe([(r + .001, 0), (r + .005, .002), (r + .005, .05), (r + .001, .055)], B, 16, at=(0, y, z))
    for y in (2.38, 1.50, .45):
        m.lathe([(r + .0005, 0), (r + .004, 0), (r + .004, .028), (r + .0005, .028)], G, 16, at=(0, y, z)); m.box(.016, .016, z - r + .004, G, 0, y + .014, (z - r) / 2, b=0); m.box(.05, .05, .004, G, 0, y + .014, .002, b=.001)
        for s in (-1, 1): m.box(.020, .026, .010, G, s * (r + .012), y + .014, z, b=.001)
    m.lathe([(r + .012, 0), (r + .016, .006), (r + .016, .05), (r + .010, .055), (r - .002, .055)], B, 16, at=(0, 2.85, z + .075)); return m
@model
def gutter_100():
    m = Model('gutter_100', 'service', 'wall', ['water', 'roof'], proxy=30, extra=dict(note='One metre of box gutter along X with open ends; back plane z=0, top edge y=0.10. Repeat to length.')); t = .002
    o = [(0, .10), (0, 0), (.095, 0), (.110, .028), (.110, .078), (.122, .088), (.122, .100), (.112, .100)]; i = [(.112 - .0, .097), (.1185, .097), (.1185, .0895), (.1075, .079), (.1075, .029), (.0935, t), (t, t), (t, .10)]
    m.extrude(o + i, 1.0, B, 'x', at=(-.5, 0, 0), ang=25)
    for x in (-.25, .25): m.box(.022, .004, .116, G, x, .096, .060, b=.001)
    return m
@model
def satellite_dish():
    m = Model('satellite_dish', 'service', 'wall', ['roof', 'antenna'], proxy=80); C = 'lib_paint_satin@a'; m.meta['tints'] = {'a': '#cfd0ce'}
    m.box(.12, .20, .006, G, 0, .10, .003, b=.002); m.tube(fillet([(0, .06, .006), (0, .06, .22), (0, .52, .22)], .06), .021, G, seg=12)
    for sx in (-1, 1):
        for y in (.03, .17): m.screw(sx * .042, y, .006, .008, .006, G)
    with m.at(T(0, .50, .22), R('Y', -18), R('X', -32)):
        m.box(.075, .11, .05, G, 0, 0, .02, b=.004); R0, dp = .30, .055; pf = [(R0 * k / 6, dp * (k / 6) ** 2) for k in range(7)]
        with m.at(T(0, .10, .065), S(1, 1.08, 1), R('X', 90)): m.lathe([(r, y) for r, y in pf][::-1], C, 32, ang=60); m.lathe([(r, y - .003) for r, y in pf], C, 32, ang=60); m.tube([(R0 * sin(2 * pi * k / 32), dp - .001, R0 * cos(2 * pi * k / 32)) for k in range(32)], .004, C, seg=5, closed=True)
        m.tube([(0, -.04, .04), (0, -.17, .26), (0, -.15, .36)], .010, G, seg=6); m.box(.035, .055, .09, PB, 0, -.120, .375, b=.008); m.lathe([(.020, 0), (.024, .03), (.022, .035), (0, .036)], C, 14, at=(0, -.105, .33)) if False else None
        with m.at(T(0, -.105, .340), R('X', -110)): m.lathe([(.022, 0), (.026, .035), (.020, .040), (0, .041)], C, 14)
    m.tube(spline([(0, .30, .245), (.03, .2, .25), (.03, .08, .1), (.05, .02, .01)], 5), .004, PB, seg=5); return m
@model
def vent_pipe():
    m = Model('vent_pipe', 'service', 'floor', ['roof'], proxy=40); r = .052
    m.lathe([(.17, 0), (.168, .004), (.085, .012), (.066, .05), (r + .004, .075), (r, .078)], K, 24, ang=35); m.lathe([(r, .02), (r, .46)], G, 24); m.lathe([(r + .004, .070), (r + .006, .075), (r + .006, .090), (r + .001, .094)], G, 24)
    for k in range(3): a = 2 * pi * k / 3; m.box(.012, .075, .002, G, (r + .001) * sin(a), .485, (r + .001) * cos(a), b=0)
    m.lathe([(r + .028, .485), (r + .030, .490), (r - .005, .535), (0, .548)], G, 24, ang=35); m.lathe([(r + .028, .485), (r - .01, .52), (0, .53)][::-1], G, 24, ang=35); return m
if __name__ == '__main__': run()
