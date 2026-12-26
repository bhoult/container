"""tools/blender.sh assets-src/decor/run.py -- name... : build raw .glb files and sidecars. Used by build.py."""
import sys, pathlib, traceback; sys.path.insert(0, str(pathlib.Path(__file__).parent)); import bpy
bpy.ops.wm.read_factory_settings(use_empty=True)
import kit
for mod in ('tables', 'storage', 'closets', 'lighting', 'decor', 'plants', 'art'):
    if (pathlib.Path(__file__).parent / f'{mod}.py').exists(): __import__(mod)
names = sys.argv[sys.argv.index('--') + 1:]; bad = 0
for n in names:
    try: kit.build(n)
    except Exception: traceback.print_exc(); print('FAILED', n); bad += 1
sys.exit(1 if bad else 0)
