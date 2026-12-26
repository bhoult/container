# Rebuild from nothing: tools/polyhaven.py model <each id in ph.py> 1k; python3 tex.py; blender ph.py; blender sim.py; blender build.py -- '*' --export; tools/run.sh cpu 4G pack.sh; node tools/index-assets.mjs
# (the picture in the cookbook, tex/fruitpic.png, is a render of c_fruit_bowl: --sheet ... --size 352x440 --cam 0.03,0.75,0.12 --look 0,0.05,0.005 --lens 62; then tex.py again)
# tools/blender.sh assets-src/kitchen/build.py -- [names or prefix* ...] [--export] [--sheet out.png] [--run out.png] [--cam x,y,z --look x,y,z --lens mm] [--size WxH] [--spp n]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib, fnmatch, bpy, math
from kit import *; import kit
MODELS = {}
for mod in ('base', 'units', 'things', 'laundry', 'pantry'):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), mod + '.py')): MODELS.update(importlib.import_module(mod).MODELS)
av = sys.argv[sys.argv.index('--') + 1:]; opt = {}; pats = []; i = 0
while i < len(av):
    if av[i].startswith('--'): v = av[i + 1] if i + 1 < len(av) and not av[i + 1].startswith('--') else '1'; opt[av[i][2:]] = v; i += 1 + (v != '1' or (i + 1 < len(av) and av[i + 1] == '1'))
    else: pats.append(av[i]); i += 1
names = [n for n in MODELS if any(fnmatch.fnmatch(n, p) for p in pats)]
def b(p): return (p[0], -p[2], p[1])
def studio(size, spp=48, floor=True):
    sc_ = bpy.context.scene; sc_.render.engine = 'CYCLES'; sc_.cycles.samples = spp; sc_.cycles.use_denoising = True; sc_.cycles.max_bounces = 6; pr = bpy.context.preferences.addons['cycles'].preferences
    try:
        pr.compute_device_type = 'OPTIX'; pr.get_devices()
        for d in pr.devices: d.use = d.type == 'OPTIX'
        sc_.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    sc_.render.resolution_x, sc_.render.resolution_y = size; sc_.view_settings.view_transform = 'AgX'; sc_.view_settings.look = 'AgX - Medium High Contrast'; w = sc_.world or bpy.data.worlds.new('w'); sc_.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.75, .85, 1, 1); bg.inputs[1].default_value = .35
def plain(name, hx, ro=.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); n.inputs['Base Color'].default_value = (*lin(hx), 1); n.inputs['Roughness'].default_value = ro; return m
def slab(x, y, z, mat): bpy.ops.mesh.primitive_cube_add(size=1, location=b(((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2))); o = bpy.context.object; o.scale = (x[1] - x[0], z[1] - z[0], y[1] - y[0]); o.data.materials.append(mat); return o
def area(p, look, size, e, col=(1, 1, 1)): l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = b(p); o.rotation_euler = (Vector(b(look)) - Vector(b(p))).to_track_quat('-Z', 'Y').to_euler()
def camera(p, look, lens=50): c = bpy.data.cameras.new('c'); c.lens = lens; c.clip_start = .01; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = b(p); o.rotation_euler = (Vector(b(look)) - Vector(b(p))).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
def shoot(f): bpy.context.scene.render.filepath = f; bpy.context.scene.render.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
v3 = lambda s: tuple(map(float, s.split(',')))
if 'export' in opt:
    for n in names: m = MODELS[n](); export(m); print('RAW', n, m.tris(), sorted(k[1] for k in m.parts))
if 'sheet' in opt:
    size = tuple(map(int, opt.get('size', '640x520').split('x'))); studio(size, int(opt.get('spp', 40)))
    for n in names:
        wipe(); m = MODELS[n](); m.objects(True); q = np.concatenate([p[0].reshape(-1, 3) for l in m.parts.values() for p in l]); lo, hi = q.min(0), q.max(0); c = (lo + hi) / 2; R = np.linalg.norm(hi - lo) / 2; anchor = m.meta.get('anchor', 'floor')
        slab((-9, 9), (lo[1] - .02, lo[1]), (-9, 9), plain('fl', '9a8f82')); 
        if anchor == 'wall' or n.startswith('k_') and 'island' not in n and 'penin' not in n: slab((-9, 9), (-1, 4), (-.02, -.0005), plain('wl', 'd6d2ca'))
        k = R / .7; area(c + A(-1.6, 1.8, 1.8) * k, c, 1.2 * k, 70 * k * k, (1, .95, .88)); area(c + A(2.2, .8, 1.6) * k, c, 1.5 * k, 22 * k * k, (.8, .9, 1))
        cam = v3(opt['cam']) if 'cam' in opt else tuple(c + A(.62, .42, 1) / np.linalg.norm(A(.62, .42, 1)) * R * 3.1); camera(cam, v3(opt['look']) if 'look' in opt else tuple(c), float(opt.get('lens', 50))); shoot(opt['sheet'].replace('.png', f'-{n}.png')); print('SHOT', n, m.tris())
if 'run' in opt:
    import run; size = tuple(map(int, opt.get('size', '1280x800').split('x'))); studio(size, int(opt.get('spp', 96))); wipe(); run.scene(opt.get('set', 'a'), MODELS, globals()); camera(v3(opt.get('cam', '0.6,1.5,3.4')), v3(opt.get('look', '0,1.1,0')), float(opt.get('lens', 28))); shoot(opt['run'])
