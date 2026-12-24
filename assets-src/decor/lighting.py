"""Lamps. Bulbs are emit_bulb, cloth and paper shades emit_shade / emit_paper (dim), diffusers emit_panel; each lists its light in the sidecar."""
from props import *; from tables import OAK, WAL, BLK, PLY, leg
def bulb(m, x, y, z, r=.028, up=1, mt='emit_bulb', base=True):
    """LED globe bulb with its screw base; (x, y, z) is the centre of the globe, up = 1 when the base is above."""
    P = [(0, -r)] + [(r * cos(a), r * sin(a)) for a in np.linspace(-pi / 2, pi * .30, 9)[1:]] + [(r * .48, r * 1.25), (r * .46, r * 1.45)]; p = lathe(P, 16); m.add(p if up > 0 else p.rot(180, 0, 0), mt, at=(x, y, z), smooth=70)
    if base: q = lathe([(r * .46, r * 1.40), (r * .47, r * 2.1), (r * .3, r * 2.25), (0, r * 2.25)], 14); m.add(q if up > 0 else q.rot(180, 0, 0), 'lib_brass', at=(x, y, z))
def shade_cloth(m, r0, r1, h, y, at=(0, 0), mt='emit_shade', n=48):
    """Cloth drum: r0 at the bottom, r1 at the top; the texture runs over the height so that it glows around the bulb."""
    for rr, inner in ((0, 0), (.0015, 1)):
        p = grid(lambda u, v: ((r0 + (r1 - r0) * v - rr) * cos(tau * u), y + h * v, (r0 + (r1 - r0) * v - rr) * sin(tau * u)), n, 4, lambda u, v: (u, v), closed_u=True); m.add(p if inner else p.flip(), mt, at=(at[0], 0, at[1]), smooth=60)
    for r, yy in ((r0, y), (r1, y + h)): m.add(tube(arc_pts((at[0], yy, at[1]), r - .0008, 0, 360, n, 'xz')[:-1], .0022, 5, closed=True), 'lib_linen')
def cord(m, y0, y1, r=.0028, mt='lib_plastic_black', x=0, z=0): m.add(tube([(x, y0, z), (x, y1, z)], r, 6), mt)
def canopy(m, r=.05, h=.022, mt='lib_paint_satin@a'): m.add(lathe([(0, -h), (r * .5, -h), (r - .004, -h + .003), (r, -h + .008), (r, 0), (0, 0)], 32), mt)
@model('floor_lamp_a', 'floor', 'lighting', '--proxy 500', tags=['floor lamp', 'tripod', 'cloth shade'])
def _(m):
    hy = 1.10
    for i in range(3): a = rad(90 + 120 * i); leg(m, (.034 * cos(a), hy, .034 * sin(a)), (.255 * cos(a), .255 * sin(a)), .0145, .0095, OAK, 12)
    m.add(lathe([(0, hy - .045), (.050, hy - .045), (.053, hy - .042), (.053, hy + .002), (.050, hy + .005), (.012, hy + .006), (.010, hy + .02), (.0065, hy + .03), (.0065, hy + .20), (.017, hy + .205), (.017, hy + .245), (0, hy + .245)], 32), BLK); m.add(tube(arc_pts((0, .42, 0), .172, 0, 360, 40, 'xz')[:-1], .004, 6, closed=True), BLK)
    shade_cloth(m, .225, .190, .30, hy + .13); y = hy + .40
    for i in range(3): a = rad(30 + 120 * i); m.add(tube([(.012 * cos(a), y - .02, .012 * sin(a)), (.1925 * cos(a), y - .02, .1925 * sin(a))], .0018, 5), 'lib_brass')
    m.add(tube([(0, hy + .24, 0), (0, y + .004, 0)], .004, 6), 'lib_brass'); bulb(m, 0, hy + .29, 0, .030, -1); m.light((0, hy + .29, 0), 900)
M_A = 'lib_paint_satin@a'
@model('downlight', 'ceiling', 'lighting', '--proxy 40', tags=['recessed', 'spot'])
def _(m):   # only the trim shows below the ceiling; the lamp sits 6 mm up inside it
    m.add(lathe([(.0445, 0), (.045, -.0018), (.0435, -.0042), (.037, -.0050), (.0345, -.0040), (.0300, -.0008)], 40).flip(), 'lib_plastic_white', smooth=60); m.add(lathe([(.0302, -.0008), (.0290, -.0006), (0, -.0006)], 32), 'emit_panel', smooth=0)
    m.light((0, -.012, 0), 520, 2700, 'spot', (0, -1, 0), 65)
@model('track_light_120', 'ceiling', 'lighting', '--proxy 160', tags=['track', 'spot', 'black'])
def _(m):
    m.box(-.60, .60, -.028, 0, -.017, .017, BLK, .001); m.box(-.592, .592, -.0285, -.0275, -.006, .006, 'lib_plastic_black', .0002); m.box(-.60, -.53, -.034, 0, -.018, .018, 'lib_plastic_black', .002)
    for x, yaw, tilt in ((-.40, 28, 32), (.0, -14, 24), (.40, 160, 34)):
        m.box(x - .022, x + .022, -.044, -.028, -.014, .014, BLK, .002); m.add(cyl(.007, .036, 12, .001), BLK, at=(x, -.078, 0)); T = Matrix.Translation((x, -.088, 0)) @ Euler((0, rad(yaw), 0)).to_matrix().to_4x4() @ Euler((-rad(tilt), 0, 0)).to_matrix().to_4x4(); m.M.append(m.M[-1] @ np.array(T))
        m.add(lathe([(0, .042), (.022, .042), (.0285, .036), (.0285, -.066), (.0270, -.068), (.0255, -.066), (.0245, -.050), (0, -.050)][::-1], 28), BLK, smooth=40); m.add(lathe([(.0242, -.0495), (0, -.0495)], 20), 'emit_panel', smooth=0); m.light((0, -.075, 0), 480, 2700, 'spot', (0, -1, 0), 38); m.M.pop()
@model('pendant_a', 'ceiling', 'lighting', tags=['pendant', 'dome', 'metal'], tints={'a': '#2f3633'})
def _(m):
    canopy(m, .05, .02); y = -.90; cord(m, -.02, y + .235); P = curve_prof([(.178, y), (.176, y + .030), (.160, y + .085), (.120, y + .140), (.070, y + .172), (.034, y + .186)], 5); t = .0022
    m.add(lathe([(.1805, y - .002), (.1812, y + .001)] + P + [(.030, y + .190), (0, y + .190)], 56), M_A, smooth=60); m.add(lathe([(0, y + .186)] + [(r - t, h - t * .4) for r, h in P[::-1]] + [(.1805, y - .002)], 56), 'white', smooth=60)
    m.add(lathe([(0, y + .188), (.022, y + .188), (.022, y + .225), (.019, y + .230), (.006, y + .236), (0, y + .236)], 24), 'lib_brass'); bulb(m, 0, y + .095, 0, .032); m.light((0, y + .07, 0), 806)
@model('pendant_b', 'ceiling', 'lighting', '--proxy 200', tags=['pendant', 'globe', 'glass', 'brass'])
def _(m):
    m.add(lathe([(0, -.022), (.044, -.022), (.048, -.018), (.048, 0), (0, 0)], 32), 'lib_brass'); y, R = -.80, .125; cord(m, -.022, y + R + .055)
    A = np.linspace(-pi / 2, pi / 2 - .30, 20); out = [(R * cos(a), y + R * sin(a)) for a in A]; m.add(lathe([(max(0, r), h) for r, h in out], 40), 'glass_clear', smooth=80); m.add(tube(arc_pts((0, out[-1][1], 0), out[-1][0], 0, 360, 28, 'xz')[:-1], .002, 5, closed=True), 'glass_clear')
    rt, yt = out[-1]; m.add(lathe([(0, yt - .004), (rt + .004, yt - .004), (rt + .006, yt - .001), (rt + .006, yt + .020), (rt + .003, yt + .024), (.016, yt + .028), (.014, yt + .058), (.010, yt + .062), (0, yt + .062)], 32), 'lib_brass'); bulb(m, 0, y + .012, 0, .040, 1); m.add(cyl(.017, .06, 16), 'lib_brass', at=(0, y + .080, 0)); m.light((0, y + .012, 0), 700)
mat('rattan', 'c39a63', .6, tex='rattan.png', double=True)
@model('pendant_c', 'ceiling', 'lighting', '--proxy 700', tags=['pendant', 'rattan', 'woven'])
def _(m):
    canopy(m, .045, .02, 'lib_plastic_white'); y, H = -.92, .30; cord(m, -.02, y + H + .02, mt='lib_linen'); R = lambda t: .045 + .185 * sin(pi * (1 - t) ** .78 * .93) ** .80 + .012 * (1 - t); pt = lambda t, a, o=0: ((R(t) + o) * cos(a), y + H * t, (R(t) + o) * sin(a)); W = 'lib_wicker'; n = 26
    for sg in (-1, 1):   # two families of flat strips crossing each other, over and under
        for i in range(n):
            P = [pt(t, tau * i / n + sg * 1.05 * t, .0016 * (1 if (k + i) % 2 else -1) * sg) for k, t in enumerate(np.linspace(0, 1, 13))]; V, F, UV = [], [], []
            for k, q in enumerate(P):
                t = k / 12; tg = np.array(P[min(12, k + 1)]) - np.array(P[max(0, k - 1)]); r_ = np.array([q[0], 0, q[2]]); nn = r_ / np.linalg.norm(r_) - tg * 0; sd = np.cross(tg, nn); sd /= np.linalg.norm(sd); w = .0024 + .0024 * sin(pi * min(1, t * .9 + .1)); V += [np.array(q) + sd * w, np.array(q) - sd * w]; UV.append(t * .4)
            F = [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(12)]; m.add(Part(V, F, [[(UV[k], 0), (UV[k], .008), (UV[k + 1], .008), (UV[k + 1], 0)] for k in range(12)]), 'rattan', smooth=80)
    for t in (.12, .34, .60, .84): m.add(tube([pt(t, tau * j / 40) for j in range(40)], .0017, 4, closed=True), 'rattan', smooth=80)
    for t, r in ((0, .0050), (.985, .0045)): m.add(tube([pt(t, tau * j / 40) for j in range(40)], r, 6, closed=True), 'rattan')
    m.add(lathe([(0, y + H - .06), (.018, y + H - .06), (.018, y + H), (.046, y + H + .003), (.046, y + H + .008), (.010, y + H + .012), (0, y + H + .024)], 24), 'lib_brass'); bulb(m, 0, y + H - .115, 0, .036); m.light((0, y + H - .12, 0), 806)
@model('pendant_linear_120', 'ceiling', 'lighting', '--proxy 120', tags=['pendant', 'linear', 'island', 'oak'])
def _(m):
    y = -.90; m.box(-.16, .16, -.026, 0, -.022, .022, BLK, .002); m.box(-.60, .60, y, y + .045, -.021, .021, OAK, .003, 'x'); m.box(-.585, .585, y - .0012, y + .001, -.0135, .0135, 'emit_panel', .0004)
    for s in (-1, 1): m.add(tube([(s * .13, -.026, 0), (s * .50, y + .045, 0)], .0008, 5), 'lib_steel_brushed'); m.add(cyl(.005, .012, 12), 'lib_brass', at=(s * .50, y + .044, 0))
    cord(m, -.026, y + .045, .002, x=.0); [m.light((x, y - .015, 0), 520, 2700, 'spot', (0, -1, 0), 120) for x in (-.38, 0, .38)]
@model('ceiling_disc', 'ceiling', 'lighting', '--proxy 80', tags=['flush', 'led'])
def _(m):
    m.add(lathe([(0, -.030), (.170, -.030), (.1735, -.0285), (.175, -.025), (.175, 0), (0, 0)], 64), 'lib_plastic_white', smooth=40); m.add(lathe([(0, -.040), (.120, -.0395), (.152, -.036), (.160, -.031), (.160, -.029)], 56), 'emit_panel', smooth=70); m.light((0, -.07, 0), 1600, 3000)
@model('ceiling_fan', 'ceiling', 'lighting', '--proxy 260', tags=['fan', 'oak', 'low ceiling'], tints={'a': '#e9e6df'})
def _(m):   # hugger fan, 1.1 m; the blades are one node so that it can turn
    m.add(lathe([(0, -.055), (.070, -.055), (.078, -.048), (.082, 0), (0, 0)], 40), M_A, smooth=40); m.add(lathe([(0, -.175), (.088, -.175), (.100, -.168), (.108, -.140), (.108, -.100), (.098, -.080), (.040, -.066), (.036, -.052), (0, -.052)], 44), M_A, smooth=45); m.add(lathe([(0, -.232), (.050, -.228), (.082, -.212), (.094, -.190), (.094, -.174)], 40), 'emit_panel', smooth=75)
    with m.hinge('blades', (0, -.12, 0), 'y', 360):
        for i in range(3):
            with m.at(0, 0, 0, 0, 120 * i + 90, 0):
                def bl(u, v): x = .10 + .45 * u; w = .062 * (.55 + .45 * smoothstep(0, .25, u)) * (1 if u < .96 else .86); s = 2 * v - 1; return (s * w, -.124 - s * .016 * (1 - .4 * u) + .003 * (1 - s * s), x)
                U = lambda u, v: (u * .45 + i, v * .13); top = grid(bl, 10, 5, U); m.add(top, OAK, smooth=70); bot = grid(lambda u, v: tuple(np.array(bl(u, v)) - np.array([0, .007, 0])), 10, 5, U).flip(); m.add(bot, OAK, smooth=70)
                rim = [(u, 0) for u in np.linspace(0, 1, 11)] + [(1, v) for v in np.linspace(.2, 1, 5)] + [(u, 1) for u in np.linspace(.9, 0, 10)] + [(0, v) for v in np.linspace(.8, .2, 4)]; V = [np.array(bl(*q)) - np.array([0, o, 0]) for q in rim for o in (0, .007)]; n = len(rim); e = Part(V, [(2 * k, 2 * k + 1, 2 * ((k + 1) % n) + 1, 2 * ((k + 1) % n)) for k in range(n)]).uvbox('z'); m.add(e, OAK, smooth=60); m.box(-.018, .018, -.126, -.118, .06, .16, BLK, .002)
    m.light((0, -.25, 0), 1100, 3000)
@model('sconce_a', 'wall', 'lighting', tags=['sconce', 'up and down', 'cylinder'], tints={'a': '#262827'}, mount=1.45)
def _(m):
    m.add(cyl(.032, .010, 28, .002).rot(90, 0, 0), M_A, at=(0, .10, 0)); m.add(cyl(.008, .05, 14, .001).rot(90, 0, 0), M_A, at=(0, .10, .008)); z = .082
    m.add(lathe([(.034, .004), (.0375, 0), (.040, .003), (.040, .197), (.0375, .200), (.034, .196), (.034, .150), (0, .150)][::1], 36), M_A, at=(0, 0, z), smooth=40); m.add(lathe([(0, .05), (.034, .05), (.034, .004)], 36), M_A, at=(0, 0, z), smooth=40)
    for y, s in ((.052, 1), (.148, -1)): p = lathe([(.0335, 0), (0, 0)], 24); m.add(p if s < 0 else p, 'emit_panel', at=(0, y - .003 if s > 0 else y + .003, z), rot=(180, 0, 0) if s < 0 else None, smooth=0)
    m.light((0, .19, z), 260, 2700, 'spot', (0, 1, 0), 75); m.light((0, .01, z), 260, 2700, 'spot', (0, -1, 0), 75)
@model('sconce_b', 'wall', 'lighting', tags=['sconce', 'globe', 'opal', 'brass'], mount=1.50)
def _(m):
    m.add(lathe([(0, 0), (.046, 0), (.048, .003), (.048, .010), (.044, .014), (0, .015)], 36).rot(90, 0, 0), 'lib_brass', at=(0, .05, 0)); m.add(tube(fillet([(0, .05, .012), (0, .05, .085), (0, .105, .085)], .028, 6), .006, 12), 'lib_brass'); m.add(lathe([(0, .100), (.024, .102), (.030, .108), (.030, .122), (.027, .124), (0, .124)], 28), 'lib_brass', at=(0, 0, .085))
    R, y = .062, .176; A = np.linspace(-pi / 2 + .42, pi / 2, 18); m.add(lathe([(R * cos(a), y + R * sin(a)) for a in A], 36), 'emit_globe', at=(0, 0, .085), smooth=80); m.light((0, y, .085), 420)
mat('emit_globe', 'fdf6ea', .25, emit='ffe2b8', power=1.6)
@model('picture_light', 'wall', 'lighting', tags=['picture light', 'brass'], mount=1.95)
def _(m):
    m.box(-.045, .045, 0, .045, 0, .012, 'lib_brass', .003); m.add(tube(fillet([(0, .022, .010), (0, .030, .10), (0, .075, .155)], .05, 6), .005, 10), 'lib_brass'); R = .0165; m.add(lathe([(R, -.18), (R, .18)], 20, arc=pi * 1.5).rot(0, 0, 90).rot(-45 - 90 + 110, 0, 0), 'lib_brass', at=(0, .078, .165), smooth=60); m.add(lathe([(R - .0015, .18), (R - .0015, -.18)], 20, arc=pi * 1.5).rot(0, 0, 90).rot(-25, 0, 0), 'lib_brass', at=(0, .078, .165), smooth=60)
    for s in (-1, 1): m.add(cyl(R, .003, 20, .0008).rot(0, 0, 90), 'lib_brass', at=(s * .18 + .0015, .078, .165))
    m.add(tube([(-.172, .078, .165), (.172, .078, .165)], .0065, 10), 'emit_panel'); m.light((0, .070, .160), 300, 2700, 'spot', (0, -1, -.45), 110)
@model('table_lamp_a', 'counter', 'lighting', tags=['table lamp', 'ceramic', 'cloth shade'], tints={'a': '#8c998c'})
def _(m):
    m.add(lathe([(0, 0), (.058, 0)] + curve_prof([(.062, .004), (.082, .04), (.094, .095), (.080, .155), (.045, .200), (.026, .222)], 5) + [(.024, .230), (0, .230)], 44), 'lib_enamel@a', smooth=60); m.add(lathe([(0, .230), (.020, .230), (.020, .240), (.007, .243), (.006, .275), (.016, .278), (.016, .312), (0, .312)], 24), 'lib_brass'); shade_cloth(m, .165, .125, .205, .285, n=44); bulb(m, 0, .352, 0, .030, -1)
    for i in range(3): a = rad(120 * i); m.add(tube([(.010 * cos(a), .474, .010 * sin(a)), (.1275 * cos(a), .474, .1275 * sin(a))], .0014, 4), 'lib_brass')
    m.add(tube([(.018, .30, 0), (.040, .38, 0), (.036, .44, 0), (0, .474, 0), (-.036, .44, 0), (-.040, .38, 0), (-.018, .30, 0)], .0014, 5), 'lib_brass'); m.light((0, .36, 0), 600)
@model('table_lamp_b', 'counter', 'lighting', tags=['table lamp', 'mushroom', 'metal'], tints={'a': '#b7603c'})
def _(m):
    m.add(lathe([(0, 0), (.070, 0), (.074, .003), (.074, .010), (.068, .016), (.020, .022), (.0135, .034), (.0125, .185), (.017, .200), (0, .200)], 40), M_A, smooth=50); y = .185; P = curve_prof([(.125, y), (.122, y + .030), (.100, y + .072), (.060, y + .100), (.020, y + .110)], 5); m.add(lathe([(.1262, y - .002)] + P + [(0, y + .1115)], 48), M_A, smooth=65); m.add(lathe([(0, y + .107)] + [(max(.001, r - .0025), h - .002) for r, h in P[::-1]] + [(.1262, y - .002)], 48), 'white', smooth=65); m.add(lathe([(.012, .0), (.046, .012), (.056, .040), (.046, .068), (0, .080)], 28), 'emit_globe', at=(0, y + .002, 0), smooth=75); m.light((0, y + .02, 0), 420)
@model('floor_lamp_b', 'floor', 'lighting', '--proxy 300', tags=['floor lamp', 'reading', 'brass', 'black'], tints={'a': '#232524'})
def _(m):
    m.add(lathe([(0, 0), (.118, 0), (.122, .003), (.122, .014), (.117, .018), (.016, .021), (.010, .030), (0, .030)], 44), M_A, smooth=45); H = 1.36; m.add(tube([(0, .02, 0), (0, H, 0)], .0075, 12), 'lib_brass'); m.add(cyl(.013, .045, 18, .002), M_A, at=(0, 1.23, 0)); m.add(tube([(0, 1.252, -.055), (0, 1.262, .0), (.0, 1.300, .24)], .0055, 10), 'lib_brass'); m.add(cyl(.011, .03, 14, .002).rot(90, 0, 0), M_A, at=(0, 1.250, -.075))
    with m.at(0, 1.300, .25, -28, 0, 0): m.add(lathe([(.080, -.090), (.0815, -.088), (.066, -.040), (.034, .006), (.020, .016), (.018, .040), (.012, .046), (0, .046)], 40), M_A, smooth=50); m.add(lathe([(0, .008), (.030, .003), (.0635, -.041), (.079, -.090)], 40), 'white', smooth=60); bulb(m, 0, -.042, 0, .026, 1, base=False); m.light((0, -.060, 0), 520, 2700, 'spot', (0, -1, 0), 95)
@model('led_strip_100', 'wall', 'lighting', '--proxy 20', tags=['strip', 'indirect'], mount=2.40)
def _(m):
    m.add(prism([(0, 0), (.012, 0), (.012, .0015), (.0015, .0015), (.0015, .0085), (.012, .0085), (.012, .010), (0, .010)], 1.0, .0002, 'x'), 'lib_steel_brushed', at=(-.5, 0, 0)); m.box(-.498, .498, .0016, .0084, .0016, .0112, 'emit_panel', .0015); [m.light((x, .005, .02), 260, 2700) for x in (-.25, .25)]
@model('string_lights_4m', 'ceiling', 'lighting', '--proxy 200', tags=['outdoor', 'festoon', 'garland'], exterior=True)
def _(m):   # between two hooks at (-2, 0, 0) and (2, 0, 0), sagging 0.34 m
    a = 5.95; f = lambda x: a * (math.cosh(x / a) - math.cosh(2 / a)); m.add(tube([(x, f(x), 0) for x in np.linspace(-2, 2, 41)], .0032, 5), 'lib_rubber_black', smooth=80); n = 10
    for s in (-1, 1): m.add(tube(arc_pts((s * 2.006, -.004, 0), .007, 0, 360, 10, 'xy')[:-1], .0014, 5, closed=True), 'lib_steel_galvanized')
    for i in range(n):
        x = -1.8 + 3.6 * i / (n - 1); y = f(x); m.add(lathe([(0, -.052), (.0135, -.052), (.0145, -.049), (.0145, -.012), (.008, -.004), (.006, .004), (0, .004)], 14), 'lib_rubber_black', at=(x, y, 0)); m.add(lathe([(max(0, .0215 * sin(t)), -.052 - .025 + .026 * cos(t) * (1.15 if t > pi / 2 else 1)) for t in np.linspace(pi, .55, 10)], 14), 'glass_clear', at=(x, y, 0), smooth=80); m.add(lathe([(0, -.096), (.0075, -.090), (.0085, -.078), (.005, -.062), (0, -.058)], 10), 'emit_bulb', at=(x, y, 0), smooth=80)
    [m.light((x, f(x) - .08, 0), 260, 2400) for x in (-1.4, -.2, 1.0)]
def candle(m, x, y, z, r, h, mt='wax', flame=True):
    m.add(lathe([(0, 0), (r, 0), (r, h - .003), (r - .0025, h), (r * .72, h - .001), (r * .35, h - .006), (0, h - .007)], 26).warp(lambda a, b, c: (a, b + (.003 * N1(a * 60, c * 60) if b > h - .004 else 0), c)), mt, at=(x, y, z), smooth=45); m.add(tube([(x, y + h - .008, z), (x + .0008, y + h + .007, z)], .0009, 4), 'black_matte')
    if flame: m.add(lathe([(0, 0), (.0042, .005), (.0050, .011), (.0032, .021), (0, .034)], 10), 'emit_flame', at=(x, y + h + .003, z), smooth=80)
def N1(a, b): return noise.noise(Vector((a, b, 1.7)))
@model('lantern_floor', 'floor', 'lighting', '--proxy 200', tags=['lantern', 'candle', 'outdoor', 'black'])
def _(m):
    w, H = .20, .40; m.box(-w / 2 - .008, w / 2 + .008, 0, .018, -w / 2 - .008, w / 2 + .008, BLK, .002); m.box(-w / 2 - .008, w / 2 + .008, H, H + .014, -w / 2 - .008, w / 2 + .008, BLK, .002); [m.box(a * (w / 2 - .006) - .006, a * (w / 2 - .006) + .006, .018, H, b * (w / 2 - .006) - .006, b * (w / 2 - .006) + .006, BLK, .001) for a in (-1, 1) for b in (-1, 1)]
    for k, (x, z, ry) in enumerate(((0, w / 2 - .006, 0), (w / 2 - .006, 0, 90), (0, -w / 2 + .006, 180), (-w / 2 + .006, 0, 270))): m.add(quad(w - .02, H - .02), 'glass_clear', at=(x, .019, z), rot=(0, ry, 0), smooth=0)
    V = [(-.075, 0, -.075), (.075, 0, -.075), (.075, 0, .075), (-.075, 0, .075), (-.03, .05, -.03), (.03, .05, -.03), (.03, .05, .03), (-.03, .05, .03)]; m.add(Part(V, [(1, 0, 4, 5), (2, 1, 5, 6), (3, 2, 6, 7), (0, 3, 7, 4), (7, 6, 5, 4)]), BLK, at=(0, H + .013, 0), smooth=20)
    m.add(tube(arc_pts((0, H + .055, 0), .062, 0, 180, 16, 'xy'), .004, 8), BLK); candle(m, 0, .018, 0, .038, .15); m.light((0, .19, 0), 120, 2100)
@model('candles', 'counter', 'lighting', '--proxy 160', tags=['candles', 'brass'])
def _(m):
    for x, z, h, ch in ((-.085, .01, .13, .14), (.0, -.03, .08, .13), (.08, .02, .04, .11)):
        m.add(lathe([(0, 0), (.036, 0), (.038, .003), (.034, .007), (.010, .011), (.0055, .020), (.0050, h - .02), (.0085, h - .010), (.0145, h - .004), (.0145, h + .010), (.0125, h + .010), (.0118, h - .002), (0, h - .002)], 28), 'lib_brass', at=(x, 0, z), smooth=45); candle(m, x, h - .002, z, .0108, ch, 'wax')
    m.light((0, .20, 0), 90, 2000)
