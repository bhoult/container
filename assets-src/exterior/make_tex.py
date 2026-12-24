#!/usr/bin/env python3
"""Small textures the exterior kit owns (system python with PIL): container markings, plates, gauges. Writes assets-src/cache/gen/*.png."""
import os, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'cache', 'gen'); os.makedirs(D, exist_ok=True)
F = '/usr/share/fonts/truetype/liberation/'; font = lambda n, s: ImageFont.truetype(F + n + '.ttf', s); NB, SB, SR = 'LiberationSansNarrow-Bold', 'LiberationSans-Bold', 'LiberationSans-Regular'
def text(d, xy, s, cap, name=NB, fill=255, anchor='ls'):
    f = font(name, round(cap / .72)); d.text(xy, s, font=f, fill=fill, anchor=anchor); return d.textlength(s, font=f)
def wear(a, seed, amount=.5):
    """Vinyl lettering after some years: specks and scratches missing."""
    r = random.Random(seed); m = Image.new('L', a.size, 255); d = ImageDraw.Draw(m); w, h = a.size
    for _ in range(int(260 * amount)): x, y, s = r.random() * w, r.random() * h, r.random() ** 4 * 5 + .6; d.ellipse([x, y, x + s, y + s * r.uniform(.5, 1.5)], fill=0)
    for _ in range(int(14 * amount)): x, y, l = r.random() * w, r.random() * h, r.random() * 60; d.line([x, y, x + l, y + l * r.uniform(-.2, .2)], fill=90, width=1)
    return Image.composite(a, Image.new('L', a.size, 0), m.filter(ImageFilter.GaussianBlur(.5)))
# stencil.png, 1024 px for 1 m of width: row 0 number, row 1 size code, row 2 weights; lower right the stacked number for a side wall
A = Image.new('L', (1024, 1024), 0); d = ImageDraw.Draw(A)
w = text(d, (12, 130), 'CNTU 412088', 104); x = 12 + w + 34; text(d, (x, 130), '3', 104); d.rectangle([x - 14, 14, x + 62, 142], outline=255, width=7)
text(d, (12, 290), '45G1', 104)
for i, (a, b, c) in enumerate([('MAX. GROSS', '30,480 KG', '67,200 LB'), ('TARE', '3,860 KG', '8,510 LB'), ('NET', '26,620 KG', '58,690 LB'), ('CU. CAP.', '76.4 CU.M', '2,700 CU.FT')]):
    y = 366 + i * 46; text(d, (12, y), a, 30); text(d, (420, y), b, 30, anchor='rs'); text(d, (600, y), c, 30, anchor='rs')
for i, c in enumerate('CNTU'): text(d, (960, 80 + i * 84), c, 66, SB, anchor='ms')
for i, c in enumerate('412088'): text(d, (960, 440 + i * 84), c, 66, SB, anchor='ms')
text(d, (960, 962), '3', 66, SB, anchor='ms'); d.rectangle([926, 884, 994, 974], outline=255, width=6)
A = wear(A, 4); I = Image.new('RGBA', A.size, (255, 255, 255, 0)); I.putalpha(A); I.save(os.path.join(D, 'stencil.png'))
# signs.png 512x512: left the data plate (0..0.5 wide, 0..0.42 high), below the high-cube warning
S = Image.new('RGB', (512, 512), (170, 172, 174)); d = ImageDraw.Draw(S); r = random.Random(1)
for _ in range(500): y = r.randrange(300); g = r.randrange(160, 184); d.line([r.randrange(512) - 200, y, r.randrange(512) + 100, y], fill=(g, g, g + 2))
d.rounded_rectangle([5, 5, 506, 294], 10, outline=(30, 32, 34), width=3); d.rectangle([14, 14, 498, 58], fill=(24, 34, 58)); d.text((256, 37), 'SAFETY APPROVAL', font=font(SB, 32), fill=(214, 216, 218), anchor='mm')
for i, (a, b) in enumerate([('APPROVAL REF.', 'XX / 0000 / 2019'), ('DATE MANUFACTURED', '04 / 2019'), ('IDENTIFICATION No.', 'CNTU 412088 3'), ('MAX. GROSS MASS', '30,480 kg   67,200 lb'), ('ALLOWABLE STACKING 1.8 g', '192,000 kg'), ('TRANSVERSE RACKING FORCE', '150,000 N')]):
    y = 82 + i * 34; d.text((20, y), a, font=font(SB, 15), fill=(28, 30, 32), anchor='lm'); d.text((284, y), b, font=font(SB, 18), fill=(28, 30, 32), anchor='lm'); d.line([14, y + 17, 498, y + 17], fill=(60, 62, 64), width=1)
for x, y in ((14, 150), (498, 150)): d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(215, 216, 218), outline=(80, 80, 80))
d.rectangle([0, 300, 511, 511], fill=(226, 178, 28)); d.rectangle([8, 308, 503, 503], outline=(20, 20, 20), width=6)
d.text((256, 340), 'CAUTION', font=font(SB, 42), fill=(20, 20, 20), anchor='mm'); d.text((256, 412), "9'6\" HIGH", font=font(SB, 84), fill=(20, 20, 20), anchor='mm'); d.text((256, 476), '2.9 m', font=font(SB, 40), fill=(20, 20, 20), anchor='mm'); S.save(os.path.join(D, 'signs.png'))
# hazard.png: yellow and black stripes for the top corners
H = Image.new('RGB', (128, 128), (226, 178, 28)); d = ImageDraw.Draw(H)
for k in range(-2, 4): d.polygon([(k * 64, 128), (k * 64 + 32, 128), (k * 64 + 160, 0), (k * 64 + 128, 0)], fill=(22, 22, 22))
H.save(os.path.join(D, 'hazard.png'))
print('ok')
# grass.png 64x128: four blade colours side by side, root at the bottom; leaf.png the same for leaves with a midrib
def strips(name, cols, rib):
    im = Image.new('RGB', (128, 128)); p = im.load(); r = random.Random(name)
    for k, (root, mid, tip) in enumerate(cols):
        for x in range(32):
            st = r.uniform(.86, 1.1); e = abs(x - 15.5) / 16
            for y in range(128):
                t = 1 - y / 127; a, b, f = (root, mid, t / .45) if t < .45 else (mid, tip, (t - .45) / .55); n = st * r.uniform(.95, 1.05) * (1 + (.18 * max(0, 1 - e * 9) if rib else .10 * (1 - e)) - (.08 * (((y + x * (1 if x > 15 else -1)) // 7) % 2) if rib else 0))
                p[k * 32 + x, y] = tuple(max(0, min(255, round((a[i] + (b[i] - a[i]) * f) * n))) for i in range(3))
    im.save(os.path.join(D, name + '.png'))
strips('grass', [((66, 78, 26), (118, 146, 50), (178, 182, 92)), ((52, 72, 28), (92, 128, 50), (142, 164, 78)), ((84, 82, 38), (160, 154, 74), (214, 194, 120)), ((66, 84, 56), (118, 146, 108), (170, 186, 146))], False)
strips('leaf', [((48, 74, 24), (76, 112, 36), (104, 142, 50)), ((58, 84, 26), (96, 134, 46), (132, 166, 64)), ((70, 92, 56), (118, 142, 92), (154, 172, 122)), ((96, 56, 118), (138, 88, 176), (166, 122, 206))], True)
# pv.png: 6 x 18 half-cut cells, black back sheet
V = Image.new('RGB', (1024, 1024), (13, 15, 19)); d = ImageDraw.Draw(V); r = random.Random(3); cw, ch = 1000 / 6, 1000 / 18
for i in range(6):
    for j in range(18):
        x, y = 12 + i * cw + 1.5, 10 + j * ch + 1 + (6 if j > 8 else -2); w, h = cw - 3, ch - 2.4; g = r.randrange(-2, 3); c = 7; up = j % 2 == 0
        d.polygon([(x + (c if up else 0), y), (x + w - (c if up else 0), y), (x + w, y + (c * .5 if up else 0)), (x + w, y + h - (0 if up else c * .5)), (x + w - (0 if up else c), y + h), (x + (0 if up else c), y + h), (x, y + h - (0 if up else c * .5)), (x, y + (c * .5 if up else 0))], fill=(20 + g, 25 + g, 40 + g * 2))
        for b in range(10): bx = x + w * (b + .5) / 10; d.line([bx, y, bx, y + h], fill=(48, 53, 66), width=1)
V.save(os.path.join(D, 'pv.png'))
M = Image.new('RGB', (256, 256), (228, 229, 224)); d = ImageDraw.Draw(M); d.rectangle([48, 70, 208, 128], fill=(148, 158, 138), outline=(40, 42, 40), width=3); d.text((128, 100), '041288', font=font('LiberationMono-Bold', 40), fill=(28, 32, 28), anchor='mm')
d.text((128, 44), 'kWh', font=font(SB, 26), fill=(40, 40, 40), anchor='mm'); d.text((128, 156), 'CL200  240 V  3W  60 Hz', font=font(SR, 13), fill=(40, 40, 40), anchor='mm')
for i in range(40): x = 70 + i * 3; d.line([x, 176, x, 204], fill=(20, 20, 20) if (i * 7) % 5 < 3 else (228, 229, 224), width=2)
M.save(os.path.join(D, 'meter.png'))
# endgrain.png: sawn log end with rings, cracks and bark rim; radius fills the square
E1 = Image.new('RGB', (256, 256)); p = E1.load(); r = random.Random(9); ph = [r.random() * 6.3 for _ in range(6)]
for y in range(256):
    for x in range(256):
        dx, dy = (x - 122) / 128, (y - 131) / 128; a = math.atan2(dy, dx); q = math.hypot(dx, dy) * (1 + .05 * math.sin(2 * a + ph[0]) + .03 * math.sin(5 * a + ph[1])); ring = .5 + .5 * math.sin(q * 95 + 3 * math.sin(q * 9 + ph[2]))
        c = [196, 158, 108]; k = .80 + .22 * ring - .16 * max(0, .35 - q); k *= 1 + r.uniform(-.05, .05); cr = min(abs(((a - ph[3] + 3.14159) % 6.28318) - 3.14159), abs(((a - ph[4] + 3.14159) % 6.28318) - 3.14159) * 1.6)
        if cr < .02 * (1.2 - q) and q > .08: k *= .45
        if q > .955: c, k = [74, 56, 42], 1
        p[x, y] = tuple(max(0, min(255, round(v * k))) for v in c)
E1.save(os.path.join(D, 'endgrain.png')); print('ok 2')
