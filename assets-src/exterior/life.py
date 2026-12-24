"""Things that show somebody lives here: bike, boats, wood store, tools, trailer."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from plants import *
G = 'lib_steel_galvanized'; K = 'lib_rubber_black'; B = 'lib_steel_black'; PB = 'lib_plastic_black'; BR = 'lib_steel_brushed'; O = 'lib_oak_light'; PC = 'lib_paint_satin@c'
def ph_add(m, name, *fr, mat=None, res='1k'):
    for o in import_gltf(ph(name, res)):
        if o.type == 'MESH':
            for sl in o.material_slots:
                if sl.material and sl.material.name.startswith(('water', 'glass')): sl.material.name = 'ph_' + sl.material.name   # those prefixes mean water and glass to the packer
            with m.at(*fr): m.add_object(o, mat)
def wheel(m, r, tw, rim=.028, hub=.022, hw=.10, spokes=28, seg=44, tread=6):
    """Spoked wheel in the xy plane, centre at the origin."""
    m.tube([((r - tw) * cos(2 * pi * k / seg), (r - tw) * sin(2 * pi * k / seg), 0) for k in range(seg)], tw, K, seg=tread, closed=True, ang=50)
    ri = r - 2 * tw
    with m.at(R('X', 90)): m.lathe([(ri - rim, -.0085), (ri + .004, -.012), (ri + .004, .012), (ri - rim, .0085), (ri - rim, -.0085)], BR, seg, ang=35); m.lathe([(.010, -hw / 2), (hub, -hw / 2 + .006), (hub, -hw / 2 + .014), (.013, -hw / 2 + .024), (.013, hw / 2 - .024), (hub, hw / 2 - .014), (hub, hw / 2 - .006), (.010, hw / 2)], BR, 14)
    for i in range(spokes):
        s = 1 if i % 2 else -1; a = 2 * pi * i / spokes; b = a + (.42 if i % 4 < 2 else -.42); m.tube([(hub * cos(b), hub * sin(b), s * (hw / 2 - .012)), ((ri - rim) * cos(a), (ri - rim) * sin(a), 0)], .0011, BR, seg=3, caps=False)
@model
def bike():
    m = Model('bike', 'life', 'floor', ['sport', 'outdoor'], tints={'c': '#2f5a4e'}, proxy=700, extra=dict(note='Rides towards +X, on its kickstand, leaning 7 degrees to -Z.')); r = .345; F = PC
    with m.at(T(0, 0, 0), R('X', -7)):
        bb = Vec((-.02, .285, 0)); ra = Vec((-.45, r, 0)); fa = Vec((.60, r, 0)); st = Vec((-.185, .775, 0)); ht = Vec((.385, .835, 0)); hb = Vec((.425, .690, 0))
        for c in (ra, fa):
            with m.at(T(*c)): wheel(m, r, .0185)
        m.tube([bb, st], .0158, F, seg=12); m.tube([st + Vec((.012, -.035, 0)), ht + Vec((.004, -.022, 0))], .0155, F, seg=12); m.tube([bb, hb + Vec((-.002, .012, 0))], .0195, F, seg=12); m.tube([hb, ht], .0205, F, seg=14); m.cyl(.021, .070, B, bb.x, bb.y, -.035, seg=14, axis='z')
        for s in (-1, 1):
            m.tube(spline([bb + Vec((-.02, 0, s * .022)), (-.10, .295, s * .045), ra + Vec((0, 0, s * .066))], 4), [.0115] * 5 + [.010] * 3 + [.008], F, seg=8); m.tube([st + Vec((.004, -.06, s * .012)), ra + Vec((0, .012, s * .064))], .0075, F, seg=8)
            m.tube(spline([hb + Vec((.004, -.028, s * .040)), (.462, .56, s * .052), (.545, .43, s * .052), fa + Vec((0, 0, s * .052))], 4), [.0135] * 8 + [.012, .011, .010, .0095, .009], F, seg=8)
            m.box(.028, .034, .006, BR, ra.x, ra.y, s * .066, b=.002); m.cyl(.007, .012, BR, ra.x, ra.y, s * .070 - (.012 if s < 0 else 0), seg=8, axis='z'); m.cyl(.007, .012, BR, fa.x, fa.y, s * .056 - (.012 if s < 0 else 0), seg=8, axis='z')
        m.box(.040, .034, .105, F, hb.x + .003, hb.y - .022, 0, b=.010)
        m.tube([st, st + (st - bb).normalized() * .15], .0132, B, seg=12); m.lathe([(.0195, 0), (.0195, .022), (.0135, .024)], B, 12, at=(st.x + .002, st.y - .012, 0)); sp = st + (st - bb).normalized() * .165
        V = [(-.135, .070), (-.10, .076), (-.03, .058), (.03, .030), (.10, .019), (.135, .013)]; o = V + [(.142, 0)] + [(x, -z) for x, z in reversed(V)] + [(-.142, 0)]
        with m.at(T(sp.x, sp.y + .012, 0), R('Z', -2)): m.extrude(rpoly(o, .012, 2), .036, 'saddle_leather', 'y', b=.012, ang=60); [m.tube(fillet([(-.10, .004, s * .030), (-.05, -.024, s * .022), (.05, -.024, s * .022), (.11, .006, s * .010)], .02, 3), .0035, BR, seg=6) for s in (-1, 1)]
        tp = ht + (ht - hb).normalized() * .035; m.tube([ht, tp + (ht - hb).normalized() * .01], .0165, B, seg=12); hc = tp + Vec((.075, .018, 0)); m.tube([tp, hc], .0155, B, seg=10)
        m.tube(spline([hc + Vec((-.055, .020, -.31)), hc + Vec((-.030, .018, -.19)), hc + Vec((0, 0, -.05)), hc + Vec((0, 0, .05)), hc + Vec((-.030, .018, .19)), hc + Vec((-.055, .020, .31))], 5), .0112, B, seg=10)
        for s in (-1, 1): m.tube([hc + Vec((-.036, .0185, s * .205)), hc + Vec((-.056, .020, s * .322))], .0162, 'saddle_leather', seg=10); m.box(.028, .020, .026, B, hc.x - .022, hc.y + .012, s * .178, b=.005); m.tube(spline([hc + Vec((-.012, .004, s * .178)), hc + Vec((.018, -.012, s * .20)), hc + Vec((.010, -.018, s * .275))], 3), .0045, BR, seg=6); m.tube(spline([hc + Vec((.004, .010, s * .17)), hc + Vec((.10, .02, s * .08)), hc + Vec((.085, -.10, s * .01)), hb + Vec((.02, .03, s * .022)), hb + Vec((-.05, -.05, s * .02))], 4), .0026, PB, seg=5)
        with m.at(T(bb.x, bb.y, .048), R('X', 90)): m.lathe([(.060, -.0015), (.092, -.0015), (.095, 0), (.092, .0015), (.060, .0015)], B, 30, ang=30); m.cyl(.022, .012, B, 0, -.006, 0, seg=14); [m.beam((0, 0, 0), (.088 * cos(a), 0, .088 * sin(a)), .016, .004, B, b=.001) for a in (.3, 1.557, 2.81, 4.07, 5.33)]
        for s, a in ((1, -.5), (-1, pi - .5)):
            z = s * .068; e = bb + Vec((.170 * cos(a), .170 * sin(a), z)); m.beam(bb + Vec((0, 0, z)), e, .022, .012, B, b=.004, up=(0, 0, 1)); m.cyl(.005, .10, BR, e.x, e.y, z - (.10 if s < 0 else 0), seg=6, axis='z', b=0); m.box(.085, .018, .070, PB, e.x, e.y, z + s * .062, b=.005)
        with m.at(T(ra.x, ra.y, .042), R('X', 90)): m.lathe([(.020, -.012), (.050, -.012), (.050, -.009), (.040, -.004), (.040, 0), (.030, .004), (.030, .008), (.018, .012)], BR, 18, ang=25)
        c = []; rc, rs = .094, .049; dx = bb - ra; L = dx.length; al = math.asin((rc - rs) / L); ba = math.atan2(dx.y, dx.x)
        for k in range(13): t = ba + pi / 2 + al - (pi + 2 * al) * k / 12; c.append((bb.x + rc * cos(t), bb.y + rc * sin(t), .046))
        for k in range(9): t = ba - pi / 2 - al - (pi - 2 * al) * k / 8; c.append((ra.x + rs * cos(t), ra.y + rs * sin(t), .046))
        m.tube(c, 1, BR, prof=rect(.006, .0075), closed=True, up=(0, 0, 1), ang=30); m.box(.03, .075, .012, B, ra.x + .025, ra.y - .085, .050, b=.004)
        m.tube(fillet([(-.12, .285, -.03), (-.15, .25, -.06), (-.20, .024, -.155), (-.175, .024, -.19)], .02, 3), .0075, B, seg=7)
        for c, a0, a1 in ((ra, 20, 200), (fa, 40, 175)): m.tube([(c.x + (r + .018) * cos(rad(a)), c.y + (r + .018) * sin(rad(a)), 0) for a in range(a0, a1 + 1, 8)], 1, PC, prof=[(-.004, -.026), (.003, -.020), (.006, 0), (.003, .020), (-.004, .026), (0, .020), (.003, 0), (0, -.020)], up=(0, 0, 1), ang=50)
        m.tube(fillet([(st.x - .01, .60, 0), (st.x - .06, .60, 0)], .01), .008, B, seg=6); m.lathe([(.018, 0), (.020, .02), (.014, .024), (0, .025)], 'emit_tail', 12, at=(st.x - .075, .588, 0))
    a, b = m.bounds(); return m.shift(0, -a[1], 0)
matdef('emit_tail', 'b81818', emit=.6); matdef('saddle_leather', '6a4128', .55)
def hull(m, L, W, H, mat, nu, nv, sheer=.10, rocker=.05, pw=.62, thick=.006, full=2.2, flip=False):
    """Open boat shell along x, keel at y=0, rim at H; nu along, nv round."""
    def f(u, v):
        x = (u - .5) * L; e = abs(2 * u - 1); w = W / 2 * max(.0, 1 - e ** (1 / (1 - pw))) ** .62 + .004; top = H + sheer * e ** 3; bot = rocker * e ** 3 + (top - rocker) * .62 * max(0, (e - .90) / .10) ** 1.6; t = (v - .5) * pi; s = math.copysign(abs(sin(t)) ** (2 / full), sin(t)); c = abs(cos(t)) ** (2 / full); return (x, top - (top - bot) * c, -w * s)
    m.grid(f, nu, nv, mat, thick=thick, ang=60); return f
@model
def kayak():
    m = Model('kayak', 'life', 'floor', ['sport', 'outdoor', 'water'], tints={'c': '#c4572f'}, proxy=200, extra=dict(note='Lies along X, 3.1 m.')); L, W, H = 3.10, .66, .32
    def ring(u):
        x = (u - .5) * L; e = abs(2 * u - 1); w = W / 2 * max(0, 1 - e ** 2.6) ** .72 + .006; y0 = .055 * e ** 2.5 + .13 * max(0, (e - .9) / .1) ** 1.5; y1 = .235 + .10 * e ** 2.2; ym = y0 + (y1 - y0) * .62; return x, w, y0, y1, ym
    def f(u, v):
        x, w, y0, y1, ym = ring(u); t = 2 * pi * v; c, s = cos(t), sin(t); z = w * math.copysign(abs(c) ** .72, c); y = ym + ((y1 - ym) * abs(s) ** 1.15 if s > 0 else -(ym - y0) * abs(s) ** .62); return (x, y, z)
    body = solid(lambda q: q.grid(f, 34, 22, 'x')); bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free()
    el = lambda k: (lambda q: q.at(T(-.06, .29, 0), S(.46 * k, .235 * k, .215 * k)).__enter__().lathe([(0, -1)] + [(cos(rad(a)), sin(rad(a))) for a in range(-75, 76, 15)] + [(0, 1)], 'x', 28))
    m.add_object(cut(body, solid(el(1.0))), PC, yup=True, ang=40)
    with m.at(T(-.06, .29, 0), S(.455, .230, .211)): m.lathe([(cos(rad(a)), sin(rad(a))) for a in range(-10, -91, -10)] , PB, 28, ang=80)
    m.tube([(-.06 + .475 * cos(2 * pi * k / 32), .262 + .030 * (abs(cos(2 * pi * k / 32)) ** 2) * (1.4 if cos(2 * pi * k / 32) > 0 else .3), .228 * sin(2 * pi * k / 32)) for k in range(32)], .013, PB, seg=7, closed=True)
    m.box(.36, .05, .34, PB, -.12, .115, 0, b=.02); m.at(T(-.33, .24, 0), R('Z', 14)).__enter__(); m.box(.045, .26, .30, PB, 0, 0, 0, b=.018); m.stack.pop()
    for s in (-1, 1): m.tube(fillet([(s * 1.36, .275, 0), (s * 1.44, .35, 0), (s * 1.50, .315, 0)], .03, 3), .008, PB, seg=6)
    z = lambda u, k: f(u, .25 - k * .085)
    for u0, u1 in ((.74, .80), (.80, .86), (.22, .16)): [m.tube([Vec(z(u0, s)) + Vec((0, .006, 0)), Vec(f((u0 + u1) / 2, .25)) + Vec((0, .008, 0)), Vec(z(u1, -s)) + Vec((0, .006, 0))], .0035, PB, seg=5) for s in (-1, 1)]
    with m.at(T(.10, .335, .02), R('Y', 9), R('X', 0)):
        m.cyl(.0145, 1.50, B, -.75, 0, 0, seg=10, axis='x')
        for s in (-1, 1): m.extrude(rpoly([(s * .72, -.022), (s * .80, -.070), (s * 1.10, -.085), (s * 1.17, -.02), (s * 1.14, .06), (s * .84, .075), (s * .72, .022)], .03, 3), .010, PC, 'y', at=(0, -.005, 0), b=.004)
    a, b = m.bounds(); return m.shift(0, -a[1], 0)
@model
def canoe_rack():
    m = Model('canoe_rack', 'life', 'floor', ['sport', 'outdoor', 'water'], tints={'c': '#33564a'}, proxy=260, extra=dict(note='Canoe 4.4 m along X, upside down on a timber rack.')); L, W, H = 4.4, .86, .36; y = 1.02
    for sx in (-1, 1):
        x = sx * .95
        for sz in (-1, 1): m.beam((x, 0, sz * .52), (x, y - .02, sz * .34), .07, .045, O, b=.005, up=(1, 0, 0))
        m.box(.045, .09, 1.06, O, x + sx * .046, y - .045, 0, b=.005); m.box(.045, .08, .90, O, x + sx * .046, .22, 0, b=.005); m.box(.05, .015, .95, K, x + sx * .046, y + .004, 0, b=.004)
    for sz in (-1, 1): m.beam((-1.05, .30, sz * .500), (1.05, .30, sz * .500), .035, .08, O, b=.005, up=(0, 1, 0))
    with m.at(T(0, y + .012 + H, 0), R('X', 180)):
        f = hull(m, L, W, H, PC, 30, 14, sheer=.14, rocker=.03)
        for s in (0, 1): m.tube([Vec(f(i / 30, s)) + Vec((0, .004, 0)) for i in range(31)], 1, O, prof=rect(.022, .026, .004, 1), up=(0, 1, 0), ang=40)
        for u, hh in ((.30, 0), (.50, 0), (.70, 0)): a, b = Vec(f(u, 0)), Vec(f(u, 1)); m.beam(a + Vec((0, -.008, 0)), b + Vec((0, -.008, 0)), .055, .018, O, b=.004)
        for u in (.24, .78): a, b = Vec(f(u, .06)) * .94, Vec(f(u, .94)) * .94; a.x /= .94; m.box(.22, .014, abs(a.z - b.z), 'lib_jute', a.x, H - .06, 0, b=.004); [m.box(.024, .022, abs(a.z - b.z) - .03, O, a.x + k * .12, H - .06, 0, b=.004) for k in (-1, 1)]
    return m

def voronoi(w, h, nx, ny, r, jit=.30):
    """Cells of a jittered hex grid clipped to w x h: how split logs pack in a stack."""
    P = []
    for j in range(-1, ny + 1):
        for i in range(-1, nx + 1): P.append(Vec(((i + .5 + (j % 2) * .5 - .25 + r.uniform(-jit, jit)) * w / nx, (j + .5 + r.uniform(-jit, jit) * .8) * h / ny)))
    out = []
    for k, p in enumerate(P):
        poly = [Vec((0, 0)), Vec((w, 0)), Vec((w, h)), Vec((0, h))]
        for q in P:
            if q is p or (q - p).length > 3.2 * w / nx: continue
            mid = (p + q) / 2; n = q - p; new = []
            for i in range(len(poly)):
                a, b = poly[i - 1], poly[i]; da, db = (a - mid).dot(n), (b - mid).dot(n)
                if (da <= 0) != (db <= 0): new.append(a + (b - a) * (da / (da - db)))
                if db <= 0: new.append(b)
            poly = new
            if len(poly) < 3: break
        if len(poly) >= 3 and area2(poly) > (w / nx) * (h / ny) * .25: out.append([tuple(v) for v in poly])
    return out
def splitlog(m, poly, z0, z1, q, barky):
    """One split log: a cell of the stack run through its depth, some faces bark, ends with rings centred on a corner."""
    p = rpoly(inset(ccw(poly), .0035), .012, 1); n = len(p); V = [Vec((x, y, z)) for z in (z0, z1) for x, y in p]; c = Vec(q.choice(p)) if not barky else sum((Vec(v) for v in p), Vec((0, 0))) / n; RR = max((Vec(v) - c).length for v in p) * (1.06 if not barky else 1.02); a = q.random() * 6.28; ca, sa = cos(a), sin(a)
    uv = [(.5 + .49 * ((x - c.x) * ca - (y - c.y) * sa) / RR, .5 + .49 * ((x - c.x) * sa + (y - c.y) * ca) / RR) for x, y in p]; m.mesh(V[n:], [tuple(range(n))], 'log_end', uv=[uv]); m.mesh(V[:n], [tuple(range(n - 1, -1, -1))], 'log_end', uv=[uv[::-1]])
    far = [((Vec(p[i]) + Vec(p[(i + 1) % n])) / 2 - c).length for i in range(n)]; cut_ = 0 if barky else sorted(far)[int(n * .55)]; F1 = []; U1 = []; F2 = []; s = q.random()
    for i in range(n):
        f = (i, (i + 1) % n, n + (i + 1) % n, n + i)
        if far[i] >= cut_: F1.append(f); k = i * .04 + s; U1.append([(k, 0), (k + .04, 0), (k + .04, .3), (k, .3)])
        else: F2.append(f)
    m.mesh(V, F1, 'bark', uv=U1, ang=60)
    if F2: m.mesh(V, F2, O, grain='z', ang=40)
@model
def firewood_stack_200():
    m = Model('firewood_stack_200', 'life', 'floor', ['wood', 'outdoor'], proxy=160, tex=512); W, H, D = 2.0, 1.22, .40; q = m.r
    for sx in (-1, 1):
        for sz, hh in ((1, 1.62), (-1, 1.42)): m.box(.07, hh, .07, O, sx * (W / 2 + .035), 0, sz * .20, b=.005, base=True)
        m.box(.035, .09, .47, O, sx * (W / 2 + .035), .12, 0, b=.004); m.beam((sx * (W / 2 + .035), 1.62, .33), (sx * (W / 2 + .035), 1.40, -.36), .045, .07, O, b=.004)
    for sz in (-1, 1): m.box(W + .06, .06, .06, O, 0, .105, sz * .13, b=.005)
    for c in voronoi(W, H, 17, 11, q):
        z = q.gauss(0, .012); y = sum(p[1] for p in c) / len(c); splitlog(m, [(x - W / 2, yy + .137 + (.02 * sin(x * 5) if yy > H - .001 else 0)) for x, yy in c], -D / 2 + z + q.uniform(-.015, .015), D / 2 + z + q.uniform(-.015, .015), q, q.random() < .18)
    # sheet roof, standing seams, on two battens
    with m.at(T(0, 1.560, -.015), R('X', -17.7)):
        for z in (-.30, .30): m.box(W + .24, .035, .06, O, 0, .030, z, b=.004)
        m.box(W + .30, .0025, .84, B, 0, .050, 0, b=0); m.box(W + .30, .028, .0025, B, 0, .037, .42, b=0)
        for i in range(8): m.box(.010, .026, .84, B, -W / 2 - .13 + (W + .26) * i / 7, .062, 0, b=.002)
    return m
def wedge(m, L, r, a0, a1, q, seg=4):
    """Split piece of a round lying along +y in the current frame."""
    p = [(0, 0)] + [(r * cos(a0 + (a1 - a0) * i / seg), r * sin(a0 + (a1 - a0) * i / seg)) for i in range(seg + 1)]; n = len(p); V = [Vec((x, y, -z)) for y in (0, L) for x, z in p]; F = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]; uv = [(.5 + .49 * x / r, .5 + .49 * z / r) for x, z in p]; s = q.random()
    m.mesh(V, F[1:-1], 'bark', uv=[[(k * .05 + s, 0), (k * .05 + .05 + s, 0), (k * .05 + .05 + s, L), (k * .05 + s, L)] for k in range(n - 2)], ang=60); m.mesh(V, [F[0], F[-1]], O, grain='y', ang=20); m.mesh(V[n:], [tuple(range(n))], 'log_end', uv=[uv]); m.mesh(V[:n], [tuple(range(n - 1, -1, -1))], 'log_end', uv=[uv[::-1]])
@model
def chopping_block():
    m = Model('chopping_block', 'life', 'floor', ['wood', 'outdoor'], proxy=160, tex=512); q = m.r; log(m, (0, 0, 0), (0, .44, 0), .235, seg=18, bumps=.10)
    with m.at(T(.03, .425, .02), R('Y', 35), R('X', 0), R('Z', 148)): pass
    ax = Model('ax', ''); ph_add(ax, 'wooden_axe'); a, b = ax.bounds(); ax.shift(-(a[0] + b[0]) / 2, -a[1], -(a[2] + b[2]) / 2); AXE.append(([round(x, 3) for x in a], [round(x, 3) for x in b])); print('axe', a, b)
    with m.at(T(.035, .42, -.01), R('Y', 40), R('X', -128), T(0, -b[1] + a[1] + .03, 0)):
        for n, mat, V, F, N, U in ax.parts: m.mesh(V, F, mat, N=N, uv=U)
    for x, z, ry, rx, r, a1 in ((.36, .10, 20, 90, .10, 1.7), (.30, -.16, -40, 90, .09, 1.4), (-.33, .15, 70, 90, .11, 1.6), (-.30, -.22, 10, 72, .10, 1.5)):
        with m.at(T(x, .035 if rx == 90 else .02, z), R('Y', ry), R('X', rx), R('Y', q.uniform(0, 360) * 0 + 200)): wedge(m, .36, r, 0, a1, q)
    for _ in range(26): a, d = q.random() * 6.28, q.uniform(.27, .55); m.at(T(d * cos(a), .004, d * sin(a)), R('Y', q.random() * 360), R('X', q.uniform(-12, 12))).__enter__(); m.box(q.uniform(.02, .06), .005, q.uniform(.01, .025), O, b=.001); m.stack.pop()
    a, b = m.bounds(); return m.shift(0, -a[1], 0)
AXE = []
@model
def garden_tools():
    m = Model('garden_tools', 'life', 'wall', ['garden', 'outdoor'], proxy=120, extra=dict(note='Rail with four hanging tools; y=0 is floor level, the rail is at 1.52.')); y = 1.52; A = O
    m.box(1.0, .09, .022, O, 0, y, .011, b=.004); [m.screw(s * .44, y, .022, .006, .002, G) for s in (-1, 1)]
    for x in (-.36, -.12, .12, .36): m.tube(fillet([(x - .028, y + .012, .022), (x - .028, y + .004, .075), (x - .028, y + .024, .084)], .01, 2), .005, B, seg=6); m.tube(fillet([(x + .028, y + .012, .022), (x + .028, y + .004, .075), (x + .028, y + .024, .084)], .01, 2), .005, B, seg=6)
    z = .055
    def shaft(x, y0, y1, r=.0145): m.tube([(x, y0, z), (x, (y0 + y1) / 2, z), (x, y1, z)], [r * .95, r, r * 1.05], A, seg=10)
    def dgrip(x, yy): m.tube(fillet([(x, yy - .02, z), (x - .052, yy + .05, z), (x - .052, yy + .105, z)], .03, 3), .010, A, seg=7); m.tube(fillet([(x, yy - .02, z), (x + .052, yy + .05, z), (x + .052, yy + .105, z)], .03, 3), .010, A, seg=7); m.cyl(.014, .12, A, x - .06, yy + .105, z, seg=10, axis='x')
    x = -.36; shaft(x, .62, 1.48); dgrip(x, 1.48); m.tube([(x, .55, z), (x, .74, z)], [.020, .0165], B, seg=10)   # spade
    m.grid(lambda u, v: (x + (u - .5) * (.185 - .02 * (1 - v)), .28 + .30 * v - .035 * (1 - v) ** 4 * (1 - (2 * u - 1) ** 2), z + .012 * (1 - (2 * u - 1) ** 2) + .02 * v * v), 8, 6, BR, thick=.0025); m.box(.185, .010, .022, BR, x, .578, z + .018, b=.002)
    x = -.12; shaft(x, .66, 1.48); dgrip(x, 1.48); m.tube([(x, .58, z), (x, .76, z)], [.018, .0165], B, seg=10); m.beam((x - .085, .575, z), (x + .085, .575, z), .012, .014, B); [m.tube([(x + k * .053, .58, z), (x + k * .053, .44, z + .012), (x + k * .053, .29, z)], [.0055, .0055, .002], BR, seg=6) for k in (-1.5, -.5, .5, 1.5)]   # fork
    x = .12; shaft(x, .42, 1.66, .0135); m.tube([(x, .36, z), (x, .50, z)], .017, B, seg=10); m.beam((x - .19, .34, z), (x + .19, .34, z), .016, .010, B); [m.tube([(x + k * .0285, .34, z), (x + k * .0285, .335, z + .045), (x + k * .0285, .31, z + .062)], [.004, .004, .0015], B, seg=5) for k in range(-6, 7)]; [m.tube(fillet([(x, .44, z), (x + s * .10, .40, z), (x + s * .15, .345, z)], .04, 3), .005, B, seg=6) for s in (-1, 1)]   # rake
    x = .36; shaft(x, .52, 1.66, .0135); m.box(.33, .045, .050, O, x, .50, z, b=.006); q = m.r    # yard broom
    b = Batch(m, 'bristle')
    for i in range(330): px, pz = x + q.uniform(-.155, .155), z + q.uniform(-.018, .018); dx = (px - x) * .16; V, F, N, U = ribbon(m, [(px, .48, pz), (px + dx * .6 + q.gauss(0, .003), .42, pz + q.gauss(0, .004)), (px + dx + q.gauss(0, .005), .355, pz + q.gauss(0, .008))], .0045, 'x', 2, soft=0, side=Vec((1, 0, q.gauss(0, .5))).normalized(), flat_tip=.7); b.add(V, F, N, U)
    b.done(); return m
matdef('bristle', 'b8935a', .9, double=True)
@model
def wheelbarrow():
    m = Model('wheelbarrow', 'life', 'floor', ['garden', 'outdoor'], tints={'c': '#3e6656'}, proxy=160, extra=dict(note='Wheel towards +Z.')); r = .19
    bot, top = [(-.17, -.16), (.17, -.16), (.13, .22), (-.13, .22)], [(-.33, -.36), (.33, -.36), (.25, .46), (-.25, .46)]; pb, pt = rpoly(bot, .06, 4), rpoly(top, .12, 4); n = len(pb); y0, y1 = .30, .585
    rings = [(inset(ccw(bot), .0), .0)]; P = [[(x, y0, z) for x, z in pb], [((a[0] * .5 + b[0] * .5) * 1.03, (y0 + y1) / 2 - .01, (a[1] * .5 + b[1] * .5) * 1.03) for a, b in zip(pb, pt)], [(x, y1 + (.045 if z > .1 else 0) * (z - .1) / .36, z) for x, z in pt]]
    V = [Vec(p) for k in P for p in k]; s = 1 if area2(pb) > 0 else -1; F = [((k * n + (i + 1) % n), k * n + i, (k + 1) * n + i, (k + 1) * n + (i + 1) % n) for k in (0, 1) for i in range(n)] + [tuple(range(n))]; F = F if s > 0 else [f[::-1] for f in F]
    In = [v * 1 for v in V]; c = Vec((0, .55, 0)); In = [v + (Vec((-v.x, 0, -v.z)).normalized() * .003 + Vec((0, .003, 0))) for v in V]; m.mesh(V, F, PC, ang=60); m.mesh(In, [f[::-1] for f in F], PC, ang=60); m.tube([V[2 * n + i] for i in range(n)], .0085, PC, seg=7, closed=True)
    for sx in (-1, 1):
        m.tube(fillet([(sx * .055, .20, .66), (sx * .075, .245, .50), (sx * .20, .285, -.10), (sx * .265, .47, -.62), (sx * .27, .49, -.90)], .10, 4), .0155, B, seg=10); m.tube([(sx * .268, .482, -.78), (sx * .270, .492, -.915)], .020, K, seg=10)
        m.tube(fillet([(sx * .205, .30, -.14), (sx * .22, .015, -.24), (sx * .20, .012, -.33), (sx * .235, .36, -.32)], .05, 4), .012, B, seg=8); m.box(.035, .05, .012, G, sx * .058, r + .005, .64, b=.002)
    m.tube([(-.215, .12, -.215), (.215, .12, -.215)], .009, B, seg=6)
    with m.at(T(0, r, .64), R('Y', 90)):
        m.tube([((r - .038) * cos(2 * pi * k / 28), (r - .038) * sin(2 * pi * k / 28), 0) for k in range(28)], .038, K, seg=9, closed=True); m.at(R('X', 90)).__enter__(); m.lathe([(0, -.016), (.05, -.022), (.115, -.012), (.128, -.024), (.128, .024), (.115, .012), (.05, .022), (0, .016)], PC, 26, ang=35); m.cyl(.010, .15, G, 0, -.075, 0, seg=8); m.stack.pop()
    return m
@model
def mailbox():
    m = Model('mailbox', 'life', 'floor', ['entry', 'outdoor'], tints={'c': '#2c3537'}, proxy=90, extra=dict(note='Door towards +Z.')); M = PC; w, L, y = .165, .48, 1.02
    m.box(.095, 1.02, .095, O, 0, 0, -.03, b=.006, base=True); m.box(.13, .03, .44, O, 0, y + .002, 0, b=.004); m.beam((0, .74, -.03), (0, 1.0, .17), .06, .045, O, b=.004)
    o = [(-w / 2, 0), (w / 2, 0), (w / 2, .135)] + [(w / 2 * cos(rad(a)), .135 + w / 2 * sin(rad(a))) for a in range(15, 166, 15)] + [(-w / 2, .135)]; y += .017
    m.extrude(o, L, M, at=(0, y, -L / 2), b=.002, ang=40); g = [(x * 1.045, (yy - .11) * 1.035 + .11 + .001) for x, yy in o]; m.extrude(g, .022, M, at=(0, y, L / 2 - .010), b=.004, ang=40); m.extrude(g, .008, M, at=(0, y, -L / 2 - .003), b=.002, ang=40)
    m.tube(fillet([(-.018, y + .185, L / 2 + .012), (-.018, y + .185, L / 2 + .030), (.018, y + .185, L / 2 + .030), (.018, y + .185, L / 2 + .012)], .008, 3), .004, BR, seg=6); m.cyl(.010, .006, BR, w / 2, y + .10, .06, seg=10, axis='x'); m.box(.004, .15, .016, 'flag_red', w / 2 + .007, y + .165, .06, b=.001); m.box(.004, .050, .075, 'flag_red', w / 2 + .007, y + .225, .090, b=.001); return m
matdef('flag_red', 'a8322a', .5)
@model
def boots_out():
    m = Model('boots_out', 'life', 'floor', ['entry', 'outdoor'], proxy=120, tex=512, ratio=.12); ph_add(m, 'rubber_boots'); return m.ground()
@model
def snow_shovel():
    m = Model('snow_shovel', 'life', 'wall', ['winter', 'outdoor'], proxy=70, extra=dict(note='Leans against the wall at z=0.'))
    with m.at(T(0, .012, .30), R('X', -11.5)):
        m.grid(lambda u, v: ((u - .5) * .46, .37 * v, .075 - .085 * sin(pi * min(1, v * .62 + .12)) + .006 * abs(sin(pi * u * 6))), 24, 8, PC, thick=.004); m.box(.465, .022, .005, BR, 0, .006, .048, b=.001)
        m.tube([(0, .22, -.004), (0, .42, -.012), (0, 1.32, -.012)], .0145, O, seg=10); m.tube([(0, .20, -.002), (0, .44, -.012)], .021, PB, seg=10)
        m.tube(fillet([(0, 1.30, -.012), (-.058, 1.36, -.012), (-.058, 1.425, -.012), (.058, 1.425, -.012), (.058, 1.36, -.012), (0, 1.30, -.012)], .025, 3), .0115, PB, seg=8)
    m.meta['tints'] = {'c': '#a33a2c'}; a, b = m.bounds(); return m.shift(0, -a[1], -a[2])
@model
def sled():
    m = Model('sled', 'life', 'floor', ['winter', 'outdoor'], proxy=100, extra=dict(note='Runs towards +Z.')); L = 1.05
    for s in (-1, 1):
        x = s * .155; run = spline([(x, .012, -.52), (x, .010, 0), (x, .014, .32), (x, .075, .50), (x, .19, .545), (x, .245, .47)], 5); m.tube(run, 1, O, prof=rpoly(rect(.022, .026), .004, 1), up=(1, 0, 0), ang=40); m.tube([p + (Vec((0, -.0145, 0)) if p.y < .03 else Vec((0, -.006, .012))) for p in run[:17]], 1, BR, prof=rect(.004, .020), up=(1, 0, 0), ang=30) if False else m.box(.020, .004, .80, BR, x, .002, -.12, b=.001)
        for z in (-.38, -.05, .28): m.beam((x, .02, z), (s * .125, .205, z), .032, .024, O, b=.004, up=(1, 0, 0))
        m.tube([(s * .125, .222, -.52), (s * .125, .222, .20), (s * .130, .232, .42), (x, .245, .47)], 1, O, prof=rpoly(rect(.030, .024), .004, 1), up=(1, 0, 0), ang=40)
    for z in (-.38, -.05, .28): m.box(.29, .026, .030, O, 0, .200, z, b=.004)
    for i in range(5): m.box(.034, .012, .86, O, -.084 + i * .042, .240, -.08, b=.004, grain='z')
    m.cyl(.011, .33, O, -.165, .243, .465, seg=10, axis='x', b=.003); m.tube(spline([(-.11, .243, .468), (-.10, .10, .60), (-.02, .012, .72), (.09, .008, .66), (.06, .02, .56), (.11, .243, .468)], 6), .005, 'lib_jute', seg=6); a, b = m.bounds(); return m.shift(0, -a[1], 0)
@model
def trailer_small():
    m = Model('trailer_small', 'life', 'floor', ['vehicle', 'outdoor'], proxy=220, extra=dict(note='Coupling towards +Z.')); W, L, y = 1.25, 2.05, .52; P = B
    for s in (-1, 1): m.box(.05, .08, L, P, s * (W / 2 - .025), y, 0, b=.003); m.beam((s * (W / 2 - .06), y - .03, L / 2 - .25), (s * .03, y - .05, L / 2 + .88), .05, .07, P, b=.003, up=(0, 1, 0))
    for z in (-1, -.35, .35, 1): m.box(W - .02, .06, .05, P, 0, y - .01, z * (L / 2 - .025), b=.003)
    for i in range(8): m.box(.143, .022, L - .02, 'lib_oak_light', -W / 2 + .075 + i * .157, y + .050, 0, b=.003, grain='z')
    for s in (-1, 1):
        for z in (-1, 0, 1): m.box(.035, .36, .035, P, s * (W / 2 - .018), y + .04, z * (L / 2 - .018), b=.003, base=True)
        for k in (0, 1): m.box(.018, .13, L, 'lib_oak_light', s * (W / 2 - .042), y + .14 + k * .155, 0, b=.003)
        m.box(.035, .022, L, P, s * (W / 2 - .018), y + .405, 0, b=.003)
    for s in (-1, 1): [m.box(W - .10, .13, .018, 'lib_oak_light', 0, y + .14 + k * .155, s * (L / 2 - .030), b=.003) for k in (0, 1)]; m.box(W, .022, .035, P, 0, y + .405, s * (L / 2 - .018), b=.003)
    for s in (-1, 1):
        x = s * (W / 2 + .115)
        with m.at(T(x, .29, -.12), R('Z', -90 * s)):
            m.lathe([(.17, -.080), (.262, -.082), (.285, -.066), (.290, -.03), (.290, .03), (.285, .066), (.262, .082), (.17, .080)], K, 32, ang=35); m.lathe([(.172, .078), (.165, .045), (.11, .035), (.075, .058), (.035, .062), (.03, .075), (0, .076)], G, 28, ang=30); m.lathe([(0, -.04), (.17, -.05), (.172, -.078)], B, 24)
            for k in range(5): m.screw(.055 * cos(k * 1.2566), .060, .055 * sin(k * 1.2566), .009, .010, BR, 'y')
        o = [(-.12 + .37 * cos(rad(a)), .29 + .36 * sin(rad(a))) for a in range(172, 7, -12)]; m.extrude(o + [(z + (.004 if z < -.12 else -.004), y_ - .006) for z, y_ in reversed(o)], .20, P, 'x', at=(x - .10, 0, 0), ang=40)
        m.box(.012, .05, .09, 'emit_tail', s * (W / 2 - .10), y, -L / 2 - .004, b=.002) if False else m.box(.10, .055, .014, 'emit_tail', s * (W / 2 - .10), y, -L / 2 - .006, b=.003)
    m.cyl(.022, W + .12, B, -W / 2 - .06, .29, -.12, seg=10, axis='x'); [m.box(.06, .045, .62, B, s * .42, y - .10, -.12, b=.004) for s in (-1, 1)]; [m.box(.04, .12, .04, B, s * .42, .37, -.12, b=.002) for s in (-1, 1)]
    zt = L / 2 + .88; m.box(.055, .06, .34, B, 0, y - .05, zt - .02, b=.004); m.box(.075, .075, .16, G, 0, y - .035, zt + .16, b=.012); m.lathe([(0, 0), (.025, .002), (.034, .02), (.025, .04), (0, .044)], G, 14, at=(0, y - .085, zt + .20)); m.box(.018, .05, .09, B, 0, y + .02, zt + .13, b=.004)
    m.cyl(.024, .50, G, .075, .10, zt - .10, seg=12); m.cyl(.017, .20, G, .075, 0.03, zt - .10, seg=10); m.lathe([(0, 0), (.075, 0), (.075, .008), (.018, .035), (0, .035)], G, 18, at=(.075, 0, zt - .10)); m.tube(fillet([(.075, .60, zt - .10), (.075, .625, zt - .10), (.16, .625, zt - .10), (.16, .69, zt - .10)], .012, 3), .006, G, seg=6); m.box(.075, .05, .05, G, .045, y - .05, zt - .10, b=.004); return m
@model
def car_covered():
    m = Model('car_covered', 'life', 'floor', ['vehicle', 'outdoor'], proxy=300, extra=dict(note='A small car under a cloth cover, nose towards +Z.')); ph_add(m, 'covered_car'); return m.ground()
@model
def hose_wall():
    m = Model('hose_wall', 'life', 'wall', ['garden', 'outdoor'], proxy=120, tex=512, ratio=.6); ph_add(m, 'garden_hose_wall_mounted_01'); a, b = m.bounds(); return m.shift(-(a[0] + b[0]) / 2, -a[1], -a[2])
@model
def watering_can():
    m = Model('watering_can', 'life', 'floor', ['garden', 'outdoor'], proxy=80, tex=512, ratio=.45); ph_add(m, 'watering_can_metal_01'); return m.ground()
if __name__ == '__main__': run()
