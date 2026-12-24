#!/usr/bin/env python3
"""Compose baked cells into an atlas and write KTX2 textures with hand-made mip levels that keep alpha coverage.
  atlas.py pine [--preview]   cache/veg/pine/*.npz -> public/assets/veg/tex/pine_{color,nrm}.ktx2 and cache/veg/pine.json (cell rectangles for the generators)
color = sRGB albedo + alpha;  nrm = tangent normal x, y, ambient occlusion, 1"""
import sys, json, subprocess, tempfile, os, numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); from veglib import CACHE, OUT
from PIL import Image
TOKTX = str(Path.home() / '.local/opt/ktx-4.4.2/bin/toktx'); CUT = 0.42
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
def half(a): h, w = a.shape[:2]; return a.reshape(h // 2, 2, w // 2, 2, -1).mean((1, 3))
def dilate(rgb, a, thr=.02):
    """fill the empty area with the nearest colours (pull-push), so that filtering never picks up a background"""
    lv = [(rgb * a[..., None], a[..., None])]
    while min(lv[-1][1].shape[:2]) > 1: c, w = lv[-1]; lv.append((half(c), half(w)))
    c, w = lv[-1]; out = c / np.maximum(w, 1e-6)
    for c, w in reversed(lv[:-1]): up = out.repeat(2, 0).repeat(2, 1); k = np.clip(w / .5, 0, 1); out = np.where(w > 1e-5, c / np.maximum(w, 1e-6), 0) * k + up * (1 - k)
    k = np.clip((a[..., None] - thr) / .3, 0, 1); return rgb * k + out * (1 - k)
def sharpen(a, k):
    """unsharp mask with a 3x3 blur: keeps needle tips and gaps alive in the small levels"""
    p = np.pad(a, 1, mode='edge'); b = sum(p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9; return np.clip(a + k * (a - b), 0, 1)
def mips(color, a, nrm, cells, size, minsize=4, sharp=1.4):
    """levels of (rgb linear, alpha, nrm). Alpha of each cell is scaled so that the share above CUT stays what it was at level 0"""
    L = [(color, a, nrm)]; cov = {k: (a[r] > CUT).mean() for k, r in cells.items()}; s = size
    ca = color * a[..., None]; w = a[..., None] + 1e-3; cw = color * w
    raw = a; n = nrm
    while s > minsize:
        s //= 2; cw, w = half(cw), half(w); raw = half(raw)[..., 0]; n = half(n * 1.0); al = sharpen(raw, sharp) if s >= 32 else raw.copy(); base = al.copy(); f = size // s
        for k, r in cells.items():
            rr = tuple(slice(x.start // f, max(x.stop // f, x.start // f + 1)) for x in r); q = base[rr]
            if cov[k] <= 0 or q.size < 4: continue
            lo, hi = .2, 12.
            for _ in range(18):
                m = (lo + hi) / 2
                if (q * m > CUT).mean() < cov[k]: lo = m
                else: hi = m
            al[rr] = np.clip(q * hi, 0, 1)
        L.append((cw / w, al, n))
    return L
def save_ktx(levels, out, srgb, uastc, q=200, rdo=1.0):
    """levels: list of uint8 arrays (h,w,c), row 0 is v = 0, the foot of the spray"""
    out = Path(out); out.parent.mkdir(parents=True, exist_ok=True); t = tempfile.mkdtemp(prefix='veg-'); fs = []
    for i, l in enumerate(levels): f = f'{t}/{i}.png'; Image.fromarray(l).save(f); fs.append(f)
    a = [TOKTX, '--t2', '--mipmap', '--levels', str(len(levels)), '--threads', '4', '--assign_oetf', 'srgb' if srgb else 'linear', '--assign_primaries', 'bt709' if srgb else 'none']
    a += ['--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', str(rdo), '--zcmp', '15'] if uastc else ['--encode', 'etc1s', '--clevel', '2', '--qlevel', str(q)]
    tmp = out.with_name(f'.{os.getpid()}-{out.name}'); subprocess.run(a + [str(tmp)] + fs, check=True); os.replace(tmp, out)   # others read this folder while we write
    for f in fs: os.remove(f)
    os.rmdir(t); return out.stat().st_size / 1e6
u8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)
def compose(name, cells, size):
    rgb = np.zeros((size, size, 3)); a = np.zeros((size, size)); n = np.zeros((size, size, 3)); n[..., 2] = 1; ao = np.ones((size, size)); rects = {}
    for cn, (px, py, w, h, *_) in cells.items():
        z = np.load(CACHE / name / f'{cn}.npz'); r = (slice(py, py + h), slice(px, px + w)); al = np.clip(z['a'], 0, 1); e = max(2, min(h, w) // 64); al[:e] *= 0 if cn.startswith('front') else 1; al[-e * 2:] = 0; al[:, :e] = 0; al[:, -e:] = 0
        rgb[r] = dilate(z['rgb'], al) if al.max() > 0 else 0; k = al[..., None]; n[r] = dilate(z['n'], al); ao[r] = dilate(z['ao'][..., None], al)[..., 0]; a[r] = al; rects[cn] = r
    return rgb, a, n, ao, rects
def main():
    import sprays
    name = sys.argv[1]; A = sprays.ATLASES[name](); size = A['size']; rgb, a, n, ao, rects = compose(name, A['cells'], size); rgb = rgb * A.get('gain', 1.0)
    n = n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-4); nr = np.concatenate([n[..., :2] * .5 + .5, ao[..., None]], -1)
    meta = {k: dict(uv=[v[0] / size, (v[1] + min(4, v[3] / 128)) / size, (v[0] + v[2]) / size, (v[1] + v[3] - min(6, v[3] / 64)) / size], m=list(v[4]), cover=float((a[rects[k]] > CUT).mean()), avg=[float(x) for x in (rgb[rects[k]] * a[rects[k]][..., None]).sum((0, 1)) / a[rects[k]].sum()]) for k, v in A['cells'].items()}
    (CACHE / f'{name}.json').write_text(json.dumps(dict(cells=meta))); print({k: (round(m['cover'], 2), [round(x, 3) for x in m['avg']]) for k, m in meta.items()})
    bg = np.array([.35, .45, .6]); pv = enc(np.clip(rgb * ao[..., None] * 2.2, 0, 1)) * a[..., None] + bg * (1 - a[..., None]); Image.fromarray(u8(pv)[::-1]).resize((1024, 1024), Image.LANCZOS).save(f'shots/veg/atlas_{name}.png')
    if '--preview' in sys.argv: return
    L = mips(rgb, a, nr, rects, size); c = [u8(np.concatenate([enc(np.clip(x[0], 0, 1)), x[1][..., None]], -1)) for x in L]; nn = [u8(np.concatenate([x[2], np.ones_like(x[2][..., :1])], -1))[..., :3] for x in L[A.get('nskip', 1):]]
    print(name, 'color %.2f MB' % save_ktx(c, OUT / f'tex/{name}_color.ktx2', True, True, rdo=.6), 'nrm %.2f MB' % save_ktx(nn, OUT / f'tex/{name}_nrm.ktx2', False, True, rdo=1.5))
if __name__ == '__main__': main()
