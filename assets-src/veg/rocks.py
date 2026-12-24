#!/usr/bin/env python3
"""Rocks and dead wood from Poly Haven scans (CC0).   rocks.py boulder_a ... | all | list ;  rocks.py --tex [set ...]   -> cache/veg/raw/<name>.glb + .json, tex/rock_<set>_{color,nrm}.ktx2"""
import sys, json, subprocess, numpy as np
from veglib import *
from PIL import Image
M = ROOT / 'assets-src/cache/model'
# set: (model folder, gain rgb, colour size, normal size)
SETS = dict(mossy=('rock_moss_set_01', (1, 1, 1), 2048, 1024), mossy2=('rock_moss_set_02', (1, 1, 1), 2048, 1024), granite=('boulder_01', (1, 1, 1), 1024, 1024), sand3=('namaqualand_boulder_03', (1, 1, 1), 1024, 1024), sand4=('namaqualand_boulder_04', (1, 1, 1), 1024, 1024), sand5=('namaqualand_boulder_05', (1, 1, 1), 1024, 512), sand6=('namaqualand_boulder_06', (1, 1, 1), 1024, 512),
    cliff=('rock_face_01', (1, 1, 1), 2048, 1024), cliffd=('namaqualand_cliff_01', (1, 1, 1), 2048, 1024), log1=('dead_tree_trunk_02', (1, 1, 1), 1024, 1024), log2=('dead_tree_trunk', (1, 1, 1), 1024, 512), stump1=('tree_stump_01', (1, 1, 1), 1024, 1024), stump2=('tree_stump_02', (1, 1, 1), 1024, 512), branch=('dry_branches_medium_01', (1, 1, 1), 512, 512), barkbits=('bark_debris_01', (1, 1, 1), 512, 512),
    stones=('namaqualand_stones_01', (1, 1, 1), 1024, 512), rocksn=('namaqualand_rocks_01', (1, 1, 1), 1024, 512))
F, C, D = ['forest', 'creek', 'lake'], ['creek', 'lake'], ['desert']; B1 = [4500, 1100, 220]; R1 = [900, 260, 70]
S = lambda set, obj, kind, tris, bio, **k: dict(set=set, obj=obj, kind=kind, tris=tris, bio=bio, **k)
SPEC = dict(boulder_a=S('mossy', 'rock_moss_set_01_rock02', 'boulder', B1, F, sink=.12, mat=dict(rgb=[.90, 1.0, 1.25, .15])), boulder_b=S('mossy', 'rock_moss_set_01_rock04', 'boulder', B1, F, sink=.12, mat=dict(rgb=[.90, 1.0, 1.25, .15])), boulder_c=S('mossy', 'rock_moss_set_01_rock05', 'boulder', B1, F, sink=.12, mat=dict(rgb=[.90, 1.0, 1.25, .15]), scale=.55), boulder_d=S('granite', None, 'boulder', B1, F + ['meadow'], sink=.12, scale=.8),
    rock_a=S('mossy2', 'rock_moss_set_02_rock08', 'rock', R1, F + ['meadow'], scale=.36, sink=.15), rock_b=S('mossy2', 'rock_moss_set_02_rock12', 'rock', R1, F + ['meadow'], scale=.30, sink=.15), rock_c=S('mossy2', 'rock_moss_set_02_rock13', 'rock', R1, F + ['meadow'], scale=.28, sink=.12), rock_d=S('mossy2', 'rock_moss_set_02_rock07', 'rock', R1, F + ['meadow'], scale=.14, sink=.15),
    river_stone_a=S('mossy2', 'rock_moss_set_02_rock07', 'rock', R1, C, round=(.21, .15, .10, .86), sink=.2, mat=dict(normal=.45, rough=.7, rgb=[1.15, 1.2, 1.55, .3])), river_stone_b=S('mossy2', 'rock_moss_set_02_rock08', 'rock', R1, C, round=(.15, .12, .085, .82), sink=.2, mat=dict(normal=.45, rough=.7, rgb=[1.15, 1.2, 1.55, .3])), river_stone_c=S('stones', 'namaqualand_stones_01_e', 'rock', R1, C, round=(.12, .085, .06, .84), sink=.2, mat=dict(normal=.4, rough=.65, rgb=[.62, .72, .86, .3])), river_stone_d=S('mossy2', 'rock_moss_set_02_rock10', 'rock', R1, C, round=(.32, .23, .15, .8), sink=.2, mat=dict(normal=.5, rough=.7, rgb=[1.1, 1.2, 1.5, .3])),
    rock_desert_a=S('sand3', None, 'boulder', B1, D, sink=.1), rock_desert_b=S('sand4', None, 'boulder', B1, D, scale=.55, sink=.1), rock_desert_c=S('sand6', None, 'boulder', [2400, 600, 140], D, scale=.6, sink=.15), rock_desert_d=S('sand5', None, 'rock', R1, D, scale=.26, sink=.2), rock_desert_e=S('rocksn', 'namaqualand_rocks_02_c', 'rock', R1, D, scale=1.0, sink=.2),
    cliff_a=S('cliff', None, 'cliff', [12000, 3000, 500], ['forest', 'creek'], scale=1.7, sink=.05), cliff_b=S('cliffd', None, 'cliff', [12000, 3000, 500], ['desert'], scale=1.25, sink=.05),
    deadwood_log_a=S('log1', None, 'dead', [4000, 1000, 160], F, sink=.18, scale=1.0), deadwood_log_b=S('log2', None, 'dead', [2600, 640, 120], F, sink=.15, scale=1.35), stump_a=S('stump1', None, 'dead', [3600, 900, 160], F, sink=.26), stump_b=S('stump2', None, 'dead', [3600, 900, 160], F, sink=.30),
    deadwood_branch=S('branch', 'dry_branches_medium_01_a', 'litter', [900, 260], F, sink=.1), deadwood_branch_b=S('branch', 'dry_branches_medium_01_b', 'litter', [700, 200], F, sink=.1), bark_bits=S('barkbits', 'bark_debris_01_a', 'litter', [300, 80], F, sink=.1))
def img(d, key, size, mode='RGB'):
    fs = sorted(f for f in (d / 'textures').iterdir() if key in f.name and f.suffix in ('.jpg', '.png')); w = '2k' if size > 1024 else '1k'; f = ([x for x in fs if w in x.name] or fs or [None])[0]
    return None if f is None else np.asarray(Image.open(f).convert(mode).resize((size, size), Image.LANCZOS), float)[::-1] / 255
def textures(names):
    from atlas import save_ktx, u8, half, enc
    def chain(a):
        L = [a]
        while L[-1].shape[0] > 1: L.append(half(L[-1]))
        return L
    for n in names:
        folder, g, s, ns = SETS[n]; d = M / folder; c = img(d, '_diff', s); c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) * g; nn = img(d, '_nor_gl', ns); arm = img(d, '_arm', ns); ao = img(d, '_ao', ns); ao = ao[..., 0] if ao is not None else arm[..., 0] if arm is not None else np.ones((ns, ns)); nr = np.dstack([nn[..., 0], nn[..., 1], ao])
        print(n, 'mean', c.mean((0, 1)).round(3), 'color %.2f' % save_ktx([u8(enc(np.clip(x, 0, 1))) for x in chain(c)], OUT / f'tex/rock_{n}_color.ktx2', True, False, 220), 'nrm %.2f' % save_ktx([u8(x) for x in chain(nr)], OUT / f'tex/rock_{n}_nrm.ktx2', False, True, rdo=2.5), flush=True)
def build(names):
    (CACHE / 'scan').mkdir(parents=True, exist_ok=True); jobs = []; ax = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    for n in names: s = SPEC[n]; f = sorted((M / SETS[s['set']][0]).glob('*_1k.gltf')); jobs.append(dict(name=n, gltf=str(f[0]), obj=s['obj'], tris=s['tris'], scale=s.get('scale', 1), rot=s.get('rot', [0, 0, 0]), sink=s.get('sink', .1), round=s.get('round'), out=str(CACHE / f'scan/{n}.npz')))
    jobs.sort(key=lambda j: j['gltf']); (CACHE / 'scan/jobs.json').write_text(json.dumps(jobs)); r = subprocess.run([str(ROOT / 'tools/blender.sh'), str(ROOT / 'assets-src/veg/scan_reduce.py'), '--', str(CACHE / 'scan/jobs.json')], capture_output=True, text=True); print('\n'.join(l for l in (r.stdout + r.stderr).splitlines() if 'SCAN' in l or 'Error' in l or 'line ' in l))
    for n in names:
        s = SPEC[n]; z = np.load(CACHE / f'scan/{n}.npz'); lods = []; mt = f'veg_rock_{s["set"]}'
        for k in range(len(s['tris'])):
            t, l = z[f't{k}'], z[f'l{k}']; uv = z[f'u{k}'][l.ravel()]; key = np.concatenate([t.ravel()[:, None], np.round(uv * 8192)], 1).astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = t.ravel()[first]
            m = Mesh(); m.add(mt, ax(z[f'p{k}'])[vi], ax(z[f'n{k}'])[vi], uv[first], inv.reshape(-1, 3)); m.bake(); c = m.m[mt]['c']; c[:, 0] = z[f'ao{k}'][vi]; c[:, 1] = 0; c[:, 3] = z[f'sky{k}'][vi]; lods.append(m)
        p = np.concatenate([q['p'] for q in lods[0].m.values()]); info = dict(name=n, kind=s['kind'], height=round(float(p[:, 1].max()), 3), radius=round(float(np.hypot(p[:, 0], p[:, 2]).max()), 3), tris=[m.tris() for m in lods], biomes=s['bio'], **({'mat': {mt: s['mat']}} if 'mat' in s else {})); write_glb(RAW / f'{n}.glb', [(f'LOD{i}', m) for i, m in enumerate(lods)]); (RAW / f'{n}.json').write_text(json.dumps(info)); print(n, info['height'], info['radius'], info['tris'])
if __name__ == '__main__':
    a = sys.argv[1:]
    if a == ['list']: print(' '.join(SPEC))
    elif a[:1] == ['--tex']: textures(a[1:] or list(SETS))
    else: build(list(SPEC) if a == ['all'] else a)
