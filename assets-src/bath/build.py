# tools/blender.sh assets-src/bath/build.py -- name...|all     builds raw .glb files and sidecars; make.sh packs them
import sys, os, traceback; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
import importlib; REG = {}
for f in ('bath', 'fire', 'stairs', 'room'):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), f + '.py')): REG.update(importlib.import_module(f).REG)
names = sys.argv[sys.argv.index('--') + 1:]
if names == ['all']: names = [n for n in REG if not n.startswith('_')]
if names == ['list']: print('MODELS', ' '.join(REG)); names = []
bad = 0
for n in names:
    try: REG[n]().export()
    except Exception: traceback.print_exc(); print('FAILED', n); bad += 1
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sys.exit(1 if bad else 0)
