# Drops three cloths one after another into a basket and keeps the result: assets-src/cache/raw/kitchen/heap.npz. tools/blender.sh assets-src/kitchen/sim.py
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *; import random
wipe(); sc_ = bpy.context.scene; out = {}; n = 46
def solid(o, th=.004): bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_add(type='COLLISION'); o.collision.thickness_outer = th; o.collision.cloth_friction = 12; o.collision.use_culling = False
bpy.ops.mesh.primitive_cylinder_add(radius=.188, depth=.5, vertices=40, end_fill_type='NOTHING', location=(0, 0, .25)); solid(bpy.context.object); bpy.context.object.collision.cloth_friction = 1
bpy.ops.mesh.primitive_cone_add(radius1=.188, radius2=.55, depth=.5, vertices=40, end_fill_type='NOTHING', location=(0, 0, .75)); solid(bpy.context.object); bpy.context.object.collision.cloth_friction = 1   # funnel
bpy.ops.mesh.primitive_uv_sphere_add(radius=.17, location=(0, 0, .13)); bpy.context.object.scale = (1, 1, .55); solid(bpy.context.object)   # stands for the clothes below
bpy.ops.mesh.primitive_cylinder_add(radius=.186, depth=.02, vertices=40, location=(0, 0, .15)); solid(bpy.context.object)
for i, (s, rx, rz, x, y) in enumerate(((.58, 12, 20, .02, 0), (.50, -20, 65, -.03, .02), (.42, 14, 130, .02, -.02))):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=n, y_subdivisions=n, size=s, location=(x, y, .80), rotation=(math.radians(rx), math.radians(rx / 2), math.radians(rz))); o = bpy.context.object; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); rnd = random.Random(i)
    for v in o.data.vertices: v.co.z += .03 * math.sin(v.co.x * 17 + i) * math.sin(v.co.y * 13 + 2 * i) + rnd.uniform(-.002, .002)
    bpy.ops.object.modifier_add(type='CLOTH'); c = o.modifiers[-1]; q = c.settings; q.quality = 10; q.mass = .12; q.tension_stiffness = 8; q.compression_stiffness = 6; q.shear_stiffness = 2; q.bending_stiffness = .02; q.bending_damping = .3; q.air_damping = 2.5; k = c.collision_settings; k.collision_quality = 5; k.distance_min = .004; k.use_self_collision = True; k.self_distance_min = .005; c.point_cache.frame_start = 1; c.point_cache.frame_end = 170
    sc_.frame_start = 1; sc_.frame_end = 170
    for f in range(1, 171): sc_.frame_set(f)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = bpy.data.meshes.new_from_object(ev); P = np.zeros(len(me.vertices) * 3, 'f'); me.vertices.foreach_get('co', P); P = P.reshape(n + 1, n + 1, 3); 
    for _ in range(3): Q = np.pad(P, ((1, 1), (1, 1), (0, 0)), 'edge'); P = P * .4 + .15 * (Q[2:, 1:-1] + Q[:-2, 1:-1] + Q[1:-1, 2:] + Q[1:-1, :-2])
    out[f'c{i}'] = np.stack([P[..., 0], P[..., 2], -P[..., 1]], 2)[::2, ::2]
    print('SIM', i, P.reshape(-1, 3).min(0).round(3), P.reshape(-1, 3).max(0).round(3))
    o.modifiers.clear(); o.data = me; solid(o, .005)
np.savez_compressed(os.path.join(RAW, 'heap.npz'), **out)
