"""Chairs, stools, benches, poufs."""
from cloth import *; from build import model
from m_sofas import T, scatter
RAWPH = os.path.join(ROOT, 'assets-src/cache/model'); C4 = [(-1, -1), (-1, 1), (1, -1), (1, 1)]
def outward(p, c):
    """Make a closed part face away from the point c."""
    a, b, d = (p.V[p.F[:, i]] - A(c) for i in range(3))
    if np.einsum('ij,ij->', a, np.cross(b, d)) < 0: p.F = p.F[:, ::-1]; p.UV = p.UV[:, ::-1]; p.N = corner_normals(p.V, p.F, 80)
    return p
def sgnpow(q, e): return np.sign(q) * np.abs(q) ** e
def disc(r, h, mat, z=0, edge=.03, crown=.012, n=40, sx=1, sy=1, power=2.0, x=0, y=0, seed=0, wob=0, sag=0):
    """Round cushion; power > 2 squares the outline."""
    prof = [(.0001, 0), (r * .6, 0)] + [(r - edge + edge * math.cos(a), h / 2 + h / 2 * math.sin(a)) for a in np.linspace(-math.pi / 2, math.pi / 2, 9)] + [(r * q, h + crown * (1 - q ** 2)) for q in (.78, .6, .4, .2, .0001)]
    p = lathe(prof, mat, seg=n, angle=70); th = np.arctan2(p.V[:, 1], p.V[:, 0]); k = (np.abs(np.cos(th)) ** power + np.abs(np.sin(th)) ** power) ** (-1 / power); p.V[:, 0] *= k * sx; p.V[:, 1] *= k * sy
    if sag: p.V[:, 2] -= np.where(p.V[:, 2] > h * .6, sag * np.exp(-((p.V[:, 0] / (r * sx * .55)) ** 2 + (p.V[:, 1] / (r * sy * .6)) ** 2)), 0)
    if wob: p.V += A([jit(*(q + seed), wob, 6, seed) for q in p.V])
    box_uv(p, 'x'); p.N = corner_normals(p.V, p.F, 75); return p.at(x=x, y=y, z=z)

@model('armchair_a')
def armchair_a(n):
    """Rounded boucle tub chair: a thick back wraps round a deep round seat; short oak feet."""
    b = 'lib_boucle@a'; R = .315
    def tubf(s, t):   # s round the section, t along the horseshoe
        a = (-.62 + 1.24 * t) * math.pi; end = np.sin(np.clip(np.minimum(t, 1 - t) / .085, 0, 1) * math.pi / 2) ** .6; back = np.maximum(np.cos(a * .62), 0) ** 1.3; H = .245 + .245 * back; thick = (.066 + .018 * back) * np.maximum(end, .02); c = -s * 2 * math.pi; hz = H / 2 * (1 - .22 * (1 - end))
        z = sgnpow(np.sin(c), .72) * hz; d = R + .030 + sgnpow(np.cos(c), .72) * thick + .05 * back * (z + H / 2); return d * np.sin(a) * 1.0, d * np.cos(a) + .015, .155 + H / 2 + z
    tub = surf(tubf, 26, 46, b, closed=True); tub.V += A([jit(*q, .004, 5, 1) for q in tub.V]); q = tub.V[tub.F]; r = tub.V.reshape(-1, 3)
    # orientation: the outer wall must face away from the chair's axis
    c = q.mean(1); fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); far = np.hypot(c[:, 0], c[:, 1]) > R + .05
    if (fn[far, :2] * c[far, :2]).sum() < 0: tub.F = tub.F[:, ::-1]; tub.UV = tub.UV[:, ::-1]
    tub.N = corner_normals(tub.V, tub.F, 80)
    P = [tub, disc(.345, .16, b, z=.13, edge=.05, crown=0, sx=.98, sy=.98), disc(.335, .17, b, z=.262, edge=.06, crown=.022, sx=.97, sy=1.06, power=2.3, y=-.045, wob=.004, seed=3, sag=.012)]
    P += [rod((x, y, .14), (x * 1.06, y * 1.06, 0), .020, 'lib_oak_light', r1=.014, seg=12) for x, y in ((-.22, -.20), (.22, -.20), (-.20, .22), (.20, .22))]
    P += scatter([(.02, .46, .30, .0075, 'lib_velvet@b', 24, 4, 1, 0, .0, 1)], .275, .452); P = [p.at(sc=.95) for p in P]; save(n, P, 'seating', ['armchair', 'boucle'], tints=dict(a='#e9e2d5', b='#a8673f'), top=.43, proxy=500)

def polyhaven(name, res='2k'):
    """Import a Poly Haven model; its materials keep their own textures."""
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAWPH, name, f'{name}_{res}.gltf')); return [o for o in bpy.context.selected_objects if o.type == 'MESH']
def save_ph(n, obs, category, tags, turn=0, scale=1, proxy=500, **extra):
    """Origin at the footprint centre, front to -Y, exported with the model's own textures."""
    for o in obs: o.matrix_world = Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Scale(scale, 4) @ o.matrix_world
    bpy.context.view_layer.update(); C = A([o.matrix_world @ v.co for o in obs for v in o.data.vertices]); lo, hi = C.min(0), C.max(0); M = Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
    for o in obs: o.matrix_world = M @ o.matrix_world
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in obs]; bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(RAW, n + '.glb'), export_format='GLB', use_selection=True, export_yup=True, export_image_format='JPEG', export_jpeg_quality=92)
    json.dump(dict(name=n, category=category, anchor='floor', tags=tags, **extra), open(os.path.join(MODELS, n + '.json'), 'w'), indent=1); json.dump(dict(proxy=proxy), open(os.path.join(RAW, n + '.opt'), 'w')); print('RAW', n, 'from Poly Haven, size', np.round(hi - lo, 3))
def simplemat(name, h, rough=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*srgb(h), 1); b.inputs['Roughness'].default_value = rough; return m
def to_ob(p, h):
    """A part as a Blender object carrying its library material, to go out with an imported model."""
    ob = ob_from(p.V, p.F, p.UV); ob.data.materials.append(bpy.data.materials.get(p.mat) or simplemat(p.mat, h)); ob.data.shade_smooth(); ob.data.normals_split_custom_set(p.N.reshape(-1, 3).tolist()); return ob
@model('armchair_b')
def armchair_b(n):
    """Leather lounge armchair in a timber frame (Poly Haven, modern_arm_chair_01)."""
    save_ph(n, polyhaven('modern_arm_chair_01'), 'seating', ['armchair', 'leather', 'wood'], scale=.90, top=.42)
@model('lounge_chair')
def lounge_chair(n):
    """Swivel lounge chair (Poly Haven, mid_century_lounge_chair) with an ottoman made to match: its star base is copied from the chair."""
    obs = polyhaven('mid_century_lounge_chair'); o = obs[0]; q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q); bm = bmesh.new(); bm.from_mesh(q.data); seen = set(); kill = []
    for v in bm.verts:   # keep only the loose parts that make the base
        if v in seen: continue
        st, comp = [v], []; seen.add(v)
        while st:
            a = st.pop(); comp.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b not in seen: seen.add(b); st.append(b)
        z = [(q.matrix_world @ c.co).z for c in comp]
        if len(comp) > 200: print('  part', len(comp), round(min(z), 2), round(max(z), 2))
        if max(z) > .36: kill += comp
    bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(q.data); bm.free(); print('  base keeps', len(q.data.vertices)); q.matrix_world = Matrix.Translation((0, -.98, 0)) @ q.matrix_world
    f = pad(.60, .47, .10, r=.045, mat='lib_leather@a', z=.315, crown=(.006, .006, .022), n=(14, 11, 2), wob=.006, seed=4, corner=.09); f.V[:, 2] -= .012 * np.exp(-(f.V[:, 0] / .012) ** 2) * (f.V[:, 2] > .36); f.N = corner_normals(f.V, f.F, 80)
    rim = pad(.61, .48, .03, r=.012, mat='lib_walnut', z=.292, n=(12, 10, 1), corner=.09); post = rod((0, 0, .10), (0, 0, .30), .022, 'lib_steel_black')
    ex = [to_ob(p.at(y=-.98), c) for p, c in ((f, '#5b3626'), (rim, '#6b4630'), (post, '#1d1d1e'))]; save_ph(n, obs + ([q] if len(q.data.vertices) else []) + ex, 'seating', ['lounge chair', 'ottoman', 'leather'], scale=.92, tints=dict(a='#5b3626'), top=.38, proxy=700)

@model('pouf')
def pouf(n):
    """Knitted pouf: squashed by its own weight, gathered at the top."""
    R, H = .27, .36
    def f(s, t):
        a = s * 2 * math.pi; b = (t - .5) * math.pi; q = np.abs(np.cos(b)) ** .62; rr = R * q * (1 + .012 * np.cos(16 * a) * np.sin(t * math.pi) ** .5 + .02 * np.sin(a * 2 + 1) * (t - .5)); z = H / 2 + H / 2 * sgnpow(np.sin(b), .80); pl = np.exp(-(q / .33) ** 2) * (t > .5); return rr * np.cos(a), rr * np.sin(a), z - pl * (.022 + .008 * np.cos(16 * a))
    p = surf(f, 64, 26, 'lib_knit@a', closed=True, uv=lambda s, t: (s * 2 * math.pi * R, t * .62)); p.V += A([jit(*q, .006, 4, 2) for q in p.V]) * A([1, 1, .6]); p.V[:, 2] = np.maximum(p.V[:, 2], .0005); outward(p, (0, 0, H / 2)); p.N = corner_normals(p.V, p.F, 80)
    save(n, [p, lathe([(.022, 0), (.026, .006), (.018, .012), (.0001, .013)], 'lib_knit@a', seg=16, z=H - .030)], 'seating', ['pouf', 'knit'], tints=dict(a='#c9b08c'), top=.35, proxy=200)
@model('ottoman_storage')
def ottoman(n):
    """Storage ottoman 0.90 x 0.45: buttoned lift-off lid with piping."""
    v = 'lib_linen@a'; P = [pad(.89, .44, .28, r=.014, mat=v, z=.06, n=(8, 5, 3), wob=.003, seed=2, crown=(.004, .004, 0)), rbox(.87, .42, .05, z=.02, mat='lib_oak_light', bevel=.004)] + [rod((x * .40, y * .175, .03), (x * .40, y * .175, 0), .018, 'lib_oak_light', r1=.015) for x, y in C4]
    lid = boxcushion(.90, .45, .10, seed=51, mat=v, piping=(.0042, 60), tris=2600, res=.02, crown=.010, bulge=.99); q = lid[0]; B = [(x, y) for x in (-.27, 0, .27) for y in (-.095, .095)]
    for x, y in B: q.V[:, 2] -= np.where(q.V[:, 2] > .06, .020 * np.exp(-np.hypot(q.V[:, 0] - x, q.V[:, 1] - y) / .035), 0)
    q.N = corner_normals(q.V, q.F, 80); t = BVHTree.FromPolygons(q.V.tolist(), q.F.tolist()); S = list(lid) + [lathe([(.0125, -.004), (.0135, .001), (.010, .0055), (.0001, .0075)], v, seg=12, x=x, y=y, z=t.ray_cast(Vector((x, y, .4)), Vector((0, 0, -1)))[0].z) for x, y in B]
    save(n, P + group(S, z=.342), 'seating', ['ottoman', 'storage'], tints=dict(a='#8c8f86'), top=.45, proxy=250)

@model('bench_120')
def bench_120(n):
    """Oak bench with turned splayed legs and a tied linen pad."""
    o = 'lib_oak_light'; P = [rbox(1.20, .34, .032, z=.405, mat=o, bevel=.010, seg=3)] + [rod((x * .47, y * .10, .41), (x * .545, y * .145, 0), .021, o, r1=.0135, seg=14) for x, y in C4] + [rbox(.05, .26, .022, x=s * .47, z=.384, mat=o, bevel=.004) for s in (-1, 1)] + [rod((-.518, 0, .16), (.518, 0, .16), .010, o)] + [rod((s * .518, -.128, .16), (s * .518, .128, .16), .011, o) for s in (-1, 1)]
    save(n, P + group(boxcushion(1.10, .31, .04, seed=52, mat='lib_linen@a', tris=2000, res=.02, piping=(.003, 60), crown=.007, corner=.03, bulge=1.0), z=.437), 'seating', ['bench', 'oak'], tints=dict(a='#b9b3a4'), top=.48, proxy=250)
@model('bench_160')
def bench_160(n):
    """Walnut two-board bench on black steel hoops."""
    w, k = 'lib_walnut', 'lib_steel_black'; P = [rbox(1.60, .178, .042, y=s * .0915, z=.408, mat=w, bevel=.006, seg=3) for s in (-1, 1)]
    for s in (-1, 1): x = s * .60; P += [sweep(fillet([(x, -.15, .404), (x + s * .03, -.165, .010), (x + s * .03, .165, .010), (x, .15, .404)], .035), .010, k, seg=10), rbox(.05, .33, .006, x=x, z=.402, mat=k, bevel=.001, seg=1)]
    save(n, P + [rod((-.60, 0, .397), (.60, 0, .397), .009, k)], 'seating', ['bench', 'walnut', 'steel'], top=.45, proxy=150)

@model('dining_chair_a')
def dining_a(n):
    """Oak chair with a steam-bent crest rail, spindles and an upholstered seat."""
    o = 'lib_oak_light'; P = []; sh = .432
    for s in (-1, 1):
        c = curve([(s * .205, .245, 0), (s * .185, .195, .25), (s * .178, .185, sh), (s * .192, .215, .62), (s * .205, .248, .755)], 16); P += [rod((s * .185, -.175, sh), (s * .212, -.215, 0), .0195, o, r1=.0125, seg=14), sweep(c, np.interp(np.linspace(0, 1, 16), [0, .5, 1], [.0125, .0195, .0115]), o, seg=14), rod((s * .199, -.196, .20), (s * .188, .200, .215), .0095, o, seg=10), beam((s * .184, -.17, .405), (s * .179, .18, .405), .022, .045, o, bevel=.005)]
    P += [beam((-.185, -.175, .405), (.185, -.175, .405), .022, .045, o, bevel=.005), beam((-.178, .186, .405), (.178, .186, .405), .022, .045, o, bevel=.005), rod((-.193, -.01, .207), (.193, -.01, .207), .0095, o, seg=10)]
    rail = curve([(-.232, .222, .752), (-.15, .268, .762), (0, .290, .766), (.15, .268, .762), (.232, .222, .752)], 26); P.append(sweep(rail, .036 * np.sin(np.linspace(.32, math.pi - .32, 26)) ** .5, o, seg=14, flat=.33, up=(0, -.12, 1)))
    for x in np.linspace(-.115, .115, 5): P.append(sweep(curve([(x * .92, .186, .42), (x * .96, .222, .60), (x, .286 - 1.1 * x * x, .745)], 7), [.0062, .0072, .0078, .0078, .0072, .0066, .006], o, seg=8))
    seat = pad(.425, .41, .055, r=.024, mat='lib_linen@a', z=.418, crown=(.003, .003, .014), n=(12, 12, 1), corner=.045, wob=.002, seg=3); seat.V[:, 0] *= 1 - .10 * (seat.V[:, 1] + .2); seat.N = corner_normals(seat.V, seat.F, 80)
    save(n, P + [seat], 'seating', ['dining chair', 'oak'], tints=dict(a='#cfc8ba'), top=.485, proxy=300)
def ply(fn, nu, nv, t, mat, up, uv=None):
    """Bent plywood: surface fn thickened by t on the side away from `up`."""
    p = surf(fn, nu, nv, mat, uv=uv)
    if (p.N.reshape(-1, 3).mean(0) @ A(up)) < 0: p.F = p.F[:, ::-1]; p.UV = p.UV[:, ::-1]; p.N = corner_normals(p.V, p.F, 80)
    return shell(p, t)
@model('dining_chair_b')
def dining_b(n):
    """Bent walnut plywood seat and back on a black steel rod frame."""
    w, k = 'lib_walnut', 'lib_steel_black'
    def seat(s, t): x = (s - .5) * 2; e = 1 - .10 * np.abs(2 * t - 1) ** 4; return x * .215 * e * (1 - .06 * t), -.215 + .42 * t - .012 * x ** 2 * (1 - t), .452 - .030 * np.exp(-(t / .10) ** 2) + .012 * x ** 2 - .016 * np.sin(t * math.pi) + .014 * t ** 3
    def back(s, t): x = (s - .5) * 2; return x * .205 * (1 - np.abs(2 * t - 1) ** 5 * .16), .232 + .055 * t - .052 * x ** 2, .60 + .195 * t + .012 * (1 - x ** 2) * (2 * t - 1)
    P = [ply(seat, 16, 14, .011, w, (0, 0, 1), lambda s, t: (t * .42, s * .43)), ply(back, 16, 8, .010, w, (0, -1, .2), lambda s, t: (s * .42, t * .2))]
    for s in (-1, 1): P += [sweep(fillet([(s * .215, -.225, 0), (s * .172, -.165, .428), (s * .168, .165, .428), (s * .162, .245, .635), (s * .155, .276, .765)], [0, .03, .05, .08, 0], k=5), .0085, k, seg=10), rod((s * .210, .245, 0), (s * .170, .155, .428), .0085, k, seg=10)]
    save(n, P + [rod((-.172, y, .428), (.172, y, .428), .0075, k, seg=8) for y in (-.150, .150)], 'seating', ['dining chair', 'walnut', 'steel'], top=.45, proxy=300)
@model('dining_chair_c')
def dining_c(n):
    """Upholstered shell chair on splayed oak legs."""
    o = 'lib_oak_light'; v = 'lib_velvet@a'; K = np.linspace(0, 1, 9)
    def f(s, t):   # t from the front edge over the seat and up the back, s across
        x = (s - .5) * 2; y = np.interp(t, K, [-.235, -.12, .0, .10, .165, .205, .232, .256, .278]); z = np.interp(t, K, [.432, .446, .438, .440, .485, .575, .665, .745, .815]); up = np.interp(t, [0, .25, .5, .72, 1], [.012, .05, .135, .10, .015]); wd = np.interp(t, [0, .3, .5, .75, 1], [.205, .235, .240, .228, .165]); a = np.abs(x) ** 2.4; fw = np.interp(t, [0, .45, .7, 1], [0, .03, .085, .035]); return wd * sgnpow(x, .93), y - fw * a, z + up * a - .018 * np.exp(-(t / .06) ** 2)
    m = surf(f, 20, 34, v); ob = ob_from(m.V, m.F, m.UV); mod(ob, 'SMOOTH', factor=.5, iterations=6); m = from_ob(ob, v, 180)
    if m.N.reshape(-1, 3).mean(0)[2] < 0: m.F = m.F[:, ::-1]; m.UV = m.UV[:, ::-1]; m.N = corner_normals(m.V, m.F, 180)
    body = shell(m, .034); body.V += A([jit(*q, .0015, 9, 2) for q in body.V]); body.N = corner_normals(body.V, body.F, 80)
    P = [body, disc(.180, .040, v, z=.444, edge=.018, crown=.014, power=3, y=-.035, n=36)] + [rod((x * .12, y * .11 - .01, .425), (x * .215, y * .205 + .005, 0), .017, o, r1=.0115, seg=14) for x, y in C4] + [beam((s * .13, -.13, .408), (s * -.13, .11, .408), .03, .018, o, bevel=.003) for s in (-1, 1)]
    save(n, P, 'seating', ['dining chair', 'upholstered'], tints=dict(a='#7b8c86'), top=.48, proxy=300)
@model('bar_stool_a')
def stool_a(n):
    """Counter stool: scooped oak seat with a low back on a black steel frame; seat 0.65."""
    o, k = 'lib_oak_light', 'lib_steel_black'
    def seat(s, t): x, y = (s - .5) * 2, (t - .5) * 2; rr = 1 - .07 * (np.abs(x) * np.abs(y)) ** 3; return x * .195 * rr, y * .175 * rr, .638 + .012 * (x ** 2 * .9 + np.maximum(y, 0) ** 2 * .9) - .018 * np.maximum(-y - .55, 0) ** 2
    P = [ply(seat, 16, 14, .026, o, (0, 0, 1), lambda s, t: (s * .39, t * .35))]
    for s in (-1, 1): P += [sweep(fillet([(s * .195, -.195, 0), (s * .15, -.135, .604), (s * .15, .135, .604), (s * .195, .195, 0)], [0, .02, .02, 0]), .0085, k, seg=10), rod((s * .152, .135, .60), (s * .160, .168, .815), .0085, k, seg=10)]
    z = .24; a, b = .195 - .045 * z / .604, .195 - .060 * z / .604; P += [rod((-a, -b, z), (a, -b, z), .0085, k, seg=10)] + [rod((s * a, -b, z), (s * a, b, z), .0075, k, seg=10) for s in (-1, 1)] + [rod((-.15, y, .604), (.15, y, .604), .0075, k, seg=8) for y in (-.12, .12)]
    P.append(sweep(curve([(-.182, .150, .80), (-.11, .182, .80), (0, .196, .80), (.11, .182, .80), (.182, .150, .80)], 22), .037 * np.sin(np.linspace(.4, math.pi - .4, 22)) ** .4, o, seg=12, flat=.28, up=(0, 0, 1)))
    save(n, P, 'seating', ['bar stool', 'oak', 'steel'], top=.65, proxy=250)
@model('bar_stool_b')
def stool_b(n):
    """Upholstered counter stool: round seat, wrap-round back, walnut legs with a brass foot ring; seat 0.65."""
    w, v = 'lib_walnut', 'lib_leather@a'
    def bk(s, t): a = (-.52 + 1.04 * t) * math.pi; e = np.sin(np.clip(np.minimum(t, 1 - t) / .10, 0, 1) * math.pi / 2) ** .6; c = s * 2 * math.pi; h = .075 * (.55 + .45 * e) * (.72 + .28 * np.cos(a * .9)); z = sgnpow(np.sin(c), .7) * h; d = .205 + sgnpow(np.cos(c), .7) * .021 * np.maximum(e, .03) + .06 * (z + h); return d * np.sin(a), d * np.cos(a), .815 + z
    b = surf(bk, 18, 34, v, closed=True); q = b.V[b.F]; c = q.mean(1); fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); far = np.hypot(c[:, 0], c[:, 1]) > .218
    if (fn[far, :2] * c[far, :2]).sum() < 0: b.F = b.F[:, ::-1]; b.UV = b.UV[:, ::-1]; b.N = corner_normals(b.V, b.F, 80)
    P = [b, disc(.200, .075, v, z=.575, edge=.03, crown=.012, sag=.008, n=36), lathe([(.0001, .557), (.165, .557), (.170, .562), (.170, .578), (.0001, .578)], w, seg=36)] + [rod((x * .115, y * .115, .565), (x * .175, y * .175, 0), .017, w, r1=.0115, seg=14) for x, y in C4] + [rod((.186 * math.sin(a), .186 * math.cos(a), .60), (.212 * math.sin(a), .212 * math.cos(a), .79), .008, 'lib_brass', seg=10) for a in (-.95, 0, .95)]
    P.append(sweep(A([(.222 * math.cos(a), .222 * math.sin(a), .22) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]), .0075, 'lib_brass', seg=8, closed=True)); save(n, P, 'seating', ['bar stool', 'leather', 'walnut'], tints=dict(a='#8a5636'), top=.65, proxy=250)
@model('office_chair')
def office(n):
    """Task chair: five-star base, gas lift, padded seat, slim curved back, arms."""
    k, al, f = 'lib_plastic_black', 'lib_steel_brushed', 'lib_knit@a'; P = []
    for i in range(5):
        a = i * 2 * math.pi / 5 + .3; c, s = math.sin(a), math.cos(a); cx, cy = c * .30, s * .30; R = Matrix.Translation((cx, cy, 0)) @ Matrix.Rotation(i * 1.3, 4, 'Z'); P.append(sweep([(c * .03, s * .03, .105), (c * .12, s * .12, .100), (c * .22, s * .22, .082), (cx, cy, .066)], [.022, .020, .016, .013], al, seg=10, flat=.75, up=(0, 0, 1)))
        P += [lathe([(.0001, -.009), (.022, -.009), (.026, -.006), (.026, .006), (.022, .009), (.0001, .009)], k, seg=12).xf(R @ Matrix.Translation((q * .013, .012, .026)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')) for q in (-1, 1)] + [rod((cx, cy, .030), (cx, cy, .068), .008, k, seg=8), rbox(.012, .036, .022, z=.034, mat=k, bevel=.004).xf(R @ Matrix.Translation((0, .008, 0)))]
    P += [lathe([(.0001, .075), (.036, .075), (.038, .080), (.034, .125), (.028, .130), (.028, .27), (.016, .272), (.016, .40), (.0001, .40)], k, seg=20), rbox(.20, .24, .035, z=.392, mat=k, bevel=.010, seg=3), rod((.09, -.03, .408), (.255, -.045, .400), .006, k)]
    dip = lambda V: np.stack([V[:, 0], V[:, 1], V[:, 2] - .028 * np.clip((-V[:, 1] - .14) / .1, 0, 1) ** 2 + .10 * V[:, 0] ** 2], 1); P += [pad(.49, .47, .065, r=.030, mat=f, y=-.01, z=.425, crown=(0, 0, .010), n=(9, 9, 1), seg=3, corner=.12, shape=dip), pad(.47, .45, .02, r=.009, mat=k, y=-.01, z=.412, n=(6, 6, 1), seg=1, corner=.11, shape=dip)]
    def b(s, t): x = (s - .5) * 2; e = 1 - .05 * np.abs(x) ** 6; return x * np.interp(t, [0, .3, .75, 1], [.18, .225, .220, .165]), .235 - .03 * np.sin(t * 3.0) + .10 * t - .065 * x ** 2, .52 + .56 * (t * e + (1 - e) * .5)
    m = surf(b, 12, 16, f)
    if m.N.reshape(-1, 3).mean(0)[1] > 0: m.F = m.F[:, ::-1]; m.UV = m.UV[:, ::-1]; m.N = -m.N[:, ::-1]
    G = m.V.reshape(13, 17, 3); rim = [G[i, 0] for i in range(12)] + [G[12, j] for j in range(16)] + [G[i, 16] for i in range(12, 0, -1)] + [G[0, j] for j in range(16, 0, -1)]; P += [shell(m, .012), sweep(smooth_loop(A(rim), 1), .0105, k, seg=6, closed=True)]
    P += [sweep(curve([(0, .10, .405), (0, .235, .42), (0, .285, .52), (0, .262, .68), (0, .275, .82)], 18), [.022] * 6 + [.02] * 6 + [.016] * 6, k, seg=12, flat=.6, up=(1, 0, 0)), rbox(.30, .018, .05, y=.255, z=.62, mat=k, bevel=.008, seg=3)]
    for s in (-1, 1): P += [sweep(fillet([(s * .10, .02, .408), (s * .285, .02, .425), (s * .285, .03, .655)], .06), .013, k, seg=10, flat=.7), pad(.075, .25, .026, r=.012, mat=k, x=s * .285, y=-.005, z=.652, n=(1, 4, 1), seg=2, corner=.03)]
    save(n, P, 'seating', ['office chair', 'desk'], tints=dict(a='#5f6664'), top=.49, proxy=400)
@model('kid_chair')
def kid(n):
    """Child's birch chair, seat at 0.30."""
    w, pt = 'lib_plywood_birch', 'lib_paint_satin@a'; P = [rbox(.30, .28, .018, z=.285, mat=w, bevel=.007, seg=3)] + [rod((x * .115, y * .105, .288), (x * .145, y * .135, 0), .0155, pt, r1=.012, seg=12) for x, y in C4] + [rod((s * .105, .118, .295), (s * .118, .158, .50), .010, pt, seg=10) for s in (-1, 1)]
    P.append(ply(lambda s, t: ((s - .5) * .30 * (1 - .10 * np.abs(2 * t - 1) ** 4), (.118 + .022 * t - .10 * (s - .5) ** 2), .42 + .125 * t + .015 * (1 - (2 * s - 1) ** 2) * t), 14, 6, .011, w, (0, -1, 0), lambda s, t: (s * .3, t * .13))); save(n, P, 'seating', ['kid chair', 'birch'], tints=dict(a='#7fa08f'), top=.303, proxy=150)
