"""Cloth recipes, settled on bed_queen and sofa_200. All return Parts and cache the result under a key naming their parameters."""
from soft import *
drop_ob = drop
def jit(x, y, z, a, f, seed=0): return A(noise.turbulence_vector(Vector((x * f + seed * 3.7, y * f - seed * 1.3, z * f + seed)), 2, False)) * a
def crumple(V, seed=0, big=.012, small=.005, k=(.3, .3, 1)): return V + A([jit(*p, big, 3, seed) + jit(*p, small, 9, seed + 4) for p in V]) * A(k)
def key(*a, **k): return hashlib.md5(repr((a, sorted(k.items()))).encode()).hexdigest()[:12]
def split_uv(p, u0, mat2):
    """Faces whose UV lies beyond u0 are the reverse side of a bag: give them another material."""
    s = p.UV[:, :, 0].mean(1) > u0; q = Part(p.V, p.F[s], p.UV[s], p.N[s], mat2); p = Part(p.V, p.F[~s], p.UV[~s], p.N[~s], p.mat); return [p, q]
def loop_of(nx, ny):
    """Vertex indices round the seam of a sheet or bag, in order."""
    s = ny + 1; return [i * s for i in range(nx)] + [nx * s + j for j in range(ny)] + [i * s + ny for i in range(nx, 0, -1)] + [j for j in range(ny, 0, -1)]
def smooth_loop(P, k=2):
    for _ in range(k): P = (np.roll(P, 1, 0) + 2 * P + np.roll(P, -1, 0)) / 4
    return P
def shell(p, t, under=None, both=False):
    """Give a settled sheet thickness: a second layer t behind it and a rolled rim. Returns one part."""
    V, F = p.V, p.F; n = np.zeros_like(V); np.add.at(n, F.reshape(-1), p.N.reshape(-1, 3)); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); k = len(V)
    B = V - n * t; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); ue = np.concatenate([p.UV[:, [0, 1]], p.UV[:, [1, 2]], p.UV[:, [2, 0]]]); ky = np.sort(e, 1); _, ix, c = np.unique(ky, axis=0, return_index=True, return_counts=True); bd = ix[c == 1]; a, b = e[bd, 0], e[bd, 1]
    # rim: a middle line pushed outwards rounds the edge
    out = np.zeros_like(V); d = V[b] - V[a]; o = np.cross(d, n[a]); o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9); np.add.at(out, a, o); np.add.at(out, b, o); out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9); M = V - n * t / 2 + out * t * .6
    W = np.vstack([V, B, M]); G = np.vstack([F, F[:, ::-1] + k, np.stack([b, a, a + 2 * k], 1), np.stack([b, a + 2 * k, b + 2 * k], 1), np.stack([a + k, b + k, b + 2 * k], 1), np.stack([a + k, b + 2 * k, a + 2 * k], 1)])
    ua, ub = ue[bd, 0], ue[bd, 1]; U = np.concatenate([p.UV, p.UV[:, ::-1], np.stack([ub, ua, ua + .003], 1), np.stack([ub, ua + .003, ub + .003], 1), np.stack([ua, ub, ub + .003], 1), np.stack([ua, ub + .003, ua + .003], 1)]); N = corner_normals(W, G, 100); N[:len(F)] = p.N; N[len(F):2 * len(F)] = -p.N[:, ::-1]; return Part(W, G, U, N, p.mat)

def pillow(w=.70, d=.48, vol=.030, colliders=(), M=None, seed=0, mat='lib_cotton@a', tris=1500, pressure=45, bend=.12, tension=30, shrink=-.02, flange=0, res=.0125, frames=70, dent=None, k='', smooth=1, gravity=1, piping=None, corner=.05, wr=.006):
    """A filled pillow or loose cushion: two sewn sheets inflated to `vol`, settling from pose M (its plane is XY, the top edge +Y) against the colliders."""
    def run():
        W, D = w + 2 * flange, d + 2 * flange; V, F, uv, (nx, ny) = bag(W, D, res, t=.03, corner=corner)
        if flange:   # stitch the two layers together along a line inside the edge
            f = round(flange / res); s = ny + 1; ii, jj = np.meshgrid(np.arange(nx + 1), np.arange(ny + 1), indexing='ij'); ring = (((ii == f) | (ii == nx - f)) & (jj >= f) & (jj <= ny - f)) | (((jj == f) | (jj == ny - f)) & (ii >= f) & (ii <= nx - f)); ring = ring.reshape(-1); edge = ((ii == 0) | (ii == nx) | (jj == 0) | (jj == ny)).reshape(-1)
            inner = np.where(~edge)[0]; mp = np.arange(len(V)); top_i = {int(q): (nx + 1) * s + c for c, q in enumerate(inner)}
            for q in np.where(ring)[0]: mp[top_i[int(q)]] = q; V[q, 2] = 0
            F = mp[F]; out = (ii < f) | (ii > nx - f) | (jj < f) | (jj > ny - f); V[:len(ii.reshape(-1))][out.reshape(-1), 2] *= .25
        V = crumple(V, seed, wr, wr * .6); V = (A(M or Matrix.Identity(4)) @ np.vstack([V.T, np.ones(len(V))]))[:3].T; ob = ob_from(V, F, uv)
        if flange: bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(ob.data); bm.free()
        cs = [collider(c) for c in colliders]; simulate(ob, frames, cs, mass=.1, tension=tension, shear=tension / 3, bend=bend, pressure=pressure, volume=vol, shrink=shrink, selfcol=False, quality=8, gravity=gravity if colliders else 0, friction=12)
        P = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3); rim = smooth_loop(P[loop_of(nx, ny)].astype(float)); out = [finish(ob, mat, tris, smooth=smooth)]
        if piping: q = rim[np.linspace(0, len(rim), piping[1], endpoint=False).astype(int)]; out.append(sweep(q, piping[0], piping[2] if len(piping) > 2 else mat, seg=6, closed=True))
        [drop(c) for c in cs]; return out
    return cached('pillow_' + key(w, d, vol, [np.round(c.V.sum(0), 3).tolist() + [len(c.V)] for c in colliders], None if M is None else np.round(A(M), 4).tolist(), seed, mat, tris, pressure, bend, tension, shrink, flange, res, frames, k, smooth, gravity, piping, corner, wr), run)

def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def fill(w, d, vol, seed=0, **k):
    """A cushion inflated while lying on a flat floor: calm, taut shape for prop(); +Z is its front."""
    return pillow(w, d, vol, [rbox(w * 2, d * 2, .1, z=-.1, bevel=.01)], Matrix.Translation((0, 0, .05)), seed=seed, **{**dict(pressure=60, bend=.2, tension=45, shrink=-.01), **k})
def prop(parts, x, yb, h, lean=14, rz=0, roll=0, slump=.3, chop=0, sink=.014, bend=0, squash=1, crease=.5):
    """Stand free-inflated cushions up (list from pillow()): the back leans `lean` degrees against the plane y = yb, the bottom edge rests at height h and spreads, the filling sags, the top may be chopped in."""
    P = np.vstack([p.V for p in parts]); d = P[:, 1].max(); w = P[:, 0].max(); L = math.radians(lean); nm = P[:, 2].max(); out = []; tr = []
    for p in parts:
        V = p.V.copy(); u, v, n = V.T.copy(); t = v / d; n = (n - .5 * nm) * squash * (1 - slump * t * (1 - .3 * t)); n = n + bend * (t ** 2) * .04
        if chop: g = np.exp(-(u / (w * .34)) ** 2) * sstep(-.35, 1, t); v = v - chop * g; n = n * (1 - .35 * chop / .05 * np.exp(-(u / (w * .10)) ** 2) * sstep(.1, 1, t))
        a = math.radians(roll); u, v = u * math.cos(a) - v * math.sin(a), u * math.sin(a) + v * math.cos(a); y = v * math.sin(L) - n * math.cos(L); z = v * math.cos(L) + n * math.sin(L); a = math.radians(rz); X = u * math.cos(a) - y * math.sin(a); Y = u * math.sin(a) + y * math.cos(a); tr.append(np.stack([X, Y, z], 1))
    B = np.vstack(tr); dy = yb + .012 - B[:, 1].max(); dz = h - sink - B[:, 2].min()
    for p, Q in zip(parts, tr):
        Q = Q + A([x, dy, dz]); lim = yb - .001; Q[:, 1] = np.where(Q[:, 1] > lim - .012, lim - .012 + .012 * np.tanh((Q[:, 1] - lim + .012) / .012), Q[:, 1]); b = h + .001; Q[:, 2] = np.where(Q[:, 2] < b + .012, b + .012 + .012 * np.tanh((Q[:, 2] - b - .012) / .012), Q[:, 2])
        q = Part(Q, p.F, p.UV, p.N, p.mat); M = corner_normals(Q, p.F, 180); q.N = M; out.append(q)
    return out

def duvet(mw, ml, h, colliders, foot=.22, side=.23, yf=.40, flap=.32, th=.038, skew=0, seed=0, mats=('lib_linen@a', 'lib_linen@a'), tris=11000, res=.021, frames=80, shrink=-.06, bend=.15, tension=18, pressure=20, big=.02, small=.008, k='', smooth=0, corner=.10, dx=0):
    """Comforter on a mattress (mw x ml, top at h, head at +Y): hangs over the foot and sides; its head end lies at y = yf, folded back by `flap` (0: no fold)."""
    def run():
        W = mw + 2 * side; r = .036; L = ml / 2 + foot + yf + flap; v0 = -L / 2 + ml / 2 + foot   # rest coordinate of y = 0
        def pos(u, v, s):
            f = yf + skew * u / W; vf = v0 + f; a = np.clip((v - vf) / r, 0, math.pi) if flap else 0 * v; back = np.maximum(v - vf - r * math.pi, 0) if flap else 0 * v
            y = np.where((v <= vf) | (not flap), v - v0, f + np.sin(a) * r - back); z = r - r * np.cos(a); return u + dx, y - np.sin(a) * s, z + np.cos(a) * s + h + .05
        V, F, uv, _ = bag(W, L, res, t=th, corner=corner, pos=pos); V = crumple(V, seed, big, small, (.35, .35, 1)); ob = ob_from(V, F, uv); cs = [collider(c, friction=25) for c in colliders]
        simulate(ob, frames, cs, mass=.1, tension=tension, shear=tension / 3, bend=bend, pressure=pressure, volume=W * L * th * .95, shrink=shrink, sd=.008, cd=.008, quality=6, colq=2, friction=25, self_friction=15, damping=5); p = finish(ob, mats[0], tris, smooth=smooth); [drop(c) for c in cs]
        return split_uv(p, W / 2 + .06, mats[1]) if mats[0] != mats[1] else [p]
    return cached('duvet_' + key(mw, ml, h, [np.round(c.V.sum(0), 3).tolist() + [len(c.V)] for c in colliders], foot, side, yf, flap, th, skew, seed, mats, tris, res, frames, shrink, bend, tension, pressure, big, small, k, smooth, corner, dx), run)

def throw(w, d, colliders, pos, seed=0, mat='lib_knit@c', t=.007, tris=2200, res=.018, frames=70, shrink=-.04, bend=.4, tension=15, big=.008, small=.004, fringe=0, fringe_mat=None, k='', friction=25, smooth=1, selfcol=True):
    """Blanket: one sheet laid out by pos(u, v) -> x, y, z above the colliders and dropped; gets thickness, optionally tassels along its two x ends."""
    def run():
        V, F, uv, (nx, ny) = sheet(w, d, res, pos); V = crumple(V, seed, big, small, (.4, .4, 1)); ob = ob_from(V, F, uv); cs = [collider(c, friction=friction) for c in colliders]
        simulate(ob, frames, cs, mass=.12, tension=tension, shear=tension / 3, bend=bend, shrink=shrink, sd=min(t * 1.3, .4 * res), cd=t + .003, quality=7, selfcol=selfcol, friction=friction, self_friction=12); P = np.empty(len(V) * 3, np.float32); ob.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3).astype(float); ob2 = [shell(finish(ob, mat, tris, smooth=smooth), t)]
        if fringe:
            s = ny + 1; ends = [(list(range(ny + 1)), list(range(s, s + ny + 1))), (list(range(nx * s, nx * s + ny + 1)), list(range((nx - 1) * s, (nx - 1) * s + ny + 1)))]; rg = np.random.default_rng(seed); T = BVHTree.FromPolygons(np.vstack([c.V for c in colliders]).tolist(), np.vstack([c.F + o for c, o in zip(colliders, np.cumsum([0] + [len(c.V) for c in colliders[:-1]]))]).tolist())
            for e, e2 in ends:
                E, D = P[e], P[e] - P[e2]; D /= np.linalg.norm(D, axis=1, keepdims=True); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(E, axis=0), axis=1))])
                for q in np.arange(.008, L[-1], .02):
                    p0 = A([np.interp(q, L, E[:, i]) for i in range(3)]); dr = A([np.interp(q, L, D[:, i]) for i in range(3)]); dr = dr + rg.normal(0, .14, 3) * A([1, 1, .3]); pts = [p0 - dr * .004]; pp = p0
                    for _ in range(3):
                        pp = pp + dr / np.linalg.norm(dr) * fringe / 3; dr = dr + A([0, 0, -.75]); hit = T.ray_cast(Vector(pp) + Vector((0, 0, .05)), Vector((0, 0, -1)), .056)
                        if hit[0] is not None: pp = A(hit[0]) + A([0, 0, .004]); dr[2] = max(dr[2], -.1)
                        pts.append(pp)
                    ob2.append(sweep(pts, [.0035, .0042, .0038, .0026], fringe_mat or mat, seg=4, caps=False))
        [drop(c) for c in cs]; return ob2
    return cached('throw_' + key(w, d, [np.round(c.V.sum(0), 3).tolist() + [len(c.V)] for c in colliders], np.round(A(pos(A([-w / 3, w / 2, 0.]), A([0., d / 2, -d / 3]))), 4).tolist(), seed, mat, t, tris, res, frames, shrink, bend, tension, big, small, fringe, fringe_mat, k, friction, smooth, selfcol), run)

def mattress(w, l, h, z0, mat='lib_cotton@b', r=.045, seed=0, cr=.05):
    """Mattress in a fitted sheet: rounded, slightly crowned, with the shallow pulls a fitted sheet has at the corners."""
    p = pad(w, l, h, r=r, mat=mat, crown=(0.004, 0.004, .008), n=(12, 16, 2), seg=3, z=z0, wob=.0015, seed=seed, corner=cr); lo, hi = p.lo, p.hi
    x, y = p.V[:, 0], p.V[:, 1]; cx, cy = np.abs(x) - (w / 2 - .02), np.abs(y) - (l / 2 - .02); c = np.exp(-(cx ** 2 + cy ** 2) / .035); fan = np.sin(np.arctan2(np.abs(y) - l / 2 + .35, np.abs(x) - w / 2 + .35) * 34 + np.sign(x) * 2 + np.sign(y)) * c * .0045; p.V[:, 2] += np.where(p.V[:, 2] > z0 + h * .5, fan, 0); p.N = corner_normals(p.V, p.F, 80); return p
def pad(sx, sy, sz, r=.02, mat='lib_linen@a', crown=(0, 0, 0), n=(8, 8, 8), seg=4, x=0, y=0, z=0, wob=0, seed=0, corner=0, grain='auto', piping=None, shape=None, angle=80):
    """Upholstered block: rounded edges, crowned faces (crown per axis), a slight unevenness. `corner` rounds the plan. shape(V) may bend it before normals are taken."""
    H = A([sx, sy, sz]) / 2; r = min(r, H.min() * .98); ax = []
    for i in range(3):
        o = r * np.tan(np.linspace(math.pi / 4, 0, seg + 1)); a = np.concatenate([-(H[i] - r) - o, np.linspace(-(H[i] - r), H[i] - r, max(1, n[i]) + 1)[1:-1], (H[i] - r) + o[::-1]]); ax.append(np.unique(np.round(a, 6)))
    Vs, Fs, b = [], [], 0
    for i in range(3):
        j, k = (i + 1) % 3, (i + 2) % 3
        for s in (-1, 1):
            u, v = np.meshgrid(ax[j], ax[k], indexing='ij'); P = np.zeros((u.size, 3)); P[:, i] = s * H[i]; P[:, j] = u.reshape(-1); P[:, k] = v.reshape(-1); f = quads(len(ax[j]) - 1, len(ax[k]) - 1, b); Vs.append(P); Fs.append(f if s > 0 else f[:, ::-1]); b += u.size
    Q = np.vstack(Vs); F = np.vstack(Fs); inn = np.clip(Q, -(H - r), H - r); d = Q - inn; nr = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); V = inn + nr * r; t = np.clip(V / H, -1, 1)
    for i in range(3):
        if crown[i]: j, k = (i + 1) % 3, (i + 2) % 3; V[:, i] += nr[:, i] * crown[i] * (1 - np.abs(t[:, j]) ** 2.5) * (1 - np.abs(t[:, k]) ** 2.5)
    if corner: # round the outline seen from above
        cx, cy = np.maximum(np.abs(V[:, 0]) - (H[0] - corner), 0), np.maximum(np.abs(V[:, 1]) - (H[1] - corner), 0); l = np.hypot(cx, cy); m = np.maximum(cx, cy); s = np.where(l > 1e-9, m / np.maximum(l, 1e-9), 1); both = (cx > 0) & (cy > 0); V[:, 0] = np.where(both, np.sign(V[:, 0]) * (H[0] - corner + cx * s), V[:, 0]); V[:, 1] = np.where(both, np.sign(V[:, 1]) * (H[1] - corner + cy * s), V[:, 1])
    if wob: V = V + nr * A([noise.noise(Vector(q * 5 + seed * 3.1)) + .5 * noise.noise(Vector(q * 13 + seed * 1.7 + 9)) for q in V])[:, None] * wob
    V[:, 2] += H[2]; K, inv = np.unique(np.round(V, 5), axis=0, return_inverse=True); F = inv.reshape(-1)[F]; T = np.vstack([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; p = Part(K, T, np.zeros((len(T), 3, 2)), np.zeros((len(T), 3, 3)), mat); box_uv(p, grain)
    if shape: p.V = shape(p.V)
    p.N = corner_normals(p.V, p.F, angle); p.V = p.V + A([x, y, z]); return p
def boxcushion(w, d, h, seed=0, mat='lib_linen@a', tris=2600, res=.022, bulge=1.03, pressure=60, tension=60, bend=.8, shrink=-.004, piping=None, corner=.045, frames=60, notch=None, smooth=1, wr=.004, k='', crown=.016):
    """Foam cushion with a boxed edge: six sewn panels blown up a little past their volume on a flat base. Centred in x and y, bottom near z = 0. piping = (radius, segments, material)."""
    def run():
        n = [max(3, round(q / res)) for q in (w, d, h)]; idx = {}; P = []; F = []; U = []
        def vid(q):
            if q not in idx: idx[q] = len(P); P.append([(q[0] / n[0] - .5) * w, (q[1] / n[1] - .5) * d, q[2] / n[2] * h])
            return idx[q]
        for ax in range(3):
            j, l = (ax + 1) % 3, (ax + 2) % 3
            for s in (0, n[ax]):
                for a in range(n[j]):
                    for b in range(n[l]):
                        c = []
                        for da, db in ((0, 0), (1, 0), (1, 1), (0, 1)): q = [0, 0, 0]; q[ax] = s; q[j] = a + da; q[l] = b + db; c.append(vid(tuple(q)))
                        if s == 0: c = c[::-1]
                        o = [i for i in range(3) if i != ax]; F.append(c); U.append([[P[i][o[0]] + ax * .37, P[i][o[1]] + ax * .21] for i in c])
        V = A(P); r = min(corner, w / 2, d / 2); cx, cy = np.maximum(np.abs(V[:, 0]) - (w / 2 - r), 0), np.maximum(np.abs(V[:, 1]) - (d / 2 - r), 0); L = np.hypot(cx, cy); s = np.where(L > 0, np.maximum(cx, cy) / np.maximum(L, 1e-9), 1); both = (cx > 0) & (cy > 0); R = V.copy(); V[:, 0] = np.where(both, np.sign(V[:, 0]) * (w / 2 - r + cx * s), V[:, 0]); V[:, 1] = np.where(both, np.sign(V[:, 1]) * (d / 2 - r + cy * s), V[:, 1])
        if notch: notch(V)
        V0 = V
        for go in range(4):   # Blender's cloth now and then loses a vertex: try again with other wrinkles
            V = crumple(V0, seed + 20 * go, wr, wr * .5, (1, 1, 1)); V[:, 2] += .012; ob = ob_from(V, A(F), A(U)); fl = collider(rbox(w * 1.6, d * 1.6, .1, z=-.1, bevel=.01)); simulate(ob, frames, [fl], mass=.1, tension=tension, shear=tension / 3, bend=bend, pressure=pressure * min(1, .02 / res) ** 2.5 * (1, .7, .5, .35)[go], volume=w * d * h * bulge, shrink=shrink, selfcol=False, quality=10 + 4 * go)
            if not ob['bad'] or go == 3: break
            drop(fl); drop(ob)
        Q = np.empty(len(V) * 3, np.float32); ob.data.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3).astype(float); g = lambda q, m: 1 - np.abs(np.clip(q / m, -1, 1)) ** 2.6; Q[:, 2] += crown * g(Q[:, 0], w / 2) * g(Q[:, 1], d / 2) * np.clip(Q[:, 2] / h, 0, 1); ob.data.vertices.foreach_set('co', Q.astype(np.float32).reshape(-1)); ob.data.update(); out = [finish(ob, mat, tris, smooth=smooth)]; drop(fl)
        if piping:
            for z in (0, h):
                e = np.where((np.abs(R[:, 2] - z) < 1e-6) & ((np.abs(np.abs(R[:, 0]) - w / 2) < 1e-6) | (np.abs(np.abs(R[:, 1]) - d / 2) < 1e-6)))[0]; per = lambda x, y: (x + w / 2 if y < -d / 2 + 1e-6 else w + (y + d / 2) if x > w / 2 - 1e-6 else w + d + (w / 2 - x) if y > d / 2 - 1e-6 else 2 * w + d + (d / 2 - y)); e = sorted(e, key=lambda i: per(R[i, 0], R[i, 1])); lp = smooth_loop(Q[e], 1); q = lp[np.linspace(0, len(lp), piping[1], endpoint=False).astype(int)]; out.append(sweep(q, piping[0], piping[2] if len(piping) > 2 else mat, seg=5, closed=True))
        return out
    return cached('box_' + key(w, d, h, seed, mat, tris, res, bulge, pressure, tension, bend, shrink, piping, corner, frames, smooth, wr, k, crown), run)
def along(points, off=.012, r=.03):
    """Starting pose for a throw: u runs along this (x, z) path, the middle of the cloth at the middle of the path."""
    Q = A(points, float); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); t = np.linspace(0, s[-1], 200); X, Z = np.interp(t, s, Q[:, 0]), np.interp(t, s, Q[:, 1]); k = max(1, int(r / s[-1] * 200)); ker = np.ones(2 * k + 1) / (2 * k + 1); f = lambda a: np.convolve(np.pad(a, k, mode='reflect', reflect_type='odd'), ker, 'valid'); X, Z = f(X), f(Z); return s[-1], lambda u: (np.interp(u + s[-1] / 2, t, X), np.interp(u + s[-1] / 2, t, Z) + off)
def curtain(w, drop, z, seed=0, mat='lib_linen@a', x=0, y=0, tris=2600, flat=1.35, amp=.036, folds=None, thick=.0025, rows=16, per=13):
    """One gathered curtain panel, `flat` metres of cloth on `w` metres of rail at height z. Real cloth hangs in S-shaped folds that keep their length all the way down, wander a little and open towards the hem, so they are drawn
    directly (simulating a hanging panel only made it swing): each fold has its own depth, its own wander and its own share of the width."""
    nf = folds or max(3, round(w / .068)); rg = np.random.default_rng(seed + 100); per = min(per, max(8, tris // (4 * nf * rows))); nu = nf * per; share = rg.uniform(.6, 1.5, nf + 2); cum = np.concatenate([[0], np.cumsum(share)]); cum /= cum[nf]; depth = rg.uniform(.55, 1.25, 2 * nf + 3); lam = w / nf; nz = lambda a, b, c: noise.noise(Vector((a, b, c + seed * 7.3)))
    def f(s, t):
        k = s * nf; g = t ** .8; X = np.interp(k, np.arange(nf + 1), cum[:nf + 1]) - .5; X = X * w * (.94 + .16 * g); N1 = np.vectorize(lambda a, b: nz(a * .8, b * 1.6, 1))(k, t); N2 = np.vectorize(lambda a, b: nz(a * .5, b * 1.1, 5))(k, t); N3 = np.vectorize(lambda a, b: nz(a * 2.0, b * 7, 9))(k, t)
        ph = 2 * math.pi * k + .9 * N1 * sstep(.03, .35, t); d = np.interp(k * 2, np.arange(2 * nf + 3), depth); D = amp * (.62 + .30 * sstep(0, .10, t) + .20 * g) * (1 + (d - 1) * sstep(.02, .3, t)) * (1 + .5 * N2 * g); c = np.cos(ph); Y = D * np.tanh(1.1 * c) / math.tanh(1.1)
        return X - .10 * lam * np.sin(2 * ph) * sstep(0, .2, t) + .75 * lam * N1 * g + .020 * N2 * g, Y + .0035 * N3 * sstep(0, .1, t) + .010 * N2 * g, z - drop * t - .004 * N2 * (t > .99)
    p = surf(f, nu, rows, mat, uv=lambda s, t: ((s - .5) * flat, t * drop), angle=180); return shell(p, thick).at(x=x, y=y)
def fit(parts, x=None, y0=None, y1=None, soft=.035):
    """Press bedding inside limits (|x| <= x, y0 <= y <= y1), as if tucked in against the mattress: only what lies in the last `soft` metres or beyond is squeezed."""
    sq = lambda q, lim: np.where(q > lim - soft, lim - soft + soft * np.tanh((q - lim + soft) / soft), q); out = []
    for p in parts:
        q = p.copy()
        if x is not None: q.V[:, 0] = np.sign(q.V[:, 0]) * sq(np.abs(q.V[:, 0]), x)
        if y0 is not None: q.V[:, 1] = -sq(-q.V[:, 1], -y0)
        if y1 is not None: q.V[:, 1] = sq(q.V[:, 1], y1)
        q.N = corner_normals(q.V, q.F, 120); out.append(q)
    return out
HEMI = [(math.cos(a) * r, math.sin(a) * r, math.sqrt(max(0, 1 - r * r))) for r, k in ((0, 1), (.5, 5), (.85, 8), (.97, 8)) for a in np.arange(k) * 2 * math.pi / k + r]
def cull(parts, scene, reach=.7):
    """Drop cloth triangles nobody can see (the underside of a duvet on its mattress): every ray over the outer hemisphere hits something close. One ring round the visible part stays."""
    allp = [q for q in scene]; n = np.cumsum([0] + [len(q.V) for q in allp]); t = BVHTree.FromPolygons(np.vstack([q.V for q in allp]).tolist(), np.vstack([q.F + o for q, o in zip(allp, n)]).tolist()); out = []
    for p in parts:
        a, b, c = (p.V[p.F[:, i]] for i in range(3)); fn = np.cross(b - a, c - a); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12); C = (a + b + c) / 3 + fn * .0015; keep = np.zeros(len(p.F), bool)
        for i in range(len(p.F)):
            z = Vector(fn[i]); 
            if z.length < .5: continue
            x = z.orthogonal().normalized(); y = z.cross(x); o = Vector(C[i])
            for u, v, w in HEMI:
                if t.ray_cast(o, x * u + y * v + z * w, reach)[0] is None: keep[i] = True; break
        vk = np.zeros(len(p.V), bool); vk[p.F[keep].reshape(-1)] = True; key_ = np.unique(np.round(p.V, 5), axis=0, return_inverse=True)[1].reshape(-1); kk = np.zeros(key_.max() + 1, bool); kk[key_[vk]] = True; keep |= kk[key_[p.F]].any(1); q = Part(p.V, p.F[keep], p.UV[keep], p.N[keep], p.mat); out.append(q)
    print(f'  culled {sum(p.tris for p in parts)} -> {sum(p.tris for p in out)} tris'); return out
def sheetpatch(mw, y0, y1, h, seed=0, mat='lib_cotton', x=0):
    """The visible head end of a fitted sheet: shallow pulled creases, sinking into the mattress at its edges."""
    w = mw - .05
    def f(s, t):
        X, Y = (s - .5) * w, y0 + (y1 - y0) * t; e = np.minimum(np.minimum(s, 1 - s) * w, np.minimum(t, 1 - t) * (y1 - y0)); Z = np.zeros_like(X)
        for i in np.ndindex(X.shape):
            a, b = X[i], Y[i]; q = noise.noise(Vector((a * 2.1, b * 2.1, seed))) * .5; r1 = 1 - abs(noise.noise(Vector((a * 1.6 + q, b * 6.5 + a * 1.2 + q * 2, seed + 3)))) * 2.4; r2 = 1 - abs(noise.noise(Vector((a * 5.5 + b * 2 + q * 2, b * 1.8, seed + 8)))) * 2.4; Z[i] = .0065 * max(r1, 0) ** 4 + .0045 * max(r2, 0) ** 4 + .002 * noise.noise(Vector((a * 5, b * 5, seed)))
        return X + x, Y, h + .0085 * (1 - (2 * s - 1) ** 4) * .9 + Z * sstep(0, .10, e) - .010 * (1 - sstep(0, .05, e))
    p = surf(f, max(20, round(w / .036)), max(8, round((y1 - y0) / .030)), mat, uv=lambda s, t: ((s - .5) * w, (y1 - y0) * t))
    if p.N.reshape(-1, 3).mean(0)[2] < 0: p.F = p.F[:, ::-1]; p.UV = p.UV[:, ::-1]; p.N = corner_normals(p.V, p.F, 180)
    return p
