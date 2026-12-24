#!/usr/bin/env python3
"""Check the impostor atlases: seen level (row 0), views from opposite sides are mirror images, so cover and mean colour must agree; a part that the driver dropped during the bake shows up as a difference.   check_imp.py [names]"""
import sys, subprocess, tempfile, numpy as np
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent)); from veglib import OUT
KTX = Path.home() / '.local/opt/ktx-4.4.2/bin/ktx'; names = sys.argv[1:] or [f.name[4:-11] for f in sorted((OUT / 'tex').glob('imp_*_color.ktx2'))]; bad = []
with tempfile.TemporaryDirectory() as t:
    for n in names:
        r = subprocess.run([str(KTX), 'extract', '--transcode', 'rgba8', '--level', '1', str(OUT / f'tex/imp_{n}_color.ktx2'), f'{t}/x.png'], capture_output=True, text=True)
        if r.returncode: print(n, 'cannot read:', r.stderr[:120]); bad.append(n); continue
        a = np.asarray(Image.open(f'{t}/x.png').convert('RGBA'), float) / 255; s = a.shape[0]; w = s // 8; h = s // 3; worst = 0; note = ''
        for e in range(3):
            c = [a[e * h:(e + 1) * h, k * w:(k + 1) * w] for k in range(8)]; al = np.array([(x[..., 3] > .4).mean() for x in c]); lum = np.array([(x[..., :3].mean(-1) * x[..., 3]).sum() / max(1e-6, x[..., 3].sum()) for x in c])
            d = [abs(al[k] - al[k + 4]) / al.mean() for k in range(4)] if e == 0 else [abs(x - al.mean()) / al.mean() * .3 for x in al]; dl = np.abs(lum - lum.mean()).max() / lum.mean() * .35; m = max(max(d), dl)
            if m > worst: worst, note = m, f'row {e} cover {al.round(3).tolist()} lum {lum.round(3).tolist()}'
        flag = bool(worst > .08); print(f'{n:14s} {worst:.3f} {"  <-- " + note if flag else ""}'); bad += [n] * flag
print('suspicious:', ' '.join(bad) or 'none')
