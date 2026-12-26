"""Two generic cars for the parking places, made to be looked at from five metres: a wagon with a high roof and a mid-size pickup. No make, no badge, no lettering.
Bodies are cut from three drawings (side, front, top) laid through each other; doors, bonnet and tailgate are real gaps, windows are real glass with seats behind. Nose towards +Z."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
P = matdef('car_paint@a', '6a767c', .32, .3); matdef('car_trim', '1b1c1d', .62); matdef('car_dark', '0b0b0c', .85); matdef('car_inside', '2b2a29', .8); matdef('car_seat', '3a3836', .75); matdef('car_chrome', 'c4c6c8', .14, 1.); matdef('car_rim', '9b9ea1', .30, .9); matdef('car_disc', '6f7173', .4, .9)
matdef('car_tail', '6d0a0c', .08); matdef('car_plate', 'd9d9d4', .5); matdef('car_tyre', '19191a', .88); matdef('car_amber', 'b5661a', .12); matdef('car_light', 'f0f1ee', .2); matdef('car_gloss', '0a0b0c', .06)
for g in ('glass_car', 'glass_tint', 'glass_lamp'): matdef(g, '101614', .04, 0., .35)

def crv(pts, n=5):
    """A closed outline: corners marked with a third value 0 stay sharp, runs between them become smooth."""
    ks = [i for i, p in enumerate(pts) if len(p) > 2]; out = []; N = len(pts)
    for a, b in zip(ks, ks[1:] + [ks[0] + N]):
        run = [pts[i % N][:2] for i in range(a, b + 1)]
        out += (run if len(run) < 3 else [tuple(v)[:2] for v in spline([(x, y, 0) for x, y in run], n)])[:-1]
    o = []; [o.append(p) for p in out if not o or math.dist(p, o[-1]) > .004]; return o
def mirror(half): return ccw([(x, y) for x, y in half] + [(-x, y) for x, y in reversed(half) if x > 1e-6])
def prism(poly, axis, a, b):
    """axis x: poly is (z, y); axis z: poly is (x, y); axis y: poly is (x, z)."""
    p = ccw(poly); n = len(p); f = {'x': lambda u, v, t: (t, v, u), 'y': lambda u, v, t: (u, t, v), 'z': lambda u, v, t: (u, v, t)}[axis]; V = [f(u, v, t) for t in (a, b) for u, v in p]; me = bpy.data.meshes.new('p'); me.from_pydata(V, [], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.calc_volume(signed=True) < 0 and bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); return o
def op(o, others, kind):
    for c in others:
        m = o.modifiers.new('b', 'BOOLEAN'); m.operation = kind; m.object = c; m.solver = 'MANIFOLD'
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); r = bpy.data.objects.new('r', me); bpy.context.scene.collection.objects.link(r); o.modifiers.clear(); return r
def both(*q): return op(q[0], q[1:], 'INTERSECT')
def minus(o, *q): return op(o, q, 'DIFFERENCE')
def soft(o, w=.008, seg=2, ang=28):
    m = o.modifiers.new('v', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = rad(ang); m.use_clamp_overlap = True; m.miter_outer = 'MITER_ARC'; m.harden_normals = False
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); r = bpy.data.objects.new('s', me); bpy.context.scene.collection.objects.link(r); o.modifiers.clear(); return r
def band(path, w=.0045, closed=False):
    """A thin strip along a path, as an outline for prism(): gaps between panels."""
    n = len(path); L = []; Q = []
    for i in range(n):
        a = Vec(path[i - 1]) if i or closed else None; b = Vec(path[i]); c = Vec(path[(i + 1) % n]) if i < n - 1 or closed else None; d1 = (b - a).normalized() if a else None; d2 = (c - b).normalized() if c else None; d = ((d1 or d2) + (d2 or d1)).normalized(); k = 1 / max(.4, d.dot(d1 or d2)); s = Vec((-d.y, d.x)) * w / 2 * k; L.append(tuple(b + s)); Q.append(tuple(b - s))
    return L + Q[::-1]
def gaps(o, paths, axis='x', a=.55, b=1.2, sides=(-1, 1), w=.0045):
    cs = []
    for p in paths:
        for s in sides: cs.append(prism(band(p, w), axis, min(s * a, s * b), max(s * a, s * b)))
    return minus(o, *cs)
def wheel(m, x, z, r, w, s, spokes=5, twin=True):
    """Tyre with grooves, rim, brake disc. s: side, +1 for the left of the car (+x)."""
    R0 = r * .655
    with m.at(T(x, r - .008, z), R('Z', -90 * s)):
        h = w / 2; tr = []; 
        for i, t in enumerate([-.62, -.56, -.21, -.15, .15, .21, .56, .62]): tr += [(r if i % 2 == 0 else r - .009, t * h), (r - .009 if i % 2 == 0 else r, t * h + .0005)]
        m.lathe([(R0 - .012, -h * .80), (R0 + .02, -h * .92), (r * .82, -h * 1.0), (r * .93, -h * .93), (r - .006, -h * .78)] + tr + [(r - .006, h * .78), (r * .955, h * .90), (r * .93, h * .945), (r * .915, h * .925), (r * .82, h * 1.0), (r * .76, h * .99), (r * .75, h * .965), (R0 + .02, h * .93), (R0 - .012, h * .82)], 'car_tyre', 28, ang=34)
        m.lathe([(R0 - .012, h * .84), (R0 + .008, h * .90), (R0 + .010, h * .84), (R0 - .004, h * .74), (R0 - .022, h * .60), (R0 - .030, -h * .8)], 'car_rim', 32, ang=40)
        m.lathe([(r * .50, -.02), (r * .50, -.002), (r * .30, -.002), (0, .0)], 'car_disc', 30, ang=30); m.lathe([(R0 - .031, -h * .5), (0, -h * .5)], 'car_dark', 24)
        m.lathe([(.085, h * .30), (.080, h * .62), (.062, h * .70), (.034, h * .72), (.032, h * .78), (0, h * .79)], 'car_rim', 20, ang=35)
        n = spokes
        for i in range(n):
            for q in ((-1, 1) if twin else (0,)):
                a = 360 / n * i + q * (360 / n * .17 if twin else 0) + 9
                with m.at(R('Y', a)):
                    hw0, hw1 = (.015, .013) if twin else (.034, .026); ri, ro = .060, R0 - .016; y0, y1 = h * .60, h * .70; t = .030; V = [(-hw0, y0, ri), (hw0, y0, ri), (hw1, y1, ro), (-hw1, y1, ro), (-hw0 * 1.4, y0 - t, ri), (hw0 * 1.4, y0 - t, ri), (hw1 * 1.6, y1 - t, ro), (-hw1 * 1.6, y1 - t, ro), (0, y0 + .006, ri), (0, y1 + .005, ro)]
                    m.mesh([Vec(v) for v in V], [(0, 8, 9, 3), (8, 1, 2, 9), (1, 5, 6, 2), (4, 0, 3, 7), (5, 4, 7, 6)], 'car_rim', ang=30)
        for i in range(5):
            a = rad(72 * i + 30); m.cyl(.009, .012, 'car_chrome', .050 * cos(a), h * .70, .050 * sin(a), seg=6, b=.002)
def seat(m, x, z, w=.50, back=.60, y=.56):
    with m.at(T(x, y, z)):
        m.cushion(w, .16, .50, 'car_seat', 0, 0, 0, r=.05, crown=.02, n=2, wrinkle=0)
        with m.at(T(0, .10, -.24), R('X', -14)): m.cushion(w * .96, back, .14, 'car_seat', 0, 0, 0, r=.055, crown=.015, n=2, wrinkle=0); m.cushion(.26, .17, .10, 'car_seat', 0, back + .03, 0, r=.04, crown=.01, n=2, wrinkle=0)
def liner(m, x, y0, y1, z0, z1, mat='car_inside'):
    V = [Vec(v) for v in ((-x, y0, z0), (x, y0, z0), (x, y0, z1), (-x, y0, z1), (-x, y1, z0), (x, y1, z0), (x, y1, z1), (-x, y1, z1))]; m.mesh(V, [(0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat); m.mesh(V, [(1, 2, 3, 0), (4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3)], 'car_dark')
def shrink(poly, d): return inset(ccw(poly), d)

def build(name, S):
    m = Model(name, 'life', 'floor', ['vehicle', 'outdoor'], proxy=500, extra=dict(note=S['note'])); paint = 'car_paint@a'
    W2 = S['wide']; ZF, ZR = S['axles']; r, tw = S['wheel']; wy = r - .008; X = S['track']
    low, front, top = crv(S['low']), mirror(crv_open(S['front'])), mirror(crv_open(S['top'])); body = both(prism(low, 'x', -1.2, 1.2), prism(front, 'z', -3.2, 3.2), prism(top, 'y', -.2, 2.2))
    cs, cf, ct = crv(S['cab']), mirror(crv_open(S['cabfront'])), mirror(crv_open(S['cabtop'])); cab = lambda d=0.: both(prism(shrink(cs, d) if d else cs, 'x', -1.2, 1.2), prism(shrink(cf, d) if d else cf, 'z', -3.2, 3.2), prism(shrink(ct, d) if d else ct, 'y', 0, 2.4))
    wells = [prism([(z + S['arch'] * cos(rad(a)), wy + .015 + S['arch'] * sin(rad(a))) for a in range(0, 360, 9)], 'x', *sorted((s * .52, s * 1.3))) for s in (-1, 1) for z in (ZF, ZR)]
    lamps = [prism(p, ax, *(sorted((s * a, s * b)) if ax == 'x' else (a, b))) if ax == 'x' else prism([(s * u, v) for u, v in p], ax, a, b) for p, ax, a, b in S['lampcuts'] for s in (-1, 1)]
    cav = prism(S['cavity'], 'x', -W2 + .14, W2 - .14); cut_ = minus(body, *wells, cav, *S['recess']()); shape = both(body, body) if False else body
    lens = [both(body, l) for l in lamps]; cut_ = minus(cut_, *lamps); cut_ = gaps(cut_, S['gaps']); 
    for p, ax, a, b in S['gaps2']: cut_ = gaps(cut_, [p], ax, a, b, (1,))
    lowcut = prism([(-3, -.2), (3, -.2), (3, S['skirt']), (-3, S['skirt'])], 'x', -1.2, 1.2); m.add_object(soft(both(cut_, lowcut), .008, 1), 'car_trim', yup=True, ang=38); m.add_object(soft(minus(cut_, lowcut), .006, 1), paint, yup=True, ang=38)
    # the cabin: a shell with windows cut out, glass a little deeper than the metal
    sw, ws, rw = S['side'], S['screen'], S['rear']; inner = cab(.045); wins = [prism(p, 'x', *sorted((s * .3, s * 1.3))) for p in sw for s in (-1, 1)] + [prism(mirror(crv_open(ws)), 'z', S['screen_z'][0], S['screen_z'][1])] + ([prism(mirror(crv_open(rw)), 'z', S['rear_z'][0], S['rear_z'][1])] if rw else [])
    shell = minus(cab(), inner, *wins, prism([(-3, .2), (3, .2), (3, S['cut']), (-3, S['cut'])], 'x', -1.2, 1.2)); shell = gaps(shell, S['cabgaps'], a=.3); m.add_object(soft(shell, .005, 1), paint, yup=True, ang=38)
    g0, g1 = cab(.006), cab(.010); film = minus(g0, g1, prism([(-3, .2), (3, .2), (3, S['cut'] - .02), (-3, S['cut'] - .02)], 'x', -1.2, 1.2))
    big = lambda p, d=.012: inset(ccw(p), -d)
    for p, tint in zip(sw, S['tint']): m.add_object(both(film, prism(big(p), 'x', -1.3, 1.3)), 'glass_tint' if tint else 'glass_car', yup=True, ang=30)
    m.add_object(both(film, prism(big(mirror(crv_open(ws))), 'z', *S['screen_z'])), 'glass_car', yup=True, ang=30); rw and m.add_object(both(film, prism(big(mirror(crv_open(rw))), 'z', *S['rear_z'])), 'glass_tint', yup=True, ang=30)
    ks = minus(cab(-.0015), cab(.004))   # black pillars between the doors
    for p in S['frames']: m.add_object(gaps(both(ks, prism(p, 'x', -1.3, 1.3)), S['cabgaps'], a=.3), 'car_gloss', yup=True, ang=30)
    for l, kind in zip(lens, [k for k in S['lampkinds'] for s in (-1, 1)]):
        if kind == 'tail': m.add_object(soft(l, .004, 1), 'car_tail', yup=True, ang=35)
        else: m.add_object(minus(l, *[prism(S['lampin'], 'x', -1.3, 1.3)]) if False else l, 'glass_lamp', yup=True, ang=35)
    for s in (-1, 1):
        for z, tz in ((ZF, 1), (ZR, 0)):
            wheel(m, s * X, z, r, tw, s, *S['spokes']); a0, a1 = S['arc']; lip = [(s * (W2 + .004), wy + .015 + (S['arch'] + .012) * sin(rad(a)), z + (S['arch'] + .012) * cos(rad(a))) for a in range(a0, a1, 8)]; S['lip'] and m.tube([Vec(q) for q in lip], 1, 'car_trim', prof=rpoly(rect(S['lip'], .034), .008, 1), up=(s, 0, 0), ang=50)
            ra = S['arch'] - .004; pts = [(ra * cos(rad(a)), ra * sin(rad(a))) for a in range(-22, 203, 9)]; V = [Vec((s * x, wy + .015 + v, z + u)) for u, v in pts for x in (.53, W2 - .07)]; F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)[::-s] for i in range(len(pts) - 1)]; m.mesh(V, F, 'car_dark', ang=60); m.mesh([Vec((s * .53, wy + .015 + v, z + u)) for u, v in pts], [tuple(range(len(pts)))[::s]], 'car_dark')
        for x0, y0, z0 in S['handles']: m.box(.022, .030, .19, paint, s * x0, y0, z0, b=.009); m.box(.006, .050, .15, 'car_dark', s * (x0 - .018), y0 - .008, z0, b=.002)
        mx, my, mz = S['mirror']; m.box(.13, .035, .055, 'car_trim', s * (mx - .085), my - .055, mz - .01, b=.010); m.cushion(.20, .155, .11, paint, s * mx, my - .075, mz, r=.045, crown=.006, n=4, wrinkle=0); m.box(.165, .115, .004, 'mirror_car' if False else 'car_chrome', s * mx, my - .055, mz - .056, b=.001)
    liner(m, W2 - .15, S['floor'], S['cut'] - .01, *S['inside']); S['extra'](m, paint); m.pack['ratio'] = S.get('ratio'); by = defaultdict(int); [by.__setitem__(p[1], by[p[1]] + sum(len(f) - 2 for f in p[3])) for p in m.parts]; print('TRIS', name, dict(by)); return m
def crv_open(pts, n=4):
    ks = [0] + [i for i, p in enumerate(pts) if len(p) > 2 and 0 < i < len(pts) - 1] + [len(pts) - 1]; out = []
    for a, b in zip(ks, ks[1:]): run = [p[:2] for p in pts[a:b + 1]]; out += (run if len(run) < 3 else [tuple(v)[:2] for v in spline([(x, y, 0) for x, y in run], n)])[:-1]
    return out + [pts[-1][:2]]
def headlamp(m, x, y, z, w, h, turn, paint):
    """What one sees behind the clear cover: dark housing, two lenses, a strip of light."""
    for s in (-1, 1):
        with m.at(T(s * x, y, z), R('Y', s * turn)):
            m.box(w, h, .02, 'car_dark', 0, 0, -.03, b=.004)
            for u in (-.24, .20): m.lathe([(h * .36, 0), (h * .38, .012), (h * .33, .014), (h * .27, -.004)], 'car_chrome', 20, at=(0, 0, 0), ang=40) if False else None
            for u in (-.22, .16):
                with m.at(T(s * u * w, 0, -.012), R('X', 90)): m.lathe([(h * .36, -.01), (h * .37, .016), (h * .33, .020), (h * .28, .002)], 'car_chrome', 22, ang=40); m.lathe([(h * .27, .000), (h * .20, .018), (h * .10, .027), (0, .030)], 'car_gloss', 18, ang=60)
            m.box(w * .92, .012, .012, 'car_light', 0, h * .40, .004, b=.003); m.box(.012, h * .7, .012, 'car_light', s * w * .44, 0, .002, b=.003); m.box(.05, h * .30, .006, 'car_amber', s * w * .36, -h * .12, -.012, b=.002)
def cockpit(m, z, y, w, wheelx=.36):
    m.cushion(w * 2, .20, .34, 'car_inside', 0, y - .14, z, r=.06, crown=.01, n=4, wrinkle=0); m.box(.26, .15, .012, 'car_gloss', 0, y + .02, z - .16, b=.004); m.box(.24, .30, .75, 'car_inside', 0, y - .44, z - .52, b=.03)
    with m.at(T(wheelx, y + .02, z - .30), R('X', -64)): m.tube([Vec((.18 * cos(a * pi / 12), 0, .18 * sin(a * pi / 12))) for a in range(24)], .014, 'car_dark', seg=7, closed=True); m.lathe([(.055, -.02), (.050, .012), (0, .016)], 'car_dark', 14); [m.beam((.05 * cos(a), 0, .05 * sin(a)), (.17 * cos(a), 0, .17 * sin(a)), .03, .012, 'car_dark', b=.003) for a in (0, pi, pi / 2)]
def wiper(m, a, b, out): m.beam(a, b, .014, .012, 'car_dark', b=.003); m.beam(tuple(Vec(b) + Vec((-out * .5, 0, 0))), tuple(Vec(b) + Vec((out * .5, .0, 0))), .010, .016, 'car_dark', b=.003)

@model
def car_wagon():
    W = .93
    def recess(): return [prism(rpoly(mirror([(.0, .60), (.50, .60), (.56, .66), (.56, .80), (.50, .83), (0, .835)]), .03, 3), 'z', 2.20, 2.6), prism(rpoly(mirror([(0, .33), (.62, .33), (.70, .38), (.66, .50), (0, .50)]), .02, 2), 'z', 2.22, 2.6), prism(rpoly(rect(.56, .16, cx=0, cy=.79), .02, 2), 'z', -2.6, -2.262)]
    def extra(m, paint):
        # front: grille, lower grille, plate, lamps
        for i in range(6): m.box(1.10 - .02 * i, .010, .030, 'car_gloss', 0, .625 + i * .036, 2.262, b=.003)
        m.box(1.16, .26, .02, 'car_dark', 0, .59, 2.206, b=.002); m.box(1.30, .16, .02, 'car_dark', 0, .335, 2.228, b=.002); [m.box(1.22, .010, .026, 'car_gloss', 0, .372 + i * .038, 2.262, b=.002) for i in range(3)]; m.box(.36, .13, .008, 'car_plate', 0, .515, 2.366, b=.003); m.box(.40, .16, .012, 'car_trim', 0, .50, 2.358, b=.004)
        headlamp(m, .735, .775, 2.125, .30, .125, 27, paint)
        m.extrude(ccw(rpoly([(2.02, .235), (-2.0, .235), (-2.0, .25), (2.02, .25)], 0)), 1.5, 'car_dark', 'x', at=(-.75, 0, 0))
        for s in (-1, 1):
            m.extrude(rpoly([(ZF - .44, .225), (ZR + .44, .225), (ZR + .46, .37), (ZF - .46, .37)], .02, 2), .035, 'car_trim', 'x', at=(s * .925 - .0175, 0, 0), b=.010)
            m.tube(spline([(s * .60, 1.615, .02), (s * .61, 1.690, -.12), (s * .612, 1.705, -.7), (s * .60, 1.680, -1.45), (s * .585, 1.590, -1.66)], 5), .014, 'car_trim', seg=8); wiper(m, (s * .30 + .1, 1.055, 1.105), (s * .30 - .16, 1.115, 1.00), .52)
            m.box(.10, .040, .012, 'car_light', s * .54, .425, 2.262, b=.006)
        # back: lower bumper, plate, spoiler, wiper, tailgate handle
        m.box(.36, .13, .006, 'car_plate', 0, .725, -2.270, b=.003); m.box(.62, .022, .020, 'car_chrome', 0, .885, -2.322, b=.006); m.box(1.12, .028, .16, paint, 0, 1.585, -1.90, b=.012); m.beam((0, 1.10, -2.265), (.34, 1.14, -2.235), .016, .012, 'car_dark', b=.003); m.box(.22, .014, .008, 'car_tail', 0, 1.583, -1.985, b=.002)
        for s in (-1, 1): m.box(.10, .03, .008, 'car_tail', s * .70, .47, -2.318, b=.003)
        m.mesh([Vec(v) for v in ((-.03, 1.655, -1.52), (.03, 1.655, -1.52), (.022, 1.66, -1.34), (-.022, 1.66, -1.34), (0, 1.715, -1.50))], [(0, 4, 1)[::-1], (1, 4, 2)[::-1], (2, 4, 3)[::-1], (3, 4, 0)[::-1]], 'car_gloss', ang=60)
        cockpit(m, .86, .98, .70); seat(m, .37, .05); seat(m, -.37, .05); seat(m, .36, -.86, .54); seat(m, -.36, -.86, .54); m.box(1.3, .05, .7, 'car_inside', 0, .80, -1.65, b=.01)
    ZF, ZR = 1.40, -1.33
    S = dict(note='Generic estate car with a high roof, nose towards +Z; good from about four metres.', wide=W, axles=(ZF, ZR), skirt=.385, wheel=(.352, .232), track=.800, arch=.402, arc=(-16, 200), lip=.050, spokes=(5, True),
      low=[(-2.12, .26, 0), (-2.26, .30), (-2.335, .42), (-2.345, .56), (-2.325, .68), (-2.30, .84), (-2.27, 1.00), (-2.235, 1.055), (-2.16, 1.085, 0), (-1.0, 1.075), (.2, 1.055), (.98, 1.045, 0), (1.05, 1.055), (1.50, 1.025), (1.95, .965), (2.16, .915), (2.265, .855), (2.325, .75), (2.345, .60), (2.335, .45), (2.28, .33), (2.12, .245, 0), (0, .235)],
      front=[(0, .22), (.72, .225), (.85, .25), (.905, .32), (.925, .45), (.930, .60), (.928, .74), (.915, .775, 0), (.922, .80), (.912, .92), (.880, 1.005), (.835, 1.045), (.76, 1.068), (.55, 1.078), (0, 1.085)],
      top=[(0, 2.36), (.35, 2.345), (.58, 2.295), (.74, 2.20), (.85, 2.05), (.905, 1.80), (.930, 1.45), (.932, .6), (.932, -.8), (.928, -1.5), (.910, -1.95), (.865, -2.17), (.77, -2.285), (.55, -2.335), (0, -2.35)],
      cab=[(-2.225, .95, 0), (-2.205, 1.10), (-2.10, 1.32), (-1.98, 1.525), (-1.91, 1.585), (-1.75, 1.622), (-1.2, 1.650), (-.5, 1.658), (0, 1.645), (.22, 1.622), (.36, 1.585), (.52, 1.49), (.82, 1.27), (1.13, 1.03, 0), (1.13, .95, 0)],
      cabfront=[(0, .90), (.855, .90, 0), (.850, 1.03), (.815, 1.17), (.745, 1.41), (.700, 1.535), (.645, 1.600), (.54, 1.635), (.30, 1.655), (0, 1.660)],
      cabtop=[(0, 1.16), (.45, 1.13), (.70, 1.03), (.80, .90), (.862, .55), (.870, -.5), (.862, -1.6), (.83, -2.0), (.74, -2.17), (.45, -2.215), (0, -2.225)], cut=1.04,
      side=[crv([(.90, 1.095, 0), (.42, 1.470), (.36, 1.505), (.28, 1.530), (.05, 1.548), (-.36, 1.556, 0), (-.40, 1.095, 0)]), crv([(-.47, 1.095, 0), (-.43, 1.556, 0), (-.9, 1.552), (-1.18, 1.545, 0), (-1.30, 1.095, 0)]), crv([(-1.37, 1.098, 0), (-1.25, 1.542, 0), (-1.62, 1.525), (-1.76, 1.500), (-1.84, 1.44), (-1.98, 1.18), (-1.98, 1.125), (-1.93, 1.102, 0)])], tint=[0, 1, 1], frames=[[(-.475, 1.075), (-.355, 1.075), (-.355, 1.572), (-.475, 1.572)]],
      screen=[(0, 1.085), (.60, 1.075), (.735, 1.10), (.715, 1.20), (.625, 1.52), (.58, 1.565), (.40, 1.585), (0, 1.595)], screen_z=(.30, 1.3), rear=[(0, 1.13), (.60, 1.13), (.70, 1.15), (.695, 1.22), (.62, 1.46), (.56, 1.50), (0, 1.515)], rear_z=(-2.4, -1.86),
      cavity=[(-2.10, .52), (.92, .52), (.92, 1.3), (-2.10, 1.3)], floor=.53, inside=(-2.09, .91), recess=recess, lampin=None,
      lampcuts=[(rpoly([(.50, .72), (.60, .705), (.95, .74), (.95, .865), (.80, .872), (.56, .835)], .015, 2), 'z', 1.86, 2.6), (rpoly([(.60, .86), (.95, .80), (.95, 1.03), (.80, 1.045), (.60, 1.00)], .015, 2), 'z', -2.6, -2.02)], lampkinds=['head', 'tail'],
      gaps=[[(.86, 1.12), (.93, .98), (.945, .70), (.90, .40), (.80, .375), (-.36, .375), (-.435, .42), (-.45, .80), (-.435, 1.12)], [(-.435, .42), (-.44, .375), (-.92, .375), (-1.00, .46), (-1.06, .66), (-1.20, .82), (-1.32, .93), (-1.335, 1.12)], [(1.03, 1.2), (1.05, .93), (1.40, .905), (1.95, .86)], [(-1.60, .84), (-1.60, .965), (-1.745, .965), (-1.745, .84), (-1.60, .84)]],
      gaps2=[([(-.78, .885), (-.60, .875), (0, .868), (.60, .875), (.78, .885)], 'z', 1.98, 2.7), ([(-.72, 1.2), (-.72, .66), (-.68, .62), (.68, .62), (.72, .66), (.72, 1.2)], 'z', -2.7, -2.0)],
      cabgaps=[[(.98, 1.0), (.46, 1.500), (.36, 1.565), (.20, 1.590), (-.39, 1.596), (-.415, 1.0)], [(-.415, 1.596), (-1.23, 1.584), (-1.335, 1.0)]],
      handles=[(.918, .925, -.24), (.915, .930, -1.13)], mirror=(.985, 1.165, .80), extra=extra)
    return build('car_wagon', S)

@model
def car_pickup():
    W = .935; ZF, ZR = 1.62, -1.58
    def recess():
        bed = prism([(-2.52, .74), (-.98, .74), (-.98, 1.4), (-2.52, 1.4)], 'x', -.755, .755); return [bed, prism(rpoly(mirror([(0, .66), (.56, .66), (.60, .70), (.60, .92), (.56, .955), (0, .96)]), .02, 2), 'z', 2.515, 2.9), prism(rpoly(mirror([(0, .42), (.60, .42), (.56, .54), (0, .54)]), .015, 2), 'z', 2.53, 2.9)]
    def extra(m, paint):
        m.box(1.20, .30, .02, 'car_dark', 0, .66, 2.520, b=.002); [m.box(1.16, .030, .035, 'car_trim', 0, .715 + i * .075, 2.572, b=.008) for i in range(3)]; m.box(1.12, .12, .02, 'car_dark', 0, .42, 2.535, b=.002); m.box(.36, .13, .008, 'car_plate', 0, .515, 2.660, b=.003); m.box(.40, .16, .014, 'car_trim', 0, .50, 2.650, b=.004)
        headlamp(m, .725, .83, 2.475, .22, .17, 16, paint); m.extrude(rpoly([(2.40, .36), (-2.4, .36), (-2.4, .40), (2.40, .40)], 0), 1.3, 'car_dark', 'x', at=(-.65, 0, 0))
        for s in (-1, 1):
            m.tube(spline([(s * .86, .33, .88), (s * .945, .325, .76), (s * .95, .325, 0), (s * .945, .325, -.86), (s * .86, .33, -.98)], 5), .034, 'car_trim', seg=10); [m.beam((s * .70, .40, z), (s * .93, .33, z), .04, .03, 'car_trim', b=.006) for z in (.5, -.6)]
            wiper(m, (s * .30 + .1, 1.175, 1.03), (s * .30 - .16, 1.235, .93), .50); m.box(.085, .085, .014, 'car_light', s * .70, .46, 2.560, b=.01)
            m.box(.062, .022, 1.54, 'car_trim', s * .800, 1.145, -1.75, b=.008); m.box(.02, .10, .50, 'car_trim', s * .752, .84, -1.60, b=.01)
            m.box(.12, .045, .20, 'car_dark', s * .765, .765, -1.58, b=.01)
        # bed floor with ribs, bumper with step, tailgate handle, plate
        m.box(1.50, .012, 1.53, 'car_trim', 0, .742, -1.75, b=.002); [m.box(.055, .012, 1.50, 'car_trim', -.65 + i * .1625, .754, -1.75, b=.004) for i in range(9)]
        m.box(1.62, .14, .15, 'car_trim', 0, .435, -2.590, b=.022); m.box(.46, .02, .12, 'car_dark', 0, .575, -2.600, b=.004); m.box(.36, .13, .006, 'car_plate', 0, .445, -2.668, b=.003); m.box(.24, .075, .014, 'car_gloss', 0, 1.02, -2.592, b=.008); m.box(1.40, .030, .05, 'car_trim', 0, 1.135, -2.555, b=.010); m.box(.26, .018, .01, 'car_tail', 0, 1.735, -.905, b=.003)
        cockpit(m, .80, 1.10, .70); [seat(m, x, 0., y=.66) for x in (.37, -.37)]; m.cushion(1.30, .18, .48, 'car_seat', 0, .66, -.62, r=.05, crown=.02, n=2, wrinkle=0); m.cushion(1.30, .58, .13, 'car_seat', 0, .78, -.82, r=.05, crown=.015, n=2, wrinkle=0)
    S = dict(note='Generic mid-size pickup with four doors, nose towards +Z; good from about four metres.', wide=W, axles=(ZF, ZR), skirt=.50, wheel=(.392, .255), track=.798, arch=.452, arc=(-12, 194), lip=.060, spokes=(6, False),
      low=[(-2.42, .40, 0), (-2.56, .45), (-2.585, .56), (-2.580, .80), (-2.572, 1.06), (-2.555, 1.135, 0), (-1.8, 1.140), (-.95, 1.145, 0), (.2, 1.160), (.88, 1.165, 0), (.95, 1.175), (1.45, 1.165), (2.0, 1.125), (2.35, 1.070), (2.50, 1.010), (2.565, .90), (2.590, .74), (2.640, .62), (2.645, .48), (2.58, .39), (2.40, .345, 0), (0, .33)],
      front=[(0, .32), (.74, .325), (.86, .35), (.905, .42), (.925, .55), (.935, .72), (.932, .86), (.918, .905, 0), (.924, .93), (.912, 1.05), (.885, 1.120), (.84, 1.148), (.70, 1.165), (.45, 1.190), (0, 1.200)],
      top=[(0, 2.66), (.45, 2.645), (.70, 2.590), (.83, 2.48), (.895, 2.30), (.925, 2.00), (.935, 1.6), (.935, 0), (.935, -1.6), (.932, -2.3), (.915, -2.50), (.86, -2.575), (.70, -2.60), (0, -2.605)],
      cab=[(-.945, 1.02, 0), (-.945, 1.20), (-.915, 1.62), (-.880, 1.715), (-.78, 1.755), (-.3, 1.775), (.10, 1.768), (.24, 1.735), (.36, 1.66), (.66, 1.42), (.995, 1.165, 0), (.995, 1.02, 0)],
      cabfront=[(0, 1.0), (.868, 1.0, 0), (.866, 1.14), (.835, 1.28), (.765, 1.52), (.725, 1.655), (.675, 1.720), (.56, 1.755), (.30, 1.772), (0, 1.778)],
      cabtop=[(0, 1.03), (.45, 1.00), (.70, .91), (.80, .78), (.862, .45), (.870, -.3), (.866, -.80), (.845, -.905), (.78, -.940), (.5, -.948), (0, -.950)], cut=1.13,
      side=[crv([(.78, 1.205, 0), (.33, 1.575), (.26, 1.625), (.16, 1.650), (.02, 1.660), (-.08, 1.662, 0), (-.10, 1.205, 0)]), crv([(-.17, 1.205, 0), (-.15, 1.662, 0), (-.60, 1.655), (-.70, 1.630), (-.745, 1.57), (-.775, 1.40), (-.775, 1.24), (-.74, 1.205, 0)])], tint=[0, 1], frames=[[(-.175, 1.185), (-.075, 1.185), (-.075, 1.68), (-.175, 1.68)]],
      screen=[(0, 1.195), (.60, 1.190), (.735, 1.215), (.715, 1.33), (.64, 1.635), (.595, 1.685), (.40, 1.705), (0, 1.712)], screen_z=(.18, 1.2), rear=[(0, 1.24), (.58, 1.24), (.65, 1.27), (.635, 1.54), (.585, 1.60), (0, 1.612)], rear_z=(-1.2, -.80),
      cavity=[(-.88, .62), (.80, .62), (.80, 1.4), (-.88, 1.4)], floor=.63, inside=(-.87, .79), recess=recess, lampin=None,
      lampcuts=[(rpoly([(.63, .745), (.96, .745), (.96, .925), (.63, .925)], .02, 2), 'z', 2.22, 2.9), (rpoly([(.775, .74), (.96, .74), (.96, 1.09), (.775, 1.09)], .018, 2), 'z', -2.9, -2.44)], lampkinds=['head', 'tail'],
      gaps=[[(.74, 1.25), (.83, 1.10), (.86, .82), (.82, .52), (.72, .485), (-.08, .485), (-.125, .52), (-.135, 1.25)], [(-.125, .52), (-.13, .485), (-.72, .485), (-.80, .56), (-.84, .80), (-.84, 1.25)], [(-.965, 1.3), (-.965, .30)], [(.90, 1.3), (.95, 1.06), (1.45, 1.045), (2.42, 1.00)]],
      gaps2=[([(-.80, .985), (-.40, .980), (.40, .980), (.80, .985)], 'z', 2.30, 2.9), ([(-.765, 1.3), (-.765, .60), (.765, .60), (.765, 1.3)], 'z', -2.9, -2.50)],
      cabgaps=[[(.86, 1.1), (.37, 1.615), (.27, 1.685), (.12, 1.705), (-.11, 1.708), (-.135, 1.1)], [(-.115, 1.708), (-.64, 1.700), (-.76, 1.665), (-.825, 1.58), (-.84, 1.1)]],
      handles=[(.920, 1.025, .06), (.920, 1.025, -.66)], mirror=(.995, 1.285, .70), extra=extra)
    return build('car_pickup', S)
if __name__ == '__main__': run()
