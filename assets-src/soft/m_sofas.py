"""Sofas. Origin at the footprint centre, front towards -Y here (+Z in the app)."""
from cloth import *; from build import model
def T(x, y, z, rx=0, rz=0, ry=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X')
def scatter(items, yb, h):
    """Loose cushions: (x, size w, d, vol, material, lean, rz, roll, chop, forward, seed)."""
    out = []
    for x, w, d, vol, mat, lean, rz, roll, chop, fwd, seed in items: out += prop(fill(w, d, vol, seed=seed, mat=mat, tris=900, res=.0125), x, yb - fwd, h, lean=lean, rz=rz, roll=roll, chop=chop, squash=1.35)
    return out
@model('sofa_200')
def sofa_200(n):
    """Slim-armed linen sofa on an oak base: two seat cushions, two soft back cushions, loose cushions, wool throw over one arm."""
    W, D, L = 2.0, .88, 'lib_linen@a'; o = 'lib_oak_light'; aw = .125; P = []
    for x in (-1, 1):
        for y in (-1, 1): P.append(rbox(.042, .042, .13, x=x * (W / 2 - .09), y=y * (D / 2 - .09), mat=o, bevel=.007, seg=3, taper=(.7, .7)))
    P += [rbox(W - .10, .024, .045, y=s * (D / 2 - .075), z=.125, mat=o, bevel=.004) for s in (-1, 1)] + [rbox(.024, D - .15, .045, x=s * (W / 2 - .062), z=.125, mat=o, bevel=.004) for s in (-1, 1)]
    P.append(pad(W - .02, D - .02, .125, r=.022, mat=L, z=.165, n=(10, 5, 1), wob=.0015, seg=3))
    arms = [pad(aw, D, .455, r=.034, mat=L, x=s * (W / 2 - aw / 2), z=.165, crown=(.008, .006, .006), n=(2, 10, 6), wob=.004, seed=3 + s, seg=3) for s in (-1, 1)]
    rake = lambda V: np.stack([V[:, 0], V[:, 1] + .16 * V[:, 2] * .55, V[:, 2]], 1)
    back = pad(W - 2 * aw - .006, .17, .575, r=.045, mat=L, y=D / 2 - .145, z=.165, crown=(0, .008, .01), n=(14, 2, 6), wob=.004, seed=8, shape=rake, seg=3); P += arms + [back]
    sw = (W - 2 * aw) / 2 - .004; sd = .645; sy = -D / 2 + sd / 2 + .022; seat = []
    for i, s in enumerate((-1, 1)): seat += group(boxcushion(sw, sd, .135, seed=i + 1, mat=L, piping=(.0042, 56)), x=s * (sw / 2 + .003), y=sy, z=.288)
    P += seat; top = .288 + .165; yb = D / 2 - .17
    for i, s in enumerate((-1, 1)): P += prop(fill(sw + .02, .50, .046, seed=5 + i, mat=L, tris=1500, res=.016), s * (sw / 2 + .004), yb, top - .03, lean=15, rz=s * -1, chop=.018, squash=1.35, slump=.25)
    P += scatter([(-.60, .48, .48, .0135, 'lib_velvet@b', 27, -9, 3, .035, .15, 1), (-.33, .46, .32, .008, 'lib_boucle@c', 33, 4, -2, 0, .235, 2)], yb, top - .01)
    ln, f = along([(.36, .50), (.845, .50), (.86, .66), (1.02, .66), (1.03, .30)]); lay = lambda u, v: (f(u)[0], v - .10 + .10 * u + .015 * np.sin(5 * u), f(u)[1])
    th = throw(ln, .46, arms + seat + [rbox(4, 3, .1, z=-.1)], lay, seed=4, mat='lib_knit@c', fringe=.06, tris=1700, res=.018, shrink=0, big=.008, small=0, bend=.8, smooth=3, t=.008)
    th = cull(th, P + th); save(n, P + th, 'sofa', ['sofa', 'linen', 'oak'], tints=dict(a='#cfc6b6', b='#7d8a74', c='#e9e2d4'), top=round(top, 2), proxy=700)
def backrow(xs, w, d, vol, yb, h, mat, seed=0, lean=15, tris=1400, **k):
    return [q for i, x in enumerate(xs) for q in prop(fill(w, d, vol, seed=seed + i, mat=mat, tris=tris, res=.016), x, yb, h, lean=lean, rz=(-1, 1.2, -.6)[i % 3], squash=1.35, slump=.25, chop=(.012, .02, .008)[i % 3], **k)]
@model('sofa_160')
def sofa_160(n):
    """Mid-century two-seater: walnut show frame with sculpted arms and a slatted back, velvet cushions."""
    W, D = 1.60, .80; w = 'lib_walnut'; v = 'lib_velvet@a'; P = []; ax = W / 2 - .035
    for s in (-1, 1):
        x = s * ax; P += [rod((x, -D / 2 + .10, .56), (x + s * .008, -D / 2 + .045, 0), .021, w, r1=.013, seg=14), rod((x, D / 2 - .13, .60), (x + s * .008, D / 2 - .015, 0), .021, w, r1=.013, seg=14)]
        c = curve([(x, -D / 2 + .02, .555), (x, -D / 2 + .12, .578), (x, .05, .585), (x, D / 2 - .16, .60), (x, D / 2 - .06, .635)], 18); P.append(sweep(c, [.015, .024, .029, .031, .032, .032, .031, .030, .029, .028, .027, .026, .025, .024, .023, .022, .021, .018], w, seg=12, flat=.42, up=(1, 0, 0)))
        P.append(rbox(.028, D - .22, .055, x=x - s * .002, y=-.01, z=.245, mat=w, bevel=.008, seg=3))
    P += [rbox(W - .08, .026, .06, y=-D / 2 + .085, z=.245, mat=w, bevel=.008, seg=3), rbox(W - .08, .026, .06, y=D / 2 - .16, z=.235, mat=w, bevel=.008, seg=3)]
    y0, y1 = D / 2 - .135, D / 2 - .035
    P += [beam((-W / 2 + .05, y1, .735), (W / 2 - .05, y1, .735), .024, .062, w, bevel=.010, seg=3)] + [beam((x, y0 - .015, .27), (x, y1 + .001, .72), .034, .012, w, bevel=.004, up=(0, 1, 0)) for x in np.linspace(-W / 2 + .13, W / 2 - .13, 11)]
    P += [beam((s * (W / 2 - .055), y0 - .02, .25), (s * (W / 2 - .055), y1, .755), .030, .026, w, bevel=.008, up=(0, 1, 0)) for s in (-1, 1)] + [rbox(W - .10, D - .28, .02, y=-.03, z=.275, mat='lib_plastic_black', bevel=0)]
    cw = (W - .15) / 2; S = []
    for i, s in enumerate((-1, 1)): S += group(boxcushion(cw - .004, .60, .125, seed=11 + i, mat=v, piping=(.004, 52), corner=.05, crown=.018), x=s * cw / 2, y=-.075, z=.292)
    top = .292 + .15; yb = y0 + .035; S += backrow([-cw / 2, cw / 2], cw + .015, .47, .037, yb, top - .035, v, seed=12, lean=17)
    S += scatter([(.50, .45, .45, .0125, 'lib_linen@b', 30, 11, -3, .025, .165, 0), (-.52, .56, .33, .009, 'lib_boucle@c', 34, -8, 2, 0, .165, 3)], yb, top - .008)
    save(n, P + S, 'sofa', ['sofa', 'walnut', 'velvet', 'small'], tints=dict(a='#5d6f63', b='#d8c9ae', c='#ebe4d6'), top=round(top, 2), proxy=700)

@model('sofa_240')
def sofa_240(n):
    """Low lounge sofa: thick round-edged arms and back in boucle on a recessed plinth, three deep seats, feather back cushions."""
    W, D = 2.40, .885; b = 'lib_boucle@a'; aw = .21; P = [rbox(W - .16, D - .16, .07, mat='lib_walnut', bevel=.004), pad(W - .03, D - .03, .20, r=.04, mat=b, z=.06, n=(16, 6, 1), wob=.002, seg=3)]
    for s in (-1, 1): P.append(pad(aw, D, .50, r=.085, mat=b, x=s * (W / 2 - aw / 2 - .012), z=.06, n=(2, 8, 4), wob=.006, seed=5 + s, seg=4, crown=(.010, .006, .006)))
    P.append(pad(W - 2 * aw + .06, .22, .63, r=.09, mat=b, y=D / 2 - .11, z=.06, n=(18, 2, 6), wob=.006, seed=9, seg=5, crown=(0, .01, .008))); cw = (W - 2 * aw) / 3; S = []
    for i in range(3): S += group(boxcushion(cw - .005, .72, .165, seed=21 + i, mat=b, corner=.07, crown=.024, bulge=1.07, tris=2300, smooth=3), x=(i - 1) * cw, y=-D / 2 + .372, z=.245)
    top = .245 + .185; yb = D / 2 - .205; S += backrow([-cw, 0, cw], cw + .02, .46, .036, yb, top - .03, b, seed=15, lean=17, tris=1200)
    S += scatter([(-.80, .50, .50, .015, 'lib_leather@b', 28, -12, 3, .02, .17, 2), (-.48, .45, .45, .0125, 'lib_linen@c', 34, 5, -4, .03, .24, 0), (.84, .50, .50, .0155, 'lib_linen@c', 28, 12, -2, .035, .17, 1)], yb, top - .008)
    save(n, P + S, 'sofa', ['sofa', 'boucle', 'lounge'], tints=dict(a='#e6dfd2', b='#9c5f3c', c='#8d9683'), top=round(top, 2), proxy=800)

def sectional():
    """2.40 x 1.60, chaise on +X. Footprint centred."""
    W, D, C = 2.40, .90, 1.60; L = 'lib_linen@a'; k = 'lib_steel_black'; aw = .14; yb0 = C / 2; ym = yb0 - D / 2; P = []; xc = .33   # the chaise starts at xc
    for x, y in ((-W / 2 + .08, yb0 - .08), (-W / 2 + .08, yb0 - D + .08), (W / 2 - .08, yb0 - .08), (xc + .06, -C / 2 + .07), (W / 2 - .08, -C / 2 + .07), (xc, yb0 - .1)): P.append(rod((x, y, .115), (x, y, 0), .014, k, r1=.010, seg=10))
    P += [pad(xc + W / 2, D - .02, .165, r=.022, mat=L, x=(xc - W / 2) / 2, y=ym, z=.11, n=(9, 5, 1), wob=.002, seg=3), pad(W / 2 - xc, C - .02, .165, r=.022, mat=L, x=(xc + W / 2) / 2, z=.11, n=(5, 9, 1), wob=.002, seg=3)]
    P += [pad(aw, D, .50, r=.036, mat=L, x=-W / 2 + aw / 2, y=ym, z=.11, n=(2, 9, 5), wob=.004, crown=(.008, .005, .005), seg=3), pad(aw, D, .50, r=.036, mat=L, x=W / 2 - aw / 2, y=ym, z=.11, n=(2, 9, 5), wob=.004, seed=2, crown=(.008, .005, .005), seg=3), pad(W - 2 * aw - .004, .16, .62, r=.04, mat=L, y=yb0 - .08, z=.11, n=(18, 2, 6), wob=.004, seed=3, crown=(0, .008, .008), seg=3)]
    x0 = -W / 2 + aw; cw = (xc - x0) / 2; chw = W / 2 - aw - xc; S = []
    for i in range(2): S += group(boxcushion(cw - .005, D - .165, .15, seed=31 + i, mat=L, piping=(.004, 54), tris=1950), x=x0 + cw * (i + .5), y=yb0 - .16 - (D - .165) / 2, z=.268)
    S += group(boxcushion(chw + aw - .008, .72, .15, seed=34, mat=L, piping=(.004, 50), tris=1500), x=(xc + W / 2) / 2, y=-C / 2 + .362, z=.268) + group(boxcushion(chw - .006, C - .16 - .725, .15, seed=35, mat=L, piping=(.004, 50), tris=1500), x=xc + chw / 2, y=(-C / 2 + .726 + yb0 - .16) / 2, z=.268)
    top = .268 + .168; yb = yb0 - .155; S += backrow([x0 + cw * .5, x0 + cw * 1.5, xc + chw / 2], cw + .02, .48, .036, yb, top - .03, L, seed=16, lean=16, tris=1200)
    S += scatter([(-.86, .48, .48, .0135, 'lib_velvet@b', 28, -11, 3, .035, .16, 3), (-.55, .45, .45, .0125, 'lib_boucle@c', 34, 4, -3, .015, .235, 1), (.80, .48, .48, .0135, 'lib_velvet@b', 28, 10, -3, .03, .16, 0)], yb, top - .008)
    ln, f = along([(-C / 2 + .62, top + .02), (-C / 2 - .012, top + .02), (-C / 2 - .02, .17)]); ch = [p for p in S[:12] if p.V[:, 0].mean() > xc]; X = (xc + W / 2) / 2 + .10; lay = lambda u, v: (X + v + .06 * u, f(u)[0], f(u)[1])
    th = throw(ln, .52, ch + [P[7], rbox(4, 4, .1, z=-.1)], lay, seed=6, mat='lib_knit@c', fringe=.055, tris=1600, res=.018, shrink=0, big=.008, small=0, bend=.8, smooth=3, t=.008); th = cull(th, P + S + th); return fit(P + S + th, x=1.2, y0=-.80, y1=.80), top
@model('sofa_l_240', 'sofa_l_240_left')
def sofa_l(n):
    P, top = sectional(); left = n.endswith('left'); P = [p.at(flip=left) for p in P]
    save(n, P, 'sofa', ['sofa', 'sectional', 'chaise-left' if left else 'chaise-right'], tints=dict(a='#a9a69d', b='#38505a', c='#e4dccb'), top=round(top, 2), proxy=900)

@model('window_seat_180')
def window_seat(n):
    """Built-in bench 1.80 x 0.52 x 0.45: three drawers, linen cushion, loose cushions against the window."""
    W, D, H = 1.80, .52, .39; w = 'lib_oak_light'; pt = 'lib_paint_satin@b'; t = .022; P = [rbox(W, D, .026, z=H - .026, mat=w, bevel=.004), rbox(W - .06, D - .06, .07, y=.02, mat='lib_plastic_black', bevel=0), rbox(W, D - .02, t, z=.07, y=.01, mat=pt, bevel=.002), rbox(W - .04, .02, H - .1, y=-D / 2 + .05, z=.08, mat='lib_plastic_black', bevel=0)]
    P += [rbox(t, D - .02, H - .096, x=s * (W / 2 - t / 2), y=.01, z=.07, mat=pt, bevel=.002) for s in (-1, 1)]; dw = (W - 2 * t) / 3
    for i in range(3): x = (i - 1) * dw; P += [rbox(dw - .004, .02, H - .026 - .07 - t - .006, x=x, y=-D / 2 + .022, z=.07 + t + .003, mat=pt, bevel=.0025), rbox(.05, .012, .05, x=x, y=-D / 2 + .004 + .004, z=.285, mat=w, bevel=.004)]
    S = group(boxcushion(W - .03, D - .03, .07, seed=41, mat='lib_linen@a', tris=3400, res=.026, piping=(.0035, 90), crown=.006, bulge=1.0, corner=.03), z=H); top = H + .082
    S += scatter([(-.66, .46, .46, .0125, 'lib_linen@c', 22, -8, 2, .02, .0, 0), (-.30, .45, .45, .0125, 'lib_boucle@a', 30, 6, -3, .02, .06, 2), (.66, .46, .46, .0125, 'lib_linen@c', 22, 9, -2, .03, .0, 1)], D / 2 - .005, top - .008)
    save(n, P + S, 'seating', ['bench', 'built-in', 'window', 'storage'], tints=dict(a='#d9d2c4', b='#e6e2d8', c='#a4674a'), top=round(top, 2), proxy=600)
