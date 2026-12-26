#!/usr/bin/env python3
"""Raw fields from terra -> web files, plus a picture to look at.
  pack.py <name> [--look]    cache/world/<name>_{h,f,o,a,s}.f32 -> public/assets/world/<name>.rlf (heights, 1025 points, 12 m) and <name>_shade.ktx2 (2048: normal x, normal z, open sky; alpha = loose scree or stream)"""
import sys, gzip, struct, subprocess, numpy as np
from pathlib import Path
from PIL import Image
R = Path(__file__).resolve().parents[2]; C = R / 'assets-src/cache/world'; O = R / 'public/assets/world'; name = sys.argv[1]
rd = lambda s: np.fromfile(C / f'{name}_{s}.f32', '<f4'); h = rd('h'); n = int(len(h) ** .5); h = h.reshape(n, n); f = rd('f'); m = int(len(f) ** .5); f = f.reshape(m, m); o = rd('o').reshape(m, m); a = rd('a').reshape(m, m); s = rd('s').reshape(m, m)
cell, fine = 12.0, 6.0
gz, gx = np.gradient(f, fine); k = 1 / np.sqrt(gx ** 2 + gz ** 2 + 1); nx, nz = -gx * k, -gz * k
light = np.clip((nx * -.55 + k * .55 + nz * -.6) / 1.0, 0, 1) * o; hs = np.clip((f - f.min()) / (np.ptp(f)), 0, 1); im = np.dstack([light * (0.55 + .45 * hs)] * 3); im = (np.clip(im * 1.25, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
(R / 'shots').mkdir(exist_ok=True); Image.fromarray(im).resize((1024, 1024), Image.LANCZOS).save(R / f'shots/relief_{name}.png'); print(name, 'range', h.min(), h.max(), 'centre', h[n // 2, n // 2])
if '--look' in sys.argv: sys.exit()
O.mkdir(parents=True, exist_ok=True); lo, step = float(h.min()), float(np.ptp(h) / 65535); q = np.round((h - lo) / step).astype(np.int64); d = np.diff(q, axis=1, prepend=0) & 65535
raw = struct.pack('<4sIfffI', b'RLF1', n, cell, lo, step, 0) + (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes(); z = gzip.compress(raw, 9, mtime=0); (O / f'{name}.rlf').write_bytes(z)
u8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8); fl = np.clip((a - 3.5) / 7, 0, 1) if name != 'desert' else np.clip(s / 6, 0, 1); t = np.dstack([u8(nx * .5 + .5), u8(nz * .5 + .5), u8(o), u8(fl)])[:2048, :2048]
# 1024 where woods and grass hide the finest shapes
p = C / f'{name}_shade.png'; im = Image.fromarray(t, 'RGBA'); im = Image.merge('RGBA', [c.resize((1024, 1024), Image.BOX) for c in im.split()]) if name in ('forest', 'meadow', 'ozark', 'buffalo', 'aspen', 'redrock') else im; im.save(p); subprocess.run([str(Path.home() / '.local/opt/ktx-4.4.2/bin/toktx'), '--t2', '--genmipmap', '--assign_oetf', 'linear', '--assign_primaries', 'none', '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '1.5', '--zcmp', '15', '--threads', '4', str(O / f'{name}_shade.ktx2'), str(p)], check=True); p.unlink()
print(name, 'heights %.2f MB, shading %.2f MB' % (len(z) / 1e6, (O / f'{name}_shade.ktx2').stat().st_size / 1e6))
if name == 'buffalo': # and turned east to west, for homes that look the other way
    import os; z = h[:, ::-1]; q = np.round((z - lo) / step).astype(np.int64); d = np.diff(q, axis=1, prepend=0) & 65535; raw = struct.pack('<4sIfffI', b'RLF1', n, cell, lo, step, 0) + (d & 255).astype(np.uint8).tobytes() + (d >> 8).astype(np.uint8).tobytes(); (O / f'{name}_m.rlf').write_bytes(gzip.compress(raw, 9, mtime=0))
    t = np.dstack([u8(-nx * .5 + .5), u8(nz * .5 + .5), u8(o), u8(fl)])[:2048, ::-1][:, :2048]; im = Image.fromarray(np.ascontiguousarray(t), 'RGBA'); im = Image.merge('RGBA', [c.resize((1024, 1024), Image.BOX) for c in im.split()]); im.save(p); subprocess.run([str(Path.home() / '.local/opt/ktx-4.4.2/bin/toktx'), '--t2', '--genmipmap', '--assign_oetf', 'linear', '--assign_primaries', 'none', '--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '1.5', '--zcmp', '15', '--threads', '4', str(O / f'{name}_m_shade.ktx2'), str(p)], check=True); p.unlink()
