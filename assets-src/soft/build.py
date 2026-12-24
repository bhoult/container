"""Build models: tools/blender.sh assets-src/soft/build.py -- name name ...   (no names: list). Then assets-src/soft/pack.sh name ..."""
import sys, os, importlib, traceback, time; sys.path.insert(0, os.path.dirname(__file__)); sys.dont_write_bytecode = True
import soft; REG = {}
def model(*names):
    def d(fn):
        for n in names: REG[n] = fn
        return fn
    return d
sys.modules['build'] = sys.modules['__main__']
for f in sorted(os.listdir(os.path.dirname(__file__))):
    if f.startswith('m_') and f.endswith('.py'): importlib.import_module(f[:-3])
want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []; bad = []
if not want: print('models:', ' '.join(REG))
if want == ['all']: want = list(REG)
for n in want:
    t = time.time(); soft.clear()
    try: REG[n](n); print(f'  {n} {time.time() - t:.1f} s', flush=True)
    except Exception: traceback.print_exc(); bad.append(n)
if bad: print('FAILED', bad); sys.exit(1)
