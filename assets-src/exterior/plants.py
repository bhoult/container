"""Plants for pots and planters as real blades and leaves (no alpha cards): soft normals make them take light like foliage."""
from kit import *
GEN = os.path.join(CACHE, 'gen'); BARK = os.path.join(CACHE, 'texture', 'pine_bark')
matdef('grass_blade', 'ffffff', .75, tex=os.path.join(GEN, 'grass.png')); matdef('leaf_small', 'ffffff', .6, tex=os.path.join(GEN, 'leaf.png'), double=True); matdef('soil', '3a2b20', .95)
matdef('bark', 'ffffff', .95, tex=os.path.join(BARK, 'diffuse.jpg'), normal=os.path.join(BARK, 'nor_gl.jpg')); matdef('log_end', 'ffffff', .85, tex=os.path.join(GEN, 'endgrain.png')); matdef('bark_plain', '5a4636', .95)
matdef('stem', '6b5a3e', .8); matdef('stem_green', '66713f', .8); matdef('flower_violet', '8a63b8', .8)
def ribbon(m, pts, w, mat, col, soft=.8, side=None, flat_tip=0.):
    """A tapering blade along pts; col picks one of the four colour strips."""
    P = [Vec(p) for p in pts]; n = len(P); s = side or (P[-1] - P[0]).cross(Vec((0, 1, 0))); s = s.normalized() if s.length > 1e-5 else Vec((1, 0, 0)); V = []; N = []; U = []; u0 = col * .25 + .02; u1 = u0 + .21
    for i, p in enumerate(P):
        t = i / (n - 1); ww = w * (1 - t) ** .55 * (.75 + .5 * t if t < .5 else 1) / 2 if not flat_tip else w / 2 * (1 - (1 - flat_tip) * t); tg = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); nn = (s.cross(tg) * -1 + Vec((0, soft, 0))).normalized(); V += [p - s * ww, p + s * ww]; N.append(nn); U.append(t)
    F = []; NN = []; UV = []
    for i in range(n - 1):
        last = i == n - 2 and not flat_tip; f = (2 * i, 2 * i + 1, 2 * i + 2) if last else (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2); F.append(f); a, b = N[i], N[i + 1]
        NN.append([a, a, b] if last else [a, a, b, b]); UV.append([(u0, U[i]), (u1, U[i]), ((u0 + u1) / 2, U[i + 1])] if last else [(u0, U[i]), (u1, U[i]), (u1, U[i + 1]), (u0, U[i + 1])])
    return V, F, NN, UV
class Batch:
    """Many small pieces into one mesh call."""
    def __init__(b, m, mat): b.m = m; b.mat = mat; b.V = []; b.F = []; b.N = []; b.U = []
    def add(b, V, F, N, U): k = len(b.V); b.V += V; b.F += [tuple(k + i for i in f) for f in F]; b.N += N; b.U += U
    def done(b): b.m.mesh(b.V, b.F, b.mat, N=b.N, uv=b.U)
def grass(m, x, y, z, n=60, r=.06, h=.5, w=.007, lean=.5, seg=4, cols=(0, 1), mat='grass_blade', rx=None, droop=.35):
    b = Batch(m, mat); q = m.r
    for _ in range(n):
        a = q.random() * 2 * pi; d = Vec((cos(a), 0, sin(a))); ro = r * q.random() ** .6; o = Vec((x + d.x * ro * ((rx or r) / r), y - .005, z + d.z * ro)); hh = h * q.uniform(.55, 1.05); l = lean * q.uniform(.25, 1.1) * hh; P = []
        for i in range(seg + 1): t = i / seg; P.append(o + d * l * t ** 1.8 + Vec((0, hh * (t - droop * t ** 3.2 * (l / hh) * 1.6), 0)))
        V, F, N, U = ribbon(m, P, w * q.uniform(.7, 1.2), mat, q.choice(cols), side=Vec((-d.z, 0, d.x))); b.add(V, F, N, U)
        b.add(V, [f[::-1] for f in F], [r[::-1] for r in N], [r[::-1] for r in U])   # back side as its own faces: a two-sided material would flip the upward normals and go dark
    b.done()
def leafgeo(o, d, up, l, w, col, out):
    """Folded diamond leaf from o along d."""
    s = d.cross(up); s = s.normalized() if s.length > 1e-5 else Vec((1, 0, 0)); n = s.cross(d).normalized(); mid = o + d * l * .45; a, b, c, e = o, mid - s * w / 2 + n * w * .12, o + d * l - n * l * .12, mid + s * w / 2 + n * w * .12; u0 = col * .25 + .02; N = (n * .35 + out).normalized(); F = [(0, 2, 1), (0, 3, 2)]; U = [[(u0 + .105, 0), (u0 + .105, 1), (u0, .45)], [(u0 + .105, 0), (u0 + .21, .45), (u0 + .105, 1)]]
    if (c - a).cross(b - a).dot(out) < 0: F = [f[::-1] for f in F]; U = [u[::-1] for u in U]   # front faces look outwards
    return [a, b, c, e], F, [[N] * 3, [N] * 3], U
def shrub(m, x, y, z, rx, ry, rz, n=1200, l=.03, w=.018, cols=(0, 1), mat='leaf_small', noisy=.12, core=.86):
    """Leafy mass on an ellipsoid shell, with a dark core so it is not see-through."""
    b = Batch(m, mat); q = m.r; sd = q.random() * 50
    for _ in range(n):
        v = Vec((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(); k = 1 + noisy * noise.noise(v * 2.2 + Vec((sd, 0, 0))) * 2 - q.random() ** 2 * .16; o = Vec((x + v.x * rx * k, y + v.y * ry * k, z + v.z * rz * k)); d = (v + Vec((q.gauss(0, .6), q.gauss(.25, .5), q.gauss(0, .6)))).normalized()
        b.add(*leafgeo(o, d, Vec((q.gauss(0, .4), 1, q.gauss(0, .4))), l * q.uniform(.7, 1.3), w * q.uniform(.8, 1.2), q.choice(cols), v))
    b.done()
    if core: m.blob(1, 'leaf_core', x, y, z, sub=2, amp=.08, sq=(rx * core, ry * core, rz * core))
matdef('leaf_core', '2f3e1c', .95)
def sprigs(m, x, y, z, n=14, r=.05, h=.2, leaves=8, l=.022, w=.012, cols=(0, 1), spread=.6, stem='stem_green', flower=None):
    """Upright leafy stems (herbs, lavender)."""
    b = Batch(m, 'leaf_small'); fb = Batch(m, 'flower_violet'); q = m.r
    for _ in range(n):
        a = q.random() * 2 * pi; o = Vec((x + cos(a) * r * q.random(), y, z + sin(a) * r * q.random())); hh = h * q.uniform(.6, 1.1); e = o + Vec((cos(a) * spread * hh * q.random(), hh, sin(a) * spread * hh * q.random())); m.tube([o, (o + e) / 2 + Vec((0, hh * .05, 0)), e], .0007 + h * .0022, stem, seg=3, caps=False)
        for i in range(leaves):
            t = .2 + .8 * (i + q.random()) / leaves; an = i * 2.4 + a; d = Vec((cos(an), q.uniform(.2, .8), sin(an))).normalized(); c = q.choice(cols)
            if flower is not None and t > .72: d = Vec((cos(an) * .5, 1, sin(an) * .5)).normalized()
            fl = flower is not None and t > .72; g = leafgeo(o.lerp(e, t), d, Vec((0, 1, 0)), l * q.uniform(.7, 1.2) * (1.1 - .4 * t) * (.8 if fl else 1), w * (2 if fl else 1), c, (d + Vec((0, .6, 0))).normalized()); B_ = fb if fl else b; B_.add(*g); B_.add(g[0], [f[::-1] for f in g[1]], g[2], [u[::-1] for u in g[3]])
    b.done()
    if fb.V: fb.done()
def log(m, a, b, r, seg=12, ends=True, mat='bark', bumps=.05):
    """Round log from a to b with bark and sawn ends. The bark texture is 1 m wide per UV unit x 2 (0.5 scale)."""
    A, B = Vec(a), Vec(b); L = (B - A).length; q = m.r; ph = q.random() * 9; prof = [(cos(2 * pi * i / seg) * (1 + bumps * noise.noise(Vec((cos(2 * pi * i / seg) * 1.5, sin(2 * pi * i / seg) * 1.5, ph)))), sin(2 * pi * i / seg) * (1 + bumps * noise.noise(Vec((cos(2 * pi * i / seg) * 1.5, sin(2 * pi * i / seg) * 1.5, ph + 5))))) for i in range(seg)]
    with m.at(aim(A, B)):
        V = []; F = []; U = []; n = 3
        for j in range(n + 1): t = j / n; k = r * (1 + .02 * sin(ph + t * 3)); V += [(p[0] * k, L * t, p[1] * k) for p in prof]
        c = 2 * pi * r / seg; ou, ov = q.random(), q.random()
        for j in range(n):
            for i in range(seg): F.append((j * seg + (i + 1) % seg, j * seg + i, (j + 1) * seg + i, (j + 1) * seg + (i + 1) % seg)); U.append([((i + 1) * c * .9 + ou, L * j / n * .9 + ov), (i * c * .9 + ou, L * j / n * .9 + ov), (i * c * .9 + ou, L * (j + 1) / n * .9 + ov), ((i + 1) * c * .9 + ou, L * (j + 1) / n * .9 + ov)])
        m.mesh(V, F, mat, ang=70, uv=U)
        if ends:
            for y, s in ((0, -1), (L, 1)):
                an = q.random() * 6.28; ca, sa = cos(an), sin(an); u = [(.5 + .495 * (p[0] * ca - p[1] * sa), .5 + .495 * (p[0] * sa + p[1] * ca)) for p in prof]; ix = list(range(seg)); f = ix if s < 0 else ix[::-1]; m.mesh([(p[0] * r, y, p[1] * r) for p in prof], [tuple(f)], 'log_end', uv=[[u[i] for i in f]])
