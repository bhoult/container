"""Draws the spruce sprays for xmas.py: three twigs with their needles, one above the other, stem along x, into cache/gen/spruce.png.   python3 assets-src/exterior/xmas_tex.py"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../cache/gen/spruce.png'); W, H, K = 1024, 340, 2; q = random.Random(5)
def needles(d, path, L, lift, n):
    """Along a twig: needles to both sides, pointing forward, the ones towards the viewer short and lighter."""
    for layer in range(3):
        for i in range(n):
            t = (i + q.random()) / n; j = min(len(path) - 2, int(t * (len(path) - 1))); f = t * (len(path) - 1) - j; (x0, y0), (x1, y1) = path[j], path[j + 1]; x, y = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f; a = math.atan2(y1 - y0, x1 - x0)
            side = q.choice((-1, 1)); spread = [q.uniform(55, 75), q.uniform(38, 60), q.uniform(5, 32)][layer]; l = L * [1, .95, .7][layer] * q.uniform(.75, 1.1) * (1 - .35 * max(0, t - .8) / .2) * min(1, .5 + 3 * t); b = a + side * math.radians(spread)
            v = [.62, .82, 1.0][layer] * q.uniform(.8, 1.15); base = (46, 74, 40) if q.random() < .75 else (58, 82, 38); tip = tuple(int(min(255, c * v * 1.25 + 8)) for c in base); root = tuple(int(c * v * .8) for c in base); ex, ey = x + math.cos(b) * l, y + math.sin(b) * l; mx, my = x + math.cos(b) * l * .55 + math.cos(a) * l * .03, y + math.sin(b) * l * .55 + math.sin(a) * l * .03; w = 6.2 * K / 2 * lift
            d.line([(x, y), (mx, my)], fill=(*root, 255), width=max(1, round(w))); d.line([(mx, my), (ex, ey)], fill=(*tip, 255), width=max(1, round(w * .72)))
    for (a, b) in zip(path, path[1:]): d.line([a, b], fill=(84, 62, 40, 255), width=round(5 * K / 2))
def curve(x, y, a, l, bend, n=14):
    p = [(x, y)]
    for i in range(n): a += bend / n; x += math.cos(a) * l / n; y += math.sin(a) * l / n; p.append((x, y))
    return p
im = Image.new('RGBA', (W * K, H * 3 * K + 4 * K), (52, 78, 42, 0))
for row in range(3):
    t = Image.new('RGBA', (W * K, H * K), (52, 78, 42, 0)); d = ImageDraw.Draw(t); L = H * K * .20; m = curve(6 * K, H * K / 2, q.uniform(-.03, .03), W * K * .90, q.uniform(-.06, .06), 24); twigs = []
    for i in range([5, 7, 3][row]):
        k = 3 + i * (15 // [5, 7, 3][row]) + q.randint(0, 1); s = 1 if i % 2 else -1; x, y = m[k]; twigs.append(curve(x, y, s * math.radians(q.uniform(34, 46)), H * K * q.uniform(.40, .50) * (1 - .45 * k / 24), -s * .35))
    for c in twigs: needles(d, c, L * .72, .9, 150)
    needles(d, m, L, 1, 560); im.paste(t, (0, row * H * K))
im = im.resize((W, H * 3 + 4), Image.LANCZOS).crop((0, 0, W, H * 3)).resize((W, 1024), Image.LANCZOS); a = np.asarray(im).astype(float); rgb, al = a[..., :3], a[..., 3:] / 255
# colour under the transparent parts, so that small mip levels do not get a rim
b = Image.fromarray((np.concatenate([rgb * al, al * 255], 2)).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(9)); b = np.asarray(b).astype(float); fill = b[..., :3] / np.maximum(b[..., 3:] / 255, .02); rgb = np.where(al > .3, rgb, np.where(b[..., 3:] > 6, fill, [52, 78, 42]))
Image.fromarray(np.concatenate([rgb.clip(0, 255), al * 255], 2).astype('uint8')).save(OUT); Image.alpha_composite(Image.new('RGBA', (W, 1024), (190, 195, 200, 255)), Image.open(OUT)).convert('RGB').resize((768, 768)).save('/tmp/claude-1000/s/079413911843/scratchpad/spruce.jpg'); print('ok')
