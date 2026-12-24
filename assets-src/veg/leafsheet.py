#!/usr/bin/env python3
"""Join the scanned leaf, blade and flower sheets (ambientCG, CC0) into one RGBA picture for the card baker: cache/veg/leafsheet.png (4 x 3 tiles of 1024).
Also evens out the light: each tile's mean colour is stored in leafsheet.json so that sprays can ask for a target albedo."""
import json, sys, numpy as np
from pathlib import Path
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent)); from veglib import CACHE, ROOT
TILES = ['LeafSet016', 'LeafSet024', 'LeafSet012', 'LeafSet022', 'Foliage001', 'Foliage002', 'LeafSet030', 'FlowerSet001', 'Foliage001:grey']
im = Image.new('RGBA', (4096, 3072)); mean = {}
for i, n in enumerate(TILES):
    g = n.split(':')[0]; f = ROOT / f'assets-src/cache/acg/{g}/{g}_1K-PNG_'; c = Image.open(f'{f}Color.png').convert('RGB').resize((1024, 1024)); o = Image.open(f'{f}Opacity.png').convert('L').resize((1024, 1024)); c = c.convert('L').convert('RGB') if ':' in n else c; a = np.asarray(o) / 255.; l = (np.asarray(c) / 255.) ** 2.2; mean[n] = ((l * a[..., None]).sum((0, 1)) / a.sum()).round(4).tolist(); c.putalpha(o); im.paste(c, ((i % 4) * 1024, (i // 4) * 1024))
im.save(CACHE / 'leafsheet.png'); (CACHE / 'leafsheet.json').write_text(json.dumps(mean)); print(mean)
