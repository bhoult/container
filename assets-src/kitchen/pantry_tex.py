# python3 assets-src/kitchen/pantry_tex.py : one sheet for the pantry: dry goods seen through glass, paper labels, tin wraps, packets. Plain words, no brands. 8 x 8 cells of 128.
import random, os; from PIL import Image, ImageDraw, ImageFont
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../cache/raw/kitchen/tex'); F = lambda s, w='Regular': ImageFont.truetype(f'/usr/share/fonts/truetype/lato/Lato-{w}.ttf', int(s))   # as in tex.py, which would paint its own sheets again if it were imported
S = 2; C = 128 * S; random.seed(9); im = Image.new('RGB', (8 * C, 8 * C), (236, 230, 216)); D = ImageDraw.Draw(im); hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))
def grain(i, bg, cols, w, h, n, spin=True, hole=False):
    t = Image.new('RGB', (C, C), hx(bg))
    for _ in range(n):
        u = random.uniform(.9, 1.08); c = [min(255, int(v * u)) for v in hx(random.choice(cols))]; k = int(max(w, h) * 2 + 8); q = Image.new('RGBA', (k, k), (0, 0, 0, 0)); d = ImageDraw.Draw(q); m = k / 2; d.ellipse((m - w + .5, m - h + 2, m + w + 1, m + h + 3), fill=(30, 18, 10, 130)); d.ellipse((m - w, m - h, m + w, m + h), fill=(*c, 255)); d.ellipse((m - w * .6, m - h * .7, m + w * .15, m - h * .1), fill=(*[min(255, int(v * 1.06 + 6)) for v in c], 255))
        if hole: d.ellipse((m - w * .25, m - h * .3, m + w * .25, m + h * .3), fill=(90, 60, 24, 255))
        q = q.rotate(random.uniform(0, 360) if spin else random.uniform(-6, 6)); t.paste(q, (int(random.uniform(-8, C)) - k // 2, int(random.uniform(-8, C)) - k // 2), q)
    im.paste(t, ((i % 8) * C, (i // 8) * C))
grain(0, 'cfc8b4', ['f0ebdc', 'e8e2d0', 'f5f1e6'], 8, 3, 1500); grain(1, 'a8501e', ['cc6d2c', 'd8803c', 'c06024'], 5, 4.4, 1700); grain(2, '3c1812', ['78301f', '8a3a28', '64261a'], 13, 8, 700); grain(4, '24160e', ['4a2d1a', '56361f', '3a2214'], 9, 7, 1100); grain(5, 'b09a6e', ['dccba0', 'e6d6b0', 'ccb88a'], 9, 5, 1300); grain(6, '9a7434', ['deb466', 'e6c07a', 'd2a556'], 17, 6, 420, hole=True); grain(7, 'a88a58', ['dcc08c', 'e4ca98', 'd0b27c'], 9, 8.4, 900)
grain(8, '9a6a14', ['e0a52c', 'ecb840', 'd4961e'], 7, 6, 1200); grain(9, '55642e', ['8ea050', '9cae5e', '7e9044'], 6, 5.6, 1500); grain(10, '5a3820', ['a87248', 'b88258', '966238'], 14, 8, 520); grain(11, 'e4e0d6', ['f6f4ee', 'efece4'], 2.2, 2.2, 2600); grain(12, 'e9e0cc', ['ece4d2', 'e6dcc6'], 12, 9, 200); grain(13, '241418', ['4a2a30', '3a2026', '583640'], 9, 6, 1000); grain(14, '8e3216', ['a43c1a', '96361a'], 2, 2, 2500); grain(15, '4a0f1c', ['5c1626', '6a1c2c'], 14, 10, 160)
for k in range(260): x = 3 * C + random.uniform(0, C); c = random.choice([(222, 184, 106), (230, 194, 118), (208, 168, 90)]); D.line((x, 0, x + random.uniform(-5, 5), C), fill=c, width=random.choice((3, 4, 5))); D.line((x + 3, 0, x + 3, C), fill=(150, 112, 56), width=1)
ink = (52, 50, 46)
def paper(i, a, b='', bg='ece6d8'):
    x, y = (i % 8) * C, (i // 8) * C; D.rectangle((x, y, x + C - 1, y + C - 1), fill=hx(bg)); D.rectangle((x + 14, y + 14, x + C - 15, y + C - 15), outline=ink, width=3); s = 54
    while D.textlength(a, font=F(s, 'Semibold')) > C - 60: s -= 2
    D.text((x + C / 2, y + C * (.44 if b else .5)), a, font=F(s, 'Semibold'), fill=ink, anchor='mm'); b and (D.line((x + 92, y + 146, x + C - 92, y + 146), fill=ink, width=3), D.text((x + C / 2, y + 176), b, font=F(27), fill=ink, anchor='mm'))
for i, (a, b) in enumerate([('FLOUR', 'stone ground'), ('RICE', 'long grain'), ('OATS', 'rolled'), ('LENTILS', 'red'), ('BEANS', 'kidney'), ('SUGAR', 'raw'), ('PASTA', ''), ('COFFEE', 'whole bean'), ('PLUM', 'August'), ('HONEY', 'our bees'), ('PEACHES', 'in syrup'), ('PICKLES', 'dill'), ('OLIVE OIL', 'cold pressed'), ('VINEGAR', 'cider'), ('SYRUP', 'maple'), ('CORDIAL', 'elderflower')]): paper(16 + i, a, b, 'ece6d8' if i < 12 else 'e6dcc6')
def wrap(i, bg, band, t, fg, pic):   # half a tin: two of these go round
    x, y = (i % 4) * 2 * C, (4 + i // 4) * C; D.rectangle((x, y, x + 2 * C - 1, y + C - 1), fill=hx(bg)); D.rectangle((x, y + C * .60, x + 2 * C - 1, y + C * .88), fill=hx(band)); D.rectangle((x, y + 6, x + 2 * C - 1, y + 14), fill=hx(band)); D.text((x + C, y + C * .74), t, font=F(44, 'Semibold'), fill=hx(fg), anchor='mm')
    for k in range(-3, 4):
        cx, cy, r = x + C + k * 50, y + C * .37 + (12 if k % 2 else -8), 30; D.ellipse((cx - r + 3, cy - r + 5, cx + r + 3, cy + r + 5), fill=tuple(int(v * .72) for v in hx(bg))); D.ellipse((cx - r, cy - r, cx + r, cy + r), fill=hx(pic[k % len(pic)])); D.ellipse((cx - r * .6, cy - r * .7, cx - r * .05, cy - r * .2), fill=tuple(min(255, int(v * 1.2 + 20)) for v in hx(pic[k % len(pic)])))
for i, a in enumerate([('f0e4cc', '9c2e22', 'TOMATOES', 'f6ead2', ['c23a28', 'b53022']), ('e9dcc0', '46603c', 'CHICKPEAS', 'f2ead6', ['d8b87c', 'ccaa6c']), ('2f5a48', 'ecd9a0', 'SWEETCORN', '2f4a3a', ['ecbc3c', 'e2ac2c']), ('f2d9b8', 'c8743a', 'PEACHES', 'fbf0dc', ['e6954a', 'eaa860']), ('b8402c', 'f0e2c8', 'SOUP', '7a2418', ['f0e2c8', 'e0b04a']), ('ebe8e0', '2f5560', 'COCONUT MILK', 'f2eee4', ['6a4630', 'f6f2ea']), ('d8c49a', '6b2a20', 'BEANS', 'f2e4c6', ['8a3a28', '6e2a1c']), ('c9d4d6', '27475c', 'TUNA', 'eef2f0', ['6f93a4', '8fb0bc'])]): wrap(i, *a)
def packet(i, bg, fg, t, b, pic, win=None):
    x, y = i * C, 6 * C; D.rectangle((x, y, x + C - 1, y + 2 * C - 1), fill=hx(bg)); D.rectangle((x + 16, y + 30, x + C - 17, y + 150), outline=hx(fg), width=3); s = 50
    while D.textlength(t, font=F(s, 'Semibold')) > C - 56: s -= 2
    D.text((x + C / 2, y + 78), t, font=F(s, 'Semibold'), fill=hx(fg), anchor='mm'); D.text((x + C / 2, y + 122), b, font=F(25), fill=hx(fg), anchor='mm')
    if win is not None: q = im.crop(((win % 8) * C + 30, (win // 8) * C + 30, (win % 8) * C + 210, (win // 8) * C + 210)).resize((176, 230)); im.paste(q, (x + 40, y + 200)); D.rectangle((x + 40, y + 200, x + 216, y + 430), outline=hx(fg), width=3)
    else:
        for k, (px, py, r) in enumerate([(90, 300, 44), (168, 318, 52), (122, 384, 50), (196, 396, 34), (62, 392, 30)]): c = hx(pic[k % len(pic)]); D.ellipse((x + px - r, y + py - r, x + px + r, y + py + r), fill=c); D.arc((x + px - r * .7, y + py - r * .7, x + px + r * .7, y + py + r * .7), 160, 280, fill=tuple(min(255, int(v * 1.25 + 12)) for v in c), width=5)
    D.text((x + C / 2, y + 474), ('500 g', '250 g', '1 kg', '750 g')[i % 4], font=F(24), fill=hx(fg), anchor='mm')
for i, a in enumerate([('e8dcc0', '5a4a34', 'OATS', 'whole grain', None, 5), ('2f4a4a', 'eadfc6', 'TEA', 'breakfast', ['a8763c', '8a5a2c']), ('d9b25a', '3a2e1e', 'PASTA', 'penne', None, 6), ('f0e9da', '8f3a30', 'RICE', 'risotto', None, 0), ('8a4a34', 'f0dcc0', 'COCOA', 'dark', ['4a2618', '5c3220']), ('a9b9a4', '2f3f32', 'CRACKERS', 'rye and seed', ['d2aa68', 'c49a58']), ('e4c9a8', '6b4326', 'CEREAL', 'honey and nut', ['dba44a', 'c98e3a']), ('f2efe8', '2f4a66', 'SALT', 'sea', ['cfd8de', 'e6ebee'])]): packet(i, *a)
im.resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, 'pantry.png')); print('pantry.png')
