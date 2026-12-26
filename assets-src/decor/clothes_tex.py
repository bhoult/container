"""python3 assets-src/decor/clothes_tex.py : cloth for closets.py. One sheet of 8 x 2 fabrics; a cell runs from the middle of the front (left edge) to the side seam (right edge) and from the shoulder (top) to the hem.
Drawn with their weave, prints and soft shade of hanging folds. Everything is made here, nothing is copied."""
import numpy as np, pathlib
from PIL import Image, ImageDraw, ImageFilter
T = pathlib.Path(__file__).resolve().parents[2] / 'assets-src/cache/decor/tex'; W, H = 256, 1024; R = np.random.default_rng(11)
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], float); yy, xx = np.mgrid[0:H, 0:W].astype(float)
def soft(sx, sy, amp): n = R.normal(size=(max(4, H // sy) + 2, max(4, W // sx) + 2)); im = Image.fromarray(n.astype('f')).resize((W, H), Image.BICUBIC); a = np.array(im); return a / (np.abs(a).max() + 1e-9) * amp
def base(c, weave=5): return np.ones((H, W, 3)) * hx(c) + R.normal(size=(H, W, 1)) * weave
def fold(a, amp=.10): f = soft(26, 420, 1) * np.clip(yy / H * 1.6, .25, 1) + soft(60, 300, .6); return a * (1 + amp * f)[..., None]
def draw(a, f): im = Image.fromarray(np.clip(a, 0, 255).astype('u1')).resize((W * 2, H * 2)); f(ImageDraw.Draw(im)); return np.array(im.resize((W, H), Image.LANCZOS)).astype(float)
def lines(a, period, w, c, o=0, axis=0, k=1.): m = np.clip(w / 2 + .5 - np.abs(((xx if axis == 0 else yy) + o) % period - period / 2), 0, 1) * k; return a * (1 - m[..., None]) + hx(c) * m[..., None]
def placket(a, c='d8d4ca'):   # half a button band on the middle of the front
    a = a.copy(); a[:, :9] *= 1.02; a[:, 9:11] *= .86
    def f(d):
        for y in range(70, H, 104): d.ellipse((2, 2 * y - 6, 12, 2 * y + 6), fill=tuple(int(v) for v in hx(c)), outline=(120, 116, 108))
    return draw(a, f)
def flowers(a, n, cols, r, leaf):
    def f(d):
        for _ in range(n):
            x, y, s = R.uniform(0, W * 2), R.uniform(0, H * 2), R.uniform(.7, 1.25) * r; c = cols[R.integers(len(cols))]; t = R.uniform(0, 6.28)
            for k in range(2): q = t + 2.2 + k * 1.3; d.ellipse((x + np.cos(q) * s * 1.5 - s * .5, y + np.sin(q) * s * 1.5 - s * .3, x + np.cos(q) * s * 1.5 + s * .5, y + np.sin(q) * s * 1.5 + s * .3), fill=leaf)
            for k in range(5): q = t + k * 1.2566; d.ellipse((x + np.cos(q) * s * .62 - s * .5, y + np.sin(q) * s * .62 - s * .5, x + np.cos(q) * s * .62 + s * .5, y + np.sin(q) * s * .62 + s * .5), fill=c)
            d.ellipse((x - s * .28, y - s * .28, x + s * .28, y + s * .28), fill=(222, 178, 84))
    return draw(a, f)
def herring(a, c): z = np.abs((xx % 16) - 8); m = (((yy + z * 1.0) % 5) < 2.4)[..., None]; return np.where(m, a, a * .5 + hx(c) * .5)
def ribs(a, p=7, k=.16): return a * (1 - k * (np.cos(xx / p * 6.283) > .35))[..., None]
def cable(a):
    a = ribs(a, 9, .10); s = np.zeros((H, W))
    for cx in (40, 128, 216): d = np.abs(xx - cx - 9 * np.sin(yy / 15.)); e = np.abs(xx - cx + 9 * np.sin(yy / 15.)); s += np.clip(1 - np.minimum(d, e) / 6, 0, 1)
    return a * (1 + .14 * s - .08 * (np.abs(xx % 88 - 40) > 22))[..., None]
def dots(a, c, p=26, r=5): m = ((xx % p - p / 2) ** 2 + ((yy + p / 2 * ((xx // p) % 2)) % p - p / 2) ** 2 < r * r)[..., None]; return np.where(m, hx(c), a)
C = [placket(fold(base('efece4', 3))), placket(fold(lines(base('e9ecec', 3), 11, 4, '7f9db5'))), placket(fold(lines(lines(base('eceae2', 3), 22, 11, '4a607c', k=.62), 22, 11, '4a607c', axis=1, k=.62))), placket(fold(lines(base('5b6f84', 9), 3, 1, '8597a8', k=.35)), 'b08a5a'),
  fold(herring(base('4a4b4d', 6), '77787a'), .07), fold(base('b48a5c', 7) * (1 + soft(6, 6, .05))[..., None], .08), placket(fold(lines(base('686a4e', 6), 4, 1.4, '565840', k=.5)), '4a3a28'), fold(lines(base('2b3546', 4), 20, 1.6, '8490a0', k=.6), .10),
  fold(flowers(base('eadfcb', 3), 340, [(196, 98, 78), (214, 146, 128), (178, 72, 60), (226, 190, 160)], 15, (112, 128, 92))), fold(flowers(base('26344a', 3), 620, [(226, 214, 196), (206, 134, 112), (148, 172, 186)], 8, (74, 104, 98))), fold(base('a2583c', 4), .16), fold(base('355245', 4) * (1 + soft(10, 90, .10))[..., None], .18),
  fold(cable(base('e6dcc8', 5)), .05), fold(ribs(base('8f9190', 14), 6), .06), fold(lines(base('ece7da', 4), 30, 11, '2c3a4e', axis=1), .08), fold(dots(base('252628', 3), 'e9e2d2'), .13)]
for i, a in enumerate(C):   # seam at the side, a stitched hem, the shade under collar and arm
    a = a * (1 - .16 * np.exp(-((W - 1 - xx) / 7) ** 2))[..., None]; a[H - 30:H - 28] *= .84; a[H - 4:] *= .8; C[i] = np.clip(a * (1 - .20 * np.exp(-(yy / 40) ** 2) * (xx < 90))[..., None], 0, 255)
sheet = np.concatenate([np.concatenate(C[:8], 1), np.concatenate(C[8:], 1)], 0).astype('u1'); Image.fromarray(sheet).resize((1024, 1024), Image.LANCZOS).save(T / 'clothes.png'); print('clothes.png', sheet.shape)
