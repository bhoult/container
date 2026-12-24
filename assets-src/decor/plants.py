"""House plants, modelled leaf by leaf."""
from props import *
def pot_cyl(m, r, h, mt, r0=None, at=(0, 0, 0), fill=.03, n=40):
    r0 = r0 or r * .92; vessel(m, [(r0, 0), (r, h - .001), (r, h)], mt, at, n, .010, .008); soil(m, r - .009, h - fill, at, .010, 24)
@model('plant_tall_a', 'floor', 'decor', '--tex 512 --proxy 900', tags=['plant', 'fiddle leaf fig', 'tall'])
def _(m):
    pot_cyl(m, .165, .30, 'lib_concrete_smooth', .145); k = 0
    for sx, sz, H, lean, n, y0 in ((-.02, .01, 1.30, .05, 30, .42), (.035, -.02, 1.02, -.13, 17, .62)):
        P = [(sx + lean * (y / H) ** 1.6 + .012 * sin(y * 6 + k), .25 + y, sz + .03 * (y / H) ** 2 * (1 if k == 0 else -2) + .010 * cos(y * 5)) for y in np.linspace(0, H - .06, 16)]; m.add(tube(P, list(np.linspace(.0125, .0055, 16)), 8), 'bark', smooth=70)
        for i in range(n):
            t = i / (n - 1); y = y0 + (H + .20 - y0) * t ** .92; j = min(14, max(0, int((y - .25) / (H - .06) * 15))); f = min(1, max(0, (y - .25) / (H - .06) * 15 - j)); b = np.array(P[j]) * (1 - f) + np.array(P[j + 1]) * f
            yaw = i * 137.5 + random.uniform(-16, 16) + k * 60; L = (.29 - .07 * abs(t - .45) - .10 * max(0, t - .8) * 5 * .5) * random.uniform(.84, 1.12); pit = -12 + 66 * t ** 1.7 + random.uniform(-12, 12); s = .035 + .015 * random.random(); d = np.array([sin(rad(yaw)) * cos(rad(pit)), sin(rad(max(pit, 5))), cos(rad(yaw)) * cos(rad(pit))])
            m.add(tube([tuple(b), tuple(b + d * s * .5), tuple(b + d * s)], [.0030, .0024, .0022], 5), 'stem_green', smooth=70); place_leaf(m, leaf(L, L * random.uniform(.62, .72), 'fiddle', random.uniform(.35, .95), random.uniform(.10, .30), 0, .035, 8, 6), 'leaf_fig', tuple(b + d * s * .97), yaw, pit, random.uniform(-14, 14))
        k += 1
