"""Beds. Origin at the footprint centre, head at the back (+Y here, -Z in the app)."""
from cloth import *; from build import model
def T(x, y, z, rx=0, rz=0, ry=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X')
def stack(h, yb, xs, w=.72, d=.47, mat=('lib_cotton@b', 'lib_linen@a'), seed=0, tris=1300, lean=(16, 29), vol=(.0235, .0215), gap=.115, flange=(0, 0), chop=(0, .03), dw=0, squash=1.35, sheet=None, **k):
    """Pillows leaning on the headboard (its face at y = yb): one row in front of the other."""
    out = [sheetpatch(sheet[0], sheet[1], sheet[2], h, seed, mat[0])] if sheet else []; rg = random.Random(seed)
    for r in range(len(mat)):
        for i, x in enumerate(xs):
            q = fill(w - r * dw, d - r * dw, vol[r], seed=(seed + i + 2 * r) % 4, mat=mat[r], tris=tris, flange=flange[r], **k); out += prop(q, x * (1 - .04 * r) + rg.uniform(-.015, .015), yb - r * gap - rg.uniform(0, .012), h, lean=lean[r] + rg.uniform(-3, 3), rz=rg.uniform(-4, 4), roll=rg.uniform(-2, 2), chop=chop[r] * rg.uniform(.6, 1.2), slump=.3, squash=squash)
    return out
@model('bed_queen')
def bed_queen(n):
    """Low oak frame with a spindle headboard, stonewashed linen folded back, wool throw."""
    mw, ml, h = 1.53, 2.03, .50; fw, fl = 1.60, 2.085; yb = ml / 2 + .012; o = 'lib_oak_light'; P = []
    cy = -.02   # mattress centre in the frame
    # frame: rails with a shadow gap above, legs set in, slats hidden by the mattress
    for s in (-1, 1): P.append(rbox(.032, fl - .02, .15, x=s * (fw / 2 - .016), y=cy, z=.16, mat=o, bevel=.004))
    P += [rbox(fw - .066, .032, .15, y=cy - fl / 2 + .026, z=.16, mat=o, bevel=.004), rbox(fw - .07, fl - .06, .02, y=cy, z=.235, mat=o)]
    for s in (-1, 1): P += [rbox(.055, .055, .16, x=s * (fw / 2 - .10), y=cy - fl / 2 + .12, mat=o, bevel=.006, taper=(.72, .72)), rbox(.05, .042, .98, x=s * (fw / 2 - .025), y=1.055, mat=o, bevel=.008, seg=3)]
    P += [rbox(fw + .0, .05, .055, y=1.055, z=.965, mat=o, bevel=.014, seg=3), rbox(fw - .1, .03, .05, y=1.055, z=.40, mat=o, bevel=.006)]
    for x in np.linspace(-fw / 2 + .10, fw / 2 - .10, 15): P.append(rod((x, 1.055, .445), (x, 1.055, .97), .0095, o, seg=10))
    m = mattress(mw, ml, .245, h - .245).at(y=cy); head = rbox(fw, .05, 1.02, y=1.058, mat=o); base = rbox(fw, fl, .15, y=cy, z=.16, mat=o)
    d = [q for q in duvet(mw, ml, h, [m.at(y=-cy), base.at(y=-cy)], yf=.34, flap=.30, skew=.05, side=.20, foot=.20, corner=.22, mats=('lib_linen@a', 'lib_linen@a'), seed=1)]; d = group(d, y=cy)
    pl = stack(h, 1.03, (-.37, .37), seed=3, sheet=(mw, 0.16, ml / 2 - .02 - .02))
    def lay(u, v): return u, v - .62 + .02 * np.sin(u * 2.5) + .05 * u, 0 * u + h + .12
    th = throw(1.98, .56, [m, base] + d, lay, seed=2, mat='lib_knit@c', fringe=.07, tris=2000, res=.02, shrink=0, big=.005, small=0, bend=.8, smooth=5, t=.009)
    d = cull(d, [m, base] + d + th); th = cull(th, [m] + d + th); save(n, P + [m] + d + pl + th, 'bed', ['queen', 'oak', 'linen'], tints=dict(a='#d9d1c3', b='#f1eee7', c='#8c6f58'), top=round(h, 2), proxy=700)

def mid(frame, *rest):
    """Centre everything on the frame's footprint."""
    lo = np.min([p.lo for p in frame], 0); hi = np.max([p.hi for p in frame], 0); return [p.at(-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2) for L in (frame, *rest) for p in L]
def slats(mw, ml, z, mat, n=12): return [rbox(mw, .07, .018, y=y, z=z, mat=mat, bevel=.002, seg=1) for y in np.linspace(-ml / 2 + .06, ml / 2 - .06, n)]
def lay_at(h, y, k=.05, wave=.02, x0=0): return lambda u, v: (u + x0, v + y + wave * np.sin(u * 2.5) + k * u, 0 * u + h + .12)

@model('bed_queen_b')
def bed_queen_b(n):
    """Walnut platform with a floating base and a two-panel headboard; crisp white cotton, chunky knit thrown across one corner."""
    mw, ml, h = 1.53, 2.03, .47; w = 'lib_walnut'; fw = 1.68; F = []
    F += [rbox(fw - .5, ml - .5, .13, y=.02, mat='lib_plastic_black', bevel=.004), rbox(fw, ml + .10, .045, z=.13, y=-.01, mat=w, bevel=.006, grain='y')]
    for s in (-1, 1): F.append(rbox(.022, ml + .06, .075, x=s * (fw / 2 - .035), y=-.01, z=.175, mat=w, bevel=.003))
    F.append(rbox(fw - .07, .022, .075, y=-ml / 2 - .03, z=.175, mat=w, bevel=.003)); yb = ml / 2 + .02
    tilt = lambda p: p.xf(T(0, yb + .02, .19, -7)) 
    for s in (-1, 1): F.append(tilt(rbox(fw / 2 - .004, .026, .66, x=s * fw / 4, mat=w, bevel=.006, seg=3, grain='x')))
    F += [tilt(rbox(.05, .03, .60, x=s * .42, y=.029, mat=w, bevel=.004)) for s in (-1, 1)]
    m = mattress(mw, ml, .25, h - .25); base = rbox(fw, ml + .1, .12, y=-.01, z=.13)
    d = duvet(mw, ml, h, [m, base], yf=.52, flap=.22, side=.17, foot=.16, skew=-.03, seed=6, corner=.2, mats=('lib_cotton@a', 'lib_cotton@a'), big=.026)
    pl = stack(h, yb + .015, (-.38, .38), seed=1, sheet=(mw, 0.36, ml / 2 - .02), mat=('lib_cotton@a', 'lib_cotton@a'), lean=(19, 31), flange=(.0, .0))
    c, s = math.cos(.42), math.sin(.42); lay = lambda u, v: (.42 + u * c - v * s, -.52 + u * s + v * c, 0 * u + h + .13)
    th = throw(1.35, .86, [m, base] + d, lay, seed=9, mat='lib_knit@c', t=.013, res=.024, tris=2000, shrink=0, big=.02, small=0, bend=.9, smooth=3, fringe=.05)
    d = cull(d, [m, base] + d + th); th = cull(th, [m] + d + th); save(n, mid(F, [m.m('lib_cotton@a')], d, pl, th), 'bed', ['queen', 'walnut', 'white'], tints=dict(a='#f1efe9', c='#b9a88f'), top=round(h, 2), proxy=700)

@model('bed_king')
def bed_king(n):
    """Upholstered king: channelled headboard with soft wings, linen in two tones, three cushions."""
    mw, ml, h = 1.93, 2.03, .53; u = 'lib_boucle@b'; fw = 2.06; F = []
    for s in (-1, 1): F.append(pad(.06, ml + .03, .22, r=.024, mat=u, x=s * (fw / 2 - .03), y=-.01, z=.09, n=(1, 12, 1), seg=2, crown=(.004, 0, 0), wob=.002))
    F.append(pad(fw, .06, .22, r=.024, mat=u, y=-ml / 2 - .035, z=.09, n=(12, 1, 1), seg=2, crown=(0, .004, 0), wob=.002)); yb = ml / 2 + .02; k = 9
    for i in range(k): cw = (fw + .06) / k; F.append(pad(cw - .001, .11, 1.0, r=.045, mat=u, x=(i - (k - 1) / 2) * cw, y=yb + .055, z=.09, n=(2, 1, 6), seg=2, crown=(0, .012, .006), wob=.003, seed=i))
    F += [rbox(.05, .05, .09, x=s * (fw / 2 - .12), y=y, mat='lib_walnut', bevel=.006) for s in (-1, 1) for y in (-ml / 2 + .1, ml / 2 - .1)]
    m = mattress(mw, ml, .27, h - .27); base = rbox(fw, ml + .08, .22, y=-.03, z=.09)
    d = duvet(mw, ml, h, [m, base], yf=.38, flap=.30, side=.21, foot=.20, skew=.04, seed=11, corner=.22, mats=('lib_linen@a', 'lib_cotton'), tris=8600, res=.023)
    pl = stack(h, yb + .01, (-.455, .455), w=.82, d=.48, vol=(.029, .0265), seed=2, sheet=(mw, 0.22, ml / 2 - .02), mat=('lib_cotton', 'lib_linen@a'))
    cu = []
    for x, wd, dd, v, mt, ln, rz, sd in ((-.24, .46, .46, .0125, 'lib_velvet@c', 34, -5, 3), (.22, .46, .46, .0125, 'lib_velvet@c', 34, 6, 1), (0, .60, .32, .009, 'lib_boucle@b', 42, 1, 2)): cu += prop(fill(wd, dd, v, seed=sd, mat=mt, tris=560), x, yb - .235 - (.08 if wd > .5 else 0), h, lean=ln, rz=rz, chop=.02 if wd < .5 else 0, squash=1.35)
    th = throw(2.36, .60, [m, base] + d, lay_at(h, -.66, .03), seed=12, mat='lib_knit@c', t=.01, res=.024, tris=1600, shrink=0, big=.006, small=0, bend=.8, smooth=4)
    d = cull(d, [m, base] + d + th); th = cull(th, [m] + d + th); save(n, mid(F, [m.m('lib_cotton')], fit(d + th + pl, x=1.098, y0=-1.103), cu), 'bed', ['king', 'upholstered', 'linen'], tints=dict(a='#c9c0b1', b='#ddd5c8', c='#8a5a44'), top=round(h, 2), proxy=800)

@model('bed_double')
def bed_double(n):
    """Slim black steel frame for a small room; striped-free plain cotton, folded blanket. Covers are tucked close: at most 1.45 m wide."""
    mw, ml, h = 1.37, 1.90, .50; k = 'lib_steel_black'; fw = 1.41; F = []; r = .0125; yb = ml / 2 + .02
    for s in (-1, 1): F += [rod((s * (fw / 2 - r), yb + r, 0), (s * (fw / 2 - r), yb + r, .90), .015, k), rod((s * (fw / 2 - r), -ml / 2 - .005, 0), (s * (fw / 2 - r), -ml / 2 - .005, .44), .015, k), rbox(.025, ml, .05, x=s * (fw / 2 - r), z=.23, mat=k, bevel=.003)]
    F.append(sweep(fillet([(-fw / 2 + r, yb + r, .88), (-fw / 2 + r, yb + r, .985), (fw / 2 - r, yb + r, .985), (fw / 2 - r, yb + r, .88)], .06), .015, k, seg=12))
    F += [rod((-fw / 2 + r, yb + r, z), (fw / 2 - r, yb + r, z), .009, k) for z in (.62,)] + [rod((x, yb + r, .62), (x, yb + r, .975), .0065, k, seg=8) for x in np.linspace(-fw / 2, fw / 2, 12)[1:-1]] + [rod((-fw / 2 + r, -ml / 2 - .005, z), (fw / 2 - r, -ml / 2 - .005, z), .010, k) for z in (.255, .43)] + slats(mw, ml, .245, 'lib_oak_light', 11)
    m = mattress(mw, ml, .235, h - .235); base = rbox(fw, ml + .04, .05, z=.23)
    d = duvet(mw, ml, h, [m, base, rod((-fw / 2, -ml / 2 - .005, .43), (fw / 2, -ml / 2 - .005, .43), .016)], yf=.36, flap=.26, side=.13, foot=.10, seed=21, corner=.2, skew=-.05, mats=('lib_cotton@a', 'lib_cotton@b'), tris=9500)
    pl = stack(h, yb, (-.325, .325), w=.62, d=.46, vol=(.0195, .018), seed=3, sheet=(mw, 0.20, ml / 2 - .02), mat=('lib_cotton@b', 'lib_cotton@a'))
    th = throw(1.62, .50, [m, base] + d, lay_at(h, -.56, -.04), seed=22, mat='lib_knit@c', t=.009, res=.02, tris=1700, shrink=0, big=.006, small=0, bend=.8, smooth=4)
    d = cull(d, [m, base] + d + th); th = cull(th, [m] + d + th); save(n, mid(F, [m], fit(d + th + pl, x=.722, y0=-1.10)), 'bed', ['double', 'steel', 'small'], tints=dict(a='#b9c0bd', b='#f3f1eb', c='#c98d4e'), top=round(h, 2), proxy=700)

@model('bed_platform_queen')
def bed_platform(n):
    """The container bed: raised deck at 0.75 m, four deep drawers in the right-hand (+X) long side beside an open step bay at the foot corner, flat drawer fronts at the foot.
    Fronts sit back under the deck and the covers are tucked in, so nothing at all passes 1.60 x 2.10 m; it can stand in an alcove."""
    mw, ml, H = 1.53, 2.00, .75; h = H + .20; w = 'lib_plywood_birch'; fw, fl = 1.60, 2.10; F = []; g = .004; t = .018; y0, y1, x1 = -fl / 2, fl / 2, fw / 2; k = 'lib_plastic_black'; pt = 'lib_paint_satin@b'; zb = .07; hh = H - .024 - zb - t   # height between base board and deck
    F += [rbox(fw - .12, fl - .12, zb, mat=k, bevel=0), rbox(fw, fl, .024, z=H - .024, mat=w, bevel=.003, grain='y'), rbox(fw, fl, t, z=zb, mat=w, bevel=.002, grain='y')]; z0 = zb + t; sb, sd = .36, .42   # step bay: 0.36 along the side, 0.42 deep
    F += [rbox(t, fl - .01, hh, x=-x1 + t / 2, z=z0, mat=w, bevel=.002, grain='y'), rbox(fw, t, hh, y=y1 - t / 2, z=z0, mat=w, bevel=.002)]
    F += [rbox(sd, t, hh, x=x1 - sd / 2, y=y0 + sb, z=z0, mat=w, bevel=.002), rbox(t, sb, hh, x=x1 - sd, y=y0 + sb / 2, z=z0, mat=w, bevel=.002, grain='y'), rbox(sd, t, hh, x=x1 - sd / 2, y=y0 + t / 2, z=z0, mat=w, bevel=.002)]
    F += [rbox(sd - .012, sb - .02, .026, x=x1 - sd / 2 + .004, y=y0 + sb / 2, z=z, mat=w, bevel=.006, seg=3, grain='y') for z in (.265, .50)]
    F.append(rbox(fw - .09, fl - sb - .06, hh, x=-.01, y=y0 + sb + (fl - sb - .06) / 2 + .005, z=z0, mat=k, bevel=0)); F.append(rbox(fw - sd - .03, sb, hh, x=-sd / 2, y=y0 + sb / 2 + .045, z=z0, mat=k, bevel=0))
    L = fl - sb - 2 * t - .004; dw = (fw - sd - t) / 2; dh = hh / 2
    for j in range(2):
        z = z0 + dh * j
        for i in range(2):
            y = y0 + sb + t / 2 + .002 + L / 2 * (i + .5); F += [rbox(.019, L / 2 - g, dh - g, x=x1 - .0275, y=y, z=z + g / 2, mat=pt, bevel=.002), rbox(.014, .20, .012, x=x1 - .0105, y=y, z=z + dh - .055, mat='lib_brass', bevel=.003)]
            x = -x1 + t + dw * (i + .5); F += [rbox(dw - g, .019, dh - g, x=x, y=y0 + .0275, z=z + g / 2, mat=pt, bevel=.002), rbox(.16, .014, .012, x=x, y=y0 + .0105, z=z + dh - .055, mat='lib_brass', bevel=.003)]
    F.append(rbox(fw, .024, .52, y=y1 - .012, z=H, mat=w, bevel=.004)); cy = y1 - .032 - ml / 2; m = mattress(mw, ml, .20, H, mat='lib_cotton'); deck = rbox(fw, fl, .1, y=-cy, z=H - .1)
    d = duvet(mw, ml, h, [m, deck], yf=.42, flap=.30, side=.05, foot=.04, seed=31, corner=.12, skew=.04, mats=('lib_linen@a', 'lib_linen@a'), th=.042)
    pl = stack(h, ml / 2 + .006, (-.37, .37), seed=0, sheet=(mw, 0.26, ml / 2 - .02), lean=(20, 34), mat=('lib_cotton', 'lib_linen@a')); th = throw(1.56, .55, [m, deck] + d, lay_at(h, -.58, .06), seed=32, mat='lib_knit@c', t=.009, res=.02, tris=1700, shrink=0, big=.008, small=0, bend=.8, smooth=3)
    d = cull(d, [m, deck] + d + th); th = cull(th, [m] + d + th); B = fit([m] + d + th + pl, x=x1 - .002, y0=y0 - cy + .002, y1=y1 - cy - .024); save(n, F + group(B, y=cy), 'bed', ['queen', 'platform', 'storage', 'container'], tints=dict(a='#cdc6ba', b='#5d6b62', c='#d9a441'), top=H, proxy=800)

@model('bed_single')
def bed_single(n):
    """Pine single with rounded posts, cotton cover in the accent colour."""
    mw, ml, h = .92, 1.90, .47; o = 'lib_oak_light'; fw = 1.00; F = []; yb = ml / 2 + .012
    for s in (-1, 1): F += [rbox(.045, .045, .80, x=s * (fw / 2 - .0225), y=yb + .022, mat=o, bevel=.012, seg=3), rbox(.045, .045, .46, x=s * (fw / 2 - .0225), y=-ml / 2 - .03, mat=o, bevel=.012, seg=3), rbox(.024, ml + .02, .12, x=s * (fw / 2 - .02), z=.19, mat=o, bevel=.005)]
    F += [rbox(fw - .06, .022, .22, y=yb + .022, z=.55, mat=o, bevel=.006, seg=3), rbox(fw - .06, .022, .10, y=yb + .022, z=.38, mat=o, bevel=.006), rbox(fw - .06, .022, .20, y=-ml / 2 - .03, z=.19, mat=o, bevel=.006)] + slats(mw - .04, ml, .22, o, 10)
    m = mattress(mw, ml, .21, h - .21); base = rbox(fw, ml + .1, .1, z=.2); ft = rbox(fw, .045, .46, y=-ml / 2 - .03)
    d = duvet(mw, ml, h, [m, base, ft], yf=.42, flap=.28, side=.17, foot=.0, seed=41, corner=.08, mats=('lib_cotton@a', 'lib_cotton@b'), tris=8000, skew=.05)
    pl = stack(h, yb, (0,), w=.70, d=.47, vol=(.023, .021), seed=1, sheet=(mw, 0.26, ml / 2 - .02), mat=('lib_cotton@b', 'lib_cotton@a'), lean=(20, 33)); th = throw(1.30, .45, [m, base] + d, lay_at(h, -.55, .05), seed=42, mat='lib_knit@c', t=.009, tris=1500, shrink=0, big=.006, small=0, bend=.8, smooth=3, fringe=.05)
    d = cull(d, [m, base] + d + th); th = cull(th, [m] + d + th); save(n, mid(F, [m], fit(d + th, x=.524, y0=-ml / 2 - .05), pl), 'bed', ['single', 'oak'], tints=dict(a='#8fa3a8', b='#f3f0e8', c='#e2d6c2'), top=round(h, 2), proxy=600)

@model('bed_kid')
def bed_kid(n):
    """Low house-frame bed for a child."""
    mw, ml, h = .80, 1.60, .34; o = 'lib_pine_boards'; fw = .88; a, b = fw / 2 - .02, ml / 2 + .03; F = []; t = .04
    for y in (-b, b):
        for s in (-1, 1): F += [rbox(t, t, 1.12, x=s * a, y=y, mat=o, bevel=.005), beam((s * a, y, 1.10), (0, y, 1.46), t, t, o, bevel=.005, up=(0, 1, 0))]
        F.append(rbox(fw - .08, .022, .09, y=y, z=.13, mat=o, bevel=.004))
    F += [rbox(t, 2 * b + t, t, z=1.44, mat=o, bevel=.005)] + [rbox(t, 2 * b - t, t, x=s * a, z=1.085, mat=o, bevel=.005) for s in (-1, 1)] + [rbox(.022, 2 * b - t, .10, x=s * a, z=.13, mat=o, bevel=.004) for s in (-1, 1)]
    F += [rbox(fw - .08, .018, .07, y=b, z=z, mat=o, bevel=.006) for z in (.42, .54)] + [rbox(.018, .75, .07, x=-a, y=b - .40, z=z, mat=o, bevel=.006) for z in (.42, .54)] + [rbox(.022, t, .5, x=-a, y=b - .775, z=.14, mat=o, bevel=.004)] + slats(mw - .02, ml, .16, o, 9)
    m = mattress(mw, ml, .16, h - .16); base = rbox(fw, 2 * b, .1, z=.13); wall = [rbox(.02, 1.7, .7, x=-a - .005, y=0), rbox(1, .03, .5, y=-b)]
    d = duvet(mw, ml, h, [m, base, wall[1]], yf=.26, flap=.24, side=.07, foot=-.02, seed=51, corner=.08, mats=('lib_cotton@a', 'lib_cotton@b'), tris=6500, th=.034, skew=.06)
    pl = stack(h, b - .02, (0,), w=.58, d=.40, vol=(.0145, .012), seed=2, mat=('lib_cotton@b',), lean=(38,)); cu = prop(fill(.36, .36, .0065, seed=1, mat='lib_boucle@c', tris=700), .12, b - .19, h, lean=42, rz=12, squash=1.35)
    d = cull(d, [m, base] + d); save(n, F + [m] + fit(d, x=.439) + pl + cu, 'bed', ['kid', 'house'], tints=dict(a='#a9bfb4', b='#f5f1e6', c='#d98c6a'), top=h, proxy=700)

def bunk_bedding(ml, h, seed, a, b, mw=.90, side=-.015, foot=-.02, rail=None, tris=5200, lean=30, white='lib_cotton@b'):
    m = mattress(mw, ml, .15, h - .15, mat=white, seed=seed); d = duvet(mw, ml, h, [m] + (rail or []), yf=.36, flap=.26, side=side, foot=foot, seed=seed, corner=.07, mats=(a, b), tris=tris, th=.036, skew=.05, res=.023); d = cull(d, [m] + d); return [m] + d + stack(h, ml / 2 + .0, (0,), w=.66, d=.44, vol=(.018, .016), seed=seed % 4, sheet=(mw, .20, ml / 2 - .02), mat=(b,), lean=(lean,), tris=1200)
@model('bunk_bed')
def bunk_bed(n):
    """Timber bunk with a ladder at the right of the foot end and two different covers."""
    mw, ml = .90, 1.95; o = 'lib_oak_light'; fw = 1.00; b = ml / 2 + .035; a = fw / 2 - .03; H = 1.62; h1, h2 = .42, 1.28; F = []
    for s in (-1, 1):
        for y in (-b, b): F.append(rbox(.06, .06, H, x=s * a, y=y, mat=o, bevel=.008, seg=3))
        for z, hh in ((h1 - .19, .13), (h2 - .19, .13)): F.append(rbox(.026, 2 * b - .06, hh, x=s * a, z=z, mat=o, bevel=.005))
    for y in (-b, b):
        for z in (h1 - .19, h2 - .19): F.append(rbox(fw - .12, .026, .13, y=y, z=z, mat=o, bevel=.005))
        F += [rbox(fw - .12, .02, .075, y=y, z=z, mat=o, bevel=.006, seg=3) for z in (h1 + .06, h2 + .06, h2 + .20)]
    F += [rbox(.02, 2 * b - .06, .075, x=-a, z=z, mat=o, bevel=.006, seg=3) for z in (h2 + .06, h2 + .20)]; ly = -b + .62   # guard on the open side leaves room for the ladder
    F += [rbox(.02, b - ly - .03, .075, x=a, y=(b + ly) / 2 - .015, z=z, mat=o, bevel=.006, seg=3) for z in (h2 + .06, h2 + .20)] + [rbox(.05, .045, .52, x=a, y=ly, z=h2 - .19, mat=o, bevel=.006)]
    lx = a + .055; F += [rbox(.028, .06, H - .06, x=lx, y=y, mat=o, bevel=.008, seg=3) for y in (-b + .09, ly - .05)] + [rod((lx, -b + .09, z), (lx, ly - .05, z), .0165, o, seg=12) for z in (.27, .52, .77, 1.02, 1.27)]
    F += slats(mw, ml, h1 - .17, o, 9) + slats(mw, ml, h2 - .17, o, 9)
    B = bunk_bedding(ml, h1, 61, 'lib_cotton@a', 'lib_cotton@b') + bunk_bedding(ml, h2, 62, 'lib_cotton@c', 'lib_cotton@b')
    save(n, mid(F, fit(B, x=.499, y0=-b - .03, y1=b + .03)), 'bed', ['bunk', 'kids', 'oak'], tints=dict(a='#6f8b8c', b='#f3f0e8', c='#d0906a'), top=h1, proxy=900)

@model('bunk_built_in')
def bunk_built_in(n):
    """Two built-in berths across a container's width: 2.05 long (x) by 0.95 deep, 2.35 tall, open to the front; curtains, shelves, steps in the end panel."""
    L, D, H = 2.05, .93, 2.35; t = .025; w = 'lib_plywood_birch'; pt = 'lib_paint_satin'; h1, h2 = .50, 1.50; F = []; x = L / 2
    F += [rbox(t, D, H, x=s * (x - t / 2), mat=w, bevel=.002, grain='z') for s in (-1, 1)] + [rbox(L - 2 * t, .012, H - .01, y=D / 2 - .006, mat=pt, bevel=0), rbox(L - 2 * t, D - .012, t, y=-.006, z=H - t, mat=w, bevel=.002)]
    for h in (h1, h2): F += [rbox(L - 2 * t, D - .015, t, z=h - .15 - t, y=-.006, mat=w, bevel=.002), rbox(L - 2 * t, .024, .20, y=-D / 2 + .012, z=h - .165, mat=w, bevel=.006, seg=3)]
    # drawers under the lower berth
    for i in range(2): xx = (i - .5) * (L - 2 * t) / 2; F += [rbox((L - 2 * t) / 2 - .004, .019, .245, x=xx, y=-D / 2 + .012, z=.07, mat=pt, bevel=.002), rbox(.18, .014, .012, x=xx, y=-D / 2 - .002 + .004, z=.262, mat='lib_brass', bevel=.003)]
    F += [rbox(L - 2 * t, .02, .07, y=-D / 2 + .05, mat='lib_plastic_black', bevel=0), rbox(L - 2 * t, .02, .26, y=-D / 2 + .04, z=.06, mat='lib_plastic_black', bevel=0)]
    # upper guard and ladder rungs at the right
    F += [rbox(1.40, .022, .11, x=-x + t + .70, y=-D / 2 + .013, z=h2 + .13, mat=w, bevel=.006, seg=3)] + [rbox(.035, .022, .24, x=-x + t + q, y=-D / 2 + .013, z=h2 + .0, mat=w, bevel=.004) for q in (.03, .70, 1.38)]
    lx = x - t - .02; F += [rbox(.036, .03, h2 + .30, x=q, y=-D / 2 + .016, mat='lib_steel_black', bevel=.004) for q in (lx - .40, lx - .0)] + [rod((lx - .40, -D / 2 + .018, z), (lx, -D / 2 + .018, z), .013, 'lib_steel_black', seg=10) for z in (.30, .55, .80, 1.05, 1.30, 1.55)]
    for h in (h1, h2): F += [rbox(L - 2 * t - .5, .12, .018, x=-.2, y=D / 2 - .072, z=h + .50, mat=w, bevel=.003), rbox(L - 2 * t - .5, .012, .04, x=-.2, y=D / 2 - .13, z=h + .50, mat=w, bevel=.003)]
    B = []; R = lambda ps: [p.xf(T(0, 0, 0, 0, 90)) for p in ps]   # berth lies along x, head at the left
    mw, ml = .86, 1.96
    for h, sd, c in ((h1, 71, 'lib_cotton@a'), (h2, 72, 'lib_cotton@c')): B += fit([p.at(y=.012) for p in R(bunk_bedding(ml, h, sd, c, 'lib_cotton', mw=mw, side=-.02, foot=-.03, lean=26, white='lib_cotton'))], x=.996, y0=-D / 2 + .026, y1=D / 2 - .014)
    for z, zt in ((h1 + .06, h2 - .205), (h2 + .28, H - .045)):
        F.append(rod((-x + t, -D / 2 + .05, zt), (x - t, -D / 2 + .05, zt), .006, 'lib_brass', seg=8)); B.append(curtain(.21, zt - z, zt, seed=int(z * 10), mat='lib_linen@b', x=-x + t + .165, y=-D / 2 + .055, tris=1500, flat=.62, amp=.032))
    save(n, group(F + B, y=.010), 'bed', ['bunk', 'built-in', 'kids'], tints=dict(a='#5f7f86', b='#b7b29f', c='#c9835c'), top=h1, proxy=1100)

@model('murphy_queen')
def murphy_queen(n):
    """Wall bed folded down out of its cabinet: 1.70 wide, 2.20 tall, 0.42 deep; upper lockers and a niche behind the pillows."""
    mw, ml, h = 1.53, 2.03, .52; W, H, D = 1.70, 2.20, .42; w = 'lib_oak_light'; pt = 'lib_paint_satin@b'; t = .022; F = []; back = ml / 2 + .05; cy = back - D / 2
    F += [rbox(t, D, H, x=s * (W / 2 - t / 2), y=cy, mat=w, bevel=.002, grain='z') for s in (-1, 1)] + [rbox(W, D, t, y=cy, z=H - t, mat=w, bevel=.002), rbox(W - 2 * t, .012, H - .02, y=back - .006, mat=pt, bevel=0), rbox(W - 2 * t, D - .02, t, y=cy, z=.0, mat=w, bevel=.002)]
    zb = 1.62; F += [rbox(W - 2 * t, D - .03, t, y=cy + .01, z=zb, mat=w, bevel=.002)] + [rbox((W - 2 * t) / 3 - .004, .019, H - t - zb - t - .006, x=(i - 1) * (W - 2 * t) / 3, y=back - D + .011, z=zb + t + .003, mat=pt, bevel=.002) for i in range(3)] + [rbox(W - 2 * t, .19, .022, y=back - .107, z=1.12, mat=w, bevel=.003)]
    # the bed leaf: underside is the cabinet front when shut
    F += [rbox(mw + .06, 1.98, .022, y=-ml / 2 + .97, z=h - .25, mat=w, bevel=.003, grain='x')] + [rbox(.026, 1.98, .11, x=s * (mw / 2 + .022), y=-ml / 2 + .97, z=h - .228, mat='lib_steel_black', bevel=.004) for s in (-1, 1)] + [rbox(mw + .06, .026, .11, y=-ml / 2 - .03, z=h - .228, mat='lib_steel_black', bevel=.004)]
    F += [sweep(curve([(s * .55, -ml / 2 + .10, h - .25), (s * .55, -ml / 2 + .06, .10), (s * .55, -ml / 2 + .055, .012), (s * .40, -ml / 2 + .055, .012)], 14), .012, 'lib_steel_black', seg=8) for s in (-1, 1)] + [rod((-.41, -ml / 2 + .055, .012), (.41, -ml / 2 + .055, .012), .012, 'lib_steel_black')]
    m = mattress(mw, ml, .22, h - .22); base = rbox(mw + .06, ml, .11, z=h - .235); 
    d = duvet(mw, ml, h, [m, base], yf=.30, flap=.30, side=.13, foot=.13, skew=-.04, seed=81, corner=.16, mats=('lib_linen@a', 'lib_cotton@c'))
    pl = stack(h, back - .02, (-.36, .36), w=.68, d=.46, vol=(.022, .020), seed=2, sheet=(mw, 0.14, ml / 2 - .02), mat=('lib_cotton@c', 'lib_linen@a'), lean=(20, 33))
    d = cull(d, [m, base] + d); save(n, mid(F, [m.m('lib_cotton@c')], fit(d + pl, x=W / 2 - .002, y0=back - 2.198)), 'bed', ['queen', 'murphy', 'wall bed'], tints=dict(a='#bfb6a6', b='#8b9a8c', c='#f2efe8'), top=round(h, 2), proxy=900)

@model('daybed')
def daybed(n):
    """Daybed along the wall (long side against it): oak frame, mattress cover, bolsters and back cushions; sleeps one, seats three."""
    L, D, h = 2.04, .92, .45; o = 'lib_oak_light'; F = []; a = L / 2 - .025; b = D / 2 - .025
    for s in (-1, 1):
        for y, hh in ((-b, .62), (b, .74)): F.append(rbox(.045, .045, hh, x=s * a, y=y, mat=o, bevel=.012, seg=3))
        F += [rbox(.028, D - .09, .035, x=s * a, z=.565, mat=o, bevel=.010, seg=3), rbox(.026, D - .08, .09, x=s * a, z=.19, mat=o, bevel=.004)] + [rbox(.016, .022, .30, x=s * a, y=y, z=.275, mat=o, bevel=.004) for y in np.linspace(-b + .12, b - .12, 6)]
    F += [rbox(L - .09, .026, .09, y=s * b, z=.19, mat=o, bevel=.004) for s in (-1, 1)] + [rbox(L - .08, .028, .045, y=b, z=.68, mat=o, bevel=.010, seg=3)] + [rbox(.022, .016, .42, x=x, y=b, z=.275, mat=o, bevel=.004) for x in np.linspace(-a + .11, a - .11, 17)]
    M = group(boxcushion(L - .11, D - .165, .19, seed=4, mat='lib_linen@a', tris=4200, res=.03, piping=(.004, 90), crown=.010, bulge=1.0), z=.255)
    top = .255 + .205; B = []
    for i, x in enumerate((-.62, 0, .62)): B += prop(fill(.62, .46, .024, seed=i, mat='lib_linen@a', tris=1200, res=.015), x, b - .05, top - .015, lean=15, rz=(-2, 1, 2)[i], squash=1.3, chop=.012)
    from m_sofas import scatter
    B += scatter([(-.70, .46, .46, .0125, 'lib_velvet@b', 30, -10, 3, .03, .16, 1), (.72, .46, .46, .0125, 'lib_boucle@c', 30, 12, -3, .02, .15, 3), (.42, .56, .32, .0085, 'lib_velvet@b', 36, 4, 0, 0, .19, 2)], b - .05, top - .01)
    save(n, F + M + B, 'bed', ['daybed', 'sofa', 'oak'], tints=dict(a='#d5cdbf', b='#a65f45', c='#ece6da'), top=round(top, 2), proxy=700)

@model('crib')
def crib(n):
    """Cot 1.32 x 0.70 with rounded slats and a knitted blanket over the end."""
    mw, ml, h = .60, 1.20, .42; o = 'lib_oak_light'; pt = 'lib_paint_satin@b'; b, a = ml / 2 + .035, mw / 2 + .03; F = []
    for s in (-1, 1):
        for y in (-b, b): F.append(rbox(.042, .042, .86, x=s * a, y=y, mat=o, bevel=.012, seg=3))
        F += [rbox(.026, 2 * b - .04, .04, x=s * a, z=z, mat=pt, bevel=.010, seg=3) for z in (.22, .80)] + [rod((s * a, y, .25), (s * a, y, .81), .0085, pt, seg=8) for y in np.linspace(-b + .085, b - .085, 14)]
    for y in (-b, b): F += [rbox(2 * a - .04, .024, .60, y=y, z=.23, mat=pt, bevel=.008, seg=3)]
    F.append(rbox(mw, ml, .02, z=.27, mat=o)); m = mattress(mw, ml, .12, .30, mat='lib_cotton@a'); ends = [rbox(2 * a, .026, .62, y=-b, z=.22)]
    ln, f = along([(-.52, .47), (-b + .02 + .0, .47), (-b + .015, .86), (-b - .03, .86), (-b - .035, .58)]); lay = lambda u, v: (v * .96 + .02, f(-u)[0], f(-u)[1])
    th = throw(ln, .46, ends + [m], lay, seed=3, mat='lib_knit@c', t=.007, tris=1600, res=.018, shrink=0, big=.006, small=0, bend=.8, smooth=3)
    cu = prop(fill(.28, .28, .0035, seed=2, mat='lib_boucle@c', tris=600), .1, b - .03, h, lean=24, rz=8, squash=1.35)
    save(n, F + [m] + th + cu, 'bed', ['crib', 'baby'], tints=dict(a='#f6f3ec', b='#eeeae1', c='#c4a98a'), top=h, proxy=800)
