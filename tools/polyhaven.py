#!/usr/bin/env python3
"""Download from Poly Haven (all CC0) into assets-src/cache/<kind>/<id>/ and log it in docs/credits/.
  tools/polyhaven.py model sofa_03 [2k]        -> assets-src/cache/model/sofa_03/sofa_03_2k.gltf + files
  tools/polyhaven.py texture oak_veneer_01 [2k] -> diff/nor_gl/arm(/disp) .jpg
  tools/polyhaven.py hdri qwantani_noon_puresky [4k] -> .hdr
  tools/polyhaven.py search <texture|model|hdri> word...   lists ids whose id, tags or categories hold every word
"""
import json, os, subprocess, sys, pathlib
UA = 'container-viz/0.1'; ROOT = pathlib.Path(__file__).resolve().parent.parent
def get(url, out=None):
    r = subprocess.run(['curl', '-sfL', '--retry', '3', '-m', '600', '-A', UA, url] + (['-o', str(out)] if out else []), capture_output=out is None)
    if r.returncode: sys.exit(f'download failed: {url}')
    return r.stdout
def main():
    kind, name = sys.argv[1], sys.argv[2]
    if kind == 'search':
        words = [w.lower() for w in sys.argv[3:]]; d = json.loads(get(f'https://api.polyhaven.com/assets?t={name}s'))
        for k, v in sorted(d.items()):
            hay = ' '.join([k, *v.get('tags', []), *v.get('categories', [])]).lower()
            if all(w in hay for w in words): print(k, v.get('polycount', ''), [round(x / 1000, 2) for x in v.get('dimensions') or []], ','.join(v.get('categories', []))[:80])
        return
    res = sys.argv[3] if len(sys.argv) > 3 else {'hdri': '4k'}.get(kind, '2k'); dst = ROOT / 'assets-src/cache' / kind / name; dst.mkdir(parents=True, exist_ok=True)
    f = json.loads(get(f'https://api.polyhaven.com/files/{name}')); info = json.loads(get(f'https://api.polyhaven.com/info/{name}'))
    if kind == 'model':
        g = f['gltf'][res]['gltf']; main_file = dst / f'{name}_{res}.gltf'; get(g['url'], main_file)
        for k, v in g['include'].items():
            p = (dst / k).resolve(); assert p.is_relative_to(dst.resolve()); p.parent.mkdir(parents=True, exist_ok=True); get(v['url'], p)
        print(main_file)
    elif kind == 'texture':
        for m in ('Diffuse', 'nor_gl', 'arm', 'Displacement', 'Rough', 'AO', 'Metal'):
            if m in f and not (m in ('Rough', 'AO', 'Metal') and 'arm' in f):
                e = f[m][res].get('jpg') or f[m][res].get('png'); p = dst / f"{m.lower()}.{e['url'].rsplit('.', 1)[1]}"; get(e['url'], p); print(p)
    else:
        e = f['hdri'][res]['hdr']; p = dst / f'{name}_{res}.hdr'; get(e['url'], p); print(p)
    (dst / 'info.json').write_text(json.dumps(info)); c = ROOT / 'docs/credits'; c.mkdir(parents=True, exist_ok=True)
    (c / f'{name}.txt').write_text(f"{name} | {kind} | {', '.join(info.get('authors', {}))} | https://polyhaven.com/a/{name} | CC0\n")
main()
