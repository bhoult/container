#!/usr/bin/env python3
"""The green grasses under other names for the Arkansas places: they turn to straw completely under the thin snow there (uSnow stays at about 0.18, see src/world/biomes/ozark.ts, where the others would stay green). Not for places with deep snow: `winter[1]` is far over 1 on purpose."""
import json, os, shutil; from veglib import OUT
for k in 'abc':
    s, n = f'grass_green_{k}', f'grass_ozark_{k}'; shutil.copyfile(OUT / f'{s}.glb', OUT / f'{n}.glb'); j = json.loads((OUT / f'{s}.json').read_text()); j.update(name=n, winter=[0.4, 13], biomes=['ozark', 'buffalo']); (OUT / f'{n}.json').write_text(json.dumps(j) + '\n'); print(n, j.get('materials'))
# the berry shrubs with the bark that the hardwoods there bring anyway: one picture less to load
for k in 'ab':
    s, n = f'shrub_berry_{k}', f'shrub_ozark_{k}'; b = (OUT / f'{s}.glb').read_bytes(); assert b.count(b'veg_bark_fir') == 1; (OUT / f'{n}.glb').write_bytes(b.replace(b'veg_bark_fir', b'veg_bark_oak')); j = json.loads((OUT / f'{s}.json').read_text().replace('veg_bark_fir', 'veg_bark_oak')); j.update(name=n, biomes=['ozark', 'buffalo']); (OUT / f'{n}.json').write_text(json.dumps(j) + '\n'); print(n, j.get('materials'))
q = OUT / f'.{os.getpid()}-index.json'; q.write_text(json.dumps({f.stem: json.loads(f.read_text()) for f in sorted(OUT.glob('*.json')) if f.stem != 'index' and f.name[0] != '.'})); os.replace(q, OUT / 'index.json')
