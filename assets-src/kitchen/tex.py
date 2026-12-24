#!/usr/bin/env python3
# Small painted textures for appliance faces, hobs, drums, labels and covers. No brands. Writes assets-src/cache/raw/kitchen/tex/*.png
import os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '../cache/raw/kitchen/tex'); os.makedirs(OUT, exist_ok=True); L = '/usr/share/fonts/truetype/lato/Lato-%s.ttf'
F = lambda s, w='Regular': ImageFont.truetype(L % w, int(s))
def new(w, h, c): im = Image.new('RGB', (w, h), c); return im, ImageDraw.Draw(im)
save = lambda im, n: im.save(os.path.join(OUT, n))
def ring(d, x, y, r, c, w=2): d.ellipse((x - r, y - r, x + r, y + r), outline=c, width=w)
def icons(d, xs, y, s, c):  # neutral touch marks: minus, plus, power, lock, timer
    for i, x in enumerate(xs):
        k = i % 5
        if k == 0: d.line((x - s, y, x + s, y), fill=c, width=3)
        if k == 1: d.line((x - s, y, x + s, y), fill=c, width=3); d.line((x, y - s, x, y + s), fill=c, width=3)
        if k == 2: d.arc((x - s, y - s, x + s, y + s), -55, 235, fill=c, width=3); d.line((x, y - s * 1.2, x, y - s * .1), fill=c, width=3)
        if k == 3: d.rounded_rectangle((x - s * .8, y - s * .1, x + s * .8, y + s), 3, outline=c, width=3); d.arc((x - s * .5, y - s, x + s * .5, y + s * .6), 180, 360, fill=c, width=3)
        if k == 4: ring(d, x, y, s, c, 3); d.line((x, y, x, y - s * .7), fill=c, width=3); d.line((x, y, x + s * .5, y), fill=c, width=3)
def hob(name, W, H, zones, mm):
    im, d = new(W, H, (9, 9, 10)); k = W / mm; c = (120, 120, 122)
    for x, y, r in zones:
        x, y, r = x * k, y * k, r * k; ring(d, x, y, r, c, 3)
        for a in range(4): t = math.radians(45 + 90 * a); d.line((x + math.cos(t) * r * .93, y + math.sin(t) * r * .93, x + math.cos(t) * r * 1.07, y + math.sin(t) * r * 1.07), fill=(9, 9, 10), width=16)
        d.line((x - 9, y, x + 9, y), fill=c, width=3); d.line((x, y - 9, x, y + 9), fill=c, width=3)
    y = H - 24 * k; n = 5 if mm > 400 else 4; icons(d, [W / 2 + (i - (n - 1) / 2) * 34 * k for i in range(n)], y, 6 * k, (150, 150, 152)); save(im, name)
hob('hob60.png', 1024, 904, [(150, 145, 90), (430, 145, 72), (150, 345, 72), (430, 345, 90)], 580)
hob('hob30.png', 512, 904, [(145, 130, 72), (145, 330, 90)], 290)
def cavity(im, box, seed, racks):  # a dim oven inside behind dark glass
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; c, d = new(w, h, (20, 17, 15))
    for y in range(h): t = y / h; v = 1 - abs(t - .42) * 1.1; d.line((0, y, w, y), fill=(int(15 + 17 * v), int(13 + 13 * v), int(12 + 10 * v)))
    m = w * .1; d.polygon([(0, 0), (m, h * .1), (m, h * .86), (0, h)], fill=(17, 14, 13)); d.polygon([(w, 0), (w - m, h * .1), (w - m, h * .86), (w, h)], fill=(17, 14, 13)); d.polygon([(0, h), (m, h * .86), (w - m, h * .86), (w, h)], fill=(27, 22, 19))
    for ry in racks:
        y = h * ry; d.line((m * .35, y, w - m * .35, y), fill=(78, 74, 70), width=5); d.line((m, y - h * .035, w - m, y - h * .035), fill=(52, 48, 45), width=3)
        for i in range(27): t = i / 26; d.line((m * .35 + t * (w - m * .7), y, m + t * (w - 2 * m), y - h * .035), fill=(60, 56, 52), width=2)
    c = c.filter(ImageFilter.GaussianBlur(1.2)).point(lambda v: int(v * .62)); mask = Image.new('L', (w, h), 0); ImageDraw.Draw(mask).rounded_rectangle((3, 3, w - 4, h - 4), 26, fill=255); im.paste(c, (x0, y0), mask.filter(ImageFilter.GaussianBlur(2)))
def lit(base, items):  # same digits on the picture and on its glow map
    im, d = base; gl = Image.new('RGB', im.size, (0, 0, 0)); g = ImageDraw.Draw(gl)
    for (x, y, t, s, c) in items: f = F(s, 'Light'); d.text((x, y), t, font=f, fill=c, anchor='mm'); g.text((x, y), t, font=f, fill=c, anchor='mm')
    return im, gl
im, d = new(1024, 1024, (8, 8, 9)); k = 1024 / 595
for sx in (-1, 1):  # marks around the two knobs
    x, y = 512 + sx * 205 * k, 54 * k
    for i in range(11): t = math.radians(-225 + 27 * i); d.line((x + math.cos(t) * 27 * k, y + math.sin(t) * 27 * k, x + math.cos(t) * 30 * k, y + math.sin(t) * 30 * k), fill=(140, 140, 140), width=3)
icons(d, [512 - 95 * k, 512 - 70 * k, 512 + 70 * k, 512 + 95 * k], 54 * k, 5 * k, (130, 130, 132)); cavity(im, (int(80 * k), int(215 * k), int(515 * k), int(500 * k)), 1, (.42, .7))
im, g = lit((im, d), [(512, 54 * k, '18:24', 52, (235, 240, 245))]); save(im, 'oven.png'); save(g, 'oven_e.png')
im, d = new(1024, 660, (8, 8, 9)); k = 1024 / 595; cavity(im, (int(45 * k), int(50 * k), int(410 * k), int(335 * k)), 2, ()); icons(d, [495 * k, 545 * k, 495 * k, 545 * k, 520 * k], 0, 1, (8, 8, 9))
for r in range(4):
    for c_ in range(2): x, y = (497 + 44 * c_) * k, (150 + 42 * r) * k; ring(d, x, y, 13 * k, (62, 62, 64), 2); d.text((x, y), '90 180 360 600 800 900 + -'.split()[r * 2 + c_], font=F(10 * k, 'Medium'), fill=(170, 170, 172), anchor='mm')
im, g = lit((im, d), [(519 * k, 82 * k, '18:24', 56, (235, 240, 245))]); save(im, 'micro.png'); save(g, 'micro_e.png')
def wpanel(name, progs, t):  # washer or dryer control strip, 595 x 110 mm
    im, d = new(1024, 190, (230, 231, 230)); k = 1024 / 595; g = (92, 96, 100); x0, y0 = 300 * k, 55 * k
    for i in range(12):
        a = math.radians(-90 + 30 * i); c, s_ = math.cos(a), math.sin(a); d.line((x0 + c * 31 * k, y0 + s_ * 31 * k, x0 + c * 34 * k, y0 + s_ * 34 * k), fill=g, width=3)
        if 0 < i < 6 or 6 < i < 12: d.text((x0 + (40 * k if i < 6 else -40 * k), y0 + s_ * 40 * k), progs[(i - 1) % len(progs)], font=F(15), fill=g, anchor='lm' if i < 6 else 'rm')
    d.rounded_rectangle((430 * k, 28 * k, 560 * k, 80 * k), 8, fill=(14, 15, 17)); icons(d, [(447 + 24 * i) * k for i in range(5)], 94 * k, 7, g); im, e = lit((im, d), [(478 * k, 54 * k, t, 56, (235, 242, 248)), (536 * k, 45 * k, '40°', 24, (200, 208, 214)), (536 * k, 64 * k, '1200', 22, (200, 208, 214))]); return im, e
pan_ = [wpanel('washer', ['Cotton', 'Eco 40', 'Mixed', 'Quick 30', 'Wool', 'Spin', 'Rinse', 'Delicates', 'Sport', 'Bedding', 'Dark'], '1:45'), wpanel('dryer', ['Cotton', 'Eco', 'Mixed', 'Warm air', 'Wool', 'Cool', 'Refresh', 'Delicates', 'Sport', 'Bedding', 'Towels'], '0:55')]
for k_, n_ in ((0, 'panels.png'), (1, 'panels_e.png')):   # washer strip above, dryer strip below
    im = Image.new('RGB', (1024, 384)); [im.paste(pan_[i][k_], (0, 1 + 192 * i)) for i in (0, 1)]; save(im, n_)
W, H = 1024, 512; im, d = new(W, H, (172, 172, 170))  # drum: u once round, v from the opening to the back, darker inside
for r in range(20):
    for c_ in range(56): x, y = (c_ + .5 * (r % 2)) * W / 56, (r + .5) * H / 20; d.ellipse((x - 4, y - 4.6, x + 4, y + 4.6), fill=(28, 28, 29))
gr = Image.new('L', (1, H)); [gr.putpixel((0, y), int(255 * (.62 - .40 * y / H))) for y in range(H)]; blk = Image.new('RGB', (W, H), (0, 0, 0)); save(Image.composite(im, blk, gr.resize((W, H))), 'drum.png')
# --- jar fillings, labels, book covers
random.seed(4); AT = Image.new('RGB', (1024, 256))
def fill(i, bg, cols, sz, n, lines=False):
    im, d = new(512, 512, bg)
    for _ in range(n):
        x, y = random.uniform(0, 512), random.uniform(0, 512); c = random.choice(cols); w, h = sz
        if lines: k = random.uniform(.75, 1.05); d.line((x, 0, x + random.uniform(-14, 14), 512), fill=tuple(int(v * k) for v in c), width=int(random.uniform(5, 8))); d.line((x + 2, 0, x + 2, 512), fill=tuple(min(255, int(v * 1.12)) for v in c), width=1); continue
        t = Image.new('RGBA', (64, 64), (0, 0, 0, 0)); q = ImageDraw.Draw(t); q.ellipse((31 - w, 33 - h, 33 + w, 36 + h), fill=(20, 12, 8, 150)); q.ellipse((32 - w, 32 - h, 32 + w, 32 + h), fill=c + (255,)); q.ellipse((32 - w * .6, 32 - h * .7, 32 + w * .2, 32 - h * .1), fill=tuple(min(255, int(v * 1.25 + 14)) for v in c) + (255,)); t = t.rotate(random.uniform(0, 180)); im.paste(t, (int(x) - 32, int(y) - 32), t)
    AT.paste(im.resize((256, 256), Image.LANCZOS), (256 * i, 0))
fill(0, (150, 110, 50), [(214, 170, 92), (222, 180, 104), (204, 158, 80)], (4, 4), 190, True)      # spaghetti
fill(1, (60, 24, 18), [(120, 44, 34), (134, 52, 40), (104, 36, 30)], (15, 9), 1100)                 # beans
fill(2, (36, 22, 14), [(66, 40, 24), (78, 48, 30), (54, 32, 20)], (12, 9), 1300)                    # coffee
fill(3, (170, 150, 110), [(214, 196, 158), (222, 206, 170), (200, 180, 140)], (10, 4), 2600)        # oats
save(AT, 'fill.png')
im, d = new(1024, 512, (236, 230, 216)); ink = (52, 50, 46)
for i, (a, b) in enumerate([('LAUNDRY', 'soap flakes'), ('SOFTENER', 'lavender'), ('STAINS', 'oxygen powder'), ('PEGS', ''), ('OLIVE OIL', 'cold pressed'), ('FLOUR', 'stone ground'), ('RED', 'hillside vineyard'), ('WHITE', 'valley, dry')]):
    x, y = i % 4 * 256, i // 4 * 256; d.rectangle((x + 12, y + 12, x + 243, y + 243), outline=ink, width=2); d.text((x + 128, y + 108), a, font=F(38, 'Semibold'), fill=ink, anchor='mm'); d.line((x + 88, y + 142, x + 168, y + 142), fill=ink, width=2); d.text((x + 128, y + 168), b, font=F(22), fill=ink, anchor='mm')
save(im, 'labels.png')
im, d = new(1024, 1024, (240, 236, 226)); B = [('#a5482f', '#f3e3c8', 'BREAD', 'a slow book'), ('#2f4a4a', '#e9dcc0', 'SEASONS', 'cooking by the month'), ('#d9b25a', '#33302b', 'SMALL KITCHEN', 'big suppers'), ('#ece6da', '#6b2f24', 'SOUP', 'sixty bowls')]
for i, (bg, fg, t, s_) in enumerate(B):  # covers (top half, 256 x 512) and spines (bottom left, 64 x 512 each)
    x = i * 256; d.rectangle((x, 0, x + 255, 511), fill=bg); cx = x + 128
    if i == 0:
        d.ellipse((cx - 78, 190, cx + 78, 300), fill='#d89a55')
        for j in range(4): d.line((cx - 46 + j * 30, 210, cx - 30 + j * 30, 282), fill='#8c4a22', width=6)
    if i == 1:
        for j in range(12): a = j * math.pi / 6; px, py = cx + math.cos(a) * 62, 250 + math.sin(a) * 62; d.ellipse((px - 13, py - 13, px + 13, py + 13), fill=['#c98a3d', '#87a06a', '#c5573f'][j % 3])
    if i == 2: d.rectangle((cx - 60, 200, cx + 60, 300), outline='#33302b', width=6); d.arc((cx - 40, 160, cx + 40, 240), 180, 360, fill='#33302b', width=6)
    if i == 3: d.chord((cx - 80, 170, cx + 80, 320), 0, 180, fill='#6b2f24'); d.line((cx - 90, 246, cx + 90, 246), fill='#6b2f24', width=6)
    d.text((cx, 90), t, font=F(44 if len(t) < 9 else 29, 'Bold'), fill=fg, anchor='mm'); d.text((cx, 400), s_, font=F(20, 'Italic'), fill=fg, anchor='mm')
    st = Image.new('RGB', (512, 64), bg); ImageDraw.Draw(st).text((256, 30), t, font=F(34, 'Bold'), fill=fg, anchor='mm'); im.paste(st.rotate(-90, expand=True), (i * 64, 512))
d.rectangle((256, 512, 1023, 1023), fill=(243, 239, 230)); xs = 280  # an open spread: recipe on the left, on the right our own render of the fruit bowl, when it exists
d.text((xs, 545), 'Lemon and apple tart', font=F(34, 'Bold'), fill=ink); d.text((xs, 590), 'Serves six. Forty minutes, plus an hour to rest.', font=F(14, 'Italic'), fill=ink); y = 625
for ln in ['250 g plain flour', '125 g cold butter', '80 g sugar', '1 egg', '4 crisp apples', '2 lemons, zest and juice', '1 spoon of honey']: d.text((xs, y), ln, font=F(15), fill=ink); y += 21
y += 12; w = ''
for t in 'Rub the butter into the flour until it looks like crumbs. Stir in the sugar, then the egg, and bring it together without working it much. Wrap it and leave it somewhere cold for an hour. Heat the oven to 190 degrees. Roll the pastry out thin and line the tin. Slice the apples, toss them with the lemon and honey, and lay them in rings from the outside in. Bake until the edges are deep gold. Eat it warm, with cream.'.split():
    if d.textlength(w + t, font=F(15)) > 320: d.text((xs, y), w, font=F(15), fill=ink); y += 21; w = ''
    w += t + ' '
d.text((xs, y), w, font=F(15), fill=ink); pic = os.path.join(OUT, 'fruitpic.png')
if os.path.exists(pic): im.paste(Image.open(pic).convert('RGB').resize((352, 440), Image.LANCZOS), (656, 540))
else: d.rectangle((656, 540, 1007, 979), fill=(196, 160, 110))
save(im, 'books.png')
for k_, n_ in (('labels', ''), (None, '_e')):   # machine panels and labels on one sheet, for models that have both
    im = Image.new('RGB', (1024, 1024)); im.paste(Image.open(os.path.join(OUT, f'panels{n_}.png')), (0, 0)); k_ and im.paste(Image.open(os.path.join(OUT, 'labels.png')), (0, 384)); save(im, f'machine_labels{n_}.png')
