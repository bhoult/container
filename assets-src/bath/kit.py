# Modelling helpers for the bath, fire and stairs models.
# Everything is authored directly in ENGINE coordinates (metres, Y up, front +Z, right-handed) and exported with
# export_yup=False, so sidecar points are the same numbers as the geometry. Primitives return a bmesh; Model.add() takes it.
import bpy, bmesh, math, json, os, random
import numpy as np
from mathutils import Vector, Matrix, noise as mnoise
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(ROOT, 'assets-src/cache/raw/bath'); OUT = os.path.join(ROOT, 'public/assets/models'); TEX = os.path.join(ROOT, 'assets-src/cache/bath-tex')
os.makedirs(RAW, exist_ok=True)
pi = math.pi; rad = math.radians

# ---------------------------------------------------------------- materials: plain fallbacks (rgb linear, rough, metal, alpha, emission)
MATS = {
 'lib_ceramic_white': ((.86, .86, .84), .08, 0), 'lib_oak_light': ((.52, .36, .21), .5, 0), 'lib_walnut': ((.18, .09, .05), .45, 0), 'lib_steel_black': ((.02, .02, .022), .42, .6),
 'lib_steel_brushed': ((.55, .55, .55), .3, 1), 'lib_steel_galvanized': ((.5, .52, .54), .45, .9), 'lib_chrome': ((.75, .75, .76), .06, 1), 'lib_brass': ((.6, .4, .16), .25, 1),
 'lib_copper': ((.6, .27, .15), .25, 1), 'lib_quartz_white': ((.8, .8, .78), .2, 0), 'lib_marble_white': ((.8, .8, .79), .15, 0), 'lib_soapstone': ((.09, .1, .1), .5, 0), 'lib_concrete_smooth': ((.4, .39, .37), .7, 0),
 'lib_tile_large': ((.72, .71, .68), .3, 0), 'lib_tile_zellige': ((.7, .7, .66), .15, 0), 'lib_tile_subway': ((.8, .8, .78), .15, 0), 'lib_floor_hex': ((.55, .55, .53), .4, 0), 'lib_floor_slate': ((.07, .075, .08), .6, 0), 'lib_plaster': ((.78, .76, .72), .85, 0),
 'lib_towel': ((.75, .72, .66), .95, 0), 'lib_linen': ((.7, .66, .58), .9, 0), 'lib_plastic_white': ((.8, .8, .8), .35, 0), 'lib_plastic_black': ((.02, .02, .02), .4, 0), 'lib_rubber_black': ((.015, .015, .015), .8, 0),
 'lib_paint_satin': ((.6, .6, .57), .4, 0), 'lib_paint_matte': ((.6, .6, .57), .8, 0), 'lib_enamel': ((.75, .74, .7), .12, 0), 'lib_paper': ((.85, .85, .83), .95, 0), 'lib_wicker': ((.4, .25, .12), .8, 0), 'lib_leather': ((.25, .12, .06), .5, 0),
 'lib_cedar_clad': ((.35, .17, .08), .6, 0), 'lib_wood_deck': ((.35, .24, .15), .7, 0), 'lib_stone_stack': ((.35, .33, .3), .85, 0), 'lib_granite_dark': ((.05, .05, .055), .2, 0), 'lib_pine_boards': ((.55, .38, .2), .6, 0), 'lib_plywood_birch': ((.6, .45, .28), .5, 0), 'lib_jute': ((.45, .35, .2), .9, 0),
 'glass_clear': ((.93, .97, .96), .02, 0, .14), 'glass_door': ((.35, .33, .31), .03, 0, .22), 'glass_amber': ((.28, .09, .015), .06, 0, .82), 'glassfrost_panel': ((.85, .9, .88), .5, 0, .55), 'mirror_main': ((.93, .94, .94), .02, 1),
 'emit_led': ((1, .93, .82), .5, 0, 1, 4), 'fire_flames': ((1, .35, .05), .9, 0, .16, 1.2), 'water_bowl': ((.55, .68, .7), .03, 0, .45),
 'firebox': ((.13, .11, .09), .95, 0), 'soot': ((.022, .02, .019), .95, 0), 'leaf': ((.07, .16, .045), .55, 0), 'leaf_dry': ((.42, .31, .17), .9, 0), 'soil': ((.05, .032, .02), .95, 0), 'label': ((.72, .68, .58), .8, 0), 'soap_bar': ((.75, .7, .55), .45, 0), 'stoneware': ((.62, .57, .49), .5, 0), 'terracotta': ((.45, .19, .1), .85, 0),
}
TEXMATS = {  # materials with small embedded textures: colour file, roughness, normal file, emission file
 'wood_log': ('log_color.png', .9, 'log_normal.png', None), 'log_char': ('char_color.png', .97, 'log_normal.png', None), 'emit_embers': ('embers.png', 1, None, 'embers.png'), 'stone_clad': ('stone_color.jpg', .88, 'stone_normal.png', None)}
_img = {}
def image(f, data=False):
    if f not in _img:
        _img[f] = bpy.data.images.load(os.path.join(TEX, f)); _img[f].colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    return _img[f]
def material(name):
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = not name.startswith('leaf'); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    base = name.split('@')[0]
    if base in TEXMATS:
        f, ro, nf, ef = TEXMATS[base]; b.inputs['Roughness'].default_value = ro; b.inputs['Metallic'].default_value = 0; t = nt.nodes.new('ShaderNodeTexImage'); t.image = image(f)
        if base == 'stone_clad':  # vertex colour varies the stones
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
            cs = [i for i in mx.inputs if i.type == 'RGBA']; nt.links.new(t.outputs[0], cs[0]); nt.links.new(vc.outputs[0], cs[1]); nt.links.new(next(o for o in mx.outputs if o.type == 'RGBA'), b.inputs['Base Color'])
        else: nt.links.new(t.outputs[0], b.inputs['Base Color'])
        if nf: n = nt.nodes.new('ShaderNodeTexImage'); n.image = image(nf, True); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0], nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
        if ef: nt.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 3
        return m
    v = MATS.get(base) or MATS.get(base.rstrip('0123456789_'))
    if not v: raise KeyError('no material ' + name)
    c, ro, me = v[:3]; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = ro; b.inputs['Metallic'].default_value = me
    if len(v) > 3 and v[3] < 1: b.inputs['Alpha'].default_value = v[3]; m.surface_render_method = 'BLENDED'
    if len(v) > 4: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = v[4]
    return m

# ---------------------------------------------------------------- curves and outlines
def pchip(xs, ys, x):
    """Monotone cubic interpolation of the columns of ys at x: smooth profiles without overshoot."""
    xs = np.asarray(xs, float); ys = np.asarray(ys, float); x = np.asarray(x, float); h = np.diff(xs); d = np.diff(ys, axis=0) / h[:, None]; n = len(xs); m = np.zeros_like(ys)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, n - 1):
        w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; a, b = d[i - 1], d[i]; ok = a * b > 0; r = np.zeros_like(a); r[ok] = (w1 + w2) / (w1 / a[ok] + w2 / b[ok]); m[i] = r
    k = np.clip(np.searchsorted(xs, x, side='right') - 1, 0, n - 2); t = ((x - xs[k]) / h[k])[:, None]; H = h[k][:, None]
    return (2 * t**3 - 3 * t**2 + 1) * ys[k] + (t**3 - 2 * t**2 + t) * H * m[k] + (-2 * t**3 + 3 * t**2) * ys[k + 1] + (t**3 - t**2) * H * m[k + 1]
def dshape(n, hw, f, b, ef=2.2, eb=8):
    """D-shaped outline (toilets, tubs): superellipse with a different length and squareness to the front and the back. (n,2) of x,z."""
    out = []
    for i in range(n):
        a = 2 * pi * i / n; c, s = math.cos(a), math.sin(a); L, e = (f, ef) if s >= 0 else (b, eb)
        r = (abs(c / hw)**e + abs(s / L)**e)**(-1 / e); out.append((r * c, r * s))
    return np.array(out)
def rrect(w, h, r, k=5, m=1):
    """Rounded rectangle, centred: 4 corners of k segments, sides split in m. Same k and m give matching rings for lofts."""
    r = max(1e-5, min(r, w / 2 - 1e-5, h / 2 - 1e-5)); P = []; cs = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for q, (cx, cy, a0) in enumerate(cs):
        arc = [(cx + r * math.cos(rad(a0 + 90 * i / k)), cy + r * math.sin(rad(a0 + 90 * i / k))) for i in range(k + 1)]
        P += arc; nx, ny, na = cs[(q + 1) % 4]; e = (nx + r * math.cos(rad(na)), ny + r * math.sin(rad(na)))
        P += [(arc[-1][0] + (e[0] - arc[-1][0]) * i / m, arc[-1][1] + (e[1] - arc[-1][1]) * i / m) for i in range(1, m)]
    return np.array(P)
def at_y(p2, y, cx=0, cz=0): return np.array([(cx + p[0], y, cz + p[1]) for p in p2])
def fillet(pts, r, seg=5):
    pts = [Vector(p) for p in pts]; out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]; u, v = (a - b), (c - b); lu, lv = u.length, v.length; u /= lu; v /= lv; ang = u.angle(v)
        if ang > pi - .02 or r <= 0: out.append(b); continue
        t = min(r / math.tan(ang / 2), lu * .49, lv * .49); rr = t * math.tan(ang / 2); ctr = b + (u + v).normalized() * (rr / math.sin(ang / 2)); s, e = b + u * t - ctr, b + v * t - ctr; tot = s.angle(e); ax = s.cross(e).normalized()
        for k in range(seg + 1): out.append(ctr + Matrix.Rotation(tot * k / seg, 3, ax) @ s)
    return out + [pts[-1]]

# ---------------------------------------------------------------- solids (bmesh)
def loft(rings, close_u=True, close_v=False, cap0=None, cap1=None, uv=None):
    """Quads between rings (arrays n x 3). cap: None, 'ngon' or 'fan'. uv: array rings x n(+1) x 2 for explicit UVs."""
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in r] for r in rings]; n = len(rings[0]); R = len(rings); lay = bm.loops.layers.uv.new('UVMap') if uv is not None else None
    for i in range(R if close_v else R - 1):
        for j in range(n if close_u else n - 1):
            i2, j2 = (i + 1) % R, (j + 1) % n; q = [V[i][j], V[i][j2], V[i2][j2], V[i2][j]]
            if len(set(q)) < 4: continue
            f = bm.faces.new(q)
            if lay:
                for l, (a, b) in zip(f.loops, ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))): l[lay].uv = uv[a][b]
    for cap, r, flip in ((cap0, V[0], True), (cap1, V[-1], False)):
        if not cap: continue
        r = r[::-1] if flip else r
        if cap == 'ngon': bm.faces.new(r)
        else:
            c = bm.verts.new(sum((v.co for v in r), Vector()) / len(r))
            for j in range(len(r)): bm.faces.new((r[j], r[(j + 1) % len(r)], c))
    if close_u and (close_v or (cap0 and cap1)): bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm
def bevel(bm, r, seg=1, angle=20):
    if r <= 0: return bm
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > rad(angle)]
    bmesh.ops.bevel(bm, geom=es, offset=r, segments=seg, profile=.5, affect='EDGES', clamp_overlap=True); return bm
def box(w, h, d, at=(0, 0, 0), r=.002, seg=1):
    """Bevelled box; `at` is the centre of its bottom face."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts); bmesh.ops.translate(bm, vec=(at[0], at[1] + h / 2, at[2]), verts=bm.verts)
    return bevel(bm, min(r, .45 * min(w, h, d)), seg)
def bx(x0, y0, z0, x1, y1, z1, r=.002, seg=1): return box(x1 - x0, y1 - y0, z1 - z0, ((x0 + x1) / 2, y0, (z0 + z1) / 2), r, seg)
def prism(poly, a, b, plane='xy', r=0, seg=1):
    """Extrude a 2D polygon from a to b. plane 'xy': along z; 'zy': points are (z,y), along x; 'xz': points are (x,z), along y."""
    f = {'xy': lambda p, t: (p[0], p[1], t), 'zy': lambda p, t: (t, p[1], p[0]), 'xz': lambda p, t: (p[0], t, p[1])}[plane]
    bm = bmesh.new(); A = [bm.verts.new(f(p, a)) for p in poly]; B = [bm.verts.new(f(p, b)) for p in poly]; n = len(poly); bm.faces.new(A[::-1]); bm.faces.new(B)
    for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bevel(bm, r, seg, 25)
def frame_to(p, ax):
    ax = Vector(ax).normalized(); u = ax.cross(Vector((0, 0, 1)) if abs(ax.z) < .9 else Vector((1, 0, 0))).normalized(); w = u.cross(ax); return Vector(p), u, ax, w
def lathe(prof, n=32, at=(0, 0, 0), axis=(0, 1, 0), a0=0):
    """Revolve [(radius, height)] around an axis. Profile ends at radius 0 close to a point; others get a flat cap."""
    o, u, ax, w = frame_to(at, axis); bm = bmesh.new(); R = []
    for r, h in prof:
        R.append([bm.verts.new(o + ax * h)] if r < 1e-6 else [bm.verts.new(o + ax * h + (u * math.cos(a0 + 2 * pi * j / n) + w * math.sin(a0 + 2 * pi * j / n)) * r) for j in range(n)])
    for A, B in zip(R, R[1:]):
        for j in range(n):
            q = [A[j % len(A)], A[(j + 1) % len(A)], B[(j + 1) % len(B)], B[j % len(B)]]; q = list(dict.fromkeys(q))
            if len(q) > 2: bm.faces.new(q)
    if len(R[0]) > 1: bm.faces.new(R[0][::-1])
    if len(R[-1]) > 1: bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def cyl(p0, p1, r, r1=None, n=20, bev=.001):
    p0, p1 = Vector(p0), Vector(p1); L = (p1 - p0).length; r1 = r if r1 is None else r1; b = min(bev, L * .4, r * .5)
    return lathe([(r - b, 0), (r, b), (r1, L - b), (r1 - b, L)] if b > 0 else [(r, 0), (r1, L)], n, p0, p1 - p0)
def pipe_wall(r, th, y0, y1, n=48, bev=.001, at=(0, 0), axis=(0, 1, 0)):
    """Open pipe or ring with a wall thickness."""
    rs = [(r - bev, y0), (r, y0 + bev), (r, y1 - bev), (r - bev, y1), (r - th + bev, y1), (r - th, y1 - bev), (r - th, y0 + bev), (r - th + bev, y0)]
    return loft([[(at[0] + a * math.cos(2 * pi * j / n), h, at[1] - a * math.sin(2 * pi * j / n)) for j in range(n)] for a, h in rs], close_v=True)
def tube(pts, r, n=10, fil=0, seg=5, closed=False, prof=None):
    """Sweep a circle (or prof(t)->radius) along a path with rounded corners."""
    P = fillet(pts, fil, seg) if fil and not closed else [Vector(p) for p in pts]; N = len(P); T = []
    for i in range(N):
        a, b = (P[i - 1], P[(i + 1) % N]) if closed or 0 < i < N - 1 else (P[max(0, i - 1)], P[min(N - 1, i + 1)]); T.append((b - a).normalized())
    u = T[0].orthogonal().normalized(); R = []
    for i in range(N):
        if i: u = T[i - 1].rotation_difference(T[i]) @ u
        u = (u - T[i] * u.dot(T[i])).normalized(); w = T[i].cross(u); rr = prof(i / (N - 1)) if prof else r
        k = 1  # mitre: keep the section round across corners
        if 0 < i < N - 1 or closed:
            c = max(.5, math.cos(.5 * (P[i] - P[i - 1]).angle(P[(i + 1) % N] - P[i], 0))); k = 1 / c
        R.append([P[i] + (u * math.cos(2 * pi * j / n) + w * math.sin(2 * pi * j / n)) * rr * (1 if k < 1.02 else 1 / math.sqrt(1)) for j in range(n)])
    return loft(R, close_v=closed, cap0=None if closed else 'ngon', cap1=None if closed else 'ngon')
def bar(pts, w, h, r=.001, up=(0, 1, 0)):
    """Flat bar swept along a polyline (stringers, frames); w across, h along `up`."""
    P = [Vector(p) for p in pts]; R = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); s = d.cross(Vector(up)).normalized(); v = s.cross(d).normalized(); c = 1
        if 0 < i < len(P) - 1: c = 1 / max(.4, math.cos(.5 * (P[i] - P[i - 1]).angle(P[i + 1] - P[i], 0)))
        R.append([p + s * a * w / 2 + v * b * h / 2 * c for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    return bevel(loft(R, cap0='ngon', cap1='ngon'), r, 1, 40)
def ring_frame(ow, oh, orad, iw, ih, irad, th, bev=.0015, k=4, m=1, at=(0, 0, 0), off=(0, 0)):
    """Flat frame in the xy plane, from z=0 to th, with a rounded opening. `at` = centre."""
    def R(w, h, r, z, o=(0, 0)): return [(at[0] + o[0] + p[0], at[1] + o[1] + p[1], at[2] + z) for p in rrect(w, h, r, k, m)]
    b = bev; return loft([R(ow, oh, orad, 0), R(ow, oh, orad, th - b), R(ow - 2 * b, oh - 2 * b, max(orad - b, .0005), th), R(iw + 2 * b, ih + 2 * b, irad + b, th, off), R(iw, ih, irad, th - b, off), R(iw, ih, irad, 0, off)], close_v=True)
def plate(w, h, r, th, bev=.002, k=5, m=1, at=(0, 0, 0), dome=0, seg=2):
    """Rounded plate in the xy plane, from z=0 to th, front edge rounded by bev, optionally domed. `at` = centre of the back."""
    rs = [(0, 0)] + [(bev * (1 - math.cos(pi / 2 * i / seg)), th - bev + bev * math.sin(pi / 2 * i / seg)) for i in range(seg + 1)]
    if dome: rs += [(min(w, h) / 2 * t, th + dome * (1 - (1 - t)**2)) for t in (.25, .5, .75)]
    return loft([[(at[0] + p[0], at[1] + p[1], at[2] + z) for p in rrect(w - 2 * i, h - 2 * i, max(r - i, .0004), k, m)] for i, z in rs], cap0='ngon', cap1='fan' if dome else 'ngon')
def slab(outline_fn, y0, y1, bev=.003, seg=3, dome=0, rings=3, under=None):
    """Horizontal slab from outline_fn(inset)->(n,2) xz points, edges rounded top and bottom, top optionally domed (seats, lids, cushions, mats)."""
    R = [at_y(outline_fn(bev * (1 - math.sin(pi / 2 * i / seg))), y0 + bev * (1 - math.cos(pi / 2 * i / seg))) for i in range(seg + 1)]
    R += [at_y(outline_fn(bev * (1 - math.cos(pi / 2 * i / seg))), y1 - bev + bev * math.sin(pi / 2 * i / seg)) for i in range(seg + 1)]
    if dome:
        top = outline_fn(bev); c = top.mean(axis=0)
        for i in range(1, rings + 1): t = i / (rings + 1); R.append(at_y(c + (top - c) * (1 - t), y1 + dome * (1 - (1 - t)**2)))
    return loft(R, cap0='ngon', cap1='fan' if dome else 'ngon')
def sector(r0, r1, a0, a1, y0, y1, n=24, bev=.001):
    """Curved shell piece between radii r0 (outside) and r1 (inside); angles in degrees from +Z towards +X."""
    b = bev; prof = [(r0, y0 + b), (r0, y1 - b), (r0 - b, y1), (r1, y1), (r1, y0), (r0 - b, y0)]
    R = [[(r * math.sin(a), y, r * math.cos(a)) for r, y in prof] for a in np.linspace(rad(a0), rad(a1), n + 1)]
    return loft(R, cap0='ngon', cap1='ngon')
def bend(bm, R):
    """Wrap a panel modelled flat at z=0 (outside face towards +z) round a vertical cylinder of radius R about the origin."""
    for v in bm.verts: a = v.co.x / R; r = R + v.co.z; v.co = Vector((r * math.sin(a), v.co.y, r * math.cos(a)))
    return bm
def cloth(P, th, uv=None, tf=None):
    """Closed cloth from a grid of points (nu,nv,3): offset both ways by th/2 with rounded borders. UVs are the arc lengths in metres."""
    P = np.asarray(P, float); nu, nv = P.shape[:2]; du = np.gradient(P, axis=0); dv = np.gradient(P, axis=1); N = np.cross(du, dv); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
    if uv is None:
        su = np.concatenate([np.zeros((1, nv)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), axis=0)]); sv = np.concatenate([np.zeros((nu, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), axis=1)], axis=1); uv = np.stack([su, sv], 2)
    t = np.ones((nu, nv)) * th / 2 * (1 if tf is None else tf); bm = bmesh.new(); lay = bm.loops.layers.uv.new('UVMap'); A = [[bm.verts.new(P[i, j] + N[i, j] * t[i, j]) for j in range(nv)] for i in range(nu)]; B = [[bm.verts.new(P[i, j] - N[i, j] * t[i, j]) for j in range(nv)] for i in range(nu)]
    def face(vs, us):
        f = bm.faces.new(vs)
        for l, q in zip(f.loops, us): l[lay].uv = q
    for i in range(nu - 1):
        for j in range(nv - 1):
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]; face([A[a][b] for a, b in q], [uv[a, b] for a, b in q]); q = q[::-1]; face([B[a][b] for a, b in q], [uv[a, b] for a, b in q])
    loop = [(i, 0) for i in range(nu)] + [(nu - 1, j) for j in range(1, nv)] + [(i, nv - 1) for i in range(nu - 2, -1, -1)] + [(0, j) for j in range(nv - 2, 0, -1)]; L = len(loop); mid = []
    for k, (i, j) in enumerate(loop):  # bulge the border outwards by half the thickness
        i2, j2 = min(max(i, 1), nu - 2), min(max(j, 1), nv - 2); o = P[i, j] - P[i2, j2]; o = o / (np.linalg.norm(o) + 1e-9); mid.append(bm.verts.new(P[i, j] + o * th * .5))
    for k in range(L):
        a, b = loop[k], loop[(k + 1) % L]; m0, m1 = mid[k], mid[(k + 1) % L]; ua, ub = uv[a], uv[b]
        face([A[a[0]][a[1]], m0, m1, A[b[0]][b[1]]], [ua, ua + th, ub + th, ub]); face([m0, B[a[0]][a[1]], B[b[0]][b[1]], m1], [ua + th, ua, ub, ub + th])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def moved(bm, M): bm.transform(M); return bm
def T(x=0, y=0, z=0): return Matrix.Translation((x, y, z))
def RX(a): return Matrix.Rotation(rad(a), 4, 'X')
def RY(a): return Matrix.Rotation(rad(a), 4, 'Y')
def RZ(a): return Matrix.Rotation(rad(a), 4, 'Z')
def n3(p, s=1, seed=0): return mnoise.noise(Vector(p) * s + Vector((seed * 7.13, seed * 3.7, seed * 1.9)))
def roughen(bm, amp, scale, seed=0):
    for v in bm.verts: v.co += mnoise.noise_vector(v.co * scale + Vector((seed * 5.1, seed, 0))) * amp
    return bm

# ---------------------------------------------------------------- model
WOOD = ('oak', 'walnut', 'pine', 'cedar', 'deck', 'plywood')
class Model:
    def __init__(s, name, cat, anchor, tags, tints=None, top=None, lights=None, proxy=400, tex=512, **extra):
        s.name = name; s.nodes = {}; s.pivot = {}; s.proxy = proxy; s.tex = tex; s.rng = random.Random(name); s.lights = lights or []
        s.meta = {'name': name, 'category': cat, 'anchor': anchor, 'tags': tags.split(), 'lights': s.lights, 'tints': tints or {}, **({'top': top} if top else {}), **extra}
    def add(s, bm, mat, grain=None, smooth=35, node='body', M=None, keep_uv=False, offset=None, col=None, up=False):
        """grain: axis ('x','y','z') that U follows. Wood gets the longest axis and a random offset per part by default."""
        if M is not None: bm.transform(M)
        if M is not None and M.determinant() < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.normal_update()
        if all(len(e.link_faces) == 2 for e in bm.edges) and bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.normal_update()  # closed parts always face out
        if up and sum(f.normal.y * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.normal_update()  # open bowls and discs face up
        lay = bm.loops.layers.uv.get('UVMap'); wood = any(w in mat for w in WOOD) and mat.startswith('lib_')
        if not (lay and keep_uv):
            lay = lay or bm.loops.layers.uv.new('UVMap'); off = offset or ((s.rng.random() * 3, s.rng.random() * 3) if wood else (0, 0))
            if wood and not grain:
                c = np.array([v.co for v in bm.verts]); grain = 'xyz'[int(np.argmax(c.max(0) - c.min(0)))]
            for f in bm.faces:
                n = f.normal if f.normal.length > .1 else Vector((0, 1, 0)); a = max(range(3), key=lambda i: abs(n[i])); sg = 1 if n[a] >= 0 else -1
                for l in f.loops:
                    x, y, z = l.vert.co
                    if a == 0: p, ax = (-z * sg, y), ('z', 'y')
                    elif a == 1: p, ax = (x, -z * sg), ('x', 'z')
                    else: p, ax = (x * sg, y), ('x', 'y')
                    if grain == ax[1]: p = (p[1], -p[0])
                    l[lay].uv = (p[0] + off[0], 1 + p[1] + off[1])
        if col is not None or mat.startswith('stone_clad'):
            cl = bm.loops.layers.float_color.get('Col') or bm.loops.layers.float_color.new('Col')
            for f in bm.faces:
                for l in f.loops: l[cl] = (*(col or (1, 1, 1)), 1)
        for f in bm.faces: f.smooth = True
        lim = rad(smooth)
        for e in bm.edges: e.smooth = len(e.link_faces) != 2 or e.calc_face_angle(0) < lim
        me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free(); s.nodes.setdefault(node, []).append((me, mat)); return s
    def light(s, p, lm=400, k=2700, type='point', **kw): s.lights.append({'type': type, 'p': [round(v, 4) for v in p], 'lm': lm, 'k': k, **kw})
    def build(s):
        obs = []
        for node, parts in s.nodes.items():
            bm = bmesh.new(); mats = []
            for me, mat in parts:
                if mat not in mats: mats.append(mat)
                i = mats.index(mat); me.polygons.foreach_set('material_index', [i] * len(me.polygons)); bm.from_mesh(me); bpy.data.meshes.remove(me)
            nm = node if node != 'body' else s.name; piv = s.pivot.get(node, (0, 0, 0)); bmesh.ops.translate(bm, vec=[-v for v in piv], verts=bm.verts)
            me = bpy.data.meshes.new(nm); 
            for mt in mats: me.materials.append(material(mt))
            bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(nm, me); ob.location = piv; bpy.context.scene.collection.objects.link(ob); obs.append(ob)
            if node != 'fire_flames': md = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); md.keep_sharp = True; md.weight = 50
        return obs
    def export(s):
        obs = s.build(); bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True)
        raw = os.path.join(RAW, s.name + '.glb'); bpy.ops.export_scene.gltf(filepath=raw, use_selection=True, export_yup=False, export_apply=True, export_format='GLB', export_animations=False, export_vertex_color='MATERIAL', export_image_format='AUTO')
        with open(os.path.join(OUT, s.name + '.json'), 'w') as f: json.dump(s.meta, f)
        with open(os.path.join(RAW, s.name + '.opt'), 'w') as f: f.write(f'--tex {s.tex} --proxy {s.proxy}')
        t = sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons); print(f'BUILT {s.name} {t} tris')
        for o in obs: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
