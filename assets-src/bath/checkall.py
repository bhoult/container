#!/usr/bin/env python3
# Contract check of every bath, fire and stairs model: files, node names, fire lights, flue, nothing behind the wall plane.
import json, struct, os, re
D = 'public/assets/models/'; src = ''.join(open(f'assets-src/bath/{f}.py').read() for f in ('bath', 'fire', 'stairs')); names = re.findall(r'@model\ndef (\w+)\(', src); bad = 0
for n in names:
    if not all(os.path.exists(D + n + e) for e in ('.glb', '.json', '.prx')): print('MISSING', n); bad += 1; continue
    b = open(D + n + '.glb', 'rb').read(); j = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]]); s = json.load(open(D + n + '.json')); nodes = [x.get('name') for x in j['nodes'] if x.get('name') != n]; mats = [m['name'] for m in j['materials']]; e = []
    if s['anchor'] == 'wall' and s['min'][2] < -.0015: e.append(f"behind the wall {s['min'][2]}")
    if s['anchor'] != 'ceiling' and abs(s['min'][1]) > .002 and s['category'] != 'bathroom': e.append(f"min y {s['min'][1]}")
    if s['category'] == 'fire' and re.match('stove|fireplace', n):
        if 'fire_flames' not in nodes or 'fire_flames' not in mats or 'emit_embers' not in mats or not any(m.startswith('glass_') for m in mats): e.append('fire parts')
        if not any(l.get('fire') for l in s['lights']) or 'flue' not in s: e.append('fire light or flue')
    print(f"{n:22} {' x '.join('%.2f' % v for v in s['size'])}  {s['tris']} tris, proxy {struct.unpack('<I', b'' + open(D + n + '.prx', 'rb').read()[8:12])[0]}", ','.join(nodes), f"treads {len(s['treads'])}" if 'treads' in s else '', '  <<< ' + '; '.join(e) if e else ''); bad += bool(e)
print(len(names), 'models,', bad, 'bad')
