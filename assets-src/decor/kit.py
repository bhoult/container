"""Small modelling kit for the decor models. Everything is written in glTF axes (x right, y up, z to the front, metres);
the swap to Blender's axes happens once, in Model.save(). UVs are in metres with wood grain along U."""
import bpy, bmesh, math, random, json, os, sys, pathlib
import numpy as np
from math import pi, tau, sin, cos, sqrt, atan2, radians as rad, hypot
from mathutils import Vector, Matrix, Euler, noise

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW, OUT, TEX = ROOT / 'assets-src/cache/raw', ROOT / 'public/assets/models', ROOT / 'assets-src/cache/decor/tex'
REG = {}

# plausible flat colours (sRGB hex, roughness, metalness): seen until the texture sets exist, and used by the light-bake proxy
LIB = dict(oak_light=('c4a27a', .5, 0), walnut=('6b4a33', .45, 0), plywood_birch=('d3b68c', .5, 0), butcher_block=('b98c5c', .5, 0), wood_black=('2b2826', .7, 0),
  pine_boards=('d0a870', .6, 0), steel_black=('1e1e1f', .45, .6), steel_brushed=('a9aaab', .3, 1), brass=('b8924e', .28, 1), chrome=('d4d6d8', .08, 1), copper=('b87350', .3, 1),
  marble_white=('e4e2de', .2, 0), granite_dark=('3a3a3c', .25, 0), concrete_smooth=('a3a19c', .7, 0), soapstone=('4a4e50', .4, 0), floor_terrazzo=('cfcac2', .35, 0), floor_cork=('b08a5e', .8, 0),
  linen=('ddd5c6', .9, 0), boucle=('e6e0d5', .95, 0), cotton=('ece8e0', .9, 0), velvet=('6c7a6c', .8, 0), leather=('8a5a38', .5, 0), knit=('d8cfc0', .95, 0), rug_wool=('d8d0c2', .95, 0), jute=('b3946a', .95, 0),
  ceramic_white=('ece9e3', .25, 0), plastic_white=('e6e6e4', .4, 0), plastic_black=('1c1c1d', .4, 0), rubber_black=('1a1a1a', .85, 0), paint_satin=('e8e6e1', .4, 0), paint_matte=('e6e3dc', .8, 0),
  enamel=('eeeae2', .2, 0), paper=('f0ece2', .85, 0), wicker=('b48a58', .75, 0), steel_painted=('d8d8d4', .5, .2), steel_galvanized=('b2b5b6', .45, 1), towel=('ece8e0', .95, 0), curtain_sheer=('f4f2ec', .9, 0))

def lin(h):
    if not isinstance(h, str): return tuple(h[:3])
    c = [int(h.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

def image(path, data=False, size=None):
    path = str(path); key = f'{os.path.basename(path)}|{size}'
    if key in bpy.data.images: return bpy.data.images[key]
    im = bpy.data.images.load(path); im.name = key
    if data: im.colorspace_settings.name = 'Non-Color'
    if size and max(im.size) > size: k = size / max(im.size); im.scale(max(4, int(im.size[0] * k)), max(4, int(im.size[1] * k)))
    return im

SPEC = {}
def mat(name, color='888888', rough=.6, metal=0., tex=None, normal=None, orm=None, emit=None, power=1., emit_tex=None, alpha=1., clip=False, double=False, nscale=1., size=None):
    """Declare a non-library material. Textures are file names in the decor texture folder (or absolute paths)."""
    SPEC[name] = dict(color=color, rough=rough, metal=metal, tex=tex, normal=normal, orm=orm, emit=emit, power=power, emit_tex=emit_tex, alpha=alpha, clip=clip, double=double, nscale=nscale, size=size); return name

def get_mat(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    s = SPEC.get(name)
    if s is None:
        k = name.split('@')[0]
        if not k.startswith('lib_'): raise KeyError(f'material {name} not declared')
        c, r, me = LIB[k[4:]]; s = dict(color=c, rough=r, metal=me, tex=None, normal=None, orm=None, emit=None, power=1, emit_tex=None, alpha=1, clip=False, double=name.split('@')[0] in ('lib_curtain_sheer',), nscale=1, size=None)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links
    b.inputs['Base Color'].default_value = (*lin(s['color']), 1); b.inputs['Roughness'].default_value = s['rough']; b.inputs['Metallic'].default_value = s['metal']
    def img(f, data):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = image(f if os.path.isabs(str(f)) else TEX / f, data, s['size']); return n
    if s['tex']:
        n = img(s['tex'], False); L.new(n.outputs['Color'], b.inputs['Base Color'])
        if s['clip']: L.new(n.outputs['Alpha'], b.inputs['Alpha'])
    if s['normal']:
        n = img(s['normal'], True); nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = s['nscale']; L.new(n.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs['Normal'], b.inputs['Normal'])
    if s['orm']:
        n = img(s['orm'], True); sp = nt.nodes.new('ShaderNodeSeparateColor'); L.new(n.outputs['Color'], sp.inputs['Color']); L.new(sp.outputs['Green'], b.inputs['Roughness']); L.new(sp.outputs['Blue'], b.inputs['Metallic'])
    if s['emit']:
        b.inputs['Emission Color'].default_value = (*lin(s['emit']), 1); b.inputs['Emission Strength'].default_value = s['power']
        if s['emit_tex']: n = img(s['emit_tex'], False); L.new(n.outputs['Color'], b.inputs['Emission Color'])
    if s['alpha'] < 1: b.inputs['Alpha'].default_value = s['alpha']; m.surface_render_method = 'BLENDED'
    m.use_backface_culling = not s['double']
    return m

# shared special materials
mat('glass_clear', 'f4f8f8', .03, alpha=.14); mat('glass_smoke', '6a5a4a', .04, alpha=.35); mat('mirror_silver', 'f2f4f4', .02, 1.)
mat('emit_bulb', 'fff4e0', .4, emit='ffd9a0', power=6); mat('emit_panel', 'fff8ee', .5, emit='ffe6c4', power=3); mat('emit_flame', 'ffd080', .5, emit='ffb050', power=6)
mat('emit_shade', 'f1e7d6', .9, emit='ffd6a0', power=.9, emit_tex='shade.png'); mat('emit_paper', 'f6efe2', .9, emit='ffdcb0', power=.9, emit_tex='paper_glow.png')

# many small coloured things share one material: a swatch texture (colour + roughness); a part is given a constant UV on its swatch
PALETTE = dict(ceramic_sand=('c9b594', .5), ceramic_ink=('2c3437', .3), ceramic_terracotta=('a8694a', .8), ceramic_sage=('8b9a83', .45), ceramic_stone=('9a948a', .75), ceramic_cream=('e8dfcd', .4), stem_green=('5d7a3c', .6), stem_dry=('a98f63', .85), art_mount=('f3f0e8', .45), white=('f2f0ea', .5), black=('1b1b1c', .5), black_matte=('1f1f20', .85), charcoal=('3a3c3d', .7), grey=('8d8f8f', .6), navy=('2a3441', .8), denim=('4d5f70', .9), olive=('5f604a', .85), rust=('94553c', .75), ochre=('b8934e', .75), blush=('d2b5aa', .8), cream=('e6dcc8', .8), camel=('ad8a63', .85), forest=('34473c', .8), brown=('5a3d29', .7), tan=('a07a54', .6), red=('8f3a30', .6), sky=('93a9b5', .8), stone=('bdb5a6', .85), wax=('efe6d2', .55), soil_dark=('3a2c22', .95), wood_light=('cda878', .6), wood_dark=('5b3b27', .5), yellow=('d0a94e', .5), teal=('3a6165', .55), pebble=('a49c8e', .8), straw=('cdb283', .85))
PALI = {n: i for i, n in enumerate(PALETTE)}
def pal_uv(n): i = PALI[n]; return ((i % 8 + .5) / 8, 1 - (i // 8 + .5) / 8)
mat('palette', '8f8674', .6, tex='palette.png', orm='palette_orm.png'); mat('palette_cloth', '8f8674', .9, tex='palette.png', double=True)

class Part:
    """Vertices, polygons and per-corner UVs. Every shape function returns one; Model.add places it."""
    def __init__(s, V, F, UV=None): s.V = np.asarray(V, float).reshape(-1, 3); s.F = [tuple(f) for f in F]; s.UV = UV; s.mats = None
    def copy(s): p = Part(s.V.copy(), s.F, s.UV); p.mats = s.mats; return p
    def T(s, M): M = np.array(M); s.V = s.V @ M[:3, :3].T + M[:3, 3]; \
        s.F, s.UV = ([f[::-1] for f in s.F], [u[::-1] for u in s.UV] if s.UV else None) if np.linalg.det(M[:3, :3]) < 0 else (s.F, s.UV); return s
    def move(s, x=0, y=0, z=0): s.V = s.V + np.array([x, y, z]); return s
    def rot(s, rx=0, ry=0, rz=0): return s.T(Euler((rad(rx), rad(ry), rad(rz))).to_matrix().to_4x4())
    def scale(s, x, y=None, z=None): y = x if y is None else y; z = x if z is None else z; return s.T(np.diag([x, y, z, 1.]))
    def warp(s, f): s.V = np.array([f(*v) for v in s.V], float); return s
    def flip(s): s.F = [f[::-1] for f in s.F]; s.UV = [u[::-1] for u in s.UV] if s.UV else None; return s
    def bounds(s): return s.V.min(0), s.V.max(0)
    def uvbox(s, grain='auto', off=None, k=1.):
        lo, hi = s.bounds(); ext = hi - lo
        g = int(np.argmax(ext)) if grain == 'auto' else 'xyz'.index(grain); o = off if off is not None else (random.uniform(0, 7), random.uniform(0, 7)); s.UV = []
        for f in s.F:
            P = s.V[list(f)]; n = np.abs(newell(P)); a = int(np.argmax(n)); rest = [i for i in range(3) if i != a]
            u, v = (g, [i for i in rest if i != g][0]) if a != g else rest
            s.UV.append([(p[u] * k + o[0], p[v] * k + o[1]) for p in P])
        return s
def newell(P): Q = np.roll(P, -1, 0); return np.array([((P[:, 1] - Q[:, 1]) * (P[:, 2] + Q[:, 2])).sum(), ((P[:, 2] - Q[:, 2]) * (P[:, 0] + Q[:, 0])).sum(), ((P[:, 0] - Q[:, 0]) * (P[:, 1] + Q[:, 1])).sum()]) / 2
def merge(*ps):
    V, F, UV, n = [], [], [], 0
    for p in ps:
        if p.UV is None: p.uvbox()
        V.append(p.V); F += [tuple(i + n for i in f) for f in p.F]; UV += p.UV; n += len(p.V)
    return Part(np.concatenate(V), F, UV)
def bm_part(bm):
    bm.verts.index_update(); return Part([v.co[:] for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces])
def part_bm(p): bm = bmesh.new(); vs = [bm.verts.new(v) for v in p.V]; [bm.faces.new([vs[i] for i in f]) for f in p.F]; bm.normal_update(); return bm

# ---------------------------------------------------------------- shapes
def rbox(w, h, d, r=.0015, seg=1, grain='auto', off=None):
    """Box with rounded edges, centred on the origin. One segment = 24 vertices, 44 triangles."""
    r = min(r, .49 * min(w, h, d)); e = np.array([w, h, d]) / 2
    if seg > 1:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True); p = bm_part(bm); bm.free(); return p.uvbox(grain, off)
    V, idx = [], {}
    for sx in (0, 1):
        for sy in (0, 1):
            for sz in (0, 1):
                s = np.array([sx, sy, sz]) * 2 - 1
                for a in range(3): q = s * (e - r); q[a] = s[a] * e[a]; idx[sx, sy, sz, a] = len(V); V.append(q)
    F = []
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for sa in (0, 1):
            q = []
            for sb, sc in ((0, 0), (1, 0), (1, 1), (0, 1)): k = [0] * 3; k[a], k[b], k[c] = sa, sb, sc; q.append(idx[(*k, a)])
            F.append(q if sa else q[::-1])
        for sb in (0, 1):
            for sc in (0, 1):
                k0 = [0] * 3; k0[b], k0[c] = sb, sc; k1 = list(k0); k1[a] = 1
                F.append([idx[(*k0, b)], idx[(*k1, b)], idx[(*k1, c)], idx[(*k0, c)]])
    for sx in (0, 1):
        for sy in (0, 1):
            for sz in (0, 1): F.append([idx[sx, sy, sz, a] for a in range(3)])
    V = np.array(V); F = [f if np.dot(newell(V[f]), V[f].mean(0)) > 0 else f[::-1] for f in F]
    return Part(V, F).uvbox(grain, off)

def fillet(pts, r, n=3, closed=False):
    """Round the corners of a 2D or 3D polyline. r: radius or one per point."""
    P = [np.array(p, float) for p in pts]; N = len(P); R = r if hasattr(r, '__len__') else [r] * N; out = []
    for i in range(N):
        if (not closed and i in (0, N - 1)) or R[i] <= 0: out.append(P[i]); continue
        a, b, c = P[i - 1], P[i], P[(i + 1) % N]; u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v)
        if lu < 1e-9 or lv < 1e-9: out.append(b); continue
        u /= lu; v /= lv; ang = math.acos(max(-1, min(1, float(u @ v)))); 
        if ang > pi - .02: out.append(b); continue
        t = min(R[i] / math.tan(ang / 2), .49 * lu, .49 * lv); rr = t * math.tan(ang / 2); bis = u + v; bis /= np.linalg.norm(bis); cen = b + bis * rr / sin(ang / 2)
        p0, p1 = b + u * t - cen, b + v * t - cen; w = math.acos(max(-1, min(1, float(p0 @ p1) / rr / rr)))
        for k in range(n + 1): s = k / n; out.append(cen + (sin((1 - s) * w) * p0 + sin(s * w) * p1) / sin(w))
    return [tuple(p) for p in out]

def lathe(prof, n=32, uv='cyl', off=None, arc=tau, wob=None):
    """Revolve (radius, y) points around y. A profile running upwards faces outwards. r = 0 closes with a pole."""
    V, F, UV, rings = [], [], [], []; full = arc > tau - 1e-6; m = n if full else n + 1
    for r, y in prof:
        if r < 1e-6: rings.append([len(V)] * (n + 1)); V.append((0, y, 0)); continue
        i0 = len(V); rings.append([i0 + j % m for j in range(n + 1)]); V += [(r * cos(arc * j / n), y, r * sin(arc * j / n)) for j in range(m)]
    s = np.concatenate([[0], np.cumsum([hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(prof, prof[1:])])]); R = max(p[0] for p in prof); o = off or (random.uniform(0, 5), random.uniform(0, 5))
    for i in range(len(prof) - 1):
        for j in range(n):
            a, b, c, d = rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]
            q = [(a, i, j), (b, i + 1, j), (c, i + 1, j + 1), (d, i, j + 1)]
            if a == d: q = q[:3]
            elif b == c: q = [q[0], q[1], q[3]]
            if len({x[0] for x in q}) < 3: continue
            F.append([x[0] for x in q]); UV.append([(s[x[1]] + o[0], arc * x[2] / n * R + o[1]) for x in q])
    p = Part(V, F, UV); return p if uv == 'cyl' else p.uvbox('x', off)
def cyl(r, h, n=24, bev=.0015, r2=None, uv='cyl', off=None):
    """Solid cylinder (or cone) standing on y = 0."""
    r2 = r if r2 is None else r2; b = min(bev, h / 3, r / 2, r2 / 2); return lathe([(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)], n, uv, off)

def tube(pts, r, n=8, cap=True, closed=False, flat=1., up=None, uvk=1.):
    """Sweep a round (or flattened) section along points. r: radius or one per point."""
    P = np.array(pts, float); N = len(P); R = np.full(N, r) if not hasattr(r, '__len__') else np.array(r, float); V, F, UV = [], [], []
    T = np.zeros_like(P)
    for i in range(N): T[i] = (P[(i + 1) % N] - P[i - 1]) if closed or 0 < i < N - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2])
    T /= np.linalg.norm(T, axis=1)[:, None] + 1e-12; a = np.array(up if up is not None else ((0, 1, 0) if abs(T[0][1]) < .9 else (1, 0, 0)), float); a = a - T[0] * (a @ T[0]); a /= np.linalg.norm(a); frames = []
    for i in range(N):
        if up is not None: a = np.array(up, float)
        a = a - T[i] * (a @ T[i]); a /= np.linalg.norm(a) + 1e-12; frames.append((a, np.cross(T[i], a)))
    for i in range(N):
        a, b = frames[i]
        for j in range(n): t = tau * j / n; V.append(P[i] + R[i] * (cos(t) * a * flat + sin(t) * b))
    L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); o = (random.uniform(0, 5), random.uniform(0, 5)); C = R.max() * tau
    for i in range(N if closed else N - 1):
        k = (i + 1) % N; lk = L[i] + np.linalg.norm(P[k] - P[i])
        for j in range(n): q = (j + 1) % n; F.append((i * n + j, i * n + q, k * n + q, k * n + j)); v0, v1 = j / n * C, (j + 1) / n * C; UV.append([(L[i] + o[0], v0 + o[1]), (L[i] + o[0], v1 + o[1]), (lk + o[0], v1 + o[1]), (lk + o[0], v0 + o[1])])
    if cap and not closed:
        for ring, rev in ((0, True), (N - 1, False)): f = [ring * n + j for j in range(n)]; f = f[::-1] if rev else f; F.append(tuple(f)); UV.append([(o[0] + R[ring] * cos(tau * j / n), o[1] + R[ring] * sin(tau * j / n)) for j in range(n)])
    if uvk != 1: UV = [[(a * uvk, b * uvk) for a, b in q] for q in UV]
    return Part(V, F, UV)

def arc_pts(c, r, a0, a1, n, plane='xy'):
    i, j = 'xyz'.index(plane[0]), 'xyz'.index(plane[1]); out = []
    for k in range(n + 1): t = rad(a0 + (a1 - a0) * k / n); p = list(c); p[i] += r * cos(t); p[j] += r * sin(t); out.append(tuple(p))
    return out
def catmull(pts, n=6, closed=False):
    P = [np.array(p, float) for p in pts]; N = len(P); out = []
    g = (lambda i: P[i % N]) if closed else (lambda i: P[max(0, min(N - 1, i))])
    for i in range(N if closed else N - 1):
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)))
    if not closed: out.append(tuple(P[-1]))
    return out

def offset2(poly, d):
    """Inset a counter-clockwise polygon by d (mitred)."""
    P = np.array(poly, float); n = len(P); out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]; e0, e1 = b - a, c - b; n0 = np.array([-e0[1], e0[0]]) / (hypot(*e0) + 1e-12); n1 = np.array([-e1[1], e1[0]]) / (hypot(*e1) + 1e-12); m = n0 + n1; m /= hypot(*m) + 1e-12; out.append(b + m * d / max(.35, float(m @ n0)))
    return out
def prism(poly, h, r=.0015, axis='y', grain='auto', off=None, seg=1, top_r=None, holes=None):
    """Extrude a 2D polygon with rounded rims. axis y: polygon is (x, z), rises from y = 0. axis z: (x, y), from z = 0. axis x: (z, y), from x = 0."""
    P = np.array(poly, float); area = sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) / 2
    if area < 0: P = P[::-1]
    n = len(P); tr = r if top_r is None else top_r; rings = []
    for k in range(seg + 1): a = pi / 2 * k / seg; rings.append((offset2(P, r * (1 - sin(a))), r * (1 - cos(a))))
    for k in range(seg + 1): a = pi / 2 * k / seg; rings.append((offset2(P, tr * (1 - cos(a))), h - tr * (1 - sin(a))))
    V = [(q[0], q[1], z) for ring, z in rings for q in ring]; F = [tuple(range(n))[::-1]]
    for i in range(len(rings) - 1):
        for j in range(n): F.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    m = (len(rings) - 1) * n; F.append(tuple(range(m, m + n))); p = Part(V, F)
    p.V = p.V if axis == 'z' else (np.stack([p.V[:, 0], p.V[:, 2], p.V[:, 1]], 1) if axis == 'y' else np.stack([p.V[:, 2], p.V[:, 1], p.V[:, 0]], 1))
    if axis in 'yx': p.F = [f[::-1] for f in p.F]
    return p.uvbox(grain, off)
def flute_ring(R, n, depth=None, k=4):
    """Outline of a reeded drum: n half-round reeds around radius R."""
    w = pi * R / n; d = depth or w * .8; out = []
    for i in range(n):
        for j in range(k): t = j / k; a = tau * (i + t) / n; r = R + d * sin(pi * t); out.append((r * cos(a), r * sin(a)))
    return out
def rrect(w, d, r, n=4):
    """Rounded rectangle outline around the origin; r may be one radius per corner."""
    q = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]; return fillet(q, r, n, True)
def ellipse(a, b, n=40, p=2.): return [(a * math.copysign(abs(cos(tau * i / n)) ** (2 / p), cos(tau * i / n)), b * math.copysign(abs(sin(tau * i / n)) ** (2 / p), sin(tau * i / n))) for i in range(n)]

def staves(p, axis, cuts, grain):
    """Cut a part across `axis` at the given positions and give each stave its own piece of wood grain (glued boards)."""
    a = 'xyz'.index(axis); bm = part_bm(p)
    for c in cuts: co = [0, 0, 0]; co[a] = c; no = [0, 0, 0]; no[a] = 1; bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=co, plane_no=no, dist=1e-6)
    q = bm_part(bm); bm.free(); q.uvbox(grain, (0, 0)); offs = [(random.uniform(0, 7), random.uniform(0, 7)) for _ in range(len(cuts) + 1)]
    for i, f in enumerate(q.F): c = q.V[list(f)].mean(0)[a]; o = offs[sum(c > x for x in cuts)]; q.UV[i] = [(u + o[0], v + o[1]) for u, v in q.UV[i]]
    return q

def frame(w, h, prof, grain=True):
    """Mitred frame in the xy plane, outer size w x h, centred in x, bottom at y = 0. prof: closed (inward, z) section, counter-clockwise seen with inward to the right."""
    parts = []
    for side in range(4):
        L = w if side % 2 == 0 else h; V, F = [], []
        for (i, z) in prof: V += [(-L / 2 + i, i, z), (L / 2 - i, i, z)]
        n = len(prof); F = [(2 * a, 2 * a + 1, 2 * ((a + 1) % n) + 1, 2 * ((a + 1) % n)) for a in range(n)]
        p = Part(V, F); c = p.V.mean(0); a0 = np.mean([q[0] for q in prof]), np.mean([q[1] for q in prof])
        p.F = [f if np.dot(newell(p.V[list(f)])[1:], p.V[list(f)].mean(0)[1:] - np.array(a0)) > 0 else f[::-1] for f in p.F]; p.uvbox('x')
        if side == 1: p.rot(0, 0, 90).move(w / 2, h / 2)
        if side == 2: p.rot(0, 0, 180).move(0, h)
        if side == 3: p.rot(0, 0, -90).move(-w / 2, h / 2)
        parts.append(p)
    return merge(*parts)
def quad(w, h, uv01=True, axis='z'):
    """Flat panel with UV 0..1, facing +z (centred in x, bottom at y = 0) or +y (centred)."""
    V = [(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, h, 0), (-w / 2, h, 0)]
    if axis == 'y': V = [(-w / 2, 0, h / 2), (w / 2, 0, h / 2), (w / 2, 0, -h / 2), (-w / 2, 0, -h / 2)]
    return Part(V, [(0, 1, 2, 3)], [[(0, 0), (1, 0), (1, 1), (0, 1)] if uv01 else [(0, 0), (w, 0), (w, h), (0, h)]])

def grid(f, nu, nv, uv=None, closed_u=False, closed_v=False):
    """Surface from f(u, v) with u, v in 0..1. uv: function (u, v) -> texture coordinates (default 0..1)."""
    mu, mv = (nu if closed_u else nu + 1), (nv if closed_v else nv + 1); V = [f(i / nu, j / nv) for i in range(mu) for j in range(mv)]; F, UV = [], []; t = uv or (lambda a, b: (a, b))
    for i in range(nu):
        for j in range(nv): q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; F.append([(a % mu) * mv + b % mv for a, b in q]); UV.append([t(a / nu, b / nv) for a, b in q])
    return Part(V, F, UV)
def cushion(w, h, d, r=None, n=8, puff=.0, wrinkle=0., seed=0, sag=0., pinch=0.):
    """Soft rounded box, bottom at y = 0. puff swells the faces, pinch pulls the corners out like a filled cover."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=n - 1, use_grid_fill=True); p = bm_part(bm); bm.free(); r = r or min(w, h, d) * .4; e = np.array([w, h, d]) / 2; out = []
    for v in p.V:
        v = np.sign(v) * np.abs(v) ** .8; q = v * e; c = np.clip(q, -(e - r), e - r); dv = q - c; L = np.linalg.norm(dv); s = c + dv / L * r if L > 1e-9 else q
        fx, fy, fz = (1 - v[0] ** 2), (1 - v[1] ** 2), (1 - v[2] ** 2); s = s + np.array([math.copysign(1, v[0]) * puff * fy * fz * .5 * (abs(v[0]) > .99), v[1] * puff * fx * fz, math.copysign(1, v[2]) * puff * fx * fy * .5 * (abs(v[2]) > .99)])
        if pinch: k = (abs(v[0]) * abs(v[2])) ** 6; s = s * np.array([1 + pinch * k, 1 - .5 * k, 1 + pinch * k])
        if sag and v[1] > 0: s[1] -= sag * fx * fz * v[1]
        if wrinkle: nz = noise.fractal(Vector((s[0] * 9 + seed, s[1] * 9, s[2] * 9)), 1., 2., 3); s = s + wrinkle * nz * v / (np.linalg.norm(v) + 1e-9)
        out.append(s)
    p.V = np.array(out); p.move(0, h / 2, 0); return p.uvbox('x')

# ---------------------------------------------------------------- the model being built
class Model:
    def __init__(s, name): s.name = name; s.nodes = {'': []}; s.origin = {'': (0, 0, 0)}; s.cur = ''; s.lights = []; s.hinges = {}; s.M = [np.eye(4)]; s.stats = {}
    def add(s, p, m, at=(0, 0, 0), rot=None, scale=None, smooth=50, col=None):
        p = p.copy()
        if p.UV is None: p.uvbox()
        if scale is not None: p.scale(*(scale if hasattr(scale, '__len__') else (scale,)))
        if rot: p.rot(*rot)
        if m.split(':')[0] in PALI: n, _, k = m.partition(':'); p.UV = [[pal_uv(n)] * len(f) for f in p.F]; m = 'palette_cloth' if k == 'cloth' else 'palette'
        p.move(*at); p.T(s.M[-1]); s.nodes[s.cur].append((p, m, smooth)); return p
    def box(s, x0, x1, y0, y1, z0, z1, m, r=.0015, grain='auto', off=None, seg=1, world=False):
        p = rbox(x1 - x0, y1 - y0, z1 - z0, r, seg, grain, off).move((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
        if world: p.uvbox(grain, off or (0, 0))
        return s.add(p, m)
    def bar(s, a, b, w, d, m, r=.0015, up=(0, 0, 1)):
        """Rectangular bar from point a to b (w along the side, d along `up`)."""
        a, b = Vector(a), Vector(b); L = (b - a).length; y = (b - a).normalized(); z = Vector(up); z = (z - y * z.dot(y)).normalized(); x = y.cross(z); M = Matrix((x, y, z)).transposed().to_4x4(); M.translation = (a + b) / 2
        return s.add(rbox(w, L, d, r, grain='y').T(M), m)
    def light(s, p, lm, k=2700, type='point', dir=None, cone=None):
        q = s.M[-1] @ np.array([*p, 1.]); l = dict(p=[round(float(v), 4) for v in q[:3]], lm=lm, k=k, type=type)
        if dir: d = s.M[-1][:3, :3] @ np.array(dir, float); d /= np.linalg.norm(d); l['dir'] = [round(float(v), 3) for v in d]
        if cone: l['cone'] = cone
        s.lights.append(l)
    class _Push:
        def __init__(s, m, M): s.m, s.M = m, M
        def __enter__(s): s.m.M.append(s.m.M[-1] @ s.M)
        def __exit__(s, *a): s.m.M.pop()
    def at(s, x=0, y=0, z=0, rx=0, ry=0, rz=0, k=1.): return Model._Push(s, np.array(Matrix.Translation((x, y, z)) @ Euler((rad(rx), rad(ry), rad(rz))).to_matrix().to_4x4() @ Matrix.Scale(k, 4)))
    class _Node:
        def __init__(s, m, n, o): s.m, s.n, s.o = m, n, o
        def __enter__(s): s.prev = s.m.cur; s.m.cur = s.n; s.m.nodes.setdefault(s.n, []); s.m.origin[s.n] = tuple((s.m.M[-1] @ np.array([*s.o, 1.]))[:3])
        def __exit__(s, *a): s.m.cur = s.prev
    def hinge(s, name, origin, axis='y', move=0):
        """Moving part. move: degrees about the axis from the modelled position to the other one (open door, folded leaf); 360 = turns freely."""
        s.hinges['hinge_' + name] = dict(axis=axis, move=move); return Model._Node(s, 'hinge_' + name, origin)

    def save(s, anchor, **meta):
        allv = np.concatenate([p.V for ps in s.nodes.values() for p, *_ in ps]); lo, hi = allv.min(0), allv.max(0); c = (lo + hi) / 2
        shift = {'floor': (-c[0], -lo[1], -c[2]), 'counter': (-c[0], -lo[1], -c[2]), 'wall': (-c[0], -lo[1], -lo[2]), 'back': (-c[0], -lo[1], -lo[2]), 'ceiling': (0, -hi[1], 0)}[anchor]
        if meta.pop('keep', False): shift = (0, 0, 0)
        sh = np.array(shift, float); bpy.ops.object.select_all(action='DESELECT'); objs = []
        for node, ps in s.nodes.items():
            if not ps: continue
            org = np.array(s.origin[node]) + (sh if node else 0); names = []; V, F, UV, MI, N, base = [], [], [], [], [], 0
            for p, m, smooth in ps:
                P = p.V + sh - org; fn = [newell(P[list(f)]) for f in p.F]; ar = [np.linalg.norm(n) + 1e-14 for n in fn]; un = [n / a for n, a in zip(fn, ar)]; inc = [[] for _ in range(len(P))]
                for i, f in enumerate(p.F):
                    for v in f: inc[v].append(i)
                ct = cos(rad(smooth)) if smooth else 2.; fm = p.mats if p.mats else [m] * len(p.F)
                for i, f in enumerate(p.F):
                    if ar[i] < 1e-13: continue
                    if fm[i] not in names: names.append(fm[i])
                    F.append([v + base for v in f]); MI.append(names.index(fm[i])); UV += p.UV[i]
                    for v in f:
                        if ct > 1: N.append(un[i]); continue
                        t = np.zeros(3)
                        for g in inc[v]:
                            if un[g] @ un[i] >= ct: t = t + fn[g]
                        l = np.linalg.norm(t); N.append(t / l if l > 1e-14 else un[i])
                V.append(P); base += len(P)
            V = np.concatenate(V); B = np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); N = np.array(N); NB = np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1)
            me = bpy.data.meshes.new(node or s.name); me.from_pydata(B.tolist(), [], F); ob = bpy.data.objects.new(node or s.name, me); bpy.context.scene.collection.objects.link(ob)
            for n in names: me.materials.append(get_mat(n))
            me.polygons.foreach_set('material_index', MI); uvl = me.uv_layers.new(name='UVMap'); uvl.data.foreach_set('uv', np.array(UV, float).ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set(NB.tolist())
            ob.select_set(True); objs.append(ob)
            if node:   # an empty holds the hinge origin: the packer's quantisation rewrites the transform of the mesh node itself
                ob.name = me.name = 'part_' + node[6:]; e = bpy.data.objects.new(node, None); bpy.context.scene.collection.objects.link(e); e.location = (org[0], -org[2], org[1]); ob.parent = e; e.select_set(True); objs.append(e)
        for l in s.lights: l['p'] = [round(l['p'][i] + float(sh[i]), 4) for i in range(3)]
        RAW.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(RAW / f'{s.name}.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_animations=False, export_image_format='AUTO', export_tangents=False)
        side = {'name': s.name, 'category': meta.pop('cat'), 'anchor': 'wall' if anchor == 'back' else anchor, 'tags': meta.pop('tags', []), **({'lights': s.lights} if s.lights else {}), **({'hinges': s.hinges} if s.hinges else {}), **meta}
        (OUT / f'{s.name}.json').write_text(json.dumps(side, indent=1) + '\n'); tris = sum(len(f) - 2 for ps in s.nodes.values() for p, *_ in ps for f in p.F); print(f'BUILT {s.name} {tris} tris')
        for o in objs: d = o.data; bpy.data.objects.remove(o); d and bpy.data.meshes.remove(d)

def model(name, anchor, cat, pack='', **meta):
    """Register a builder. pack: extra options for tools/pack-glb.mjs."""
    def deco(fn): REG[name] = (fn, anchor, dict(cat=cat, **meta), pack); return fn
    return deco
def build(name):
    fn, anchor, meta, pack = REG[name]; random.seed(name); m = Model(name); extra = fn(m) or {}; m.save(anchor, **{**meta, **extra}); (RAW / f'{name}.pack').write_text(pack)

# ---------------------------------------------------------------- Poly Haven parts
_ph = {}
def ph(aid, pick=None, tris=None, size=512, res='1k', double=None):
    """Import a cached Poly Haven model as {object name: Part} in glTF axes, reduced to about `tris` triangles, textures at most `size`."""
    key = (aid, tris, size)
    if key not in _ph:
        before = set(bpy.data.objects); mb = set(bpy.data.materials); bpy.ops.import_scene.gltf(filepath=str(ROOT / f'assets-src/cache/model/{aid}/{aid}_{res}.gltf')); new = [o for o in bpy.data.objects if o not in before]; ren = {}
        for m in list(bpy.data.materials):
            if m in mb: continue
            old = m.name; m.name = f'ph_{aid}_{len(ren)}' if len([x for x in bpy.data.materials if x not in mb]) > 1 else f'ph_{aid}'; ren[old] = m.name
            for n in m.node_tree.nodes:
                if n.type == 'TEX_IMAGE' and n.image and max(n.image.size) > size: k = size / max(n.image.size); n.image.scale(int(n.image.size[0] * k), int(n.image.size[1] * k))
            if double is not None: m.use_backface_culling = not double
        d = {}; meshes = [o for o in new if o.type == 'MESH']; tot = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
        for o in meshes:
            if tris and tot > tris: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris / tot; md.use_collapse_triangulate = True
            dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); W = np.array(o.matrix_world); V = np.array([v.co[:] for v in me.vertices]) @ W[:3, :3].T + W[:3, 3]; V = np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1); uv = me.uv_layers.active.data
            p = Part(V, [tuple(q.vertices) for q in me.polygons], [[tuple(uv[i].uv) for i in q.loop_indices] for q in me.polygons]); p.mats = [me.materials[q.material_index].name if me.materials else 'lib_paint_matte' for q in me.polygons]; d[o.name] = p; e.to_mesh_clear()
        for o in new: bpy.data.objects.remove(o)
        _ph[key] = d
    d = _ph[key]; return {k: v.copy() for k, v in d.items()} if pick is None else d[pick].copy()
def ph1(aid, **k):
    """All of a Poly Haven model as one part, footprint centred, standing on y = 0."""
    d = ph(aid, **k); ps = list(d.values()); q = merge(*ps); q.mats = sum((p.mats for p in ps), []); lo, hi = q.bounds(); c = (lo + hi) / 2; return q.move(-c[0], -lo[1], -c[2])
