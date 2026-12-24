"""Photograph the sprays: tools/blender.sh assets-src/veg/bake_cards.py -- pine [cell...]
Cycles, orthographic, flat passes (albedo + alpha, normal, ambient occlusion) -> assets-src/cache/veg/<atlas>/<cell>.npz"""
import bpy, sys, time, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); import sprays; from veglib import CACHE
def setup(samples=48):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = samples; c.use_denoising = False; c.max_bounces = 0; c.transparent_max_bounces = 64; c.use_adaptive_sampling = False; c.pixel_filter_type = 'BLACKMAN_HARRIS'; c.filter_width = 1.3
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        c.device = 'GPU'
    except TypeError: pass
    sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'
    w = bpy.data.worlds.new('w'); sc.world = w; w.color = (0, 0, 0); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 500; return sc, cam
def material(image=None, aodist=.12, name='m'):
    """emission material; returns a switch(pass) function"""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N = t.nodes; N.clear(); L = t.links.new; out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); at = N.new('ShaderNodeAttribute'); at.attribute_name = 'col'
    col = at.outputs['Color']; surf = em.outputs[0]
    if image:
        ti = N.new('ShaderNodeTexImage'); ti.image = image; ti.interpolation = "Cubic"; uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; L(uv.outputs[0], ti.inputs[0]); has = N.new('ShaderNodeAttribute'); has.attribute_name = 'has'
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L(has.outputs['Fac'], mx.inputs['Factor']); mx.inputs[6].default_value = (1, 1, 1, 1); L(ti.outputs[0], mx.inputs[7]); mu = N.new('ShaderNodeMix'); mu.data_type = 'RGBA'; mu.blend_type = 'MULTIPLY'; mu.inputs['Factor'].default_value = 1; L(mx.outputs[2], mu.inputs[6]); L(at.outputs['Color'], mu.inputs[7]); col = mu.outputs[2]
        inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L(ti.outputs[1], inv.inputs[1]); tr = N.new('ShaderNodeMath'); tr.operation = 'MULTIPLY'; L(inv.outputs[0], tr.inputs[0]); L(has.outputs['Fac'], tr.inputs[1]); ms = N.new('ShaderNodeMixShader'); bs = N.new('ShaderNodeBsdfTransparent'); L(tr.outputs[0], ms.inputs[0]); L(em.outputs[0], ms.inputs[1]); L(bs.outputs[0], ms.inputs[2]); surf = ms.outputs[0]
    L(surf, out.inputs[0]); ge = N.new('ShaderNodeNewGeometry'); vm = N.new('ShaderNodeVectorMath'); vm.operation = 'MULTIPLY_ADD'; vm.inputs[1].default_value = vm.inputs[2].default_value = (.5, .5, .5); L(ge.outputs['Normal'], vm.inputs[0]); ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = aodist
    def sw(p): L({'albedo': col, 'normal': vm.outputs[0], 'ao': ao.outputs['AO']}[p], em.inputs[0])
    return m, sw
def mesh_object(sc, v, f, c, u, mat, name='o'):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(len(f) * 3); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype=np.int32) * 3); me.polygons.foreach_set('loop_total', np.full(len(f), 3, np.int32)); me.update()
    a = me.attributes.new('col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[c, np.ones(len(c))].astype(np.float32).ravel()); a = me.attributes.new('has', 'FLOAT', 'POINT'); a.data.foreach_set('value', (u[:, 0] >= 0).astype(np.float32)); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', u[f.ravel()].astype(np.float32).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.materials.append(mat); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def shot(sc, cam, w, h, m, tmp):
    """orthographic view along -Z of the rectangle m = (x0,x1,y0,y1); returns float array h,w,4 with row 0 at the bottom, premultiplied"""
    sc.render.resolution_x, sc.render.resolution_y = w, h; x0, x1, y0, y1 = m; sx, sy = x1 - x0, y1 - y0; sc.render.pixel_aspect_x = 1; sc.render.pixel_aspect_y = (sy / h) / (sx / w) if (sy / h) >= (sx / w) else 1
    if (sy / h) < (sx / w): sc.render.pixel_aspect_x = (sx / w) / (sy / h)
    cam.data.sensor_fit = 'HORIZONTAL'; cam.data.ortho_scale = sx; cam.location = ((x0 + x1) / 2, (y0 + y1) / 2, 100); cam.rotation_euler = (0, 0, 0)
    sc.render.filepath = str(tmp); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(str(tmp), check_existing=False); a = np.empty(w * h * 4, np.float32); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)
def passes(sc, cam, sws, w, h, m, tmp):
    r = {}
    for p in ('albedo', 'normal', 'ao'):
        for s in sws: s(p)
        r[p] = shot(sc, cam, w, h, m, tmp)
    a = r['albedo'][..., 3]; k = np.maximum(a, 1e-4)[..., None]; n = r['normal'][..., :3] / k * 2 - 1; n[..., 2] = np.abs(n[..., 2]); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-4); return dict(rgb=(r['albedo'][..., :3] / k).astype(np.float32), a=a.astype(np.float32), n=n.astype(np.float32), ao=(r['ao'][..., 0] / k[..., 0]).astype(np.float32))
if __name__ == '__main__':
    av = sys.argv[sys.argv.index('--') + 1:]; name, only = av[0], av[1:]; A = sprays.ATLASES[name](); d = CACHE / name; d.mkdir(parents=True, exist_ok=True)
    for cn, (px, py, w, h, m, build) in A['cells'].items():
        if only and cn not in only: continue
        t = time.time(); sc, cam = setup(); img = None
        if A.get('leaf'): img = bpy.data.images.load(str(A['leaf'])); img.colorspace_settings.name = 'sRGB'
        mat, sw = material(img, A.get('ao', .12)); v, f, c, u = build().arrays(); mesh_object(sc, v, f, c, u, mat); r = passes(sc, cam, [sw], w, h, m, d / '_t.exr'); np.savez_compressed(d / f'{cn}.npz', **r)
        lo, hi = v.min(0), v.max(0); print(f'CELL {name}/{cn} {len(f)} tris cover {(r["a"]).mean():.2f} x {lo[0]:.2f}..{hi[0]:.2f} y {lo[1]:.2f}..{hi[1]:.2f} in {m} {time.time() - t:.1f}s', flush=True)
