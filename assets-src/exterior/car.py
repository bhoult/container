"""A generic, unbranded family SUV for the drive: made to be seen from ten metres or more."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
K = 'lib_rubber_black'; PB = 'lib_plastic_black'; BR = 'lib_steel_brushed'
P = matdef('car_paint', '566066', .24, .35); GL = matdef('car_glass', '101416', .04); matdef('car_lamp', 'e8ecee', .12, .4); matdef('car_tail', '8e1414', .15); matdef('car_dark', '141516', .8)
def lerp(t, pts):
    for (a, ya), (b, yb) in zip(pts, pts[1:]):
        if t <= b: k = (t - a) / (b - a); k = k * k * (3 - 2 * k) * .5 + k * .5; return ya + (yb - ya) * k
    return pts[-1][1]
LL = 2.27
def width(z): e = abs(z) / LL; return .925 * (1 - .07 * e ** 5 - .16 * max(0, (e - .90) / .10) ** 2.6) * (1 - .035 * max(0, (z - .6) / 1.6) ** 2 - .05 * max(0, (-z - 1.0) / 1.2) ** 2)
def sect(z):
    w = width(z); yb = lerp(z, [(-2.3, .42), (-1.9, .30), (-1.2, .25), (1.3, .25), (1.95, .28), (2.3, .36)]); belt = lerp(z, [(-2.3, .98), (-1.5, 1.04), (0, 1.0), (1.0, .96), (1.7, .88), (2.3, .72)]); hood = lerp(z, [(-2.3, 1.00), (-1.9, 1.07), (1.0, 1.08), (1.45, 1.04), (2.0, .95), (2.3, .78)])
    p = [(w * .80, yb), (w * .95, yb + .015), (w * .985, yb + .10), (w, yb + .24), (w * 1.0, (yb + belt) / 2 + .04), (w * .992, belt - .13), (w * .975, belt - .05), (w * .93, belt), (w * .80, hood - .03), (w * .55, hood), (0, hood + .015)]
    return p
def yroof(z): return lerp(z, [(-2.12, 1.05), (-1.80, 1.60), (-1.55, 1.655), (-.40, 1.695), (.15, 1.665), (.42, 1.58), (1.12, 1.04)])
def wg(y): return .865 - .205 * max(0, (y - .98) / .70) ** 1.25
@model
def car_suv():
    m = Model('car_suv', 'life', 'floor', ['vehicle', 'outdoor'], proxy=420, extra=dict(note='Generic car, nose towards +Z; meant to stand 10 m or more from the camera.'))
    zs = [-LL * .9999, -2.262, -2.25, -2.22, -2.16, -2.05, -1.9] + [-1.7 + i * .17 for i in range(21)] + [1.9, 2.03, 2.13, 2.2, 2.24, 2.258, LL * .9999]; n = len(sect(0)); prof = lambda z: [(x, y) for x, y in sect(z)] + [(-x, y) for x, y in reversed(sect(z)[:-1])]; V = [Vec((x, y, z)) for z in zs for x, y in prof(z)]; k = 2 * n - 1
    F = [(j * k + i, j * k + (i + 1) % k, (j + 1) * k + (i + 1) % k, (j + 1) * k + i) for j in range(len(zs) - 1) for i in range(k)] + [tuple(range(k - 1, -1, -1)), tuple(range((len(zs) - 1) * k, len(zs) * k))]
    body = solid(lambda q: q.mesh(V, F, 'x')); bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(body.data); bm.free()
    WZ, WY, RW = 1.36, .365, .365
    cuts = [solid(lambda q, s=s, z=z: q.cyl(.425, .55, 'x', s * .60 if s > 0 else -1.15, WY + .02, z, seg=28, axis='x', b=0)) for s in (-1, 1) for z in (WZ, -WZ)]; m.add_object(cut(body, *cuts), P, yup=True, ang=40)
    # greenhouse: sections across the car, glass picked by position
    gz = [-2.115, -2.06, -1.96, -1.86, -1.78, -1.62, -1.40, -1.33, -.95, -.50, -.43, 0, .22, .36, .44, .60, .80, .98, 1.08, 1.115]; fr = [0, .05, .30, .62, .90, .975]; cx = [.93, .60, .25, 0]
    def gs(z):
        yr = yroof(z); a = [(wg(.98 + f * (yr - .98 - .03)), .98 + f * (yr - .98 - .03)) for f in fr]; w = a[-1][0]; b = [(w * c, yr - .022 * (c / .93) ** 2 * (1 if yr > 1.3 else .4)) for c in cx]; h = a + b; return h + [(-x, y) for x, y in reversed(h[:-1])]
    k = len(gs(0)); V = [Vec((x * min(1, (width(z) - .05) / .865), y, z)) for z in gz for x, y in gs(z)]; FP = []; FG = []
    for j in range(len(gz) - 1):
        zc = (gz[j] + gz[j + 1]) / 2
        for i in range(k - 1):
            f = (j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i); q = min(i, k - 2 - i); side = 1 <= q <= 3; pillar = -1.40 < zc < -1.33 or -.50 < zc < -.43 or zc > .80 or zc < -1.78; ws = .44 < zc < 1.08 and q >= 6; rw = -2.06 < zc < -1.86 and q >= 6; (FG if (side and not pillar) or ws or rw else FP).append(f)
    m.mesh(V, FP, P, ang=50); m.mesh([v * 1 for v in V], FG, GL, ang=50)
    pt = lambda z, i, s: Vec((s * sect(z)[i][0], sect(z)[i][1], z))
    # shut lines, handles, sills, arches
    for s in (-1, 1):
        for z, lo in ((.93, 1), (-.46, 1), (-1.02, 4)): m.tube([pt(z, i, s) + Vec((s * .0005, 0, 0)) for i in range(lo, 8)], .0038, 'car_dark', seg=4, caps=False)
        m.tube([pt(z, 2, s) for z in [-.95 + i * .19 for i in range(11)]], .0035, 'car_dark', seg=4)
        for z in (.40 - .74, -.92): m.box(.018, .026, .17, P, s * (sect(z)[5][0] + .012), sect(z)[5][1] + .015, z, b=.006)
        m.tube([Vec((s * (wg(1.0) + .012), 1.003, z)) for z in (.86, .4, -.4, -1.2, -1.74)], .008, 'car_dark', seg=5)
        m.extrude([(.93, .235), (-.93, .235), (-.93, .33), (.93, .33)], .03, PB, 'x', at=(s * .905 - .015, 0, 0), b=.010)
        for z0 in (WZ, -WZ):
            arc = [(s * (width(z0 + .43 * cos(rad(a))) + .004), WY + .02 + .435 * sin(rad(a)), z0 + .435 * cos(rad(a))) for a in range(-14, 195, 11)]; m.tube(arc, 1, PB, prof=rpoly(rect(.055, .030), .008, 1), up=(s, 0, 0), ang=50)
            with m.at(T(s * .60, WY + .02, z0), R('Z', -90 * s)): m.lathe([(.385, .30), (.385, 0), (0, 0)], 'car_dark', 24, at=(-.04 * s, 0, 0))
            with m.at(T(s * .80, WY, z0), R('Z', -90 * s)):
                m.lathe([(.235, -.11), (.335, -.112), (.355, -.098), (RW, -.07), (RW, .07), (.355, .098), (.335, .112), (.245, .108), (.238, .10)], K, 40, ang=32); m.lathe([(.240, .104), (.230, .108), (.222, .085), (.215, -.05), (0, -.05)], BR, 36, ang=30); m.lathe([(.062, .03), (.060, .068), (.03, .074), (0, .074)], BR, 18)
                for i in range(5):
                    with m.at(R('Y', 72 * i + 10 * s)): m.extrude(rpoly([(-.030, .04), (.030, .04), (.046, .225), (.020, .225), (0, .12), (-.020, .225), (-.046, .225)], .006, 1), .030, BR, 'y', at=(0, .045, 0), b=.005)
                m.lathe([(.15, .012), (.15, .016), (0, .016)], 'car_dark', 20)
        # mirrors, rails, lamps
        m.box(.10, .035, .05, 'car_dark', s * .895, 1.035, .72, b=.008); m.cushion(.17, .135, .10, P, s * 1.0, 1.02, .725, r=.045, crown=.004, n=4, wrinkle=0); m.box(.140, .10, .004, GL, s * 1.0, 1.09, .672, b=.001)
        m.tube(spline([(s * .62, yroof(.10) - .02, .12), (s * .625, yroof(0) + .038, .0), (s * .63, yroof(-.8) + .038, -.8), (s * .62, yroof(-1.45) + .036, -1.45), (s * .61, yroof(-1.58) - .015, -1.60)], 4), .013, PB, seg=7)
        def face(z0, z1, i0, i1, mat, out=.006, inner=0.):
            Q = []; zz = [z0 + (z1 - z0) * i / 6 for i in range(7)]
            for z in zz: a, b = pt(z, i0, s), pt(z, i1, s); Q += [a, a.lerp(b, .5), b]
            c = Vec((0, .7, 0)); Q = [q + (q - Vec((0, q.y, 0))).normalized() * out for q in Q]; f = [(j * 3 + i, j * 3 + i + 1, (j + 1) * 3 + i + 1, (j + 1) * 3 + i) for j in range(6) for i in range(2)]; t = (Q[1] - Q[0]).cross(Q[3] - Q[0]); m.mesh(Q, f if t.dot(Q[0] - Vec((0, Q[0].y, 0))) > 0 else [x[::-1] for x in f], mat, ang=60)
        face(1.93, 2.262, 5, 7, 'car_dark', .004); face(1.99, 2.255, 5, 6, 'car_lamp', .010); face(-2.02, -2.266, 5, 7, 'car_tail', .012)
        m.box(.13, .045, .03, 'car_lamp', s * .60, .43, 2.262, b=.010)
    m.box(.98, .17, .06, 'car_dark', 0, .665, 2.246, b=.015); [m.box(.94, .012, .012, PB, 0, .60 + i * .043, 2.280, b=.003) for i in range(4)]; m.box(.90, .16, .06, PB, 0, .42, 2.255, b=.02); m.box(1.30, .10, .09, PB, 0, .335, 2.17, b=.03); m.box(.42, .11, .008, 'car_lamp', 0, .50, 2.268, b=.003)
    m.box(1.34, .17, .08, PB, 0, .45, -2.252, b=.03); m.box(.42, .11, .008, 'car_lamp', 0, .74, -2.272, b=.003); m.box(.92, .022, .010, 'car_dark', 0, .84, -2.270, b=.003); m.box(1.02, .025, .12, P, 0, 1.628, -1.80, b=.010)
    for x in (-.28, .30): m.beam((x - .25, 1.088, 1.10), (x + .26, 1.125, 1.015), .012, .010, 'car_dark', b=.002)
    m.box(1.4, .05, 3.9, 'car_dark', 0, .24, 0, b=.01); return m
if __name__ == '__main__': run()
