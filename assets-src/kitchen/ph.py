# Poly Haven models -> reduced numpy parts (assets-src/cache/raw/kitchen/ph_<id>.npz) in the project's axes. tools/blender.sh assets-src/kitchen/ph.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils import Matrix
JOBS = dict(food_apple_01=620, lemon=420, food_lime_01=420, food_pears_asian_01=2300, croissant=900, wooden_bowl_01=2200, wicker_basket_02=5200, wicker_basket_01=5200, potted_plant_04=3000, wooden_cutting_board=900, wooden_spoon=700, pot_enamel_01=4200)
for id, want in JOBS.items():
    wipe(); d = os.path.join(ROOT, 'assets-src/cache/model', id); f = os.path.join(d, id + '_1k.gltf')
    if not os.path.exists(f): continue
    bpy.ops.import_scene.gltf(filepath=f); obs = [o for o in bpy.data.objects if o.type == 'MESH']; tot = sum(len(o.data.polygons) for o in obs); out = {}
    for o in obs:
        o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix(); bpy.context.view_layer.objects.active = o; md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, want / tot); dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); n = len(me.loop_triangles); li = np.zeros(n * 3, 'i'); me.loop_triangles.foreach_get('loops', li); vi = np.zeros(n * 3, 'i'); me.loop_triangles.foreach_get('vertices', vi)
        V = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); N = np.zeros(len(me.loops) * 3, 'f'); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); U = np.zeros(len(me.loops) * 2, 'f'); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 2); g = lambda q: np.stack([q[:, 0], q[:, 2], -q[:, 1]], 1)
        out[o.name + '|P'] = g(V)[vi].reshape(-1, 3, 3); out[o.name + '|N'] = g(N)[li].reshape(-1, 3, 3); out[o.name + '|U'] = U[li].reshape(-1, 3, 2); q = g(V); print('PH', id, o.name, n, q.min(0).round(3), q.max(0).round(3))
    np.savez_compressed(os.path.join(RAW, f'ph_{id}.npz'), **out)
