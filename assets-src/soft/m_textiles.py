"""Rugs, curtains, blinds, cushions, throws. Curtains and blinds: origin on the wall plane at RAIL level, hanging down (y from 0 to about -2.33 in the app)."""
from cloth import *; from build import model
def tassels(edge, out, n, L, mat, seed=0, r=.0026, z=.004, seg=4):
    """Knotted fringe lying on the floor along an edge from p to q."""
    p, q = (A(e, float) for e in edge); rg = np.random.default_rng(seed); o = A(out, float); T = []
    for t in np.linspace(.004, .996, n):
        a = p + (q - p) * t; a[2] = z; d = o + rg.normal(0, .16, 3) * A([1, 1, 0]); d /= np.linalg.norm(d); l = L * rg.uniform(.85, 1.08); side = np.cross(d, [0, 0, 1]) * rg.normal(0, .006); T.append(sweep([a - d * .004 + A([0, 0, .002]), a + d * l * .18 + A([0, 0, .003]), a + d * l * .6 + side, a + d * l + side * 2 + A([0, 0, -.002])], [r * .9, r * 1.5, r * 1.15, r * .8], mat, seg=seg, caps=False))
    return T
def rug(w, l, mat, t=.011, seed=0, res=.05, wave=.006, lift=.0035, paint=None, fringe=0, fmat=None, corner=.004, pitch=.022, lines=()):
    """Woven rug lying on the floor: real thickness, rounded wavy edge, faint ripples. paint(x, y) -> material per triangle centre."""
    nx, ny = max(4, round(w / res)), max(4, round(l / res)); g = lambda n, m: np.concatenate([[-m / 2, -m / 2 + .004, -m / 2 + .012], np.linspace(-m / 2, m / 2, n + 1)[1:-1], [m / 2 - .012, m / 2 - .004, m / 2]]); snap = lambda G, m: np.unique(np.round(np.concatenate([[q for q in G if all(abs(m / 2 - abs(q) - o) > .012 for o in lines) or abs(q) > m / 2 - .013], [sg * (m / 2 - o) for o in lines for sg in (-1, 1)]]), 5)); X, Y = snap(g(nx, w), w), snap(g(ny, l), l); a, b = np.meshgrid(X, Y, indexing='ij'); s = len(Y); x, y = a.reshape(-1), b.reshape(-1)
    nz = lambda px, py, f, k: A([noise.noise(Vector((i * f + k, j * f - k, seed * 1.9))) for i, j in zip(px, py)])
    e = np.minimum(w / 2 - np.abs(x), l / 2 - np.abs(y)); prof = np.interp(e, [0, .004, .012], [.35, .82, 1.0]); z = t * prof + np.maximum(nz(x, y, 1.7, 3), 0) * lift * 2 + nz(x, y, 5, 7) * .0008
    dx, dy = nz(x * 0 + np.sign(x) * 5, y, 1.3, 11) * wave * 2, nz(x, y * 0 + np.sign(y) * 5, 1.3, 17) * wave * 2; fx, fy = (np.abs(x) / (w / 2)) ** 4, (np.abs(y) / (l / 2)) ** 4; V = np.stack([x + dx * fx, y + dy * fy, z], 1); F = quads(len(X) - 1, len(Y) - 1); F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); UV = np.stack([x, y], 1)[F]
    loop = loop_of(len(X) - 1, len(Y) - 1); n = len(V); B = V[loop] * A([1, 1, 0]); V = np.vstack([V, B]); m = len(loop); i = np.arange(m); j = (i + 1) % m; L = A(loop); S = np.vstack([np.stack([L[i], n + i, n + j], 1), np.stack([L[i], n + j, L[j]], 1)]); F = np.vstack([F, S]); UV = np.concatenate([UV, np.stack([V[S][:, :, 0] + V[S][:, :, 2], V[S][:, :, 1]], -1)]); N = corner_normals(V, F, 70)
    cz = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); 
    if cz[:len(F) - 2 * m, 2].sum() < 0: F = F[:, ::-1]; UV = UV[:, ::-1]; N = corner_normals(V, F, 70)
    if paint:
        c = UV.mean(1); k = A([paint(px, py) for px, py in c]); P = [Part(V, F[k == q], UV[k == q], N[k == q], str(q)) for q in sorted(set(k))]
    else: P = [Part(V, F, UV, N, mat)]
    if fringe:
        for sg in (-1, 1): P += tassels(((-w / 2, sg * (l / 2 - .002), 0), (w / 2, sg * (l / 2 - .002), 0)), (0, sg, 0), round(w / pitch), fringe, fmat or mat, seed + sg)
    return P
W_ = 'lib_rug_wool@a'
@model('rug_120x180')
def r120(n): save(n, rug(1.2, 1.8, W_, seed=1, res=.07, lines=(.045,), paint=lambda x, y: 'lib_rug_wool@b' if max(abs(x) - .6, abs(y) - .9) > -.045 else W_), 'rug', ['rug', 'wool'], tints=dict(a='#d8d1c3', b='#8d8574'), proxy=60)
@model('rug_160x230')
def r160(n):
    """Berber: cream wool with raised dark lines in open diamonds, fringe."""
    P = rug(1.6, 2.3, W_, t=.016, seed=2, res=.075, lift=.004, fringe=.075, pitch=.030); t = BVHTree.FromPolygons(P[0].V.tolist(), P[0].F.tolist()); w, l, q, k = .74, 1.09, .42, 1.35; S = []
    for sg in (-1, 1):
        for c in np.arange(-6, 7) * q + (0 if sg > 0 else 0):   # lines y = k (sg x + c)
            xs = np.linspace(-w, w, 200); ys = k * (sg * xs + c); ok = np.abs(ys) < l
            if ok.sum() < 8: continue
            xs, ys = xs[ok], ys[ok]; m = max(3, int(len(xs) / 9)); xs, ys = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(xs)), xs), np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(ys)), ys)
            pts = [(x + .004 * noise.noise(Vector((x * 6, y * 6, c))), y, t.ray_cast(Vector((x, y, .2)), Vector((0, 0, -1)))[0].z) for x, y in zip(xs, ys)]; S.append(sweep(pts, .0075, 'lib_rug_wool@b', seg=6, flat=.36, up=(1, 0, 0), caps=False))
    save(n, P + S, 'rug', ['rug', 'wool', 'berber'], tints=dict(a='#ece6d9', b='#4a443d'), proxy=80)
@model('rug_200x300')
def r200(n):
    """Large flat rug with a double border line."""
    def f(x, y): e = min(1.0 - abs(x), 1.5 - abs(y)); return 'lib_rug_wool@b' if .11 < e < .15 or .175 < e < .188 else W_
    save(n, rug(2.0, 3.0, W_, t=.013, seed=3, res=.08, paint=f, lines=(.11, .15, .175, .188)), 'rug', ['rug', 'wool'], tints=dict(a='#b9b2a3', b='#6f6759'), proxy=300)
@model('rug_kilim_160x230')
def rk(n): save(n, rug(1.6, 2.3, 'lib_rug_kilim', t=.006, seed=4, wave=.009, lift=.004, fringe=.07, fmat='lib_rug_wool@a', pitch=.024), 'rug', ['rug', 'kilim'], tints=dict(a='#e4dac6'), proxy=80)
@model('rug_persian_160x230')
def rp(n):
    """Persian field inside a dark border with pale guard stripes, short fringe."""
    def f(x, y): e = min(.8 - abs(x), 1.15 - abs(y)); return 'lib_rug_wool@b' if e < .035 or .05 < e < .155 else 'lib_rug_wool@a' if .035 < e < .05 or .155 < e < .17 else 'lib_rug_persian'
    save(n, rug(1.6, 2.3, 'lib_rug_persian', t=.009, seed=5, wave=.007, res=.075, paint=f, lines=(.035, .05, .155, .17), fringe=.05, fmat='lib_rug_wool@a', pitch=.020), 'rug', ['rug', 'persian'], tints=dict(a='#d9cdb4', b='#3a2a2e'), proxy=80)
@model('rug_runner_70x240')
def rr(n): save(n, rug(.70, 2.40, W_, t=.009, seed=6, res=.05, lines=(.15, .25, .33, .37), paint=lambda x, y: 'lib_rug_wool@b' if (abs(abs(y) - 1.0) < .05 or abs(abs(y) - .85) < .02) else W_, fringe=.05, pitch=.022), 'rug', ['rug', 'runner'], tints=dict(a='#cfc6b4', b='#7a4a35'), proxy=60)
@model('rug_round_160')
def ro(n):
    """Braided jute: rings of rope sewn side by side."""
    P = []; k = 22; w = .8 / k; rg = np.random.default_rng(4)
    for i in range(k):
        r0, r1 = i * w, (i + 1) * w; ns = max(12, round(24 + 60 * i / k)); th = np.linspace(0, 2 * math.pi, ns + 1); wob = .004 * np.sin(3 * th + 1) * (i / k) ** 2 + .003 * np.sin(5 * th) * (i / k) ** 3; pr = [(r0, .006), (r0 + w * .22, .0125), (r0 + w * .5, .0145), (r0 + w * .78, .0125), (r1, .006)] + ([(r1 + .001, 0)] if i == k - 1 else []); V = np.stack([np.stack([(r + wob) * np.cos(th), (r + wob) * np.sin(th), z + .0015 * np.sin(2 * th + 2) + 0 * th], 1) for r, z in pr], 1).reshape(-1, 3); m = len(pr); F = quads(ns, m - 1); F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); F = F[:, ::-1]; UV = np.stack(np.meshgrid(th * (r0 + r1) / 2, np.linspace(0, w * 1.2, m), indexing='ij'), -1).reshape(-1, 2) + rg.random(2)
        if i == 0: ok = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-10; F = F[ok]
        if np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])[:, 2].sum() < 0: F = F[:, ::-1]
        P.append(Part(V, F, UV[F], corner_normals(V, F, 80), 'lib_jute'))
    save(n, P, 'rug', ['rug', 'round', 'jute'], proxy=80)
@model('rug_sheepskin')
def rs(n):
    """Sheepskin: hide outline with thousands of small locks standing out of a lumpy base."""
    rg = np.random.default_rng(7); m = 'lib_rug_wool@a'
    def R(a): return (.36 + .035 * np.cos(2 * a) + .055 * np.cos(4 * a + .0) + .02 * np.sin(3 * a) + .02 * np.cos(7 * a + 1)) 
    def f(s, t): a = s * 2 * math.pi; r = R(a) * t; return r * np.cos(a) * .92, r * np.sin(a) * 1.42, .004 + .030 * np.clip((1 - t) * 6, 0, 1) ** .6
    b = surf(f, 60, 16, m, closed=True, uv=lambda s, t: (R(s * 6.2832) * t * np.cos(s * 6.2832), R(s * 6.2832) * t * np.sin(s * 6.2832) * 1.4)); b.V += A([[0, 0, max(q[2] * 1.2, 0) * .45 * noise.noise(Vector((q[0] * 16, q[1] * 16, 0)))] for q in b.V]); 
    if np.cross(b.V[b.F[:, 1]] - b.V[b.F[:, 0]], b.V[b.F[:, 2]] - b.V[b.F[:, 0]])[:, 2].sum() < 0: b.F = b.F[:, ::-1]; b.UV = b.UV[:, ::-1]
    b.N = corner_normals(b.V, b.F, 180); V, F, N, U = [], [], [], []; k = 0
    for i in range(1500):
        a = rg.uniform(0, 2 * math.pi); t = math.sqrt(rg.uniform(.02, 1.0)); r = R(a) * t; p = A([r * math.cos(a) * .92, r * math.sin(a) * 1.42, .004 + .026 * min(1, (1 - t) * 6) ** .6]); o = A([math.cos(a), math.sin(a) * 1.2, 0]); o /= np.linalg.norm(o); d = o * (.25 + .8 * t ** 3) + rg.normal(0, .35, 3) * A([1, 1, .2]) + A([0, 0, .75 - .6 * t ** 4]); d /= np.linalg.norm(d); L = rg.uniform(.020, .038); s = np.cross(d, [0, 0, 1.]); s /= np.linalg.norm(s) + 1e-9; w = rg.uniform(.008, .013); u = np.cross(s, d); tip = p + d * L + A([0, 0, -.010 * t]); tip[2] = max(tip[2], .003); mid_ = p + d * L * .55 + u * .004
        Q = [p - s * w, p + s * w, p + u * w * .8, mid_ - s * w * .75, mid_ + s * w * .75, tip]; V += Q; g = [(0, 1, 4), (0, 4, 3), (3, 4, 5), (1, 0, 2)][:3]; g2 = [(1, 0, 3), (1, 3, 4), (4, 3, 5)]; F += [[k + j for j in tri] for tri in g]; nn = u * .5 + A([0, 0, .8]); nn /= np.linalg.norm(nn); N += [[nn + s * (.35 if j in (1, 4) else -.35 if j in (0, 3) else 0) for j in tri] for tri in g]; U += [[Q[j][:2] for j in tri] for tri in g]; k += 6
    F, N, V = A(F), A(N), A(V); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); fl = np.einsum('ij,ij->i', c, N.mean(1)) < 0; F[fl] = F[fl][:, ::-1]; N[fl] = N[fl][:, ::-1]; U = A(U); U[fl] = U[fl][:, ::-1]
    save(n, [q.at(sc=(.76, .94, 1)) for q in (b, Part(V, F, U, N / np.linalg.norm(N, axis=2, keepdims=True), m))], 'rug', ['rug', 'sheepskin'], tints=dict(a='#f0ebe0'), proxy=80)

def rail(L, mat='lib_steel_black', r=.010, y=-.080, br=None):
    """Curtain rod with end caps and wall brackets, axis at height 0."""
    P = [rod((-L / 2, y, 0), (L / 2, y, 0), r, mat, seg=14)] + [lathe([(.0001, 0), (r * 1.55, .002), (r * 1.7, .014), (r * 1.3, .028), (.0001, .031)], mat, seg=16).xf(Matrix.Translation((s * L / 2, y, 0)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Y')) for s in (-1, 1)]
    for x in (br or (-L / 2 + .08, L / 2 - .08)): P += [rod((x, -.004, -.004), (x, y - .002, -.004), .0055, mat, seg=8), rbox(.022, .005, .07, x=x, y=-.0028, z=-.045, mat=mat, bevel=.002), rod((x - .008, y, 0), (x + .008, y, 0), r * 1.45, mat, seg=14)]
    return P
def rings(x0, x1, n, mat='lib_steel_black', r=.018, y=-.080):
    return [sweep(A([(x, y + r * math.sin(a), -.006 + r * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)]), .0016, mat, seg=5, closed=True) for x in np.linspace(x0, x1, n)]
DROP = 2.335
def pair(n, W, sheer=False, single=False):
    mat = 'lib_curtain_sheer@a' if sheer else 'lib_linen@a'; w = {1.6: .34, 2.4: .42, 3.2: .50}.get(W, .56); flat = w * 2.5; L = .62 if single else W + 2 * w * .62 + .10; k = 'lib_steel_black'; P = rail(L, k, br=(-L / 2 + .06, 0, L / 2 - .06) if L > 2.4 else None); t = 3800 if W < 3 else 4600
    for i, s in enumerate((0,) if single else (-1, 1)):
        x = s * (W / 2 + w * .12); c = curtain(w, DROP - .024, -.024, seed=(3 if sheer else 0) + i + int(W * 10) * 0, mat=mat, flat=flat, amp=.032 if sheer else .036, tris=t, thick=.0012 if sheer else .0024); P += [c.at(x=x, y=-.080)] + rings(x - w * .45, x + w * .45, max(5, round(w / .068) + 1), k)
    lo = min(p.lo[2] for p in P)
    save(n, P, 'curtain', ['curtain', 'sheer' if sheer else 'linen'] + (['single'] if single else ['pair']), anchor='wall', tints=dict(a='#f4f2ec' if sheer else '#cfc6b6'), proxy=260, origin='rail level: put the item at the height of the rail (2.35 m); it hangs down to y = %.2f' % lo, opening=None if single else W)
@model('curtain_pair_160', 'curtain_pair_240', 'curtain_pair_320', 'curtain_single_60', 'curtain_sheer_160', 'curtain_sheer_240')
def curtains(n): k = n.split('_'); pair(n, int(k[2]) / 100, sheer=k[1] == 'sheer', single=k[1] == 'single')
@model('blind_roller_90', 'blind_roller_120')
def roller(n):
    """Roller blind let down 0.60 m, with cassette ends, hem bar and bead chain."""
    W = int(n[-3:].strip('_')) / 100; f = 'lib_linen@a'; al = 'lib_steel_black'; h = .60; r = .021; P = [rod((-W / 2 + .012, -.045, 0), (W / 2 - .012, -.045, 0), r, f, seg=24)] + [rbox(.006, .07, .075, x=s * (W / 2 - .004), y=-.036, z=-.036, mat=al, bevel=.003) for s in (-1, 1)] + [rbox(.02, .004, .075, x=s * (W / 2 - .012), y=-.003, z=-.036, mat=al, bevel=.001) for s in (-1, 1)]
    y = -.045 + r - .001; b = surf(lambda s, t: ((s - .5) * (W - .034), y + .0016 * np.sin(s * 7) * (1 - t) - .0012 * np.cos((s - .5) * 6) * (1 - t), -h * (1 - t)), 14, 8, f)
    if b.N.reshape(-1, 3).mean(0)[1] > 0: b.F = b.F[:, ::-1]; b.UV = b.UV[:, ::-1]; b.N = -b.N[:, ::-1]
    P += [shell(b, .0012), rbox(W - .03, .010, .026, y=y, z=-h - .022, mat=al, bevel=.004)] + [sweep(fillet([(W / 2 - .012, -.062, .0), (W / 2 - .012, -.062, -.82), (W / 2 - .012, -.030, -.82), (W / 2 - .012, -.030, 0)], .015), .0016, al, seg=5)]
    save(n, P, 'curtain', ['blind', 'roller'], anchor='wall', tints=dict(a='#e8e3d8'), proxy=80, origin='tube level: put the item at the top of the window; it hangs down 0.62 m')
@model('blind_wood_90')
def venetian(n):
    """Timber venetian blind let down 1.20 m, slats a little open."""
    W = .90; o = 'lib_oak_light'; c = 'lib_cotton@a'; P = [rbox(W, .055, .045, y=-.034, z=-.022, mat=o, bevel=.003)]; z = -.055; i = 0
    while z > -1.16: P.append(rbox(W - .012, .050, .003, z=-.0015, mat=o, bevel=.001, seg=1).xf(Matrix.Translation((.002 * math.sin(i * 2.3), -.034, z)) @ Matrix.Rotation(math.radians(24 + 1.5 * math.sin(i * 1.7)), 4, 'X'))); z -= .042; i += 1
    P.append(rbox(W - .012, .050, .018, y=-.034, z=z - .004, mat=o, bevel=.003)); P += [rbox(.018, .0008, abs(z), x=s * .30, y=-.034 + q * .026, z=z, mat=c, bevel=0) for s in (-1, 1) for q in (-1, 1)] + [rod((.36, -.064, -.02), (.362, -.066, -.62), .0014, c, seg=5), lathe([(.0001, 0), (.006, .004), (.0045, .035), (.0001, .038)], o, seg=10, x=.362, y=-.066, z=-.655)]
    save(n, P, 'curtain', ['blind', 'wood', 'venetian'], anchor='wall', tints=dict(a='#e6dfd0'), proxy=200, origin='head-rail level: put the item at the top of the window; it hangs down 1.2 m')

def upright(n, mat, tint, vol=.0125, lean=16, extra=None, tags=(), **k):
    P = prop(fill(.45, .45, vol, mat=mat, tris=2200, res=.0115, **k), 0, 0, 0, lean=lean, squash=1.35, chop=.012, sink=.010); save(n, P, 'textile', ['cushion', *tags], tints=tint, centre=True, proxy=120, note='stands on its edge, leaning back 16 degrees')
@model('cushion_a')
def cu_a(n): upright(n, 'lib_velvet@a', dict(a='#7d8a74'), seed=1, tags=['velvet'])
@model('cushion_b')
def cu_b(n): upright(n, 'lib_linen@a', dict(a='#d8c9ae', b='#6d5a48'), seed=2, piping=(.0036, 84, 'lib_linen@b'), tags=['linen', 'piped'])
@model('cushion_c')
def cu_c(n): upright(n, 'lib_knit@a', dict(a='#e9e2d5'), vol=.0135, seed=3, tags=['knit'])
@model('pillow_floor')
def pf(n):
    """Tufted floor cushion 0.70 x 0.70."""
    S = boxcushion(.70, .70, .13, seed=61, mat='lib_linen@a', tris=3000, res=.022, piping=(.0045, 80), crown=.030, bulge=1.06, corner=.06, smooth=2); S = [p.at(z=-min(q.lo[2] for q in S)) for p in S]; q = S[0]; B = [(x, y) for x in (-.15, .15) for y in (-.15, .15)]
    for x, y in B: q.V[:, 2] -= np.where(q.V[:, 2] > .07, .034 * np.exp(-np.hypot(q.V[:, 0] - x, q.V[:, 1] - y) / .055), 0)
    q.N = corner_normals(q.V, q.F, 80); t = BVHTree.FromPolygons(q.V.tolist(), q.F.tolist()); S = list(S) + [lathe([(.012, -.004), (.013, .001), (.009, .005), (.0001, .007)], 'lib_linen@a', seg=12, x=x, y=y, z=t.ray_cast(Vector((x, y, .4)), Vector((0, 0, -1)))[0].z) for x, y in B]; save(n, S, 'textile', ['floor cushion'], tints=dict(a='#a65f45'), top=.16, proxy=150)
@model('throw_folded')
def tf(n):
    """Blanket folded in a neat stack, the folds to the front."""
    m = 'lib_knit@a'; t = .0105; L = 5; w, d = .46, .30; Q = []
    for i in range(L):
        z = t * .6 + i * t * 1.18; a, b = (-d / 2, d / 2) if i % 2 == 0 else (d / 2, -d / 2); Q += [(q, z + .0012 * math.sin(q * 30 + i)) for q in np.linspace(a, b, 9)]
        if i < L - 1: s = 1 if i % 2 == 0 else -1; Q += [(b + s * t * .62 * math.sin(h) * (1 + .3 * math.sin(i * 2)), z + t * .59 * (1 - math.cos(h))) for h in np.linspace(.5, math.pi - .5, 4)]
    Q = A(Q); nx = 14; X = np.linspace(-w / 2, w / 2, nx + 1); V = []; ln = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))])
    for x in X:
        for j, (y, z) in enumerate(Q): V.append((x + .003 * math.sin(j * .35 + 1), y + .004 * noise.noise(Vector((x * 5, j * .08, 0))), z * (1 + .10 * noise.noise(Vector((x * 4, y * 5, z * 9)))) + .004 * (x / w * 2) ** 2 * (z / .06) * -1))
    V = A(V); s = len(Q); F = quads(nx, s - 1); F = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); UV = np.stack(np.meshgrid(X, ln, indexing='ij'), -1).reshape(-1, 2)[F]; p = Part(V, F, UV, corner_normals(V, F, 100), m); g = p.copy(); half = t / 2
    g.V = p.V.copy(); nrm = np.zeros_like(V); np.add.at(nrm, F.reshape(-1), p.N.reshape(-1, 3)); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); p.V = V + nrm * half * .92; q = shell(p, t * .92); q.V[:, 2] -= q.V[:, 2].min(); z = q.V[:, 2].max()
    save(n, [q], 'textile', ['throw', 'folded'], anchor='counter', tints=dict(a='#b98d63'), top=round(float(z), 3), proxy=80)
@model('throw_draped')
def td(n):
    """Throw hanging over a sofa arm (as sofa_200: 0.125 wide, top at 0.62, seat beside it at 0.45 on the -X side). Origin on the floor under the middle of the arm."""
    arm = pad(.13, .86, .62, r=.034, n=(2, 8, 6), seg=3); seat = rbox(1, .7, .45, x=-.565, bevel=.03, seg=3); ln, f = along([(-.50, .475), (-.10, .475), (-.085, .645), (.085, .645), (.095, .26)]); lay = lambda u, v: (f(u)[0], v - .05 + .08 * u, f(u)[1])
    th = throw(ln, .50, [arm, seat, rbox(4, 3, .1, z=-.1)], lay, seed=8, mat='lib_knit@a', fringe=.06, tris=2300, res=.018, shrink=0, big=.010, small=0, bend=.7, smooth=3, t=.008); save(n, th, 'textile', ['throw', 'draped'], tints=dict(a='#c98d6a'), proxy=120, note='origin on the floor under the middle of a sofa arm 0.125 m wide and 0.62 m high; the seat is on the -X side')
