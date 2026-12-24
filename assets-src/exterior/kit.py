"""Mesh kit for the exterior models. Everything is authored in the app's own coordinates (metres, Y up, front +Z) and exported unchanged.
A Model collects parts; a part is vertices, faces, per-corner normals and UVs in metres, and a material name. Shading comes from area-weighted
normals over an angle limit, so a one-segment chamfer already reads as a rounded edge (44 triangles for a box)."""
import bpy, bmesh, math, random, json, os, sys
from collections import defaultdict
from mathutils import Vector as Vec, Matrix, noise
from mathutils.geometry import tessellate_polygon
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CACHE = os.path.join(ROOT, 'assets-src/cache'); RAW = os.path.join(CACHE, 'raw'); OUT = os.path.join(ROOT, 'public/assets/models')
os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
pi = math.pi; rad = math.radians; sin = math.sin; cos = math.cos

# plain sRGB colours for previews and for the light-baking proxy; the engine swaps lib_ materials for the real ones
COL = dict(steel_painted='8d9296', corten='7a4528', steel_brushed='a9abac', steel_galvanized='a6abad', steel_black='242527', brass='b08d4c', chrome='c9cbcc', copper='b06a45',
  oak_light='c19a68', walnut='6b4630', plywood_birch='d4b98c', pine_boards='c99d63', cedar_clad='a4683c', wood_deck='96724f', butcher_block='b98a55', wood_black='2a2725', osb='c2a06a',
  concrete_smooth='9d9c98', soapstone='474c4c', stone_stack='8b857b', granite_dark='3b3b3d', floor_slate='4d5052', quartz_white='e5e3df', linen='c9c0b0', cotton='e6e2da', knit='c4b8a4', leather='7c4a2c', jute='ab8f62',
  boucle='ddd6ca', velvet='5b6b62', towel='e9e6e0', rug_wool='c9c2b4', ceramic_white='e9e8e4', plastic_white='e4e4e1', plastic_black='1e1f20', rubber_black='17181a', paint_satin='d9d7d1', paint_matte='cfcdc6', enamel='e3e2dc', paper='e6e0d2', wicker='a8814e',
  ground_gravel='8f8a80', ground_pebbles='8a8378', ground_mud='4a3626', ground_moss='4d5a2a', ground_rock='7d7870')
MATDEF = {}
def matdef(name, color, rough=.6, metal=0., alpha=1., emit=0., tex=None, blend=None, normal=None, emit_color=None, double=False):
    """Describe a model's own material (anything not in the shared library). tex, normal: image paths; blend: None, 'BLEND' or 'MASK'."""
    MATDEF[name] = dict(color=color, rough=rough, metal=metal, alpha=alpha, emit=emit, tex=tex, blend=blend, normal=normal, emit_color=emit_color, double=double); return name
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
def material(name):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); d = MATDEF.get(name)
    if not d:
        base = name.split('@')[0]; h = COL.get(base[4:] if base.startswith('lib_') else base)
        if base.startswith('lib_') and h is None: raise SystemExit(f'unknown library material {name}')
        met = 1. if base[4:] in ('steel_brushed', 'steel_galvanized', 'brass', 'chrome', 'copper') else 0.
        d = dict(color=h or 'a0a0a0', rough=.45 if met else .7, metal=met, alpha=1, emit=0, tex=None, blend=None, normal=None, emit_color=None, double=False)
        if base.startswith('glass'): d.update(color='dfe8e6', rough=.05, alpha=.25)
        elif base.startswith('mirror'): d.update(color='e8e8e8', rough=.02, metal=1.)
        elif base.startswith('water'): d.update(color='7fb0b4', rough=.05, alpha=.5)
        elif base.startswith('emit'): d.update(color='fff0d8', emit=4.)
        elif base.startswith('fire'): d.update(color='ff8a30', emit=6., alpha=.6)
    c = lin(d['color'])
    if '@' in name: c = [min(1, x * (1 + .004 * (ord(name[-1]) - 95))) for x in c]   # the packer merges materials that differ only by name, so keep the slots apart
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = d['rough']; b.inputs['Metallic'].default_value = d['metal']; b.inputs['Alpha'].default_value = d['alpha']
    if d['emit']: b.inputs['Emission Color'].default_value = (*lin(d['emit_color'] or d['color']), 1); b.inputs['Emission Strength'].default_value = d['emit']
    if d['tex']:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(d['tex']); nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if d['blend'] == 'BLEND': nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        if d['blend'] == 'MASK':   # alpha test: the exporter recognises a greater-than node before Alpha
            g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .5; nt.links.new(t.outputs['Alpha'], g.inputs[0]); nt.links.new(g.outputs[0], b.inputs['Alpha'])
    if d['normal']:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(d['normal']); t.image.colorspace_settings.name = 'Non-Color'; n = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs['Color'], n.inputs['Color']); nt.links.new(n.outputs['Normal'], b.inputs['Normal'])
    if d['alpha'] < 1 or d['blend'] == 'BLEND': m.surface_render_method = 'BLENDED'
    m.use_backface_culling = not d['double']; return m

# ---- 2D and path helpers ----------------------------------------------------------------------------------------------------
def rpoly(pts, r=0, seg=3):
    """Polygon with filleted corners. pts: (x,y) or (x,y,own radius)."""
    out = []; n = len(pts)
    for i in range(n):
        p = Vec(pts[i][:2]); a = Vec(pts[i - 1][:2]); b = Vec(pts[(i + 1) % n][:2]); rr = pts[i][2] if len(pts[i]) > 2 else r
        u = a - p; v = b - p; lu, lv = u.length, v.length; u /= lu; v /= lv; ang = u.angle(v, pi)
        if rr <= 1e-6 or ang > pi - .02: out.append(tuple(p)); continue
        t = min(rr / math.tan(ang / 2), lu * .49, lv * .49); rr = t * math.tan(ang / 2); c = p + (u + v).normalized() * (rr / sin(ang / 2)); s = p + u * t; e = p + v * t
        a0 = math.atan2(s.y - c.y, s.x - c.x); a1 = math.atan2(e.y - c.y, e.x - c.x); d = (a1 - a0 + pi) % (2 * pi) - pi
        for k in range(seg + 1): q = a0 + d * k / seg; out.append((c.x + rr * cos(q), c.y + rr * sin(q)))
    return out
def rect(w, h, r=0, seg=3, cx=0, cy=0):
    p = [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]; return rpoly(p, r, seg) if r else p
def circle(r, n=16, cx=0, cy=0, a0=0): return [(cx + r * cos(a0 + 2 * pi * k / n), cy + r * sin(a0 + 2 * pi * k / n)) for k in range(n)]
def area2(p): return sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))) / 2
def ccw(p): return list(p) if area2(p) > 0 else list(reversed(p))
def inset(p, d):
    """Offset a CCW loop inward by d (mitred, clamped)."""
    n = len(p); out = []
    for i in range(n):
        a, b, c = Vec(p[i - 1]), Vec(p[i]), Vec(p[(i + 1) % n]); e1 = b - a; e2 = c - b
        if e1.length < 1e-9: e1 = e2
        if e2.length < 1e-9: e2 = e1
        e1 = e1.normalized(); e2 = e2.normalized(); n1 = Vec((-e1.y, e1.x)); n2 = Vec((-e2.y, e2.x)); m = n1 + n2; m = m.normalized() if m.length > 1e-6 else n1; out.append(tuple(b + m * (d / max(.35, m.dot(n1)))))
    return out
def fillet(path, r, seg=4, closed=False):
    """Round the corners of a 3D polyline (for bent tubes)."""
    P = [Vec(p) for p in path]; n = len(P); out = []
    for i in range(n):
        if not closed and i in (0, n - 1): out.append(P[i]); continue
        p, a, b = P[i], P[i - 1], P[(i + 1) % n]; u = a - p; v = b - p; lu, lv = u.length, v.length; u /= lu; v /= lv; ang = u.angle(v)
        if ang > pi - .02: out.append(p); continue
        t = min(r / math.tan(ang / 2), lu * .49, lv * .49); rr = t * math.tan(ang / 2); c = p + (u + v).normalized() * (rr / sin(ang / 2)); s = p + u * t - c; e = p + v * t - c; tot = s.angle(e)
        for k in range(seg + 1): f = k / seg; out.append(c + (sin((1 - f) * tot) * s + sin(f * tot) * e) / sin(tot))
    return out
def spline(pts, n=8, closed=False):
    P = [Vec(p) for p in pts]; m = len(P); out = []
    for i in range(m if closed else m - 1):
        g = (lambda j: P[j % m]) if closed else (lambda j: P[max(0, min(m - 1, j))]); a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
        for k in range(n): t = k / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(P[-1])
    return out
def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def R(axis, deg): return Matrix.Rotation(rad(deg), 4, axis)
def S(x, y=None, z=None): return Matrix.Diagonal((x, x if y is None else y, x if z is None else z, 1))
def aim(a, b, up=(0, 1, 0)):
    """Frame at a whose +Y runs to b."""
    a, b = Vec(a), Vec(b); y = (b - a).normalized(); x = Vec(up).cross(y)
    if x.length < 1e-4: x = Vec((0, 0, 1)).cross(y)
    if x.length < 1e-4: x = Vec((1, 0, 0)).cross(y)
    x.normalize(); z = x.cross(y); return Matrix(((x.x, y.x, z.x, a.x), (x.y, y.y, z.y, a.y), (x.z, y.z, z.z, a.z), (0, 0, 0, 1)))

WOODY = ('oak_light', 'walnut', 'plywood', 'pine', 'cedar', 'wood_', 'butcher', 'brushed')
class Model:
    def __init__(s, name, category, anchor='floor', tags=(), lights=None, tints=None, top=None, proxy=None, tex=None, ratio=None, noproxy=False, extra=None, seed=1):
        s.name = name; s.meta = dict(name=name, category=category, anchor=anchor, tags=list(tags))
        if lights: s.meta['lights'] = lights
        if tints: s.meta['tints'] = tints
        if top is not None: s.meta['top'] = top
        if extra: s.meta.update(extra)
        s.pack = dict(proxy=proxy, tex=tex, ratio=ratio, noproxy=noproxy); s.stack = [Matrix()]; s.node = ''; s.pivots = {}; s.parts = []; s.r = random.Random(seed * 7919 + sum(map(ord, name)))
    def at(s, *m):
        """with m.at(T(..), R(..)): parts are placed in that frame."""
        k = s.stack[-1]
        for x in m: k = k @ x
        me = s
        class C:
            def __enter__(c): me.stack.append(k); return me
            def __exit__(c, *a): me.stack.pop()
        return C()
    def hinge(s, name, x, y, z):
        """Following parts go to a separate node whose origin is this point (in the current frame)."""
        s.node = name; s.pivots[name] = s.stack[-1] @ Vec((x, y, z))
    def endhinge(s): s.node = ''
    # ---- core
    def mesh(s, V, F, mat, ang=50, uv='box', grain=None, off=None, N=None):
        """uv: 'box' (projection in the part's own frame, metres) or a list of per-corner (u,v)."""
        M = s.stack[-1]; V = [Vec(v) for v in V]; keep = [i for i, f in enumerate(F) if len(set(f)) > 2]
        if len(keep) < len(F):
            F = [F[i] for i in keep]; uv = [uv[i] for i in keep] if isinstance(uv, list) else uv; N = [N[i] for i in keep] if N else N
        fn = []; fa = []
        for f in F:
            n = Vec((0, 0, 0)); p0 = V[f[0]]
            for i in range(1, len(f) - 1): n += (V[f[i]] - p0).cross(V[f[i + 1]] - p0)
            a = n.length; fa.append(a); fn.append(n / a if a > 1e-14 else Vec((0, 1, 0)))
        if N is None:
            key = {}; ids = [key.setdefault((round(v.x, 5), round(v.y, 5), round(v.z, 5)), len(key)) for v in V]; adj = defaultdict(list); ca = cos(rad(ang)) - 1e-6; N = []
            for i, f in enumerate(F):
                for v in f: adj[ids[v]].append(i)
            for i, f in enumerate(F):
                row = []
                for v in f:
                    n = Vec((0, 0, 0))
                    for j in adj[ids[v]]:
                        if fn[j].dot(fn[i]) >= ca: n += fn[j] * max(fa[j], 1e-9)
                    row.append(n.normalized() if n.length > 1e-12 else fn[i])
                N.append(row)
        if uv == 'box':
            base = mat.split('@')[0][4:]
            if grain is None and any(w in base for w in WOODY):
                e = [max(v[k] for v in V) - min(v[k] for v in V) for k in range(3)]; grain = 'xyz'[e.index(max(e))]
            if off is None: off = (s.r.random() * 3, s.r.random() * 3) if grain else (0, 0)
            g = 'xyz'.index(grain) if grain else None; uv = []; E = [Vec((1, 0, 0)), Vec((0, 1, 0)), Vec((0, 0, 1))]
            for i, f in enumerate(F):
                n = fn[i]; a = max(range(3), key=lambda k: abs(n[k])); ui, vi = (g, 3 - g - a) if g is not None and g != a else ((2, 1), (0, 2), (0, 1))[a]
                sg = -1 if E[ui].cross(E[vi]).dot(n) < 0 else 1; uv.append([(V[v][ui] + off[0], V[v][vi] * sg + off[1]) for v in f])
        W = [M @ v for v in V]; I = M.to_3x3().inverted().transposed(); N = [[(I @ n).normalized() for n in r] for r in N]
        if M.to_3x3().determinant() < 0: F = [tuple(reversed(f)) for f in F]; N = [r[::-1] for r in N]; uv = [list(r)[::-1] for r in uv]
        s.parts.append((s.node, mat, W, F, N, uv)); return s
    # ---- primitives
    def box(s, w, h, d, mat, x=0, y=0, z=0, b=.002, base=False, **k):
        """Chamfered box centred at (x,y,z); base=True puts its underside at y."""
        if base: y += h / 2
        H = (w / 2, h / 2, d / 2); b = min(b, min(H) * .9); V = []; idx = {}; F = []; o = Vec((x, y, z)); k.setdefault('ang', 60)
        def add(f):
            c = sum((V[i] for i in f), Vec((0, 0, 0))) / len(f) - o; n = (V[f[1]] - V[f[0]]).cross(V[f[2]] - V[f[0]]); F.append(tuple(f) if n.dot(c) > 0 else tuple(reversed(f)))
        if b <= 0:
            V += [Vec((x + a * H[0], y + c * H[1], z + e * H[2])) for a in (-1, 1) for c in (-1, 1) for e in (-1, 1)]
            for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): add(f)
            return s.mesh(V, F, mat, **k)
        for a in range(3):   # vertex (a, signs) is the corner of the face normal to axis a, pulled in along the other two
            for sx in (-1, 1):
                for sy in (-1, 1):
                    for sz in (-1, 1): g = (sx, sy, sz); idx[(a, *g)] = len(V); V.append(Vec([o[i] + g[i] * (H[i] - (0 if i == a else b)) for i in range(3)]))
        def I(ax, **sg): return idx[(ax, sg['s0'], sg['s1'], sg['s2'])]
        for a in range(3):
            u, v = [i for i in range(3) if i != a]
            for sg in (-1, 1): add([idx[(a, *[{a: sg, u: su, v: sv}[i] for i in range(3)])] for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
            for su in (-1, 1):   # the edge running along axis a, between faces u and v
                for sv in (-1, 1): add([idx[(ax, *[{a: sa, u: su, v: sv}[i] for i in range(3)])] for ax, sa in ((u, -1), (u, 1), (v, 1), (v, -1))])
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1): add([idx[(a, sx, sy, sz)] for a in range(3)])
        return s.mesh(V, F, mat, **k)
    def beam(s, p, q, w, d, mat, b=.002, up=(0, 1, 0), **k):
        """Rectangular bar from p to q: w across, d along the 'up' side."""
        L = (Vec(q) - Vec(p)).length
        with s.at(aim(p, q, up)): s.box(w, L, d, mat, 0, L / 2, 0, b=b, **k)
        return s
    def extrude(s, poly, t, mat, axis='z', at=(0, 0, 0), b=0., holes=(), ang=35, center=False, **k):
        """Extrude a 2D outline by t along +axis. Outline coordinates: axis z -> (x,y); axis x -> (z,y); axis y -> (x,z)."""
        cv = {'z': lambda p: (p[0], p[1]), 'x': lambda p: (-p[0], p[1]), 'y': lambda p: (p[0], -p[1])}[axis]; ax = Vec(at)
        loops = [ccw([cv(p) for p in poly])] + [ccw([cv(p) for p in h])[::-1] for h in holes]; V = []; F = []; caps = []; z0, z1 = (-t / 2, t / 2) if center else (0, t)
        def conv(p, z): return ax + Vec({'z': (p[0], p[1], z), 'x': (z, p[1], -p[0]), 'y': (p[0], z, -p[1])}[axis])
        for L in loops:
            n = len(L); I = inset(L, b) if b else L; base = len(V); rings = [(I, z0), (L, z0 + b), (L, z1 - b), (I, z1)] if b else [(L, z0), (L, z1)]
            for q, z in rings: V += [conv(p, z) for p in q]
            for r in range(len(rings) - 1):
                for i in range(n): j = (i + 1) % n; F.append((base + r * n + i, base + r * n + j, base + (r + 1) * n + j, base + (r + 1) * n + i))
            caps.append((base, base + (len(rings) - 1) * n, n, I))
        lo = [b0 + i for b0, b1, n, I in caps for i in range(n)]; hi = [b1 + i for b0, b1, n, I in caps for i in range(n)]; q2 = [p for _, _, _, I in caps for p in I]
        tr = [tuple(range(len(loops[0])))] if len(loops) == 1 and len(loops[0]) <= 4 else tessellate_polygon([[Vec((p[0], p[1], 0)) for p in I] for _, _, _, I in caps])
        for f in tr:
            f = list(f)
            if area2([q2[i] for i in f]) < 0: f.reverse()
            F.append(tuple(hi[i] for i in f)); F.append(tuple(lo[i] for i in reversed(f)))
        return s.mesh(V, F, mat, ang=ang, **k)
    def lathe(s, prof, mat, seg=20, at=(0, 0, 0), ang=40, a0=0., a1=360., swap=False, **k):
        """Revolve (r,y) points about Y; list the outside from bottom to top."""
        full = abs(a1 - a0 - 360) < 1e-6; n = seg if full else seg + 1; V = []; F = []; UV = []; ax = Vec(at); L = [0.]
        for i in range(1, len(prof)): L.append(L[-1] + math.dist(prof[i], prof[i - 1]))
        for r, y in prof:
            for j in range(n): a = rad(a0 + (a1 - a0) * j / seg); V.append(Vec((r * sin(a), y, r * cos(a))) + ax)
        R0 = max(p[0] for p in prof); ou, ov = s.r.random(), s.r.random(); da = rad(a1 - a0) / seg * R0
        for i in range(len(prof) - 1):
            for j in range(seg):
                j2 = (j + 1) % n; f = [i * n + j, i * n + j2, (i + 1) * n + j2, (i + 1) * n + j]; u = [(j * da + ou, L[i] + ov), ((j + 1) * da + ou, L[i] + ov), ((j + 1) * da + ou, L[i + 1] + ov), (j * da + ou, L[i + 1] + ov)]
                if swap: u = [(q[1], q[0]) for q in u]
                if prof[i][0] < 1e-6: f = [f[0], f[2], f[3]]; u = [u[0], u[2], u[3]]
                elif prof[i + 1][0] < 1e-6: f = [f[0], f[1], f[3]]; u = [u[0], u[1], u[3]]
                F.append(tuple(f)); UV.append(u)
        return s.mesh(V, F, mat, ang=ang, uv=UV, **k)
    def cyl(s, r, h, mat, x=0, y=0, z=0, seg=16, b=.0015, axis='y', r2=None, open=False, **k):
        """Cylinder standing on (x,y,z) (or starting there and running along +x or +z)."""
        r2 = r if r2 is None else r2; b = min(b, r * .5, h * .45) if b else 0
        p = [(0, 0), (r - b, 0), (r, b), (r2, h - b), (r2 - b, h), (0, h)] if b else [(0, 0), (r, 0), (r2, h), (0, h)]
        if open: p = p[1:-1]
        with s.at(T(x, y, z), {'y': Matrix(), 'x': R('Z', -90), 'z': R('X', 90)}[axis]): s.lathe(p, mat, seg, swap=any(w in mat for w in WOODY), **k)
        return s
    def tube(s, path, r, mat, seg=8, closed=False, caps=True, ang=60, prof=None, up=None, **k):
        """Round bar (or any small closed CCW 2D profile, scaled by r) along a path. r may be a list."""
        P = [Vec(p) for p in path]; n = len(P); rs = r if isinstance(r, (list, tuple)) else [r] * n; q = prof or circle(1, seg); m = len(q); V = []; F = []; UV = []; tg = []
        for i in range(n): a = P[i - 1] if (closed or i) else P[i]; b = P[(i + 1) % n] if (closed or i < n - 1) else P[i]; tg.append((b - a).normalized())
        x = Vec(up).cross(tg[0]) if up else Vec((0, 1, 0)).cross(tg[0])
        if x.length < 1e-3: x = Vec((1, 0, 0)) - tg[0] * tg[0].x
        x.normalize(); fr = [x]
        for i in range(1, n): x = tg[i - 1].rotation_difference(tg[i]) @ x; x = (x - tg[i] * x.dot(tg[i])).normalized(); fr.append(x)
        if closed:   # spread the closing twist
            e = tg[-1].rotation_difference(tg[0]) @ fr[-1]; tw = math.atan2(e.cross(fr[0]).dot(tg[0]), e.dot(fr[0])); fr = [Matrix.Rotation(tw * i / n, 3, tg[i]) @ f for i, f in enumerate(fr)]
        for i in range(n): y = tg[i].cross(fr[i]); V += [P[i] + (fr[i] * px + y * py) * rs[i] for px, py in q]
        L = [0.]; cir = [0.]; o = s.r.random() * 2, s.r.random() * 2
        for i in range(1, n + 1): L.append(L[-1] + (P[i % n] - P[i - 1]).length)
        for j in range(1, m + 1): cir.append(cir[-1] + math.dist(q[j % m], q[j - 1]) * max(rs))
        for i in range(n if closed else n - 1):
            for j in range(m):
                i2 = (i + 1) % n; j2 = (j + 1) % m; F.append((i * m + j, i * m + j2, i2 * m + j2, i2 * m + j)); UV.append([(L[i] + o[0], cir[j] + o[1]), (L[i] + o[0], cir[j + 1] + o[1]), (L[i + 1] + o[0], cir[j + 1] + o[1]), (L[i + 1] + o[0], cir[j] + o[1])])
        if caps and not closed:
            F.append(tuple(range(m - 1, -1, -1))); UV.append([(q[j][0] * rs[0], q[j][1] * rs[0]) for j in range(m - 1, -1, -1)]); F.append(tuple((n - 1) * m + j for j in range(m))); UV.append([(q[j][0] * rs[-1], q[j][1] * rs[-1]) for j in range(m)])
        return s.mesh(V, F, mat, ang=ang, uv=UV, **k)
    def grid(s, f, nu, nv, mat, ang=60, thick=0, uvm=None, **k):
        """Parametric sheet f(u,v)->point, u,v in 0..1; the front normal is du x dv. thick>0 adds a back sheet and rim (needed for two-sided things)."""
        V = [Vec(f(i / nu, j / nv)) for j in range(nv + 1) for i in range(nu + 1)]; W = nu + 1; F = [(j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i) for j in range(nv) for i in range(nu)]
        lu = [0.]; lv = [0.]; mj = nv // 2; mi = nu // 2; n0 = len(V)
        for i in range(nu): lu.append(lu[-1] + (V[mj * W + i + 1] - V[mj * W + i]).length)
        for j in range(nv): lv.append(lv[-1] + (V[(j + 1) * W + mi] - V[j * W + mi]).length)
        g = uvm or (lambda i, j: (lu[i], lv[j])); UV = [[g(v % W, v // W) for v in fc] for fc in F]
        if thick:
            nn = [Vec((0, 0, 0)) for _ in V]
            for a, b, c, d in F:
                n = (V[c] - V[a]).cross(V[d] - V[b])
                for v in (a, b, c, d): nn[v] += n
            V += [v - (n.normalized() if n.length > 1e-12 else Vec((0, 1, 0))) * thick for v, n in zip(V, nn)]; B = [tuple(n0 + v for v in reversed(fc)) for fc in F]; UV += [[g((v - n0) % W, (v - n0) // W) for v in fc] for fc in B]; F = F + B
            e = [(i, i + 1) for i in range(nu)] + [(nv * W + i + 1, nv * W + i) for i in range(nu)] + [((j + 1) * W, j * W) for j in range(nv)] + [(j * W + nu, (j + 1) * W + nu) for j in range(nv)]
            for a, b in e: F.append((b, a, n0 + a, n0 + b)); UV.append([(0, 0), (.01, 0), (.01, thick), (0, thick)])
        return s.mesh(V, F, mat, ang=ang, uv=UV, **k)
    def cushion(s, w, h, d, mat, x=0, y=0, z=0, r=None, crown=.02, n=8, pipe=0, pipemat=None, dent=0., wrinkle=.0015, base=True):
        """Upholstered cushion: rounded box with a domed top, soft corners, slight wrinkles and optional piping along its edges."""
        r = r or h * .42; cy = y + (h / 2 if base else 0); sd = s.r.random() * 50; H = (w / 2, h / 2, d / 2); V = []; F = []; ids = {}
        def pt(p):
            c = Vec((p[0] * H[0], p[1] * H[1], p[2] * H[2])); q = Vec([max(-e + r, min(e - r, t)) for t, e in zip(c, H)]); o = c - q; v = q + (o.normalized() * r if o.length > 1e-9 else Vec((0, 0, 0)))
            fx = max(0, 1 - (v.x / H[0]) ** 2); fz = max(0, 1 - (v.z / H[2]) ** 2); up = v.y / H[1]; v.y += up * crown * (fx * fz) ** .7 - max(0, up) * dent * (fx * fz) ** 2
            v += Vec((noise.noise(v * 9 + Vec((sd, 0, 0))), noise.noise(v * 11 + Vec((0, sd, 0))), noise.noise(v * 9 + Vec((0, 0, sd))))) * wrinkle * 2; v.y += wrinkle * noise.noise(Vec((v.x * 28, v.z * 28, sd))); return v + Vec((x, cy, z))
        def vid(p):
            k = tuple(round(c, 5) for c in p)
            if k not in ids: ids[k] = len(V); V.append(pt(p))
            return ids[k]
        def steps(e, m): t = min(.9, r / e); a = [-1 + t * f for f in (0, .3, 1)]; return a + [-(1 - t) + 2 * (1 - t) * i / m for i in range(1, m)] + [-q for q in reversed(a)]
        gx, gy, gz = steps(H[0], n), steps(H[1], 2), steps(H[2], max(3, round(n * d / w)) if w > d else n)
        for a in range(3):
            gu, gv = [(gz, gy), (gx, gz), (gx, gy)][a]
            for sg in (-1, 1):
                for i in range(len(gu) - 1):
                    for j in range(len(gv) - 1):
                        q = [{0: (sg, v, u), 1: (u, sg, v), 2: (u, v, sg)}[a] for u, v in ((gu[i], gv[j]), (gu[i + 1], gv[j]), (gu[i + 1], gv[j + 1]), (gu[i], gv[j + 1]))]
                        f = [vid(p) for p in q]; nn = (V[f[2]] - V[f[0]]).cross(V[f[3]] - V[f[1]]); F.append(tuple(f) if nn[a] * sg > 0 else tuple(reversed(f)))
        s.mesh(V, F, mat, ang=80)
        if pipe:
            t = [-1 + min(.9, r / H[0]) * .35, -.55, 0, .55, 1 - min(.9, r / H[0]) * .35]
            for yy in (-1, 1): s.tube([pt(p) for p in [(a, yy * .9, 1) for a in t] + [(1, yy * .9, -a) for a in t] + [(-a, yy * .9, -1) for a in t] + [(-1, yy * .9, a) for a in t]], pipe, pipemat or mat, seg=5, closed=True)
        return s
    def blob(s, r, mat, x=0, y=0, z=0, sub=2, amp=.18, freq=1.6, sq=(1, 1, 1), flat=0, seed=None, ang=40):
        """Rock or lump; flat cuts it off below -flat*r."""
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1); sd = seed if seed is not None else s.r.random() * 90; V = []
        for v in bm.verts:
            p = v.co.normalized(); q = p * (1 + amp * noise.noise(p * freq + Vec((sd, sd * .7, 0))) * 2 + amp * .35 * noise.noise(p * freq * 3 + Vec((0, sd, 0)))); q = Vec((q.x * sq[0], q.y * sq[1], q.z * sq[2]))
            if flat: q.y = max(q.y, -flat)
            V.append(q * r + Vec((x, y, z)))
        F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return s.mesh(V, F, mat, ang=ang)
    def screw(s, x, y, z, r=.006, h=.004, mat='lib_steel_galvanized', axis='z', seg=6):
        """Bolt or screw head standing on a surface that faces +axis (or '-x' etc.)."""
        with s.at(T(x, y, z), {'z': R('X', 90), 'y': Matrix(), 'x': R('Z', -90), '-x': R('Z', 90), '-z': R('X', -90), '-y': R('X', 180)}[axis]): s.lathe([(r, 0), (r * .92, h), (0, h)], mat, seg, ang=30)
        return s
    # ---- Blender objects
    def add_object(s, o, mat=None, yup=False, **k):
        """Take a Blender object (Z up unless yup) with its modifiers. mat: None keeps its materials and UVs, a name replaces them all, a dict maps old names (None drops the part). ang=.. recomputes the normals."""
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); C = Matrix() if yup else Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); A = C @ o.matrix_world; I = A.to_3x3().inverted().transposed()
        V = [A @ v.co for v in me.vertices]; uvl = me.uv_layers.active; grp = defaultdict(lambda: ([], [], [])); cn = me.corner_normals
        for p in me.polygons:
            g = grp[p.material_index]; g[0].append(tuple(p.vertices)); g[1].append([(I @ cn[l].vector).normalized() for l in p.loop_indices]); g[2].append([tuple(uvl.data[l].uv) if uvl else (0, 0) for l in p.loop_indices])
        for mi, (F, N, U) in grp.items():
            sl = o.material_slots[mi].material if mi < len(o.material_slots) else None; old = sl.name if sl else 'none'; new = mat.get(old, old) if isinstance(mat, dict) else (mat or old)
            if new is None: continue
            use = sorted({v for f in F for v in f}); rm = {v: i for i, v in enumerate(use)}; s.mesh([V[v] for v in use], [tuple(rm[v] for v in f) for f in F], new, N=None if 'ang' in k else N, uv=U if new == old else 'box', **k)
        e.to_mesh_clear(); return s
    # ---- output
    def bounds(s):
        P = [v for p in s.parts for v in p[2]]; return [min(v[k] for v in P) for k in range(3)], [max(v[k] for v in P) for k in range(3)]
    def tris(s): return sum(len(f) - 2 for p in s.parts for f in p[3])
    def shift(s, x=0, y=0, z=0):
        d = Vec((x, y, z)); s.parts = [(n, m, [v + d for v in V], F, N, U) for n, m, V, F, N, U in s.parts]; s.pivots = {k: v + d for k, v in s.pivots.items()}; return s
    def ground(s, center=True):
        """Origin to the middle of the footprint, on the floor."""
        a, b = s.bounds(); return s.shift(-(a[0] + b[0]) / 2 if center else 0, -a[1], -(a[2] + b[2]) / 2 if center else 0)
    def save(s):
        for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o, do_unlink=True)
        nodes = defaultdict(list)
        for p in s.parts: nodes[p[0]].append(p)
        for node, ps in nodes.items():
            piv = s.pivots.get(node, Vec((0, 0, 0))); V = []; F = []; N = []; U = []; MI = []; mats = []
            for _, mat, v, f, n, u in ps:
                if mat not in mats: mats.append(mat)
                b = len(V); V += [tuple(x - piv) for x in v]; F += [tuple(b + i for i in q) for q in f]; MI += [mats.index(mat)] * len(f); N += [tuple(x) for r in n for x in r]; U += [c for r in u for c in r]
            me = bpy.data.meshes.new(node or s.name); me.from_pydata(V, [], F)
            assert len(me.loops) == len(N) == len(U), f'corner mismatch {len(me.loops)} {len(N)} {len(U)}'
            for m in mats: me.materials.append(material(m))
            me.polygons.foreach_set('material_index', MI); me.polygons.foreach_set('use_smooth', [True] * len(F)); l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', [c for u in U for c in u]); me.normals_split_custom_set(N); me.update()
            o = bpy.data.objects.new(node or s.name, me); o.location = piv; bpy.context.scene.collection.objects.link(o)
        bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, s.name + '.glb'), export_format='GLB', export_yup=False, export_normals=True, export_texcoords=True, export_materials='EXPORT', export_animations=False)
        a, b = s.bounds(); json.dump(s.meta, open(os.path.join(OUT, s.name + '.json'), 'w'), indent=1); json.dump(s.pack, open(os.path.join(RAW, s.name + '.pack.json'), 'w'))
        print(f"BUILT {s.name}: {s.tris()} tris, {len(set(p[1] for p in s.parts))} mats, min {[round(x, 3) for x in a]} max {[round(x, 3) for x in b]}")

def solid(fn):
    """Build kit parts into a throwaway Blender object (for booleans): fn receives a Model."""
    m = Model('_tmp', ''); fn(m); V = []; F = []
    for _, _, v, f, _, _ in m.parts: b = len(V); V += [tuple(x) for x in v]; F += [tuple(b + i for i in q) for q in f]
    me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); return o
def cut(o, *cutters, op='DIFFERENCE'):
    for c in cutters: md = o.modifiers.new('b', 'BOOLEAN'); md.operation = op; md.object = c; md.solver = 'EXACT'
    bpy.context.view_layer.update(); return o
def import_gltf(path):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); return [o for o in bpy.data.objects if o not in before]
def ph(name, res='1k'): return os.path.join(CACHE, 'model', name, f'{name}_{res}.gltf')
REG = {}
def model(f): REG[f.__name__] = f; return f
def run():
    """blender.sh file.py -- name...   builds the named models of that file, or all of them."""
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n in (a or list(REG)):
        if n not in REG: print('no such model', n); continue
        bpy.ops.wm.read_factory_settings(use_empty=True); REG[n]().save()
