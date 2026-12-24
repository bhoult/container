# The recipes, one per set; run by tools/make-textures.py, whose helpers are in scope. size_m is always the true width of one repeat.
T80 = [.604] * 3                                                                 # neutral 0.80 sRGB in linear
def neutral(c, con=1.): return grade(c, T80, 0, con=con, sat=0)

# ---------- paint, plaster
@recipe
def steel_painted():
    # sprayed enamel on steel, 2 m: orange peel, faint runs of dirt from above, a few scuffs down to primer. Nothing recognisable: it covers every container wall.
    N, S = 2048, 2.0; r = np.random.default_rng(4); px = S / N
    peel = noise(N, 180, 520, 1, .6); mott = noise(N, 3, 30, 2, 1.1); fine = noise(N, 200, 1000, 3, .2)
    seeds = np.where(noise(N, 60, 900, 5, 0) > 2.7, 1., 0).astype(F) * r.random((N, N)).astype(F)         # each drip fades downwards
    drip = np.zeros((N, N), F); acc = np.zeros(N, F); w = blur(seeds, 1.6, .5)
    for y in range(2 * N): acc = acc * .9965 + w[y % N]; drip[y % N] = acc if y >= N else drip[y % N]
    drip = drip / np.percentile(drip, 99); drip = np.clip(blur(drip, 1.2, 3), 0, 1.4) * np.clip(.55 + .45 * noise(N, 2, 9, 7), 0, 1.3)
    wide = np.clip(noise(N, 5, 60, 8, .7, 1, 14), -2, 2)
    im = Image.new('L', (N * 2, N * 2)); d = ImageDraw.Draw(im)                                            # scuffs: short thin curved scratches in small bunches
    for _ in range(26):
        x, y, a = r.uniform(0, 2 * N), r.uniform(0, 2 * N), r.uniform(0, np.pi)
        for _ in range(r.integers(1, 5)):
            L = r.uniform(12, 110); a1 = a + r.normal(0, .12); x0, y0 = x + r.normal(0, 14), y + r.normal(0, 14); p = [(x0 + L * t * np.cos(a1 + .2 * t), y0 + L * t * np.sin(a1 + .2 * t)) for t in np.linspace(0, 1, 9)]
            for ox in (-2 * N, 0, 2 * N):
                for oy in (-2 * N, 0, 2 * N): d.line([(q + ox, s + oy) for q, s in p], fill=int(r.uniform(60, 190)), width=int(r.integers(1, 3)))
    scr = np.asarray(im.resize((N, N), Image.LANCZOS), F) / 255
    c = np.exp(.012 * mott + .006 * fine + .010 * wide - .085 * drip); c = np.repeat(c[..., None], 3, -1); c *= 1 - drip[..., None] * np.array([0, .012, .035], F); c = c * (1 - .22 * scr[..., None])
    n = h2n(peel * 9e-6 + noise(N, 6, 40, 9) * 2.5e-5 - scr * 5e-5, px)
    save('steel_painted', S, grade(c, T80, 0), n, np.clip(.42 + .010 * mott + .012 * fine + .10 * drip + .15 * scr + .008 * wide, .2, 1), None, 0., tint=True, enc='u')
@recipe
def plaster():
    N, S = 2048, 2.0; px = S / N; roll = noise(N, 60, 420, 1, .5); big = noise(N, 2, 14, 2, 1.2); tr = noise(N, 6, 60, 3, 1., 1, 1.6)      # rolled matt paint on a trowelled wall
    c = np.repeat(np.exp(.006 * big + .004 * tr + .008 * roll)[..., None], 3, -1)
    save('plaster', S, neutral(c), h2n(roll * 1.6e-5 + tr * 5e-5 + big * 1.6e-4, px), np.clip(.86 + .02 * roll + .006 * big, 0, 1), None, 0., tint=True, enc='u')
@recipe
def shiplap():
    N, S = 2048, 1.152; a = Src('ph:oak_veneer_01', rot=True); a.c = grade(a.c, T80, .9, con=.16, sat=0)                                    # 14.4 cm painted boards with a 3 mm shadow gap
    c, n, r, ao, _ = planks(N, S, 8, [(a, 1.6)], gap=.003, bevel=.0015, depth=.006, tone=.012, hue=0, joints=False, gapcol=.18, tilt=.12, nk=.35); w = noise(N, 200, 700, 5, .5)
    save('shiplap', S, neutral(c), nmix(n, h2n(w * 6e-6 + noise(N, 2, 40, 6, 1, .2, 1) * 4e-5, S / N)), np.clip(.5 + (r - r.mean()) * .4, 0, 1), ao, 0., tint=True)

# ---------- tiles
def tset(name, S, N, *a, rough=None, enc='u', **k):
    c, n, r, ao, g, idx = tiles(N, S, *a, **k); return c, n, r, ao, g, idx
@recipe
def tile_subway():
    c, n, r, ao, g, i = tiles(2048, 1.2, 8, 16, grouttone=.60, grout=.0022, bond=.5, edge=.0022, proud=.0011, tone=.012, tilt=.22, wave=5e-5, waveL=.05, rough=.10, corner=.0012); save('tile_subway', 1.2, neutral(c), n, r, ao, 0., tint=True)
@recipe
def tile_zellige():
    c, n, r, ao, g, i = tiles(2048, 1.2, 12, 12, grout=.0016, edge=.0028, proud=.0014, tone=.085, tilt=.75, wave=2.0e-4, waveL=.045, rough=.09, corner=.0015, chips=.0012, pool=.05, handmade=.0005, grouttone=.72, seed=3)
    p = noise(2048, 60, 700, 8, .8); pit = sstep(2.6, 3.4, p) * (1 - g); c = c * (1 + .02 * noise(2048, 12, 120, 9) * (1 - g) - .18 * pit)[..., None]; save('tile_zellige', 1.2, neutral(c), nmix(n, h2n(-pit * 2e-4, 1.2 / 2048)), np.clip(r + .3 * pit, 0, 1), ao, 0., tint=True)
@recipe
def tile_large():
    N = 2048; c, n, r, ao, g, i = tiles(N, 1.2, 2, 4, grouttone=.66, grout=.002, edge=.0012, proud=.0007, tone=.010, tilt=.05, wave=1.5e-5, waveL=.2, rough=.32, corner=.0006, seed=5)
    cl = noise(N, 3, 60, 6, 1.4); sp = noise(N, 150, 900, 7, .2); c = c * np.exp((.018 * cl + .010 * sp) * (1 - g))[..., None]; save('tile_large', 1.2, neutral(c), nmix(n, h2n(noise(N, 60, 500, 8, .6) * 6e-6, 1.2 / N)), np.clip(r + .03 * cl * (1 - g), 0, 1), ao, 0., tint=True)
@recipe
def floor_hex():
    N = 2048; c, n, r, ao, g, i = tiles(N, .7, 14, 16, grout=.0022, edge=.0014, proud=.0008, tone=.020, tilt=.2, wave=3e-5, waveL=.03, rough=.34, corner=0, hexa=True, seed=6, grouttone=.62)
    c = c * hexl('#e4e1d9') / .98; c = c * (1 - g[..., None] * np.array([.0, .02, .05], F)); c *= np.exp(.02 * noise(N, 40, 900, 4, .3))[..., None]; save('floor_hex', .7, np.clip(c, 0, 1), n, r, ao, 0.)
@recipe
def floor_slate(): photo('floor_slate', 'ph:granite_tile', 2.3, '#4b4e50', .5, con=1.15, sat=.8, rk=1.2)
@recipe
def floor_terrazzo():
    # ground and polished: marble chips of 3 to 28 mm in a pale cement
    N, S = 2048, 1.6; r = np.random.default_rng(11); im = Image.new('RGB', (N * 2, N * 2), (0, 0, 0)); d = ImageDraw.Draw(im); pal = ['#efe9de', '#f4f1ea', '#d9cfc0', '#b9a68e', '#8d8478', '#5b5751', '#a4795a', '#c9b79f', '#3d3b39', '#9aa09b']; P = np.array([.2, .16, .15, .12, .09, .06, .06, .09, .03, .04]); mask = Image.new('L', im.size); dm = ImageDraw.Draw(mask); tgt = [(26, 420), (17, 1500), (10, 5200), (5.5, 14000), (3, 26000)]; occ = np.zeros((512, 512), bool)
    for mm, cnt in tgt:
        for _ in range(cnt):
            R = mm / 2000 / S * 2 * N * r.uniform(.6, 1.15); x, y = r.uniform(0, 2 * N, 2); gx, gy = int(x / (2 * N) * 512), int(y / (2 * N) * 512); q = max(1, int(R / (2 * N) * 512 * .95)); ii = np.arange(-q, q + 1); A = np.ix_((gy + ii) % 512, (gx + ii) % 512)
            if occ[A].mean() > (.04 if mm > 5 else .25): continue
            if mm > 5: occ[A] = True
            pc = pal[r.choice(len(pal), p=P)]
            k = r.integers(5, 9); an = np.sort(r.uniform(0, 2 * np.pi, k)); el = r.uniform(.6, 1); ro = r.uniform(0, np.pi); rad = R * r.uniform(.75, 1.1, k); px_, py_ = rad * np.cos(an), el * rad * np.sin(an); pts = [(x + a * np.cos(ro) - b * np.sin(ro), y + a * np.sin(ro) + b * np.cos(ro)) for a, b in zip(px_, py_)]
            col = np.array([int(pc[i:i + 2], 16) for i in (1, 3, 5)]) * r.uniform(.93, 1.05); col = tuple(int(v) for v in np.clip(col, 0, 255))
            for ox in ((-2 * N, 0, 2 * N) if x < 200 or x > 2 * N - 200 else (0,)):
                for oy in ((-2 * N, 0, 2 * N) if y < 200 or y > 2 * N - 200 else (0,)): qts = [(a + ox, b + oy) for a, b in pts]; d.polygon(qts, fill=col); dm.polygon(qts, fill=255)
    a = s2l(np.asarray(im.resize((N, N), Image.LANCZOS), F) / 255); m = np.asarray(mask.resize((N, N), Image.LANCZOS), F)[..., None] / 255; vein = np.exp(.10 * noise(N, 8, 160, 2, 1.)[..., None] + .05 * noise(N, 100, 900, 3, .4)[..., None])
    cem = hexl('#d6cfc3') * np.exp(.035 * noise(N, 100, 1000, 4, .2) + .02 * noise(N, 2, 12, 5))[..., None]; c = cem * (1 - m) + a * vein; m = m[..., 0]
    save('floor_terrazzo', S, grade(c, '#cdc5b8', .4), h2n(m * 1.2e-5 + noise(N, 3, 30, 6) * 1.5e-5, S / N), np.clip(.27 - .06 * m + .03 * noise(N, 3, 40, 7), .1, 1), None, 0.)
@recipe
def floor_cork(): photo('floor_cork', 'acg:Cork001', .42, '#b48c5f', .62, N=1024, con=1.3, sat=.6, nk=.6)
@recipe
def floor_concrete(): photo('floor_concrete', 'acg:Concrete034', 2.4, '#94908a', .36, con=1.25, sat=1., nk=.5, rk=1.6, flatten=.85, sig=.15)   # power-floated slab or microcement

# ---------- wood
def oaks(hx, con=1.):
    a = Src('ph:oak_veneer_01', rot=True); b = Src('ph:oak_veneer_05'); a.c = grade(a.c, hx, .85, con=con * .9, sat=.55); b.c = grade(b.c, hx, .85, con=con * 1.5, sat=.8); return a, b
def walnuts(hx, con=1.):
    a = Src('ph:walnut_veneer', rot=True); b = Src('ph:black_walnut_veneer_02'); a.c = grade(a.c, hx, .6, sig=.2, con=con * 1.45, sat=.7); b.c = grade(b.c, hx, .7, con=con * 1.3, sat=.9); return a, b
@recipe
def oak_light(): a, _ = oaks('#c4a37b'); save('oak_light', 1.83, a.c, a.n, rmap(a.r, .52), a.ao, 0.)
@recipe
def walnut(): a, _ = walnuts('#694c38'); save('walnut', 1.8, a.c, a.n, rmap(a.r, .48), a.ao, 0.)
@recipe
def plywood_birch(): photo('plywood_birch', 'ph:white_maple_veneer', 1.0, '#d9c09a', .55, con=1.5)
@recipe
def pine_boards(): photo('pine_boards', 'ph:hinoki_planks', 1.89, '#cba579', .58, sat=.65, con=1.05)
@recipe
def floor_oak():
    a, b = oaks('#b8956d'); b.c = grade(b.c, '#b8956d', 0, con=1.9, sat=.4); c, n, r, ao, p = planks(2048, 2.56, 16, [(a, 1.83), (a, 1.83), (b, 1.1)], lengths=(1.0, 2.0), gap=.0006, bevel=.0016, tone=.10, hue=.012, seed=3, gapcol=.35); save('floor_oak', 2.56, grade(c, '#b8956d', 0), n, rmap(r, .46), ao, 0.)
@recipe
def floor_walnut():
    a, b = walnuts('#664a37'); c, n, r, ao, p = planks(2048, 2.304, 16, [(a, 1.8), (b, 1.1)], lengths=(.9, 1.8), gap=.0006, bevel=.0016, tone=.15, hue=.04, seed=5, gapcol=.4); save('floor_walnut', 2.304, grade(c, '#664a37', 0), n, rmap(r, .42), ao, 0.)
@recipe
def cedar_clad():
    a = Src('acg:Wood081', rot=True); b = Src('acg:Wood092', rot=True); a.c = grade(a.c, '#a3704a', .7, con=1., sat=.7); b.c = grade(b.c, '#a3704a', .7, con=1.3, sat=.7)
    c, n, r, ao, p = planks(2048, 2.048, 16, [(a, .8), (b, .9), (b, .9)], lengths=(1.7, 1.9), gap=.006, bevel=.0025, depth=.009, tone=.15, hue=.05, seed=7, joints=False, gapcol=.10, tilt=.4); save('cedar_clad', 2.048, grade(c, '#99694a', 0), n, rmap(r, .68), ao, 0.)
@recipe
def wood_deck():
    s = Src('ph:wooden_planks', px=2048); g = sstep(.80, 1.0, blur(s.c[..., 2], 1) / (blur(s.c[..., 0], 1) + 1e-4))[..., None]     # what shows between the boards is bluish concrete: put it in shadow
    save('wood_deck', 2.0, grade(s.c * (1 - .7 * g), '#8b7a66', .3, con=1.05, sat=1.1), s.n, rmap(s.r, .72), s.ao, 0.)
@recipe
def butcher_block(): photo('butcher_block', 'acg:WoodFloor051', .9, '#b98a5b', .42, sat=.9, con=.9, nk=.5, flatten=.3)
@recipe
def wood_black():
    a = Src('acg:Wood051'); a.c = grade(a.c, '#2c2927', .8, con=1.5, sat=.4); c, n, r, ao, p = planks(2048, 2.048, 16, [(a, .8)], gap=.006, bevel=.002, depth=.009, tone=.14, hue=.01, seed=8, joints=False, gapcol=.25, tilt=.4, nk=1.4)
    k = noise(2048, 40, 400, 3, .5, 1., .35); cr = np.exp(-(k / .16) ** 2) * np.clip(noise(2048, 4, 30, 4), 0, 1.5); save('wood_black', 2.048, grade(c * (1 - .35 * cr[..., None]), '#2b2826', 0), nmix(n, h2n(-cr * 2.5e-4, 2.048 / 2048)), np.clip(rmap(r, .62, 1.2) + .1 * cr, 0, 1), ao, 0.)   # charred cedar
@recipe
def osb(): photo('osb', 'ph:oriented_strand_board', 2.51, '#bf9a68', .7, sat=.8)

# ---------- brick, stone
@recipe
def brick_white(): photo('brick_white', 'ph:painted_brick', 1.8, '#d8d4cb', .72, sat=.10, con=.75, flatten=.9)
@recipe
def stone_stack(): photo('stone_stack', 'ph:stacked_stone_wall', 2.0, '#8d8477', .85, sat=.45, con=.95)
@recipe
def concrete_smooth(): photo('concrete_smooth', 'acg:Concrete034', 1.6, '#a5a29c', .5, con=.85, nk=.28, flatten=.85, N=1024)
def warp(N, seed, k, f0=2, f1=9):
    """A picture-index warp: sampling a noise field through it bends its lines."""
    dx, dy = noise(N, f0, f1, seed, 1.2) * k * N, noise(N, f0, f1, seed + 1, 1.2) * k * N; y, x = np.mgrid[0:N, 0:N]
    def f(a):
        X, Y = x + dx, y + dy; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); u, v = (X - i).astype(F), (Y - j).astype(F); return (a[j % N, i % N] * (1 - u) + a[j % N, (i + 1) % N] * u) * (1 - v) + (a[(j + 1) % N, i % N] * (1 - u) + a[(j + 1) % N, (i + 1) % N] * u) * v
    return f
def veins(N, seed, f0, f1, width, k=.02, tilt=.5):
    """Thin branching lines where a warped noise crosses zero, broken up along their length. Diagonal bias through the stretch."""
    n = noise(N, f0, f1, seed, 1.5, 1., tilt); w = warp(N, seed + 3, k); a = w(n); g = np.hypot(np.roll(a, -1, 1) - np.roll(a, 1, 1), np.roll(a, -1, 0) - np.roll(a, 1, 0)) / 2 + 1e-5; d = np.abs(a) / g; m = np.clip(.45 + .75 * noise(N, 3, 14, seed + 7, .8), 0, 1.5); th = width * (.5 + .8 * np.clip(noise(N, 4, 20, seed + 8, .8) + .4, 0, 2)); return np.exp(-(d / th) ** 1.3) * m
@recipe
def marble_white():
    # honed Carrara: cloudy pale greys, soft smoky bands, fine broken veins
    N, S = 2048, 1.6; w = warp(N, 40, .035); cl = w(noise(N, 2, 30, 1, 1.6, 1, .6)); hz = w(noise(N, 5, 90, 2, 1.2, 1, .6)); v1 = veins(N, 10, 2, 5, 9, .03, .55); v1s = blur(v1, 14); v2 = veins(N, 20, 4, 12, 3.2, .025, .6); v3 = veins(N, 30, 9, 26, 1.7, .015, .8); gr = noise(N, 200, 1000, 5, .2)
    t = np.exp(.035 * cl + .02 * hz + .012 * gr - .55 * v1s * 1.1 - .20 * v1 - .20 * v2 - .10 * v3); c = t[..., None] * hexl('#e3e2df') * np.exp(-(v1s * .5 + .06 * v1)[..., None] * np.array([.10, .04, -.05], F)); save('marble_white', S, grade(c, '#dcdbd8', .35, .2), h2n(noise(N, 3, 40, 6) * 6e-6, S / N), np.clip(.17 + .02 * hz + .04 * v2, .06, 1), None, 0., enc='u', nN=512)
@recipe
def quartz_white(): photo('quartz_white', 'acg:Marble021', 1.6, '#e6e4df', .18, con=1.0, sat=.4, flatten=.5, N=1024, enc='u')
@recipe
def granite_dark(): photo('granite_dark', 'acg:Granite002A', .5, '#333436', .2, N=1024, con=1.05, sat=.2)
@recipe
def soapstone():
    N, S = 1024, 1.5; w = warp(N, 50, .03); cl = w(noise(N, 2, 40, 3, 1.3)); v = veins(N, 60, 2, 6, 1.6, .03, .7); v2 = veins(N, 70, 4, 14, .9, .02, .8); gr = noise(N, 60, 512, 5, .3); c = np.exp(.09 * cl + .045 * gr + .55 * v + .28 * v2)[..., None] * hexl('#454c4c'); save('soapstone', S, grade(c, '#474e4e', .4), h2n(gr * 3e-6 + noise(N, 3, 40, 6) * 1e-5, S / N), np.clip(.46 + .03 * cl - .05 * v, .1, 1), None, 0.)

# ---------- metal
@recipe
def corten(): photo('corten', 'ph:rust_coarse_01', 2.2, '#7c4a2f', .86, sat=.65, con=.8, flatten=.95, sig=.05)
@recipe
def steel_brushed():
    N, S = 1024, .6; a = noise(N, 20, 512, 1, .15, .015, 1); b = noise(N, 8, 60, 2, .6, .03, 1); q = np.exp(.02 * a + .012 * b); c = q[..., None] * hexl('#c6c8ca'); save('steel_brushed', S, grade(c, '#c6c8ca', 0), h2n(a * 1.6e-6, S / N), np.clip(.33 + .045 * a + .02 * b + .02 * noise(N, 2, 12, 3), .1, 1), None, 1.)
@recipe
def steel_galvanized():
    N, S = 1024, .8; r = np.random.default_rng(2); A = cells(N, 34, 3); B = cells(N, 80, 4); g = r.normal(0, 1, 34 * 34).astype(F)[A[2]] * .7 + r.normal(0, 1, 80 * 80).astype(F)[B[2]] * .5; tx, ty = [r.normal(0, 1, 34 * 34).astype(F)[A[2]] for _ in range(2)]
    f = noise(N, 60, 500, 5, .4); n = flat(N); n[..., 0] = tx * .012 + f * .008; n[..., 1] = ty * .012; c = np.exp(.075 * blur(g, .7) + .02 * f + .03 * noise(N, 2, 12, 6))[..., None] * hexl('#b9bdc0'); save('steel_galvanized', S, grade(c, '#b9bdc0', 0), nrm(n), np.clip(.43 + .05 * g + .03 * f, .15, 1), None, 1.)
@recipe
def steel_black():
    N, S = 1024, .6; p = noise(N, 90, 420, 1, .4); m = noise(N, 2, 20, 2); c = np.exp(.03 * m + .02 * p)[..., None] * hexl('#242527'); save('steel_black', S, c, h2n(p * 7e-6, S / N), np.clip(.5 + .03 * m + .03 * p, 0, 1), None, 0.)     # powder coat
def smudged(name, hx, rough, k, seed, brush=0.):
    N, S = 1024, .5; m = noise(N, 3, 40, seed, 1.1); f = noise(N, 60, 512, seed + 1, .3); a = noise(N, 20, 512, seed + 2, .1, .012, 1) * brush; save(name, S, None, h2n(f * 2e-7 + a * 1e-6, S / N) if brush else None, np.clip(rough * np.exp(k * m + k * .3 * f + .25 * a), .03, 1), None, 1., color=hx)
@recipe
def brass(): smudged('brass', '#e3c485', .24, .16, 1, .6)
@recipe
def copper(): smudged('copper', '#e6a98c', .24, .18, 5, .5)
@recipe
def chrome(): smudged('chrome', '#d6d8da', .055, .28, 9)

# ---------- plain
def plain(name, hx, rough, tint=False, peel=0., k=.05, seed=1, **x):
    N, S = 512, .5; m = noise(N, 3, 30, seed, 1.); p = noise(N, 60, 250, seed + 1, .4)
    if tint: x['color'] = '#e7e7e7'                                              # no colour map: the tint is the colour, this is only the untinted default
    else: x['color'] = hx
    save(name, S, None, h2n(p * peel, S / N) if peel else None, np.clip(rough * np.exp(k * m + .4 * k * p), .03, 1), None, 0., tint=tint, **x)
@recipe
def ceramic_white(): plain('ceramic_white', '#efeeea', .09, k=.15)
@recipe
def plastic_white(): plain('plastic_white', '#e6e6e3', .38, peel=4e-6)
@recipe
def plastic_black(): plain('plastic_black', '#1d1d1f', .42, peel=5e-6, k=.08)
@recipe
def rubber_black(): plain('rubber_black', '#1c1c1c', .85, peel=8e-6)
@recipe
def paint_satin(): plain('paint_satin', None, .38, True, 6e-6)
@recipe
def paint_matte(): plain('paint_matte', None, .82, True, 8e-6, .03)
@recipe
def enamel(): plain('enamel', None, .13, True, 2e-6, .12)
@recipe
def paper(): plain('paper', None, .9, True, 1.2e-5, .02)

# ---------- cloth (all tintable ones are neutral; sheen gives the soft edge light)
def cloth(name, src, size, rough=.92, con=1., nk=1., sheen=.4, N=1024, rot=False, **x): photo(name, src, size, None, rough, N=N, rot=rot, con=con, nk=nk, flatten=.95, sig=.08, tint=True, sheen=sheen, **x)
@recipe
def linen(): cloth('linen', 'ph:rough_linen', .27, con=1.6, sheen=.25)
@recipe
def boucle(): cloth('boucle', 'ph:curly_teddy_natural', .34, .96, con=1.0, sheen=.5)
@recipe
def cotton(): cloth('cotton', 'ph:stretch_poplin', .29, .9, con=1.1, nk=.8, sheen=.2)
@recipe
def velvet(): cloth('velvet', 'ph:velour_velvet', .28, .8, con=1.0, sheen=1.)
@recipe
def leather(): photo('leather', 'acg:Leather028', .45, None, .46, N=1024, con=.7, nk=1., flatten=.97, sig=.04, tint=True)
@recipe
def towel(): cloth('towel', 'ph:terry_cloth', .37, .98, con=1.2, sheen=.4)
@recipe
def curtain_sheer(): cloth('curtain_sheer', 'acg:Fabric060', .4, .9, con=1.3, sheen=.3)
@recipe
def rug_wool(): cloth('rug_wool', 'acg:Carpet014', .3, .97, con=1.0, sheen=.3)
@recipe
def jute(): photo('jute', 'acg:Carpet015', .4, '#b4966a', .95, N=1024, con=.9, sat=.12, flatten=.8)
@recipe
def wicker(): photo('wicker', 'acg:Wicker010A', .24, '#b08a58', .62, N=1024, sat=.7, flatten=.6)
@recipe
def knit():
    # chunky stockinette, 24 x 32 stitches in 0.24 m: two plied yarns lean together into each V
    N, S = 1024, .24; nx, ny = 24, 32; u, v = grid(N); r = np.random.default_rng(3); wx = .10 * noise(N, 2, 9, 1); wy = .10 * noise(N, 2, 9, 2); X = u * nx + wx; Y = -v * ny + wy; h = np.full((N, N), -1., F); fib = np.zeros((N, N), F); idm = np.zeros((N, N), np.int32); fx = X - np.floor(X)
    for side in (-1, 1):
        for k in (-1, 0, 1):
            j = np.floor(Y) + k; dy = Y - j - .5; cx = fx - (.5 + side * (.245 + .21 * dy)); q = 1 - np.abs(dy / 1.02) ** 2.6 - np.abs(cx / .235) ** 2.1; hh = np.sqrt(np.clip(q, 0, 1)) * (1 - .30 * dy); ok = hh > h                       # each leg leans out; its foot lies over the one below
            tw = np.sin((dy * 1.5 + cx * 4.5 * side) * 2 * np.pi * 1.3); h = np.where(ok, hh, h); fib = np.where(ok, tw, fib); idm = np.where(ok, ((np.floor(X).astype(int) % nx) * 2 + (side + 1) // 2) * ny + (j.astype(int) % ny), idm)
    h = np.clip(h, 0, 1.3) / 1.2; f = noise(N, 90, 512, 4, .3); f2 = noise(N, 60, 500, 6, .4, 1, .25); t = r.normal(0, 1, 2 * nx * ny).astype(F)[idm]; H = blur(h + .10 * fib * h + .035 * f * h + .03 * f2, .9) * .0028
    c = np.exp(-.9 * (1 - h) ** 2 + .05 * fib * h + .05 * f + .035 * t + .04 * f2); save('knit', S, grade(np.repeat(c[..., None], 3, -1), T80, 0, con=.8, sat=0), nscale(h2n(H, S / N), .75), np.full((N, N), .97, F), np.clip(.45 + .6 * h, 0, 1), 0., tint=True, sheen=.5)

# ---------- woven rugs: a design on a grid of knots, then yarn
def weave(name, size, idx, pal, nx, ny, kind, seed, fade=.5):
    N = 2048; r = np.random.default_rng(seed); iy = (np.arange(N) * ny // N); ix = (np.arange(N) * nx // N); P = np.stack([hexl(p) for p in pal]); k = idx[np.ix_(iy, ix)]
    ab = np.stack([np.interp(np.arange(ny), np.linspace(0, ny, 97), np.r_[q, q[0]]) for q in r.normal(0, 1, (len(pal), 96))]).astype(F)       # abrash: the dye lot drifts along the warp
    col = P[k] * np.exp(.10 * ab[k, iy[:, None]])[..., None] * np.exp(.07 * r.normal(0, 1, (ny, nx)).astype(F)[np.ix_(iy, ix)])[..., None]; fy = np.arange(N) * ny / N % 1; fx = np.arange(N) * nx / N % 1
    if kind == 'flat': h = np.sin(np.pi * fy)[:, None] ** .6 * (.72 + .28 * np.cos(2 * np.pi * (fx[None] + .5 * (iy[:, None] % 2)))); dep = .0007
    else: h = (np.sin(np.pi * fy)[:, None] * np.sin(np.pi * fx)[None]) ** .5; dep = .0011
    f = noise(N, 200, 1024, seed + 1, .2); wear = np.clip(.5 + .22 * noise(N, 2, 12, seed + 2, .9) + .35 * noise(N, 20, 300, seed + 3, .6, .35, 1), 0, 1) * fade; g = lum(col)[..., None]; worn = hexl('#b9a98f') * .8; col = col * (1 - .45 * wear[..., None]) + (g * .5 + worn * .5) * .45 * wear[..., None]
    c = col * (np.exp(-.30 * (1 - h) + .07 * f))[..., None]; save(name, size, np.clip(c, 0, 1), h2n(blur((h * dep + f * 5e-5).astype(F), .7), size / N), np.full((N, N), .96, F), np.clip(.7 + .3 * h, 0, 1), 0., sheen=.25, nN=1024 if kind != 'flat' else None)
@recipe
def rug_kilim():
    # flat-woven bands on 2 m: stepped diamonds, chevrons, combs, plain stripes; vegetable-dye colours
    pal = ['#e0d2b4', '#8c3a2c', '#2d3b4c', '#b98340', '#3a2f29', '#6d7560', '#a9583b', '#c9b48f']; nx, ny = 480, 960; img = np.zeros((ny, nx), int); X, Y = np.meshgrid(np.arange(nx), np.arange(ny))
    def tri(x, p): x = x % p; return np.minimum(x, p - x)
    def big(y, h, a, b, c, d, bg, p=120):                                        # row of nested stepped diamonds with a hooked outline
        st = 6; dx = np.abs((X[:h] % p) - p // 2) // st * st / (p / 2); dy = np.abs(np.arange(h)[:, None] - h / 2) // 12 * 12 / (h / 2); q = dx + dy; o = np.full((h, nx), bg); o[q < .98] = a; o[q < .82] = b; o[q < .60] = c; o[q < .44] = d; o[q < .24] = a; o[q < .12] = bg
        q2 = ((np.abs(((X[:h] + p // 2) % p) - p // 2) // st * st) / (p / 2) + dy2(h)); o[q2 < .34] = c; o[q2 < .16] = d; img[y:y + h] = o
    def dy2(h): e = np.minimum(np.arange(h), h - 1 - np.arange(h))[:, None]; return e // 12 * 12 / (h / 2)
    def stripe(y, hs):
        for h, c in hs: img[y:y + h] = c; y += h
        return y
    def zig(y, h, a, b, p=40): o = (tri(X[:h], p) // 4 * 4 * 1.0 + np.arange(h)[:, None] // 6 * 4) // 14 % 2; img[y:y + h] = np.where(o == 0, a, b)
    def comb(y, h, a, b, p=24): t = tri(X[:h], p) // 3 * 3; img[y:y + h] = np.where(t < np.arange(h)[:, None] // 6 * 6 * (p / 2) / h, a, b)
    def small(y, h, a, b, c, p=60): q = tri(X[:h] + p // 2, p) // 5 * 5 / (p / 2); q = 1 - q + np.abs(np.arange(h)[:, None] - h / 2) // 6 * 6 / (h / 2); o = np.full((h, nx), a); o[q < .8] = b; o[q < .4] = c; img[y:y + h] = o
    y = 0
    for (A, B, C, D, G) in ((0, 1, 3, 2, 6), (3, 2, 0, 1, 5)):
        y = stripe(y, [(8, 4), (14, 7), (8, 4)]); comb(y, 24, 1, 0); y += 24; y = stripe(y, [(6, 2)]); big(y, 168, A, B, C, D, G); y += 168; y = stripe(y, [(6, 2)]); comb(y, 24, 0, 1); img[y:y + 24] = img[y:y + 24][::-1]; y += 24; y = stripe(y, [(8, 4), (14, 3), (8, 4), (18, 0)]); zig(y, 48, 2, 7); y += 48; y = stripe(y, [(18, 0), (6, 4), (10, 6), (6, 4)]); small(y, 72, 1, 0, 2); y += 72; y = stripe(y, [(6, 4), (10, 6), (6, 4)])
    y = min(y, ny); img[y:] = 7; weave('rug_kilim', 2.0 * 1, np.roll(img, 0, 0), pal, nx, ny, 'flat', 2, .45)
@recipe
def rug_persian():
    # all-over Herati field on 2 m: rosettes in a diamond of vines, palmettes and curled leaves; faded madder, indigo and ivory. Drawn large, then sampled at the knots.
    pal = ['#74292a', '#22304a', '#d8c7a3', '#b07a45', '#8fa0a4', '#4a5a49', '#a8543f', '#3b1f20']; K = 768; Q = 4; W = K * Q // 4; T = W                       # one motif cell = 0.5 m, drawn 768 px, 192 knots
    im = Image.new('P', (3 * T, 3 * T), 0); d = ImageDraw.Draw(im); tau = 2 * np.pi
    def poly(p, f):
        p = np.asarray(p); d.polygon([tuple(q) for q in p], fill=f)
    def rose(x, y, R, n, cols, ph=0.):
        for s, c in cols: t = np.linspace(0, tau, 180); q = R * s * (1 + .16 * np.abs(np.cos(n / 2 * (t + ph))) - .08); poly(np.stack([x + q * np.cos(t), y + q * np.sin(t)], 1), c)
    def leaf(x, y, a, L, w, bend, cols):
        for s, c in cols:
            t = np.linspace(0, 1, 40); cx = L * (t - .5) * (1 - (1 - s) * .35); ang = bend * (t - .5); mx = x + np.cos(a) * cx - np.sin(a) * bend * L * .25 * (4 * (t - .5) ** 2); my = y + np.sin(a) * cx + np.cos(a) * bend * L * .25 * (4 * (t - .5) ** 2); wd = w * s * np.sin(np.pi * t ** .8) * (1 + .18 * np.sin(t * 26) * (s > .9)); poly(np.r_[np.stack([mx - np.sin(a) * wd, my + np.cos(a) * wd], 1), np.stack([mx + np.sin(a) * wd, my - np.cos(a) * wd], 1)[::-1]], c)
    def palm(x, y, a, R):
        for s, c in ((1, 7), (.93, 2), (.74, 6), (.52, 1), (.30, 3)):
            t = np.linspace(-1, 1, 90); q = R * s * (.72 + .28 * np.cos(t * np.pi) + .07 * np.abs(np.sin(t * np.pi * 4.5)) * (s > .6)); th = a + t * np.pi; poly(np.stack([x + q * np.cos(th) * 1.15, y + q * np.sin(th) * .95], 1), c)
    def vine(p, w, c): d.line([tuple(q) for q in p], fill=c, width=w, joint='curve')
    for gx in range(-1, 4):
        for gy in range(-1, 4): X0, Y0, h = (gx + .5) * T, (gy + .5) * T, T / 2; q = h * .66; t = np.linspace(0, 1, 25); e = [np.stack([X0 + a * q * (1 - t) + b * q * t + 0, Y0 + c * q * (1 - t) + f_ * q * t], 1) + 9 * np.sin(t * tau * 4)[:, None] * np.array([n1, n2]) for a, b, c, f_, n1, n2 in ((1, 0, 0, 1, .7, .7), (0, -1, 1, 0, -.7, .7), (-1, 0, 0, -1, -.7, -.7), (0, 1, -1, 0, .7, -.7))]; poly(np.concatenate(e), 2); poly((np.concatenate(e) - [X0, Y0]) * .965 + [X0, Y0], 1)
    for gx in range(3):
        for gy in range(3):
            X0, Y0 = (gx + .5) * T, (gy + .5) * T; h = T / 2
            for sx in (-1, 1):
                for sy in (-1, 1):
                    t = np.linspace(0, 1, 60); wob = 16 * np.sin(t * tau); nx_, ny_ = .707 * sy, .707 * sx; p = np.stack([X0 + sx * h * .62 * t + nx_ * wob, Y0 + sy * h * .62 * (1 - t) + ny_ * wob], 1); vine(p, 9, 7); vine(p, 5, 3)
                    for q, sz in ((.25, 15), (.5, 22), (.75, 15)): i = int(q * 59); rose(p[i][0], p[i][1], sz, 5, ((1, 7), (.85, 2 if q == .5 else 4), (.4, 6)))
                    p2 = np.stack([X0 + sx * (h * .62 + (h * .38) * t), Y0 + sy * (h * .10 + h * .90 * t + 18 * np.sin(t * np.pi))], 1); vine(p2, 8, 7); vine(p2, 4, 4); leaf(X0 + sx * h * .56, Y0 + sy * h * .60, np.arctan2(sy, -sx) + .0, 215, 34, .95 * sx * sy, ((1, 7), (.88, 2), (.58, 4), (.28, 6)))
                    leaf(X0 + sx * h * .30, Y0 + sy * h * .88, sx * .5 * sy, 74, 13, .5 * sy, ((1, 7), (.8, 5))); leaf(X0 + sx * h * .88, Y0 + sy * h * .30, np.pi / 2 - .5 * sx * sy, 74, 13, -.5 * sx, ((1, 7), (.8, 5)))
                    rose(X0 + sx * h * .80, Y0 + sy * h * .78, 13, 6, ((1, 7), (.8, 3)))
            for a, x, y in ((0, h * .62, 0), (np.pi, -h * .62, 0), (np.pi / 2, 0, h * .62), (-np.pi / 2, 0, -h * .62)): palm(X0 + x, Y0 + y, a, 80)
            rose(X0, Y0, 88, 12, ((1, 7), (.95, 2), (.78, 1), (.60, 6), (.44, 2), (.28, 3), (.13, 7)))
            for i in range(8): a = i * tau / 8 + tau / 16; rose(X0 + 118 * np.cos(a), Y0 + 118 * np.sin(a), 11, 5, ((1, 7), (.8, 4 if i % 2 else 2)))
    for gx in range(4):
        for gy in range(4): rose(gx * T, gy * T, 78, 10, ((1, 7), (.94, 4), (.74, 7), (.68, 2), (.48, 0), (.26, 3)), np.pi / 10)
    r = np.random.default_rng(5); tries = 0                                            # fill the empty ground with small mirrored sprigs
    while tries < 2600:
        tries += 1; qx, qy = r.uniform(4, T / 2 - 4, 2); sz = 25 if tries < 900 else 15; A = np.asarray(im.crop((int(1.5 * T + qx - sz), int(1.5 * T + qy - sz), int(1.5 * T + qx + sz), int(1.5 * T + qy + sz))))
        if A.min() != A.max() or A[0, 0] > 1: continue
        on = A[0, 0]; kind = r.integers(4); an = r.uniform(0, tau); cc = [(2, 3), (4, 2), (3, 7), (6, 2)][kind]
        for gx in range(3):
            for gy in range(3):
                for sx in (-1, 1):
                    for sy in (-1, 1):
                        x, y = (gx + .5) * T + sx * qx, (gy + .5) * T + sy * qy; aa = np.arctan2(sy * np.sin(an), sx * np.cos(an))
                        if sz == 25: leaf(x - 9 * np.cos(aa), y - 9 * np.sin(aa), aa + .7 * sx * sy, 30, 6, .5, ((1, 5 if on == 0 else 4),)); leaf(x - 9 * np.cos(aa), y - 9 * np.sin(aa), aa - .7 * sx * sy, 30, 6, -.5, ((1, 5 if on == 0 else 4),)); rose(x + 7 * np.cos(aa), y + 7 * np.sin(aa), 12, 5, ((1, cc[0]), (.45, cc[1])))
                        else: rose(x, y, 8, 5, ((1, cc[0]), (.4, cc[1])))
    a = np.asarray(im)[T:2 * T, T:2 * T]; cell = a[::4, ::4]; f = np.tile(cell, (4, 4)); alt = f.copy(); g = np.indices(f.shape) // cell.shape[0]; m = (g[0] + g[1]) % 2 == 1; alt[m & (f == 0)] = 0; weave('rug_persian', 2.0, alt, pal, 768, 768, 'pile', 7, .5)

# ---------- ground. The terrain packs these into texture arrays, so all must match: colour ETC1S 2048, normal UASTC 1024, orm ETC1S 1024
def ground(name, src, size, target, rough=.95, **k): photo(name, src, size, target, rough, **{'nN': 1024, 'ormE': True, 'flatten': .5, 'sig': .1, **k})
@recipe
def ground_forest(): ground('ground_forest', 'ph:forest_leaves_04', 1.5, '#5b4531', sat=.7, con=1.0)
@recipe
def ground_autumn(): ground('ground_autumn', 'ph:leaves_forest_ground', 1.26, '#7d5a35', .8, con=.9)
@recipe
def ground_desert(): ground('ground_desert', 'ph:gravelly_sand', 2.48, '#bd9468', .95, con=1.1, sat=.9)
@recipe
def ground_grass(): ground('ground_grass', 'acg:Grass004', 1.4, '#53602f', .9, sat=.8)
@recipe
def ground_dry_grass(): ground('ground_dry_grass', 'ph:withered_grass', 2.0, '#9b8558', .95, con=1.1)
@recipe
def ground_rock(): ground('ground_rock', 'ph:rock_face_03', 2.7, '#837d74', .88, sat=.4, con=.95)
@recipe
def ground_pebbles(): ground('ground_pebbles', 'ph:ganges_river_pebbles', 2.16, '#827b71', .7, con=.95)
@recipe
def ground_snow(): ground('ground_snow', 'acg:Snow010A', 2.0, '#eceff3', .62, sat=.15, con=.6, flatten=.9)
@recipe
def ground_mud(): ground('ground_mud', 'ph:brown_mud', 1.3, '#58483a', .62, sat=1.2, rk=1.4)
@recipe
def ground_gravel(): ground('ground_gravel', 'acg:Gravel022', 1.5, '#87827a', .9, sat=.6)
@recipe
def ground_moss(): ground('ground_moss', 'acg:Moss002', .8, '#565f2b', .95, sat=.6, flatten=.8)
