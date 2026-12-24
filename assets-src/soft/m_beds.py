"""Beds. Origin at the footprint centre, head at the back (+Y here, -Z in the app)."""
from cloth import *; from build import model
def T(x, y, z, rx=0, rz=0, ry=0): return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X')
def stack(h, yb, xs, w=.72, d=.50, mat=('lib_cotton@b', 'lib_linen@a'), seed=0, tris=1300, lean=(13, 24), vol=(.025, .023), gap=.105, flange=(0, 0), chop=(0, .03), dw=0, **k):
    """Pillows leaning on the headboard (its face at y = yb): one row in front of the other."""
    out = []; rg = random.Random(seed)
    for r in range(len(mat)):
        for i, x in enumerate(xs):
            q = pillow(w - r * dw, d - r * dw, vol[r], seed=(seed + i + 2 * r) % 4, mat=mat[r], tris=tris, flange=flange[r], **k); out += prop(q, x * (1 - .04 * r) + rg.uniform(-.015, .015), yb - r * gap - rg.uniform(0, .012), h, lean=lean[r] + rg.uniform(-3, 3), rz=rg.uniform(-4, 4), roll=rg.uniform(-2, 2), chop=chop[r] * rg.uniform(.6, 1.2), slump=.3)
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
    pl = stack(h, 1.03, (-.37, .37), seed=3)
    def lay(u, v): return u, v - .62 + .02 * np.sin(u * 2.5) + .05 * u, 0 * u + h + .12
    th = throw(1.98, .56, [m, base] + d, lay, seed=2, mat='lib_knit@c', fringe=.07, tris=2000, res=.02, shrink=0, big=.005, small=0, bend=.8, smooth=5, t=.009)
    save(n, P + [m] + d + pl + th, 'bed', ['queen', 'oak', 'linen'], tints=dict(a='#d9d1c3', b='#f1eee7', c='#8c6f58'), top=round(h, 2), proxy=700)
