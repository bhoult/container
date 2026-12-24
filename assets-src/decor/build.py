#!/usr/bin/env python3
"""Build, pack and check the decor models.  python3 assets-src/decor/build.py [name... | module | all] [--check] [--table]"""
import subprocess, sys, pathlib, re, json, struct; ROOT = pathlib.Path(__file__).resolve().parents[2]; D = ROOT / 'assets-src/decor'; M = ROOT / 'public/assets/models'; sys.path.insert(0, str(D)); from manifest import NEED
def names(a):
    if a == 'all': return list(NEED)
    if (D / f'{a}.py').exists(): t = (D / f'{a}.py').read_text(); return re.findall(r"^@model\('(\w+)'", t, re.M) + ['art_' + x for x in re.findall(r"^art\('(\w)'", t, re.M)]
    return [a]
def check(only=None):
    bad = 0; lines = []
    for n, spec in NEED.items():
        if only and n not in only: continue
        f = M / f'{n}.json'; p = []; anchor, sx, sy, sz, *need = spec
        if not f.exists() or not (M / f'{n}.glb').exists(): print(f'MISSING {n}'); bad += 1; continue
        s = json.loads(f.read_text()); lo, hi, size = s.get('min', [9] * 3), s.get('max', [9] * 3), s.get('size', [0] * 3); near = lambda a, b, e=.004: abs(a - b) <= e
        if s['anchor'] != anchor: p.append(f"anchor {s['anchor']}")
        if anchor in ('floor', 'counter', 'wall') and not near(lo[1], 0): p.append(f'min y {lo[1]}')
        if anchor in ('floor', 'counter') and not near(lo[2] + hi[2], 0, .01): p.append('z not centred')
        if anchor in ('floor', 'counter', 'wall') and not near(lo[0] + hi[0], 0, .01): p.append('x not centred')
        if anchor == 'wall' and not near(lo[2], 0): p.append(f'back plane {lo[2]}')
        if anchor == 'ceiling' and not near(hi[1], 0): p.append(f'max y {hi[1]}')
        for v, w, ax in zip(size, (sx, sy, sz), 'xyz'):
            if w and not (w[0] <= v <= w[1] if isinstance(w, tuple) else near(v, w, .012)): p.append(f'{ax} {v} want {w}')
        if s['tris'] > (25000 if 'hero' in need else 8300): p.append(f"{s['tris']} tris")
        if len(s['materials']) > 6: p.append(f"{len(s['materials'])} materials")
        for k in need:
            if k == 'lights' and not s.get('lights'): p.append('no lights')
            if k.endswith('_') and not any(x.startswith(k) for x in s['materials']): p.append(f'no {k} material')
        x = (M / f'{n}.prx').read_bytes(); _, nv, nt = struct.unpack('<3I', x[:12]); V = struct.unpack(f'<{nv * 3}f', x[12:12 + nv * 12])
        if nv and not any(x.startswith('glass_') for x in s['materials']):
            for a in range(3):
                l, h = min(V[a::3]), max(V[a::3])
                if abs(l - lo[a]) > .05 + .1 * size[a] or abs(h - hi[a]) > .05 + .1 * size[a]: p.append(f"proxy {'xyz'[a]} {l:.2f}..{h:.2f}")
        elif not nv: p.append('empty proxy')
        kb = (M / f'{n}.glb').stat().st_size // 1024; lines.append(f"{n} {size[0]:.2f}x{size[1]:.2f}x{size[2]:.2f} {s['tris']}t {len(s['materials'])}m {kb}k prx{nt}")
        if kb > 900: p.append(f'{kb} KB')
        if p: bad += 1; print(f'CHECK {n}:', '; '.join(p))
    print(f'{len(lines)} checked, {bad} with remarks'); return lines
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]; todo = [n for x in a for n in names(x)]; ok = []
    if todo:
        r = subprocess.run([str(ROOT / 'tools/blender.sh'), 'assets-src/decor/run.py', '--', *todo], capture_output=True, text=True); keep = [l for l in (r.stdout + r.stderr).splitlines() if not re.match(r'^(\d\d:\d\d|Blender|INFO|BUILT|$)', l.strip()) and 'glTF' not in l]; print('\n'.join(keep[-60:]))
        ok = re.findall(r'^BUILT (\w+)', r.stdout, re.M); sh = ' ; '.join(f"node tools/pack-glb.mjs assets-src/cache/raw/{n}.glb public/assets/models/{n}.glb {(ROOT / f'assets-src/cache/raw/{n}.pack').read_text()}" for n in ok)
        if ok: r = subprocess.run([str(ROOT / 'tools/run.sh'), 'cpu', '3G', 'bash', '-c', sh], capture_output=True, text=True, cwd=ROOT); print('\n'.join(l.replace('public/assets/models/', '') for l in (r.stdout + r.stderr).splitlines() if not l.startswith('proxy')))
    L = check(None if '--check' in sys.argv or not todo else ok)
    if '--table' in sys.argv: print('\n'.join(L))
