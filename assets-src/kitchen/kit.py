# Modelling kit for the kitchen and laundry models. Everything is written in the project's axes (metres, Y up, front +Z)
# and turned to Blender's Z-up once, in Model.objects(). Geometry is numpy triangles with explicit corner normals and metric UVs.
import bpy, math, json, os, sys, zlib
import numpy as np
from contextlib import contextmanager
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
RAW = os.path.join(ROOT, 'assets-src/cache/raw/kitchen'); TEX = os.path.join(RAW, 'tex'); OUT = os.path.join(ROOT, 'public/assets/models')
pi = math.pi; A = lambda *a: np.array(a, float)
def lin(h):
    h = h.lstrip('#'); return tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
def rot(axis, deg):
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg)); M = np.eye(4); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    M[i, i] = M[j, j] = c; M[i, j] = -s; M[j, i] = s; return M
def tr(x=0, y=0, z=0): M = np.eye(4); M[:3, 3] = (x, y, z); return M
def sc(x, y=None, z=None): return np.diag([x, x if y is None else y, x if z is None else z, 1.])

def corner_normals(V, T, deg):
    """Area and angle weighted corner normals, split where faces meet at more than deg."""
    P = V[T]; fn = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(fn, axis=1); u = fn / np.maximum(a, 1e-20)[:, None]
    w = np.unique(np.round(V / 2e-6).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)
    e = [P[:, (k + 1) % 3] - P[:, k] for k in range(3)]; g = [np.arccos(np.clip(-(e[k] * e[k - 1]).sum(1) / np.maximum(np.linalg.norm(e[k], axis=1) * np.linalg.norm(e[k - 1], axis=1), 1e-20), -1, 1)) for k in range(3)]
    W = (np.stack(g, 1) * a[:, None]).reshape(-1); cv = w[T].reshape(-1); cf = np.repeat(np.arange(len(T)), 3)
    o = np.argsort(cv, kind='stable'); s = cv[o]; st = np.searchsorted(s, s, 'left'); n = np.searchsorted(s, s, 'right') - st
    i = np.repeat(np.arange(len(s)), n); j = st[i] + np.arange(n.sum()) - np.repeat(np.cumsum(n) - n, n); ci, cj = o[i], o[j]
    ok = (u[cf[ci]] * u[cf[cj]]).sum(1) > math.cos(math.radians(deg)); N = np.zeros((len(T) * 3, 3)); np.add.at(N, ci[ok], (u[cf[cj]] * W[cj][:, None])[ok])
    l = np.linalg.norm(N, axis=1); bad = l < 1e-20; N[bad] = u[cf][bad]; l[bad] = 1; return (N / l[:, None]).reshape(-1, 3, 3)

def box_uv(V, T, grain='x', off=(0, 0)):
    """Planar projection per triangle by its main direction, U along the grain axis (x, y or z)."""
    P = V[T]; fn = np.abs(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0])); d = fn.argmax(1); g = 'xyz'.index(grain); UV = np.zeros((len(T), 3, 2))
    for ax in range(3):
        m = d == ax; r = [k for k in range(3) if k != ax]; u, v = (g, [k for k in r if k != g][0]) if g != ax else r
        UV[m, :, 0] = P[m][:, :, u] + off[0]; UV[m, :, 1] = P[m][:, :, v] + off[1]
    return UV

class Model:
    def __init__(s, name): s.name = name; s.parts = {}; s.M = np.eye(4); s.node = None; s.org = {}; s.lights = []; s.meta = {}; s.rng = np.random.default_rng(zlib.crc32(name.encode()))
    @contextmanager
    def at(s, *Ms):
        old = s.M
        for m in Ms: s.M = s.M @ m
        yield s; s.M = old
    @contextmanager
    def hinge(s, node, p):
        s.org[node] = (s.M @ A(*p, 1))[:3]; old = s.node; s.node = node; yield s; s.node = old
    def light(s, p, **k): s.lights.append(dict(p=[round(float(v), 4) for v in (s.M @ A(*p, 1))[:3]], **k))
    def add(s, mat, V, T, N=None, UV=None, col=None, smooth=40, orient=False, flip=False, grain='x', off=(0, 0)):
        V = np.asarray(V, float); T = np.asarray(T, int).reshape(-1, 3); P = V[T]; ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); k = ar > 1e-13; T = T[k]
        if N is not None: N = np.asarray(N, float)[k]
        if UV is not None: UV = np.asarray(UV, float)[k]
        if orient: P = V[T]; flip ^= bool((P[:, 0] * np.cross(P[:, 1], P[:, 2])).sum() < 0)
        if flip: T = T[:, ::-1]; N = None if N is None else N[:, ::-1]; UV = None if UV is None else UV[:, ::-1]
        if N is None: N = corner_normals(V, T, smooth)
        if UV is None: UV = box_uv(V, T, grain, off)
        L = s.M[:3, :3]; P = (V @ L.T + s.M[:3, 3])[T]; N = N @ np.linalg.inv(L); N = N / np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-20)
        if np.linalg.det(L) < 0: P, N, UV = P[:, ::-1], N[:, ::-1], UV[:, ::-1]
        c = None if col is None else (np.broadcast_to(A(*lin(col)) if isinstance(col, str) else np.asarray(col, float), (len(T), 3, 3)))
        s.parts.setdefault((s.node, mat), []).append((P, N, UV, c)); return s
    # ---- primitives
    def box(s, mat, x, y, z, r=.0015, grain='x', off=(0, 0), skip='', col=None):
        """Box with a one-step bevel shaded round (44 triangles). skip: faces left out, e.g. '-y+x'."""
        lo, hi = A(x[0], y[0], z[0]), A(x[1], y[1], z[1]); r = min(r, *((hi - lo) * .45)); V, NN, idx = [], [], {}
        for c in np.ndindex(2, 2, 2):
            for ax in range(3):
                p = np.where(c, hi - r, lo + r); p[ax] = (lo, hi)[c[ax]][ax]; n = np.zeros(3); n[ax] = c[ax] * 2 - 1; idx[(*c, ax)] = len(V); V.append(p); NN.append(n)
        T = []; F = []
        def quad(q, out): 
            a, b, c, d = (V[i] for i in q); f = np.cross(b - a, c - a) @ out
            q = q if f > 0 else q[::-1]; T.extend([(q[0], q[1], q[2]), (q[0], q[2], q[3])])
        for ax in range(3):
            o = [k for k in range(3) if k != ax]
            for sd in (0, 1):
                if '-+'[sd] + 'xyz'[ax] in skip: continue
                def key(i, j): c = [0] * 3; c[ax] = sd; c[o[0]] = i; c[o[1]] = j; return idx[(*c, ax)]
                n = np.zeros(3); n[ax] = sd * 2 - 1; quad([key(0, 0), key(1, 0), key(1, 1), key(0, 1)], n)
        if r > 0:
            for ax in range(3):  # edges parallel to ax
                p, q = [k for k in range(3) if k != ax]
                for i in (0, 1):
                    for j in (0, 1):
                        if '-+'[i] + 'xyz'[p] in skip or '-+'[j] + 'xyz'[q] in skip: continue
                        def key(e, f): c = [0] * 3; c[p] = i; c[q] = j; c[ax] = e; return idx[(*c, f)]
                        n = np.zeros(3); n[p] = i * 2 - 1; n[q] = j * 2 - 1; quad([key(0, p), key(1, p), key(1, q), key(0, q)], n)
            for c in np.ndindex(2, 2, 2):
                if any('-+'[c[k]] + 'xyz'[k] in skip for k in range(3)): continue
                t = [idx[(*c, k)] for k in range(3)]; n = A(*c) * 2 - 1; f = np.cross(V[t[1]] - V[t[0]], V[t[2]] - V[t[0]]) @ n; T.append(t if f > 0 else t[::-1])
        V, NN = np.array(V), np.array(NN); return s.add(mat, V, T, N=NN[np.array(T)], grain=grain, off=off, col=col)
    def rbox(s, mat, x, y, z, r=.01, k=2, grain='x', off=(0, 0), col=None, bulge=0.):
        """Box with really round edges: each face a grid whose rim bends 45 degrees. bulge pushes faces out (cushions, soft things)."""
        lo, hi = A(x[0], y[0], z[0]), A(x[1], y[1], z[1]); c0, h = (lo + hi) / 2, (hi - lo) / 2; r = min(r, *(h * .999)); inn = h - r
        g = [(-1, -pi / 4 * (1 - i / k)) for i in range(k + 1)] + ([(-.5, 0), (0, 0), (.5, 0)] if bulge else []) + [(1, pi / 4 * i / k) for i in range(k + 1)]; n = len(g); V, T = [], []
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            for sd in (-1, 1):
                b = len(V)
                for (pu, au) in g:
                    for (pv, av) in g:
                        d = np.zeros(3); d[ax] = sd; d[u] = math.tan(au); d[v] = math.tan(av); d /= np.linalg.norm(d); p = np.zeros(3); p[ax] = sd * inn[ax]; p[u] = pu * inn[u]; p[v] = pv * inn[v]
                        if bulge: p[ax] += sd * bulge * math.cos(pu * pi / 2) * math.cos(pv * pi / 2)
                        V.append(c0 + p + r * d)
                for i in range(n - 1):
                    for j in range(n - 1):
                        a_ = b + i * n + j; q = (a_, a_ + n, a_ + n + 1, a_ + 1); q = q if sd > 0 else q[::-1]; T += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
        return s.add(mat, V, T, smooth=60, grain=grain, off=off, col=col)
    def loft(s, mat, rings, caps=(True, True), smooth=40, flip=None, uv='ring', col=None, grain='x', off=(0, 0), vcol=None):
        """Skin over closed rings of equal count. With both caps the direction is found from the volume, otherwise give flip."""
        R = np.asarray(rings, float); m, k = R.shape[:2]; V = R.reshape(-1, 3); i, j = np.meshgrid(np.arange(m - 1), np.arange(k), indexing='ij'); i, j = i.ravel(), j.ravel(); jn = (j + 1) % k
        a, b, c, d = i * k + j, i * k + jn, (i + 1) * k + jn, (i + 1) * k + j; T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
        seg = np.linalg.norm(np.diff(np.concatenate([R, R[:, :1]], 1), axis=1), axis=2); U = np.concatenate([np.zeros((m, 1)), np.cumsum(seg, 1)], 1); U = np.broadcast_to(U[seg.sum(1).argmax()], U.shape)
        VV = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(R, axis=0), axis=2).mean(1))]); q = lambda ii, jj: np.stack([U[ii, jj], VV[ii]], 1)
        UV = np.concatenate([np.stack([q(i, j), q(i, j + 1), q(i + 1, j + 1)], 1), np.stack([q(i, j), q(i + 1, j + 1), q(i + 1, j)], 1)])
        if grain != 'x': UV = UV[:, :, ::-1]
        V = list(V); T = list(map(tuple, T)); UV = list(UV)
        for e, on in enumerate(caps):
            if not on: continue
            ri = 0 if e == 0 else m - 1; ring = R[ri]; ce = len(V); V.append(ring.mean(0)); P = ring - ring.mean(0); n = np.cross(P, np.roll(P, -1, 0)).sum(0); ax = np.abs(n).argmax(); o = [t for t in range(3) if t != ax]
            for t in range(k):
                t2 = (t + 1) % k; tri = (ce, ri * k + t2, ri * k + t) if e == 0 else (ce, ri * k + t, ri * k + t2); T.append(tri); UV.append(np.array([V[w][o] for w in tri]))
        V = np.array(V); 
        if uv == 'box': UV = None
        else: UV = np.array(UV) + A(*off)
        return s.add(mat, V, T, UV=UV, smooth=smooth, orient=flip is None, flip=bool(flip), col=col, grain=grain, off=off)
    def lathe(s, mat, prof, n=32, caps=None, smooth=40, flip=None, col=None, uv='ring', arc=None):
        """Turn a profile [(radius, height)...] about Y. Radius 0 closes the end. An outside-then-inside profile makes a vessel."""
        th = np.arange(n) / n * 2 * pi; R = [[(max(r, 1e-5) * math.sin(t), y, max(r, 1e-5) * math.cos(t)) for t in th] for r, y in prof]
        return s.loft(mat, R, caps or (prof[0][0] > 0, prof[-1][0] > 0), smooth, flip, uv, col)
    def tube(s, mat, path, r, n=10, caps=True, col=None, closed=False, smooth=50, squash=None):
        """Round bar along a path. r may be a list. squash=(a,b) scales the section (flat bars)."""
        P = np.asarray(path, float); m = len(P); d = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; r = np.broadcast_to(r, m)
        up = A(0, 1, 0) if abs(d[0][1]) < .9 else A(1, 0, 0); a = np.cross(up, d[0]); a /= np.linalg.norm(a); R = []; sq = squash or (1, 1)
        for i in range(m):
            a = a - d[i] * (a @ d[i]); a /= np.linalg.norm(a); b = np.cross(d[i], a)
            R.append([P[i] + r[i] * (math.cos(t) * a * sq[0] + math.sin(t) * b * sq[1]) for t in np.arange(n) / n * 2 * pi])
        if closed: R.append(R[0]); return s.loft(mat, R, (False, False), smooth, not _outward(R), col=col)
        return s.loft(mat, R, (caps, caps), smooth, None if caps else not _outward(R), col=col)
    def rod(s, mat, a, b, r, n=10, col=None, round_=True):
        """Straight bar with eased ends."""
        a, b = A(*a), A(*b); d = (b - a) / np.linalg.norm(b - a); e = r * .35
        return s.tube(mat, [a, a + d * e * .3, a + d * e, b - d * e, b - d * e * .3, b] if round_ else [a, b], [r * .6, r * .9, r, r, r * .9, r * .6] if round_ else r, n, col=col)
    def plate(s, mat, outline, y0, y1, holes=(), r=.001, grain='x', off=(0, 0), smooth=40, bottom=True, col=None):
        """Flat plate in the XZ plane from y0 to y1 with eased edges and holes. outline and holes: (x, z) lists."""
        loops = [ccw(outline)] + [ccw(h)[::-1] for h in holes]
        for y, ny in ((y1, 1),) + (((y0, -1),) if bottom else ()):
            ins = [offset(l, r) for l in loops]; pts = np.concatenate(ins); T = np.array(tessellate_polygon([[Vector((p[0], p[1], 0)) for p in l] for l in ins])); V = np.stack([pts[:, 0], np.full(len(pts), y), pts[:, 1]], 1)
            n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])[:, 1]; T = np.where((n * ny > 0)[:, None], T, T[:, ::-1]); s.add(mat, V, T, N=np.broadcast_to(A(0, ny, 0), (len(T), 3, 3)), grain=grain, off=off, col=col)
        for l in loops:
            i = offset(l, r); f = lambda q, y: np.stack([q[:, 0], np.full(len(q), y), q[:, 1]], 1); rings = [f(i, y1), f(l, y1 - r), f(l, y0 + r), f(i, y0)] if r > 0 else [f(l, y1), f(l, y0)]
            t = f(l, 0); n = np.roll(t, -1, 0) - t; out = np.cross(A(0, 1, 0), n[0]); R = np.array(rings); m, k = R.shape[:2]; V = R.reshape(-1, 3); T = []
            for a in range(m - 1):
                for b in range(k): c = (b + 1) % k; T += [(a * k + b, a * k + c, (a + 1) * k + c), (a * k + b, (a + 1) * k + c, (a + 1) * k + b)]
            nn = np.cross(V[T[0][1]] - V[T[0][0]], V[T[0][2]] - V[T[0][0]]); e = l[1] - l[0]; o2 = A(e[1], 0, -e[0])  # outward of a ccw loop in (x, z)
            s.add(mat, V, T, smooth=smooth + 10, flip=bool(nn @ o2 < 0), grain=grain, off=off, col=col)
        return s
    def sheet(s, mat, P, t=.002, col=None, uv0=(0, 0), swap=False, smooth=80):
        """Cloth or leaf: a grid of points (nu, nv, 3) given a thickness. UV in metres along the grid."""
        P = np.asarray(P, float); nu, nv = P.shape[:2]; V = P.reshape(-1, 3); T = []; 
        for i in range(nu - 1):
            for j in range(nv - 1): a = i * nv + j; T += [(a, a + nv, a + nv + 1), (a, a + nv + 1, a + 1)]
        T = np.array(T); N = corner_normals(V, T, 180); vn = np.zeros_like(V); vn[T.reshape(-1)] = N.reshape(-1, 3)
        u = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]); v = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2).mean(0))]); W = np.stack(np.meshgrid(u, v, indexing='ij'), 2).reshape(-1, 2) + A(*uv0); W = W[:, ::-1] if swap else W
        if t <= 0: return s.add(mat, V, T, N=N, UV=W[T], col=col)
        n = len(V); VV = np.concatenate([V + vn * t / 2, V - vn * t / 2]); rim = [i * nv for i in range(nu)] + [(nu - 1) * nv + j for j in range(1, nv)] + [i * nv + nv - 1 for i in range(nu - 2, -1, -1)] + [j for j in range(nv - 2, 0, -1)]; E = []
        for a, b in zip(rim, rim[1:] + rim[:1]): E += [(a, a + n, b + n), (a, b + n, b)]
        TT = np.concatenate([T, T[:, ::-1] + n, np.array(E)]); return s.add(mat, VV, TT, UV=np.concatenate([W, W])[TT], col=col, smooth=smooth)
    def surf(s, mat, L, flip=False, smooth=50, grain='x', col=None):
        """Open surface through lines of points."""
        L = np.asarray(L, float); m, k = L.shape[:2]; T = [t for i in range(m - 1) for j in range(k - 1) for t in ((i * k + j, i * k + j + 1, (i + 1) * k + j + 1), (i * k + j, (i + 1) * k + j + 1, (i + 1) * k + j))]; return s.add(mat, L.reshape(-1, 3), T, smooth=smooth, flip=flip, grain=grain, col=col)
    def face(s, mat, d):
        """Turn the last piece (an open skin) so that it faces mostly along the local direction d."""
        P, N, U, c = s.parts[(s.node, mat)][-1]; g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]).sum(0)
        if g @ (s.M[:3, :3] @ A(*d)) < 0: s.parts[(s.node, mat)][-1] = (P[:, ::-1], -N[:, ::-1], U[:, ::-1], None if c is None else c[:, ::-1])
    def card(s, mat, x, y, z, uv=(0, 0, 1, 1), col=None):
        """Upright rectangle facing +Z showing part of an image (uv rectangle, v up)."""
        u0, v0, u1, v1 = uv; V = [(x[0], y[0], z), (x[1], y[0], z), (x[1], y[1], z), (x[0], y[1], z)]; W = A((u0, v0), (u1, v0), (u1, v1), (u0, v1)); T = np.array([(0, 1, 2), (0, 2, 3)])
        return s.add(mat, V, T, N=np.broadcast_to(A(0, 0, 1), (2, 3, 3)), UV=W[T], col=col)
    def tris(s): return sum(len(p[0]) for l in s.parts.values() for p in l)
    # ---- to Blender
    def objects(s, preview=False):
        root = bpy.data.objects.new(s.name, None); bpy.context.collection.objects.link(root); nodes = {None: root}; out = [root]
        for n, p in s.org.items(): e = bpy.data.objects.new(n, None); bpy.context.collection.objects.link(e); e.parent = root; e.location = (p[0], -p[2], p[1]); nodes[n] = e; out.append(e)
        mats = {k[1] for k in s.parts}
        def turn(a, b, uv=None, col=None):   # move everything of material a into material b
            for (node, mat) in [k for k in s.parts if k[1] == a]: s.parts.setdefault((node, b), []).extend((P, N, uv(U) if uv else U, C if col is None else np.broadcast_to(A(*lin(col)), P.shape)) for P, N, U, C in s.parts.pop((node, mat)))
        if {'labels', 'machine_panel'} <= mats: turn('labels', 'machine_labels', lambda U: U * A(1, .5) + A(0, .125)); turn('machine_panel', 'machine_labels', lambda U: U * A(1, .375) + A(0, .625))   # one picture for both
        turn('det_leaf', 'det_matte')
        if len({k[1] for k in s.parts}) > 9 and 'det_matte' in {k[1] for k in s.parts}: turn('lib_plastic_black', 'det_matte', col='#101010')
        if G_ in mats or len(mats & set(PLASTIC)) > 1:   # plain plastics become vertex colours of one material
            for (node, mat) in [k for k in s.parts if k[1] in PLASTIC]: s.parts.setdefault((node, G_), []).extend((P, N, U, np.broadcast_to(A(*lin(OWN[mat][0])), P.shape)) for P, N, U, _ in s.parts.pop((node, mat)))
        for (node, mat), L in s.parts.items():
            P = np.concatenate([p[0] for p in L]).reshape(-1, 3); N = np.concatenate([p[1] for p in L]).reshape(-1, 3); UV = np.concatenate([p[2] for p in L]).reshape(-1, 2)
            if node: P = P - s.org[node]
            flipz = lambda q: np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1); V, inv = np.unique(np.round(P, 6), axis=0, return_inverse=True); inv = inv.reshape(-1); t = inv.reshape(-1, 3)
            ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); keep = np.repeat(ok, 3); t = t[ok]; nt = len(t); me = bpy.data.meshes.new(f'{s.name}_{mat}'); V = flipz(V)
            me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype('f').ravel()); me.loops.add(nt * 3); me.loops.foreach_set('vertex_index', t.ravel().astype('i')); me.polygons.add(nt); me.polygons.foreach_set('loop_start', np.arange(0, nt * 3, 3, dtype='i')); me.polygons.foreach_set('loop_total', np.full(nt, 3, 'i')); me.update(calc_edges=True)
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', UV[keep].astype('f').ravel())
            if any(p[3] is not None for p in L):
                C = np.concatenate([(p[3] if p[3] is not None else np.ones((len(p[0]), 3, 3))) for p in L]).reshape(-1, 3)[keep]; at = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER'); at.data.foreach_set('color', np.concatenate([C, np.ones((len(C), 1))], 1).astype('f').ravel()); me.color_attributes.active_color = at
            me.polygons.foreach_set('use_smooth', np.ones(nt, bool)); me.normals_split_custom_set(flipz(N[keep]).tolist()); me.materials.append(material(mat, preview)); o = bpy.data.objects.new(me.name, me); bpy.context.collection.objects.link(o); o.parent = nodes[node]; out.append(o)
        return out

def _outward(R):
    R = np.asarray(R); c = R.mean(1); i = len(R) // 2 - 1; f = np.cross(R[i][1] - R[i][0], R[i + 1][1] - R[i][0]); return f @ (R[i][0] - c[i]) > 0
def ccw(l): l = np.asarray(l, float); a = (l[:, 0] * np.roll(l[:, 1], -1) - np.roll(l[:, 0], -1) * l[:, 1]).sum(); return l if a > 0 else l[::-1]
def offset(l, d):
    """Move a loop inwards (to the left of its direction) by d with mitres."""
    if d == 0: return l
    e = np.roll(l, -1, 0) - l; e = e / np.linalg.norm(e, axis=1)[:, None]; p = np.roll(e, 1, 0); n1 = np.stack([-p[:, 1], p[:, 0]], 1); n2 = np.stack([-e[:, 1], e[:, 0]], 1); b = n1 + n2; k = np.maximum(1 + (n1 * n2).sum(1), .3); return l + b / k[:, None] * d
def rrect(w, h, r, n=5, c=(0, 0)):
    p = []
    for sx, sy, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for i in range(n + 1): a = math.radians(a0 + 90 * i / n); p.append((c[0] + sx * (w / 2 - r) + r * math.cos(a), c[1] + sy * (h / 2 - r) + r * math.sin(a)))
    return np.array(p)
def circle(r, n=32, c=(0, 0)): t = np.arange(n) / n * 2 * pi; return np.stack([c[0] + r * np.cos(t), c[1] + r * np.sin(t)], 1)
def rect(x0, x1, z0, z1): return A((x0, z0), (x1, z0), (x1, z1), (x0, z1))
def fillet(path, r, n=6):
    """Round the corners of a polyline."""
    P = [A(*p) for p in path]; out = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, v = a - b, c - b; lu, lv = np.linalg.norm(u), np.linalg.norm(v); u /= lu; v /= lv; h = math.acos(np.clip(u @ v, -1, 1)) / 2; d = min(r / math.tan(h), lu * .49, lv * .49); q = d * math.tan(h); ce = b + (u + v) / np.linalg.norm(u + v) * q / math.sin(h); s0, s1 = b + u * d - ce, b + v * d - ce; w = math.acos(np.clip(s0 @ s1 / q ** 2, -1, 1))
        out += [ce + (s0 * math.sin(w * (1 - t)) + s1 * math.sin(w * t)) / math.sin(w) for t in np.linspace(0, 1, n + 1)]
    return np.array(out + [P[-1]])
def noise1(rng, n, k=4):  # smooth random curve, about -1..1
    x = np.linspace(0, 1, n); return sum(rng.uniform(-1, 1) / (i + 1) * np.sin(2 * pi * (i + 1) * x * rng.uniform(.6, 1.2) + rng.uniform(0, 6.3)) for i in range(k)) * .7

# ---- materials: name -> colour, roughness, metalness. Library names are replaced in the engine; the rest ships as written here.
LIB = dict(paint_satin=('d9d6cd', .45, 0), oak_light=('b98f62', .5, 0), quartz_white=('dedbd5', .25, 0), butcher_block=('a9764a', .5, 0), steel_brushed=('b5b5b3', .32, 1), chrome=('d8d8d8', .06, 1), brass=('b98d4b', .3, 1), steel_black=('1b1b1c', .45, .6), plastic_black=('141414', .5, 0), plastic_white=('e8e8e6', .35, 0), rubber_black=('0c0c0c', .8, 0), ceramic_white=('ece9e2', .15, 0), enamel=('e9e6df', .2, 0), walnut=('5c3d28', .5, 0), linen=('cfc6b4', .9, 0), towel=('dcd5c8', .95, 0), cotton=('d8d4cc', .9, 0), wicker=('a98253', .75, 0), copper=('b87450', .3, 1), concrete_smooth=('8f8d89', .7, 0), plywood_birch=('cfb48c', .55, 0), marble_white=('e4e1dc', .2, 0), jute=('a88a5e', .9, 0), soapstone=('3c4043', .5, 0))
OWN = dict(metal_steel=('b9b9b7', .30, 1), metal_satin=('3a3835', .34, 1), det_gloss=('ffffff', .22, 0), det_matte=('ffffff', .7, 0), det_leaf=('ffffff', .55, 0), black_glass=('050506', .06, 0), appliance_white=('e6e7e6', .3, 0), appliance_dark=('2a2b2d', .35, .2), shadow_gap=('0a0a0a', .9, 0), glass_clear=('ffffff', .02, 0), glass_smoke=('30343a', .03, 0), glass_green=('3d5a35', .05, 0), glass_amber=('6b3510', .05, 0), emit_hood=('fff1dc', .5, 0), emit_strip=('ffe6c4', .5, 0), drum_steel=('b9bab9', .35, 1))
G_, PLASTIC = 'det_gloss', ('appliance_white', 'appliance_dark')
IMG = {}   # name -> dict(img=..., rough=, metal=, emit=...) filled by tex-based models
def material(name, preview=False):
    key = name + ('#p' if preview else ''); m = bpy.data.materials.get(key)
    if m: return m
    m = bpy.data.materials.new(key); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); base = name.split('@')[0]; slot = name.split('@')[1] if '@' in name else None; I = b.inputs
    m.use_backface_culling = base not in ('det_matte', 'glass_clear')   # leaves are single sheets of det_matte
    if name in IMG:
        d = IMG[name]; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(TEX, d['img']), check_existing=True); nt.links.new(t.outputs['Color'], I['Base Color']); I['Roughness'].default_value = d.get('rough', .4); I['Metallic'].default_value = d.get('metal', 0)
        if 'emit' in d: e = nt.nodes.new('ShaderNodeTexImage'); e.image = bpy.data.images.load(os.path.join(TEX, d['emit']), check_existing=True); nt.links.new(e.outputs['Color'], I['Emission Color']); I['Emission Strength'].default_value = .5
        if 'nor' in d: e = nt.nodes.new('ShaderNodeTexImage'); e.image = bpy.data.images.load(os.path.join(TEX, d['nor']), check_existing=True); e.image.colorspace_settings.name = 'Non-Color'; q = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(e.outputs['Color'], q.inputs['Color']); nt.links.new(q.outputs[0], I['Normal'])
        if d.get('alpha'): nt.links.new(t.outputs['Alpha'], I['Alpha']); m.surface_render_method = 'BLENDED'
        return m
    hx, ro, me = LIB[base[4:]] if base.startswith('lib_') else OWN[base]
    if preview and slot and TINT.get(slot): hx = TINT[slot]
    I['Base Color'].default_value = (*lin(hx), 1); I['Roughness'].default_value = ro; I['Metallic'].default_value = me
    if base.startswith('emit'): I['Emission Color'].default_value = (*lin(hx), 1); I['Emission Strength'].default_value = 6 if preview else 1
    if base.startswith('glass'):
        if preview: I['Transmission Weight'].default_value = 1; I['IOR'].default_value = 1.45; I['Base Color'].default_value = (1, 1, 1, 1) if base == 'glass_clear' else (*[c ** .5 for c in lin(hx)], 1)
        else: I['Base Color'].default_value = (.01, .012, .011, 1); I['Alpha'].default_value = .1; m.surface_render_method = 'BLENDED'
    if base.startswith('det_'): c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Color'; nt.links.new(c.outputs['Color'], I['Base Color'])
    if preview and base in ('lib_oak_light', 'lib_butcher_block', 'lib_walnut', 'lib_plywood_birch'):  # only to judge grain direction in test renders
        uv = nt.nodes.new('ShaderNodeUVMap'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2.2, 45, 1); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1; no.inputs['Detail'].default_value = 6; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .72; c = A(*lin(hx)); r.color_ramp.elements[0].color = (*(c * .62), 1); r.color_ramp.elements[1].color = (*(c * 1.25), 1)
        nt.links.new(uv.outputs[0], mp.inputs[0]); nt.links.new(mp.outputs[0], no.inputs[0]); nt.links.new(no.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], I['Base Color'])
    return m
TINT = dict(a='6d7a6a', b=None, c='3a3835')

def wipe():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.curves):
        for d in list(c): c.remove(d)
def export(m):
    """Write the raw .glb and the sidecar."""
    wipe(); m.objects(); os.makedirs(RAW, exist_ok=True); f = os.path.join(RAW, m.name + '.glb'); vc = any(p[3] is not None for l in m.parts.values() for p in l)
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_animations=False, export_vertex_color='MATERIAL' if vc else 'NONE', export_image_format='AUTO')
    side = {'name': m.name, 'category': 'kitchen', 'anchor': 'floor', 'tags': [], 'lights': m.lights, **m.meta}; p = os.path.join(OUT, m.name + '.json'); open(p, 'w').write(json.dumps(side, indent=1)); return f
