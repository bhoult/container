"""Shared helpers for the plant generators (numpy only, works in system Python and inside Blender).
Coordinates are the game's: metres, Y up. A Mesh collects vertices per material and is written as one node of a .glb.
Vertex colour (u8 x4) carries what the shader needs: R ambient occlusion, G flex (metres of wind travel / 0.5), B branch phase, A sky exposure (snow)."""
import json, struct, numpy as np
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent.parent
CACHE = ROOT / 'assets-src/cache/veg'; RAW = CACHE / 'raw'; OUT = ROOT / 'public/assets/veg'
V = lambda *a: np.array(a, float)
def norm(v): v = np.asarray(v, float); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def lerp(a, b, t): return a + (b - a) * t
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rot(axis, ang):
    x, y, z = norm(axis); c, s = np.cos(ang), np.sin(ang); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def basis(d, up=(0, 1, 0)):
    """frame with Y = d, X sideways, Z = the side that looks up (the upper face of a branch)"""
    d = norm(d); u = np.asarray(up, float); x = np.cross(d, u)
    if np.linalg.norm(x) < 1e-3: x = np.cross(d, V(0, 0, 1) if abs(d[2]) < .9 else V(1, 0, 0))
    x = norm(x); return x, d, np.cross(x, d)
def curve(p, d, L, n, bend=(0, 0, 0), wob=0.0, rng=None):
    """polyline of n+1 points from p towards d; `bend` is added to the direction over the length; wob = random wander"""
    pts = [np.asarray(p, float)]; d = norm(d); bend = np.asarray(bend, float); h = L / n
    for i in range(n):
        d = norm(d + bend / n + (rng.normal(0, wob, 3) if wob else 0)); pts.append(pts[-1] + d * h)
    return np.array(pts)
def along(P, s):
    """point and direction at fraction s of a polyline"""
    n = len(P) - 1; x = np.clip(s, 0, 1) * n; i = min(int(x), n - 1); f = x - i; return P[i] * (1 - f) + P[i + 1] * f, norm(P[i + 1] - P[i])

class Mesh:
    """triangles of one LOD, grouped by material name"""
    def __init__(s): s.m = {}
    def part(s, mat): return s.m.setdefault(mat, dict(p=[], n=[], u=[], c=[], i=[], k=0))
    def add(s, mat, p, n, u, i, flex=0., phase=0., c=None):
        q = s.part(mat); p = np.asarray(p, float); k = len(p)
        if c is None: c = np.stack([np.ones(k), np.broadcast_to(np.asarray(flex, float), k), np.broadcast_to(np.asarray(phase, float), k), np.ones(k)], 1)
        q['p'].append(p); q['n'].append(np.broadcast_to(np.asarray(n, float), (k, 3)).copy()); q['u'].append(np.asarray(u, float)); q['c'].append(np.array(c, float)); q['i'].append(np.asarray(i, int) + q['k']); q['k'] += k
    def bake(s):
        for q in s.m.values():
            if isinstance(q['p'], list): q['p'], q['n'], q['u'], q['c'], q['i'] = (np.concatenate(q[k]) for k in 'pnuci')
        return s
    def tris(s): return sum((len(q['i']) if not isinstance(q['i'], list) else sum(map(len, q['i']))) for q in s.m.values())
    def tube(s, mat, P, R, sides=6, vscale=1.0, urep=None, flex=0., phase=0., cap=False, wob=None, ell=1.0, twist=0.):
        """tube along polyline P with radii R; UVs in metres / vscale, whole number of repeats around"""
        P = np.asarray(P, float); R = np.broadcast_to(np.asarray(R, float), len(P)).copy(); n = len(P); T = norm(np.gradient(P, axis=0))
        x, _, _ = basis(T[0], V(0, 0, 1) if abs(T[0][1]) > .7 else V(0, 1, 0)); X = []
        for t in T: x = norm(x - t * np.dot(x, t)); X.append(x)
        X = np.array(X); Z = np.cross(X, T); a = np.linspace(0, 2 * np.pi, sides + 1); ca, sa = np.cos(a), np.sin(a)
        rr = R[:, None] * (1 if wob is None else wob); N = X[:, None] * ca[None, :, None] + Z[:, None] * sa[None, :, None]
        pos = P[:, None] + N * (rr * np.ones((n, sides + 1)))[..., None]
        rep = urep or max(1, round(2 * np.pi * R[0] / vscale)); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        uv = np.stack(np.broadcast_arrays(a[None] / (2 * np.pi) * rep, (L / vscale)[:, None]), -1)
        slope = np.gradient(R, np.maximum(L, 1e-6)) if n > 1 else np.zeros(n); N = norm(N - T[:, None] * slope[:, None, None])
        i = np.arange(n - 1)[:, None] * (sides + 1) + np.arange(sides)[None]; i = i.ravel(); k = sides + 1
        f = np.concatenate([np.stack([i, i + k, i + 1], 1), np.stack([i + 1, i + k, i + k + 1], 1)])
        fl = np.repeat(np.broadcast_to(np.asarray(flex, float), n), sides + 1)
        s.add(mat, pos.reshape(-1, 3), N.reshape(-1, 3), uv.reshape(-1, 2), f, fl, phase)
        if cap:
            m = P[-1]; ring = pos[-1]; s.add(mat, np.r_[ring, m[None]], T[-1], np.r_[np.stack([ca, sa], 1) * R[-1] / vscale, [[0, 0]]], [[j + 1, j, k] for j in range(sides)], fl[-1], phase)
    def card(s, mat, cell, base, y, x, size=1.0, bow=0.0, rows=1, cols=1, fold=0.0, flex=(0., 0.), phase=0., flip=False, crop=None):
        """A card showing an atlas cell. The spray's base sits at `base`, it grows along y, x is its width axis.
        bow bends it backwards along its length (metres at the tip), fold turns the two halves down (metres at the edge, needs cols=2)."""
        (u0, v0, u1, v1), (x0, x1, y0, y1) = cell['uv'], cell['m']; y = norm(y); x = norm(np.asarray(x, float) - y * np.dot(x, y)); z = np.cross(x, y)
        if crop: (cx0, cx1, cy0, cy1) = crop; du, dv, dx, dy = u1 - u0, v1 - v0, x1 - x0, y1 - y0; u0, u1, x0, x1 = u0 + du * cx0, u0 + du * cx1, x0 + dx * cx0, x0 + dx * cx1; v0, v1, y0, y1 = v0 + dv * cy0, v0 + dv * cy1, y0 + dy * cy0, y0 + dy * cy1
        a = np.linspace(0, 1, cols + 1); b = np.linspace(0, 1, rows + 1); A, B = np.meshgrid(a, b); X = lerp(x0, x1, A) * size; Y = lerp(y0, y1, B) * size
        t = Y / (y1 * size); Z = -bow * size * t * np.abs(t) - fold * size * np.abs(X) / max(abs(x0), abs(x1)) / size
        p = np.asarray(base, float) + X[..., None] * x + Y[..., None] * y + Z[..., None] * z
        uu = lerp(u1, u0, A) if flip else lerp(u0, u1, A); uv = np.stack([uu, lerp(v0, v1, B)], -1)
        dZy = -2 * bow * np.abs(t) / y1; nn = norm(z - y * dZy[..., None] + (x * (fold / max(abs(x0), abs(x1)) * np.sign(X))[..., None] if fold else 0))
        k = cols + 1; i = (np.arange(rows)[:, None] * k + np.arange(cols)[None]).ravel(); f = np.concatenate([np.stack([i, i + 1, i + k + 1], 1), np.stack([i, i + k + 1, i + k], 1)])
        s.add(mat, p.reshape(-1, 3), nn.reshape(-1, 3), uv.reshape(-1, 2), f, lerp(flex[0], flex[1], np.clip(t, 0, 1)).ravel(), phase)

def ribbon(M, mat, cell, P, W=None, up=(0, 1, 0), cols=1, fold=0., flex=(0., 0.), phase=0., flip=False, v=(0., 1.), sz=1.0):
    """lay an atlas cell along polyline P (foot of the cell at P[0]); W = width in metres (default: the cell's own), fold = how far the edges drop, as a share of the half width"""
    (u0, v0, u1, v1), (x0, x1, y0, y1) = cell['uv'], cell['m']; P = np.asarray(P, float); n = len(P); T = norm(np.gradient(P, axis=0)); up = np.broadcast_to(np.asarray(up, float), T.shape); X = np.cross(T, up); bad = np.linalg.norm(X, axis=1) < .05; X[bad] = X[~bad].mean(0) if (~bad).any() else V(1, 0, 0); X = norm(X); Z = np.cross(X, T); W = (x1 - x0) * sz if W is None else W
    a = np.linspace(-.5, .5, cols + 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = L / L[-1]; W = np.broadcast_to(np.asarray(W, float), n)
    p = P[:, None] + X[:, None] * (a[None] * W[:, None])[..., None] - Z[:, None] * (np.abs(a)[None] * W[:, None] * fold)[..., None]; nn = norm(Z[:, None] + X[:, None] * (np.sign(a) * fold)[None, :, None]) * np.ones((n, cols + 1, 1)); uu = lerp(u1, u0, a + .5) if flip else lerp(u0, u1, a + .5); uv = np.stack(np.broadcast_arrays(uu[None], lerp(v0, v1, lerp(v[0], v[1], t))[:, None]), -1)
    k = cols + 1; i = (np.arange(n - 1)[:, None] * k + np.arange(cols)[None]).ravel(); M.add(mat, p.reshape(-1, 3), nn.reshape(-1, 3), uv.reshape(-1, 2), np.concatenate([np.stack([i, i + 1, i + k + 1], 1), np.stack([i, i + k + 1, i + k], 1)]), np.repeat(lerp(flex[0], flex[1], t ** 1.6), k), phase)
def low(mesh, H, nup=.75, root=.42, sky0=.35):
    """shading of small plants: dark at the foot, normals mostly up like the ground they stand on, so that a meadow lights evenly"""
    mesh.bake()
    for q in mesh.m.values():
        y = np.clip(q['p'][:, 1] / H, 0, 1); q['c'][:, 0] *= lerp(root, 1, y ** .65); q['c'][:, 3] = lerp(sky0 * .6, .8, y); o = q['p'] * V(1, 0, 1); o = o / max(1e-6, np.abs(o).max()) * .55; n = np.where((q['n'] * (V(0, 1, 0) + o)).sum(1, keepdims=True) < 0, -q['n'], q['n']); q['n'] = norm(n * (1 - nup) + (V(0, 1, 0) + o) * nup)
    return mesh
class Occ:
    """Leaf-area voxels of a plant: ambient occlusion, bent normals and sky exposure for any point of any LOD."""
    def __init__(s, cell=0.35, k=1.0): s.cell, s.k = cell, k
    def fill(s, meshes, dens):
        """dens: material prefix -> fraction of a card that is covered"""
        P, W = [], []
        for mesh in meshes:
            for mat, q in mesh.bake().m.items():
                d = next((v for k, v in dens.items() if mat.startswith(k)), None)
                if d is None: continue
                t = q['p'][q['i']]; ar = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2; rng = np.random.default_rng(1)
                m = np.maximum(1, np.ceil(ar / (s.cell ** 2) * 6)).astype(int); r = np.repeat(np.arange(len(t)), m); a, b = rng.random(len(r)), rng.random(len(r)); o = a + b > 1; a[o], b[o] = 1 - a[o], 1 - b[o]
                P.append(t[r, 0] * (1 - a - b)[:, None] + t[r, 1] * a[:, None] + t[r, 2] * b[:, None]); W.append((ar / m * d)[r])
        P, W = np.concatenate(P), np.concatenate(W); s.lo = P.min(0) - s.cell * 1.5; s.n = np.ceil((P.max(0) - s.lo) / s.cell + 1.5).astype(int); g = np.zeros(s.n)
        x = (P - s.lo) / s.cell - .5; i = np.floor(x).astype(int); f = x - i
        for c in np.ndindex(2, 2, 2): w = np.prod(np.where(c, f, 1 - f), 1); np.add.at(g, tuple(np.clip(i + c, 0, s.n - 1).T), W * w)
        s.g = g / s.cell ** 3 * 0.5; return s   # projected area per volume = half the leaf area density
    def tau(s, p, d, dist=5.0, skip=0.6):
        """optical depth from points p towards direction d"""
        st = s.cell; n = int(dist / st); o = np.zeros(len(p))
        for j in range(n):
            q = (p + d * ((j + skip) * st) - s.lo) / st - .5; i = np.round(q).astype(int); ok = ((i >= 0) & (i < s.n)).all(1); 
            if ok.any(): o[ok] += s.g[tuple(i[ok].T)]
        return o * st * s.k
    def shade(s, p, dist=5.0):
        """ao (0..1), bent normal, sky exposure"""
        k = 64; i = np.arange(k) + .5; y = 1 - 2 * i / k; a = np.pi * (1 + 5 ** .5) * i; r = np.sqrt(1 - y * y); D = np.stack([r * np.cos(a), y, r * np.sin(a)], 1)
        w = np.where(D[:, 1] > 0, 0.45 + 0.55 * D[:, 1], 0.32 * (1 + D[:, 1])); ao = np.zeros(len(p)); bn = np.zeros((len(p), 3)); sky = np.zeros(len(p)); sw = 0
        for d, ww in zip(D, w):
            t = np.exp(-s.tau(p, d, dist)); ao += t * ww; bn += (t * (0.35 + ww))[:, None] * d
            if d[1] > .75: sky += t; sw += 1
        return ao / w.sum(), norm(bn), sky / sw

def shade_mesh(mesh, occ, leaf='veg_leaf', nmix=0.75, floor=0.12, dist=5.0, up=0.0, bark_ao=True):
    """write AO, sky exposure and bent normals into a finished mesh. nmix = how far foliage normals turn from the card's own towards the open side of the crown"""
    mesh.bake()
    for mat, q in mesh.m.items():
        isleaf = mat.startswith(leaf)
        if not isleaf and not bark_ao: continue
        ao, bn, sky = occ.shade(q['p'] + (0 if isleaf else q['n'] * 0.05), dist); q['c'][:, 0] = np.clip(floor + (1 - floor) * ao, 0, 1) * q['c'][:, 0]; q['c'][:, 3] = np.clip(sky, 0, 1)
        if isleaf: n = np.where((q['n'] * bn).sum(1, keepdims=True) < 0, -q['n'], q['n']); q['n'] = norm(n * (1 - nmix) + bn * nmix + V(0, up, 0))
    return mesh

def write_glb(path, nodes):
    """nodes: [(name, Mesh)]; quantised attributes (KHR_mesh_quantization), positions stay float"""
    J = dict(asset=dict(version='2.0', generator='container veg'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[]); B = bytearray(); mats = {}
    def acc(a, ct, ty, target, nrm=False, mm=False):
        while len(B) % 4: B.append(0)
        if target == 34962:
            st = (a.itemsize * a.shape[1] + 3) // 4 * 4
            if st != a.itemsize * a.shape[1]: a = np.concatenate([a, np.zeros((len(a), st // a.itemsize - a.shape[1]), a.dtype)], 1); ex = dict(byteStride=st)
            else: ex = dict(byteStride=st)
        else: ex = {}
        J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=target, **ex)); B.extend(a.tobytes())
        e = dict(bufferView=len(J['bufferViews']) - 1, componentType=ct, count=len(a), type=ty)
        if nrm: e['normalized'] = True
        if mm: e['min'], e['max'] = [float(x) for x in a[:, :3].min(0)], [float(x) for x in a[:, :3].max(0)]
        J['accessors'].append(e); return len(J['accessors']) - 1
    for name, mesh in nodes:
        mesh.bake(); pr = []
        for mat, q in mesh.m.items():
            if not len(q['i']): continue
            if mat not in mats: mats[mat] = len(J['materials']); J['materials'].append(dict(name=mat, doubleSided='leaf' in mat or 'imp' in mat, pbrMetallicRoughness=dict(baseColorFactor=[.35, .4, .25, 1] if 'leaf' in mat else [.35, .3, .25, 1], metallicFactor=0, roughnessFactor=.9)))
            at = dict(POSITION=acc(q['p'].astype(np.float32), 5126, 'VEC3', 34962, mm=True), NORMAL=acc(np.round(np.clip(q['n'], -1, 1) * 127).astype(np.int8), 5120, 'VEC3', 34962, True))
            u = q['u']; at['TEXCOORD_0'] = acc(np.round(u * 65535).astype(np.uint16), 5123, 'VEC2', 34962, True) if u.min() >= 0 and u.max() <= 1 else acc(u.astype(np.float32), 5126, 'VEC2', 34962)
            at['COLOR_0'] = acc(np.round(np.clip(q['c'], 0, 1) * 255).astype(np.uint8), 5121, 'VEC4', 34962, True)
            idx = q['i'].astype(np.uint16 if len(q['p']) < 65535 else np.uint32).reshape(-1); pr.append(dict(attributes=at, indices=acc(idx, 5123 if idx.dtype == np.uint16 else 5125, 'SCALAR', 34963), material=mats[mat]))
        J['meshes'].append(dict(name=name, primitives=pr)); J['nodes'].append(dict(name=name, mesh=len(J['meshes']) - 1))
    J['buffers'] = [dict(byteLength=len(B))]; j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4); B += b'\0' * (-len(B) % 4); path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(struct.pack('<4sIIII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(B), len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
def atlas(name): return json.loads((CACHE / f'{name}.json').read_text())['cells']
