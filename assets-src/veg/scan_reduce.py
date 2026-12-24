"""Blender side of rocks.py: reduce one scanned object to several triangle counts, keeping its UVs; normals come from the full scan, occlusion and open sky from rays.
  blender -b --python scan_reduce.py -- jobs.json      jobs: [{name, gltf, obj, scale, rot:[x,y,z deg], sink, tris:[..]}] -> <out>.npz"""
import bpy, sys, json, numpy as np
from mathutils import Vector, Euler, Matrix
from mathutils.bvhtree import BVHTree
jobs = json.load(open(sys.argv[sys.argv.index('--') + 1])); last = None
def arrays(me):
    me.calc_loop_triangles(); n = len(me.vertices); P = np.empty(n * 3); me.vertices.foreach_get('co', P); t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('vertices', t); l = np.empty_like(t); me.loop_triangles.foreach_get('loops', l); u = np.empty(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', u); return P.reshape(-1, 3), t.reshape(-1, 3), l.reshape(-1, 3), u.reshape(-1, 2)
k = (np.arange(64) + .5) / 64; a = np.arange(64) * 2.39996; HEMI = np.stack([np.sqrt(1 - k) * np.cos(a), np.sqrt(1 - k) * np.sin(a), np.sqrt(k)], 1)
for J in jobs:
    if last != J['gltf']: bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=J['gltf']); last = J['gltf']; keep = {o.name: o for o in bpy.context.scene.objects if o.type == 'MESH'}
    src = keep[J['obj']] if J.get('obj') else next(iter(keep.values())); o = src.copy(); o.data = src.data.copy(); bpy.context.scene.collection.objects.link(o); me = o.data
    M = Euler([np.radians(x) for x in J.get('rot', [0, 0, 0])]).to_matrix().to_4x4() @ Matrix.Diagonal([J.get('scale', 1)] * 3).to_4x4() @ src.matrix_world.to_3x3().to_4x4(); me.transform(M); o.matrix_world = Matrix.Identity(4)
    bpy.context.view_layer.objects.active = o; [x.select_set(x == o) for x in bpy.context.scene.objects]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.object.mode_set(mode='OBJECT')
    if J.get('round'):                                                      # river stone: pull the scan towards an ellipsoid of the given half axes
        ax, k = np.array(J['round'][:3]), J['round'][3]; n = len(me.vertices); Q = np.empty(n * 3); me.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3); c = (Q.min(0) + Q.max(0)) / 2; q = (Q - c) / ((Q.max(0) - Q.min(0)) / 2); r = np.linalg.norm(q, axis=1, keepdims=True); d = q / np.maximum(r, 1e-6); w = 1 + .05 * np.sin(d @ [2.1, 1.3, .7] * 2 + 1) + .04 * np.sin(d @ [-1.2, 2.2, 1.6] * 2.3); me.vertices.foreach_set('co', (d * (r * (1 - k) + .92 * w[:, None] * k) * ax).ravel()); me.update()
    P, t, l, u = arrays(me); lo, hi = P.min(0), P.max(0); off = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2] + J.get('sink', .1) * (hi[2] - lo[2])]); me.transform(Matrix.Translation(-off)); P = P - off; H = hi[2] - off[2]
    fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); VN = np.zeros_like(P); [np.add.at(VN, t[:, i], fn) for i in range(3)]; VN /= np.maximum(np.linalg.norm(VN, axis=1, keepdims=True), 1e-12); bvh = BVHTree.FromPolygons(P.tolist(), t.tolist()); D = 2 * float((hi - lo).max()); out = {}
    for k, target in enumerate(J['tris']):
        q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q); m = q.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(t)); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = q.evaluated_get(dg).to_mesh(); p, tt, ll, uu = arrays(e)
        f = p[tt][:, :, 2].max(1) > -.02 * H; tt, ll = tt[f], ll[f]          # faces wholly under the ground go
        ns, ao, sky = np.zeros_like(p), np.ones(len(p)), np.ones(len(p))
        for i in np.unique(tt):
            h, nn, fi, _ = bvh.find_nearest(Vector(p[i])); T = t[fi]; w = 1 / (np.linalg.norm(P[T] - np.array(h), axis=1) + 1e-5); v = (VN[T] * w[:, None]).sum(0); v = v / max(1e-9, np.linalg.norm(v)); ns[i] = v
            x = np.cross(v, [0, 0, 1] if abs(v[2]) < .9 else [1, 0, 0]); x /= np.linalg.norm(x); y = np.cross(v, x); b = np.array(h) + v * .012 * H; low = .55 + .45 * min(1, max(0, b[2]) / (.35 * H)); g = s = 0.
            for r in HEMI[(i * 7) % 2::2]:
                d = x * r[0] + y * r[1] + v * r[2]
                if bvh.ray_cast(Vector(b), Vector(d), D)[0] is None: g += 1 if d[2] > 0 else low       # downward rays meet the ground, dim close to it
            for r in HEMI[::4]: s += bvh.ray_cast(Vector(b), Vector(r), D)[0] is None
            ao[i] = g / 32 * min(1, .62 + .38 * max(0, b[2]) / (.18 * H)); sky[i] = s / 16
        out.update({f'p{k}': p, f't{k}': tt, f'l{k}': ll, f'u{k}': uu, f'n{k}': ns, f'ao{k}': ao, f'sky{k}': sky}); q.evaluated_get(dg).to_mesh_clear(); bpy.data.objects.remove(q)
    np.savez_compressed(J['out'], **out); bpy.data.objects.remove(o); print('SCAN', J['name'], [len(out[f't{k}']) for k in range(len(J['tris']))], 'H', round(H, 2), flush=True)
