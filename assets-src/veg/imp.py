#!/usr/bin/env python3
"""Impostor atlases: imp.py pine_a ...   renders the views through veg.html?bake=<name> (tools/shot.sh), then writes tex/imp_<name>_{color,nrm}.ktx2 and the `imp` entry of the sidecar"""
import os, sys, json, subprocess, base64, io, numpy as np; os.environ['NOPREP'] = '1'
from PIL import Image
from atlas import dilate, mips, save_ktx, u8, enc, half; from veglib import OUT, ROOT, CACHE
def put(f, t): q = f.with_name(f'.{os.getpid()}-{f.name}'); q.write_text(t); os.replace(q, f)
for name in sys.argv[1:]:
    sz = 1024 if json.loads((OUT / f'{name}.json').read_text())['height'] < 6 else 2048
    r = subprocess.run([str(ROOT / 'tools/shot.sh'), '--page', f'veg.html?bake={name}&size={sz}', '--out', 'shots/veg/_bake.png', '--size', '640x400', '--js', 'return window.__bake()'], capture_output=True, text=True, cwd=ROOT).stdout
    i = r.find('js: '); 
    if i < 0: print(name, 'bake failed', r[-2000:]); sys.exit(1)
    d, _ = json.JSONDecoder().raw_decode(r[i + 4:]); im = lambda k: np.asarray(Image.open(io.BytesIO(base64.b64decode(d[k]))).convert('RGB'), float) / 255
    S = d['size']; c = im('color'); c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); m = im('mask'); a = m[..., 0]; n = im('normal') * 2 - 1; n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), .05); fw, fh = S // d['imp']['az'], d['fh']
    cells = {(e, k): (slice(e * fh, e * fh + fh), slice(k * fw, k * fw + fw)) for e in range(len(d['imp']['el'])) for k in range(d['imp']['az'])}
    # clear a thin frame border so that neighbours never bleed into each other
    for q in cells.values(): t = a[q]; t[:2] = t[-2:] = 0; t[:, :2] = t[:, -2:] = 0
    H = len(d['imp']['el']) * fh; pad = lambda x: x   # rows fill the square but for a few lines; v is scaled in the shader by ROWS, so stretch the content to the full height
    idx = np.clip((np.arange(S) * H / S).astype(int), 0, H - 1); c, a, n, ao = c[idx], a[idx], n[idx], m[..., 1][idx]; fr = S / len(d['imp']['el']); cells = {(e, k): (slice(int(e * fr), int((e + 1) * fr)), slice(k * fw, (k + 1) * fw)) for (e, k) in cells}
    c = dilate(c, a); n = dilate(n, a); ao = dilate(ao[..., None], a); L = mips(c, a, np.concatenate([n * .5 + .5, ao], -1), cells, S, 8, .5); s1 = save_ktx([u8(np.concatenate([enc(np.clip(x[0], 0, 1)), x[1][..., None]], -1)) for x in L], OUT / f'tex/imp_{name}_color.ktx2', True, True, rdo=.8); s2 = save_ktx([u8(x[2]) for x in L[1:]], OUT / f'tex/imp_{name}_nrm.ktx2', False, True, rdo=1.2)
    for f in (OUT / f'{name}.json', CACHE / 'raw' / f'{name}.json'): j = json.loads(f.read_text()); j['imp'] = d['imp']; put(f, json.dumps(j) + '\n')
    print(name, d['imp'], f'{s1:.2f} + {s2:.2f} MB', flush=True)
ix = {f.stem: json.loads(f.read_text()) for f in sorted(OUT.glob('*.json')) if f.stem != 'index' and f.name[0] != '.'}; put(OUT / 'index.json', json.dumps(ix))
