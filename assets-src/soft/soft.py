"""Shared helpers for the beds, seating and textiles models.
Working space is Blender's: metres, Z up, the FRONT of a model faces -Y (it becomes +Z in the .glb), X is right as seen from the front.
A model is a list of parts; a part is plain arrays (vertices, triangles, per-corner UV in metres, per-corner normals, material name).
Blender does the cloth simulation, bevels, subdivision, remeshing and decimation; the .glb is written here, one primitive per material."""
import bpy, bmesh, json, math, os, struct, subprocess, sys, time, hashlib, random
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(ROOT, 'assets-src/cache/raw/soft'); CACHE = os.path.join(ROOT, 'assets-src/cache/soft'); MODELS = os.path.join(ROOT, 'public/assets/models')
for d in (RAW, CACHE, MODELS): os.makedirs(d, exist_ok=True)
A = np.asarray

# plain colours (sRGB) for materials without a tint: used by the preview until the texture sets exist, and by the light-bake proxy
PLAIN = dict(cotton='#eeece6', linen='#e6e2d9', paint_satin='#eceae4', oak_light='#c8a578', walnut='#6b4630', plywood_birch='#d9bf95', steel_black='#1d1d1e', brass='#b98f4a', chrome='#c9ccd0', steel_brushed='#a9abad', plastic_black='#1b1b1c', plastic_white='#e8e8e6',
             rubber_black='#161616', rug_kilim='#a8694c', rug_persian='#7d3b34', jute='#b99a6c', wicker='#b48a58', wood_black='#262321', pine_boards='#d2ab74', oak='#c8a578', copper='#b8734f')
def srgb(h): c = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]

class Part:
    __slots__ = 'V F UV N mat node'.split()
    def __init__(s, V, F, UV, N, mat, node=None): s.V, s.F, s.UV, s.N, s.mat, s.node = A(V, float), A(F, int), A(UV, float), A(N, float), mat, node
    def copy(s): return Part(s.V.copy(), s.F.copy(), s.UV.copy(), s.N.copy(), s.mat, s.node)
    def xf(s, M):
        """Moved copy; M is a mathutils 4x4 (mirrors allowed)."""
        m = A(M, float).reshape(4, 4); L = m[:3, :3]; p = s.copy(); p.V = s.V @ L.T + m[:3, 3]; n = s.N @ np.linalg.inv(L); p.N = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
        if np.linalg.det(L) < 0: p.F = p.F[:, ::-1]; p.N = p.N[:, ::-1]; p.UV = p.UV[:, ::-1]
        return p
    def at(s, x=0, y=0, z=0, rz=0, rx=0, ry=0, sc=1, flip=False):
        M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
        S = Matrix.Diagonal((*(sc if isinstance(sc, tuple) else (sc, sc, sc)), 1)); return s.xf(M @ S @ (Matrix.Diagonal((-1, 1, 1, 1)) if flip else Matrix.Identity(4)))
    def m(s, mat): p = s.copy(); p.mat = mat; return p
    @property
    def tris(s): return len(s.F)
    @property
    def lo(s): return s.V.min(0)
    @property
    def hi(s): return s.V.max(0)
def group(parts, **k): return [p.at(**k) for p in parts]

# ---------------------------------------------------------------- normals, meshes
def corner_normals(V, F, angle=50):
    """Area-weighted normals that stay split across edges sharper than `angle`: big flats stay flat, bevels take the gradient."""
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; fn = np.cross(b - a, c - a); ln = np.linalg.norm(fn, axis=1, keepdims=True); un = fn / np.maximum(ln, 1e-12)
    nf = len(F); cv = F.reshape(-1); cf = np.repeat(np.arange(nf), 3); o = np.argsort(cv, kind='stable'); sv, sf = cv[o], cf[o]; start = np.searchsorted(sv, np.arange(len(V))); cnt = np.bincount(cv, minlength=len(V))
    rep = cnt[cv]; ci = np.repeat(np.arange(nf * 3), rep); off = np.arange(rep.sum()) - np.repeat(np.cumsum(rep) - rep, rep); nb = sf[start[cv][ci] + off]
    ok = np.einsum('ij,ij->i', un[cf[ci]], un[nb]) > math.cos(math.radians(angle)); acc = np.zeros((nf * 3, 3)); np.add.at(acc, ci[ok], fn[nb[ok]])
    l = np.linalg.norm(acc, axis=1, keepdims=True); acc = np.where(l > 1e-14, acc / np.maximum(l, 1e-14), un[cf]); return acc.reshape(nf, 3, 3)
def ob_from(V, F, uv=None, name='m'):
    me = bpy.data.meshes.new(name); me.from_pydata(A(V).tolist(), [], F.tolist() if isinstance(F, np.ndarray) else F); me.update()
    if uv is not None: l = me.uv_layers.new(name='UV'); l.uv.foreach_set('vector', A(uv, np.float32).reshape(-1))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob
def arrays(me):
    """V, triangles, per-corner UV of a Blender mesh."""
    me.calc_loop_triangles(); n = len(me.vertices); V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V); t = len(me.loop_triangles); F = np.empty(t * 3, np.int32); me.loop_triangles.foreach_get('vertices', F); L = np.empty(t * 3, np.int32); me.loop_triangles.foreach_get('loops', L)
    uv = np.zeros((len(me.loops), 2), np.float32)
    if me.uv_layers: b = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].uv.foreach_get('vector', b); uv = b.reshape(-1, 2)
    return V.reshape(-1, 3).astype(float), F.reshape(-1, 3), uv[L].reshape(-1, 3, 2).astype(float)
def drop(ob): me = ob.data; bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
def evaluated(ob):
    dg = bpy.context.evaluated_depsgraph_get(); return bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
def from_ob(ob, mat, angle=50, boxuv=None, keep=False):
    me = evaluated(ob); V, F, UV = arrays(me); bpy.data.meshes.remove(me)
    if not keep: drop(ob)
    p = Part(V, F, UV, corner_normals(V, F, angle), mat)
    if boxuv: box_uv(p, boxuv)
    return p
def mod(ob, kind, **k):
    m = ob.modifiers.new(kind.lower(), kind)
    for a, v in k.items(): setattr(m, a, v)
    return m
def box_uv(p, grain='auto', seed=None):
    """Box projection in metres with the grain (U) along the given axis (default: the part's longest); each part gets its own offset so boards differ."""
    ext = p.hi - p.lo; g = int(np.argmax(ext)) if grain in ('auto', True) else 'xyz'.index(grain)
    a, b, c = (p.V[p.F[:, i]] for i in range(3)); fn = np.abs(np.cross(b - a, c - a)); ax = np.argmax(fn, 1); r = np.random.default_rng(seed if seed is not None else int(abs(p.V[:50].sum() * 1e4)) % 2**31); off = r.random(2) * 3
    P = p.V[p.F]; uv = np.zeros((len(p.F), 3, 2))
    for k in range(3):
        s = ax == k; o = [i for i in range(3) if i != k]
        if g in o: u, v = g, [i for i in o if i != g][0]
        else: u, v = o      # end grain
        uv[s] = np.stack([P[s][:, :, u], P[s][:, :, v]], -1)
    p.UV = uv + off; return p

# ---------------------------------------------------------------- hard parts
def rbox(sx, sy, sz, x=0, y=0, z=0, mat='lib_oak_light', bevel=.003, seg=2, grain='auto', taper=None):
    """Box with rounded edges, centred in x and y, standing on z. taper=(fx,fy) scales the bottom."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        f = taper if taper and v.co.z < 0 else (1, 1); v.co = (v.co.x * sx * f[0], v.co.y * sy * f[1], (v.co.z + .5) * sz)
    bv = min(bevel, sx * .45, sy * .45, sz * .45)
    if bv > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bv, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); V, F, UV = arrays(me); bpy.data.meshes.remove(me)
    p = Part(V, F, UV, corner_normals(V, F, 65), mat); box_uv(p, grain); p.V = p.V + A([x, y, z]); return p
def beam(p0, p1, w, h, mat='lib_oak_light', bevel=.003, up=(0, 0, 1), seg=2, w1=None, h1=None):
    """Rectangular bar from p0 to p1 (w across, h along `up`), optionally tapering to w1 x h1 at p1."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length; z = d.normalized(); u = Vector(up); 
    if abs(z.dot(u)) > .99: u = Vector((0, 1, 0))
    x = u.cross(z).normalized(); y = z.cross(x); b = rbox(w1 or w, h1 or h, L, mat=mat, bevel=bevel, seg=seg, grain='z', taper=((w / (w1 or w)), (h / (h1 or h))))
    return b.xf(Matrix.Translation(p0) @ Matrix((x, y, z)).transposed().to_4x4())
def sweep(path, r, mat, seg=10, closed=False, caps=True, flat=1.0, up=None, uvlen=0):
    """Round (or elliptical: `flat` scales the second axis) tube along a polyline. r may be a list per point."""
    P = A(path, float); n = len(P); r = np.full(n, r) if np.isscalar(r) else A(r, float)
    T = (np.roll(P, -1, 0) - np.roll(P, 1, 0)) if closed else np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-12
    u = A(up, float) if up is not None else (A([0, 0, 1.]) if abs(T[0][2]) < .9 else A([0, 1., 0])); X = np.empty_like(P); u = u - T[0] * (u @ T[0]); u /= np.linalg.norm(u)
    for i in range(n): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u) + 1e-12; X[i] = u
    if closed:   # spread the leftover twist
        Y0 = np.cross(T[0], X[0]); e = X[-1] - T[0] * (X[-1] @ T[0]); tw = math.atan2(e @ Y0, e @ X[0])
        for i in range(n): a = -tw * i / n; Y = np.cross(T[i], X[i]); X[i] = X[i] * math.cos(a) + Y * math.sin(a)
    Y = np.cross(T, X); th = np.arange(seg) * 2 * math.pi / seg; ring = P[:, None] + r[:, None, None] * (np.cos(th)[None, :, None] * X[:, None] + flat * np.sin(th)[None, :, None] * Y[:, None])
    V = ring.reshape(-1, 3); m = n if closed else n - 1; i, j = np.meshgrid(np.arange(m), np.arange(seg), indexing='ij'); i2, j2 = (i + 1) % n, (j + 1) % seg
    a, b, c, d = (x.reshape(-1) for x in (i * seg + j, i * seg + j2, i2 * seg + j2, i2 * seg + j)); F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1))]) + uvlen; k = 2 * math.pi * float(np.mean(r)) / seg; i, j = i.reshape(-1), j.reshape(-1)
    ua, ub, va, vb = s[i], s[i + 1], j * k, (j + 1) * k; uv = np.concatenate([np.stack([np.stack([ua, va], 1), np.stack([ua, vb], 1), np.stack([ub, vb], 1)], 1), np.stack([np.stack([ua, va], 1), np.stack([ub, vb], 1), np.stack([ub, va], 1)], 1)])
    if caps and not closed:
        for e, sgn in ((0, 1), (n - 1, -1)):
            c = len(V); V = np.vstack([V, P[e] - sgn * T[e] * r[e] * .25]); jj = np.arange(seg); q = e * seg; f = np.stack([np.full(seg, c), q + (jj + 1) % seg, q + jj], 1) if sgn == 1 else np.stack([np.full(seg, c), q + jj, q + (jj + 1) % seg], 1)
            F = np.vstack([F, f]); uv = np.concatenate([uv, np.stack([np.zeros((seg, 2)), np.stack([np.cos(th), np.sin(th)], 1) * r[e], np.stack([np.cos(np.roll(th, -1)), np.sin(np.roll(th, -1))], 1) * r[e]], 1)])
    p = Part(V, F, uv, corner_normals(V, F, 62), mat); a, b, c = (V[F[:, q]] for q in range(3))
    if np.einsum('ij,ij->', np.cross(b - a, c - a), (a + b + c) / 3 - P[np.minimum(F[:, 0] // seg, n - 1)]) < 0: p.F = p.F[:, ::-1]; p.UV = p.UV[:, ::-1]; p.N = corner_normals(V, p.F, 62)
    return p
def rod(p0, p1, r, mat='lib_steel_black', r1=None, seg=12, n=2):
    t = np.linspace(0, 1, n)[:, None]; return sweep(A(p0, float) * (1 - t) + A(p1, float) * t, np.linspace(r, r1 if r1 is not None else r, n), mat, seg=seg)
def curve(points, n=24, closed=False):
    """Smooth path through control points (Catmull-Rom, evenly resampled)."""
    P = A(points, float); k = len(P); out = []; m = k if closed else k - 1; g = lambda i: P[i % k] if closed else (P[i] if 0 <= i < k else (2 * P[0] - P[1] if i < 0 else 2 * P[-1] - P[-2]))
    for i in range(m):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for t in np.linspace(0, 1, 16, endpoint=False): out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    else: out.append(out[0])
    Q = A(out); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); t = np.linspace(0, s[-1], n + (1 if closed else 0)); R = np.stack([np.interp(t, s, Q[:, i]) for i in range(3)], 1); return R[:-1] if closed else R
def lathe(profile, mat, seg=32, x=0, y=0, z=0, angle=50):
    """Turned part from (radius, height) points."""
    Q = A(profile, float); n = len(Q); th = np.arange(seg) * 2 * math.pi / seg; V = np.stack([Q[:, None, 0] * np.cos(th), Q[:, None, 0] * np.sin(th), np.repeat(Q[:, 1:2], seg, 1)], -1).reshape(-1, 3); i, j = (q.reshape(-1) for q in np.meshgrid(np.arange(n - 1), np.arange(seg), indexing='ij')); j2 = (j + 1) % seg
    a, b, c, d = i * seg + j, i * seg + j2, (i + 1) * seg + j2, (i + 1) * seg + j; F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); R = Q[:, 0].max(); k = 2 * math.pi * R / seg
    ua, ub, va, vb = j * k, (j + 1) * k, s[i], s[i + 1]; uv = np.concatenate([np.stack([np.stack([ua, va], 1), np.stack([ub, va], 1), np.stack([ub, vb], 1)], 1), np.stack([np.stack([ua, va], 1), np.stack([ub, vb], 1), np.stack([ua, vb], 1)], 1)])
    ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-12; F, uv = F[ar], uv[ar]; p = Part(V, F, uv, corner_normals(V, F, angle), mat); p.V = p.V + A([x, y, z]); return p

# ---------------------------------------------------------------- cloth
def quads(nx, ny, base=0):
    i, j = np.meshgrid(np.arange(nx), np.arange(ny), indexing='ij'); s = ny + 1; a = i * s + j; return (np.stack([a, a + s, a + s + 1, a + 1], -1) + base).reshape(-1, 4)
def sheet(w, d, res, pos=None):
    """Flat cloth w (x) by d (y) as a quad grid; pos(u, v) gives the starting place of the point at rest coordinates u, v (metres from the centre)."""
    nx, ny = max(2, round(w / res)), max(2, round(d / res)); x, y = np.linspace(-w / 2, w / 2, nx + 1), np.linspace(-d / 2, d / 2, ny + 1); X, Y = (q.reshape(-1) for q in np.meshgrid(x, y, indexing='ij')); F = quads(nx, ny); R = np.stack([X, Y], 1)
    V = A(pos(X, Y)).T if pos else np.stack([X, Y, 0 * X], 1); return V, F, R[F], (nx, ny)
def bag(w, d, res, t=.02, corner=0, pos=None):
    """Two sheets sewn along the edge (pillow, cushion, duvet). `corner` rounds the outline. pos(u, v, side) as in sheet, side +1 top, -1 bottom."""
    nx, ny = max(4, round(w / res)), max(4, round(d / res)); x, y = np.linspace(-1, 1, nx + 1), np.linspace(-1, 1, ny + 1); X, Y = (q.reshape(-1) for q in np.meshgrid(x, y, indexing='ij'))
    U, W = X * w / 2, Y * d / 2
    if corner:   # pull the corners in, as a sewn case has them
        k = corner / min(w, d) * 2; U = U * (1 - k * (np.abs(X) * np.abs(Y)) ** 6 * .5); W = W * (1 - k * (np.abs(X) * np.abs(Y)) ** 6 * .5)
    edge = (np.abs(X) > .9999) | (np.abs(Y) > .9999); dist = np.minimum((1 - np.abs(X)) * w / 2, (1 - np.abs(Y)) * d / 2); h = t / 2 * np.minimum(1, np.sqrt(np.maximum(dist, 0) / (t * 1.5))); R = np.stack([U, W], 1); n = len(U)
    top = A(pos(U, W, h)).T if pos else np.stack([U, W, h], 1); bot = A(pos(U, W, -h)).T if pos else np.stack([U, W, -h], 1); mp = np.where(edge, np.arange(n), 0); inner = np.where(~edge)[0]; mp[inner] = n + np.arange(len(inner)); F = quads(nx, ny); G = mp[F][:, ::-1]
    return np.vstack([top, bot[inner]]), np.vstack([F, G]), np.concatenate([R[F], R[F][:, ::-1] + A([w + .13, .07])]), (nx, ny)
def collider(part_or_ob, dist=.004, friction=8, single=False):
    ob = part_or_ob if not isinstance(part_or_ob, Part) else ob_from(part_or_ob.V, part_or_ob.F); mod(ob, 'COLLISION'); c = ob.collision; c.thickness_outer = dist; c.thickness_inner = .1; c.cloth_friction = friction; c.use_culling = single; c.damping = .4; return ob
def simulate(ob, frames=60, colliders=(), mass=.15, tension=15, compression=None, shear=5, bend=.5, damping=5, bend_damping=.5, air=1, quality=8, pressure=None, uniform=0, shrink=0, selfcol=True, sd=.006, cd=.006, friction=8, self_friction=5, pin=None, internal=None, gravity=1, colq=3, on_frame=None, time_scale=1, shrink_group=None, linear=False, volume=None):
    """Run Blender's cloth on ob and return the settled mesh as (V, quads kept). pin: {vertex index: weight}. pressure: volume-keeping factor. shrink<0 makes the cloth larger than its starting shape (gives wrinkles)."""
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames; sc.gravity = (0, 0, -9.81 * gravity); m = mod(ob, 'CLOTH'); s, c = m.settings, m.collision_settings; s.quality = quality; s.mass = mass; s.tension_stiffness = tension; s.compression_stiffness = compression if compression is not None else tension; s.shear_stiffness = shear; s.bending_stiffness = bend
    s.tension_damping = s.compression_damping = s.shear_damping = damping; s.bending_damping = bend_damping; s.air_damping = air; s.shrink_min = shrink; s.time_scale = time_scale; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames + 1
    if linear: s.bending_model = 'LINEAR'
    if pressure is not None: s.use_pressure = True; s.pressure_factor = pressure; s.uniform_pressure_force = uniform; s.use_pressure_volume = volume is not None; s.target_volume = volume or 0
    if internal: s.use_internal_springs = True; s.internal_spring_max_length = internal[0]; s.internal_tension_stiffness = internal[1]; s.internal_tension_stiffness_max = internal[1]; s.internal_compression_stiffness = internal[2]; s.internal_compression_stiffness_max = internal[2]; s.internal_spring_normal_check = True
    c.use_collision = bool(colliders); c.collision_quality = colq; c.distance_min = cd; c.use_self_collision = selfcol; c.self_distance_min = sd; c.self_friction = self_friction
    if pin:
        g = ob.vertex_groups.new(name='pin'); [g.add([int(i)], float(w), 'REPLACE') for i, w in pin.items()]; s.vertex_group_mass = 'pin'
    if shrink_group:
        g = ob.vertex_groups.new(name='shrink'); [g.add([int(i)], float(w), 'REPLACE') for i, w in shrink_group.items()]; s.vertex_group_shrink = 'shrink'
    t = time.time(); rest = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get('co', rest); rest = rest.reshape(-1, 3)
    for f in range(1, frames + 1):
        if on_frame: on_frame(f, m)
        sc.frame_set(f)
    me = evaluated(ob); V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); bpy.data.meshes.remove(me); ob.modifiers.remove(m); V = V.reshape(-1, 3).astype(float); ob.data.vertices.foreach_set('co', V.astype(np.float32).reshape(-1)); ob.data.update()
    e = np.empty(len(ob.data.edges) * 2, np.int32); ob.data.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); l = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1); l0 = np.linalg.norm(rest[e[:, 0]] - rest[e[:, 1]], axis=1); st = (l / np.maximum(l0, 1e-4)); bad = int((st > 2.2).sum())
    print(f'  cloth {len(V)} verts, {frames} frames: {time.time() - t:.0f} s, z {V[:, 2].min():.3f}..{V[:, 2].max():.3f}' + (f'  WARNING {bad} overstretched edges, max {st.max():.1f}' if bad else '')); ob['bad'] = bad; return ob
def finish(ob, mat, tris, subdiv=0, smooth=0, angle=180):
    """Turn a settled cloth into a part: relax, optionally subdivide, reduce to `tris`, and keep the shading of the dense version by transferring its normals."""
    if smooth: mod(ob, 'SMOOTH', factor=.5, iterations=smooth)
    if subdiv: mod(ob, 'SUBSURF', levels=subdiv, render_levels=subdiv)
    hi = evaluated(ob); HV, HF, HUV = arrays(hi); hn = corner_normals(HV, HF, angle); drop(ob)
    if len(HF) <= tris: bpy.data.meshes.remove(hi); return Part(HV, HF, HUV, hn, mat)
    lo = bpy.data.objects.new('lo', hi); bpy.context.scene.collection.objects.link(lo); mod(lo, 'TRIANGULATE'); mod(lo, 'DECIMATE', ratio=tris / len(HF), use_collapse_triangulate=True); me = evaluated(lo); V, F, UV = arrays(me); bpy.data.meshes.remove(me); drop(lo)
    p = Part(V, F, UV, corner_normals(V, F, angle), mat); transfer_normals(p, HV, HF, hn); return p
def transfer_normals(p, HV, HF, hn):
    t = BVHTree.FromPolygons(HV.tolist(), HF.tolist()); vn = {}
    def look(v, near):
        # several layers may be close together: take the nearest one that faces the same way
        q = Vector(v); best = None
        for co, no, i, d in t.find_nearest_range(q, .012)[:24]:
            if no.dot(near) > .2 and (best is None or d < best[2]): best = (co, i, d)
        if best is None: return near
        a, b, c = HV[HF[best[1]]]; pt = A(best[0]); v0, v1, v2 = b - a, c - a, pt - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; den = d00 * d11 - d01 * d01
        if abs(den) < 1e-16: return near
        w1 = (d11 * d20 - d01 * d21) / den; w2 = (d00 * d21 - d01 * d20) / den; n = hn[best[1]]; r = n[0] * (1 - w1 - w2) + n[1] * w1 + n[2] * w2; r = Vector(r); return r.normalized() if r.length > 1e-6 else near
    N = p.N.reshape(-1, 3); C = p.F.reshape(-1)
    for k in range(len(C)):
        key = (int(C[k]), tuple(np.round(N[k], 2)))
        if key not in vn: vn[key] = look(p.V[C[k]], Vector(N[k]))
        N[k] = vn[key]
    p.N = N.reshape(-1, 3, 3)
def cached(key, fn):
    """Keep settled cloth between runs: fn returns a Part or a list of parts. The key should name every parameter that matters."""
    f = os.path.join(CACHE, key + '.npz')
    if os.path.exists(f) and not os.environ.get('FRESH'):
        z = np.load(f, allow_pickle=False); n = int(z['n']); r = [Part(z[f'V{i}'], z[f'F{i}'], z[f'U{i}'], z[f'N{i}'], str(z[f'm{i}'])) for i in range(n)]; return r if bool(z['many']) else r[0]
    r = fn(); L = r if isinstance(r, list) else [r]; d = dict(n=len(L), many=isinstance(r, list))
    for i, p in enumerate(L): d.update({f'V{i}': p.V.astype(np.float32), f'F{i}': p.F.astype(np.int32), f'U{i}': p.UV.astype(np.float32), f'N{i}': p.N.astype(np.float32), f'm{i}': p.mat})
    np.savez_compressed(f, **d); return r
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
def fbm(x, y, z=0, oct=3): return noise.fractal(Vector((x, y, z)), 1, 2, oct)

# ---------------------------------------------------------------- output
def write_glb(path, parts, colours):
    """One node; one mesh with a primitive per material (parts with .node set go to a node of their own, origin given by hinge)."""
    bins, views, accs, prims, mats = [], [], [], [], []
    def acc(a, comp, typ, target):
        b = a.tobytes(); o = sum(len(x) for x in bins); b += b'\0' * (-len(b) % 4); bins.append(b); views.append(dict(buffer=0, byteOffset=o, byteLength=len(b), target=target)); d = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=typ)
        if typ == 'VEC3' and target == 34962: d['min'] = [float(x) for x in a.min(0)]; d['max'] = [float(x) for x in a.max(0)]
        accs.append(d); return len(accs) - 1
    by = {}
    for p in parts: by.setdefault(p.mat, []).append(p)
    for mat, L in by.items():
        P = np.concatenate([p.V[p.F].reshape(-1, 3) for p in L]); N = np.concatenate([p.N.reshape(-1, 3) for p in L]); U = np.concatenate([p.UV.reshape(-1, 2) for p in L])
        P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([N[:, 0], N[:, 2], -N[:, 1]], 1); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); U = np.stack([U[:, 0], 1 - U[:, 1]], 1)
        X = np.concatenate([np.round(P, 5), np.round(N, 3), np.round(U, 4)], 1).astype(np.float32); K, inv = np.unique(X, axis=0, return_inverse=True); I = inv.reshape(-1, 3); I = I[np.linalg.norm(np.cross(K[I[:, 1], :3].astype(float) - K[I[:, 0], :3], K[I[:, 2], :3].astype(float) - K[I[:, 0], :3]), axis=1) > 1e-10]
        K = K.copy(); nn = K[:, 3:6]; K[:, 3:6] = nn / np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); prims.append(dict(attributes=dict(POSITION=acc(K[:, :3].copy(), 5126, 'VEC3', 34962), NORMAL=acc(K[:, 3:6].copy(), 5126, 'VEC3', 34962), TEXCOORD_0=acc(K[:, 6:].copy(), 5126, 'VEC2', 34962)), indices=acc(I.reshape(-1).astype(np.uint32), 5125, 'SCALAR', 34963), material=len(mats)))
        c, rough, metal = colours(mat); mats.append(dict(name=mat, pbrMetallicRoughness=dict(baseColorFactor=[*c, 1], metallicFactor=metal, roughnessFactor=rough)))
    j = dict(asset=dict(version='2.0', generator='container soft'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=os.path.basename(path)[:-4])], meshes=[dict(primitives=prims)], materials=mats, accessors=accs, bufferViews=views, buffers=[dict(byteLength=sum(len(b) for b in bins))])
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bb = b''.join(bins)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bb)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(bb), 0x004E4942) + bb)
def save(name, parts, category, tags=(), anchor='floor', tints=None, proxy=None, centre=False, **extra):
    parts = [q for p in parts for q in (p if isinstance(p, list) else [p])]; tints = tints or {}
    if centre: lo = np.min([p.lo for p in parts], 0); hi = np.max([p.hi for p in parts], 0); d = -(lo + hi) / 2; d[2] = -lo[2] if centre == 'z' else 0; parts = [p.at(*d) for p in parts]
    if anchor in ('floor', 'counter'):
        for p in parts: p.V[:, 2] = np.maximum(p.V[:, 2], 0)
    def colours(mat):
        base, _, slot = mat.partition('@'); s = base.replace('lib_', ''); c = tints.get(slot) or PLAIN.get(s, '#b8b2a6'); metal = 1 if s in ('brass', 'chrome', 'steel_brushed', 'copper') else 0; return srgb(c), .35 if metal else .8, metal
    write_glb(os.path.join(RAW, name + '.glb'), parts, colours); lo = np.min([p.lo for p in parts], 0); hi = np.max([p.hi for p in parts], 0)
    side = dict(name=name, category=category, anchor=anchor, tags=list(tags), **({'tints': tints} if tints else {}), **extra); json.dump(side, open(os.path.join(MODELS, name + '.json'), 'w'), indent=1)
    json.dump(dict(proxy=proxy or 500), open(os.path.join(RAW, name + '.opt'), 'w')); by = {}
    for p in parts: by[p.mat] = by.get(p.mat, 0) + p.tris
    print(f'RAW {name}: {sum(by.values())} tris, x {lo[0]:.3f}..{hi[0]:.3f}  y {lo[1]:.3f}..{hi[1]:.3f}  z {lo[2]:.3f}..{hi[2]:.3f}  {by}', flush=True)
def fillet(points, r=.05, k=6, closed=False):
    """Polyline with its corners rounded to radius r (exact arcs): for bent tube and bar."""
    P = A(points, float); n = len(P); out = []
    for i in range(n):
        if not closed and i in (0, n - 1): out.append(P[i]); continue
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]; u, v = (a - b), (c - b); lu, lv = np.linalg.norm(u), np.linalg.norm(v); u, v = u / lu, v / lv; th = math.acos(np.clip(u @ v, -1, 1)); rr = r[i] if hasattr(r, '__len__') else r
        if th > math.pi - .02 or rr <= 0: out.append(b); continue
        t = min(rr / math.tan(th / 2), lu * .49, lv * .49); rr = t * math.tan(th / 2); w = (u + v) / np.linalg.norm(u + v); cen = b + w * (rr / math.sin(th / 2)); p, q = b + u * t - cen, b + v * t - cen; om = math.acos(np.clip(p @ q / rr ** 2, -1, 1))
        for s in np.linspace(0, 1, k + 1): out.append(cen + (math.sin((1 - s) * om) * p + math.sin(s * om) * q) / math.sin(om))
    return A(out)
def surf(fn, nu, nv, mat, closed=False, uv=None, angle=80, flip=False, caps=False):
    """Surface from fn(s, t) on s, t in 0..1 (arrays) -> x, y, z; closed joins s = 1 to s = 0. UVs follow arc length. caps closes the t ends with a fan."""
    s, t = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1), indexing='ij'); P = np.stack([A(q) + 0 * s for q in fn(s, t)], -1); du = np.concatenate([np.zeros((1, nv + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); dv = np.concatenate([np.zeros((nu + 1, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1)
    U = np.stack([du.max(1)[:, None] + 0 * s, dv.max(0)[None] + 0 * s], -1) if uv is None else np.stack([A(q) + 0 * s for q in uv(s, t)], -1); V = P.reshape(-1, 3); W = U.reshape(-1, 2); m = nv + 1; i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing='ij'); a = (i * m + j).reshape(-1); F = np.concatenate([np.stack([a, a + m, a + m + 1], 1), np.stack([a, a + m + 1, a + 1], 1)])
    if flip: F = F[:, ::-1]
    uvc = W[F]; mp = np.arange(len(V))
    if closed: mp[nu * m:] = np.arange(m)
    F = mp[F]
    if caps:
        for q, sg in ((0, 1), (nv, -1)):
            c = len(V); V = np.vstack([V, P[:nu, q].mean(0)]); ring = np.arange(nu) * m + q; nx = np.roll(ring, -1); f = np.stack([np.full(nu, c), nx, ring], 1)[:, ::sg * (1 if not flip else -1)]; F = np.vstack([F, f]); ax = np.argsort(np.ptp(P[:nu, q], axis=0))[1:]; uvc = np.concatenate([uvc, V[f][:, :, ax]])
    ar = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1) > 1e-10; F, uvc = F[ar], uvc[ar]; return Part(V, F, uvc, corner_normals(V, F, angle), mat)
