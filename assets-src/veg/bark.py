#!/usr/bin/env python3
"""Bark and other tileable sets for plants: bark.py <name> <diff.jpg> <nor_gl.jpg> <arm.jpg|-> [gain r g b] [size]  -> tex/bark_<name>_{color,nrm}.ktx2 (nrm: x, y, ao)"""
import sys, numpy as np
from PIL import Image
from atlas import save_ktx, u8, half, enc; from veglib import OUT
name, d, n, arm = sys.argv[1:5]; g = [float(x) for x in sys.argv[5:8]] or [1, 1, 1]; S = int(sys.argv[8]) if len(sys.argv) > 8 else 1024
TWICE = 'x2' in sys.argv   # the scan is twice as high as wide: lay it twice side by side
def rd(f, m='RGB'): return (lambda a: np.concatenate([a, a], 1) if TWICE else a)(np.asarray(Image.open(f).convert(m).resize((S // 2 if TWICE else S, S), Image.LANCZOS), float)[::-1] / 255)
c = rd(d); c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4) * g; nn = rd(n); ao = rd(arm)[..., 0] if arm != '-' else np.ones((S, S)); nr = np.dstack([nn[..., 0], nn[..., 1], ao])
def chain(a): 
    L = [a]
    while L[-1].shape[0] > 1: L.append(half(L[-1]))
    return L
print(name, 'mean', c.mean((0, 1)).round(3), 'color %.2f' % save_ktx([u8(enc(np.clip(x, 0, 1))) for x in chain(c)], OUT / f'tex/bark_{name}_color.ktx2', True, False, 200), 'nrm %.2f' % save_ktx([u8(x) for x in chain(nr)[S > 1024:]], OUT / f'tex/bark_{name}_nrm.ktx2', False, True, rdo=2))
