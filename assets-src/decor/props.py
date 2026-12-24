"""Small things that several models share: books, pots, leaves, plants, vessels, cloth."""
from kit import *
import json as _j
mat('books', 'c9bda8', .62, tex='books.png'); mat('soil', '4a3a2e', .95, tex='soil.png', normal='soil_n.png'); mat('bark', '87745c', .85, tex='bark.png', normal='bark_n.png')
for _n, _c, _r in (('fig', '4e7034', .38), ('rubber', '283f2a', .28), ('monstera', '335a2e', .4), ('snake', '6f8763', .42), ('pothos', '4f7f36', .42), ('olive', '6d8058', .55), ('euc', '7f9689', .6)): mat(f'leaf_{_n}', _c, _r, tex=f'leaf_{_n}.png', normal=f'leaf_{_n}_n.png', double=True, nscale=.8)
mat('stem_green', '5d7a3c', .6); mat('stem_dry', 'b59b6e', .85); mat('dry_plume', 'd8c5a0', .95, double=True)
mat('ceramic_sand', 'c9b594', .55); mat('ceramic_ink', '2c3437', .35); mat('ceramic_terracotta', 'b0673f', .8); mat('ceramic_sage', '8b9a83', .5); mat('ceramic_stone', '9a948a', .75); mat('ceramic_cream', 'e8dfcd', .5)

_B = _j.loads((TEX / 'books.json').read_text())
LIGHT = [i for i, s in enumerate(_B['spines']) if sum(lin(s['col'])) > 1.3]; DARK = [i for i, s in enumerate(_B['spines']) if sum(lin(s['col'])) < .5]; ALL = list(range(48))
def cell(c, u, v, pad=1.5): x0, y0, x1, y1 = c; return ((x0 + pad + (x1 - x0 - 2 * pad) * u) / 1024, 1 - (y1 - pad - (y1 - y0 - 2 * pad) * v) / 1024)
def book(t, h, d, i=None, cover=None):
    """Hardback standing on y = 0, spine towards +z at z = 0, thickness t along x (from 0). One material: the atlas."""
    i = random.randrange(48) if i is None else i; sp = _B['spines'][i]['cell']; pg = _B['pages']; b = .0026; q = .0035; rs = min(.35 * t, .006); V, F, UV = [], [], []
    def face(P, uv): n = len(V); V.extend(P); F.append(tuple(range(n, n + len(P)))); UV.append(uv)
    flat = lambda n: [cell(sp, .5 + .1 * (k % 2), .60 + .01 * (k // 2)) for k in range(n)]
    pts = [(0, -.0045), (t * .12, -.0012), (t * .5, rs * .35), (t * .88, -.0012), (t, -.0045)]  # rounded spine
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]): face([(x0, 0, z0), (x1, 0, z1), (x1, h, z1), (x0, h, z0)], [cell(sp, x0 / t, 0), cell(sp, x1 / t, 0), cell(sp, x1 / t, 1), cell(sp, x0 / t, 1)])
    for x0, x1, s in ((0, b, -1), (t - b, t, 1)):
        c = _B['covers'][cover] if cover is not None else None; xo, xi = (x0, x1) if s < 0 else (x1, x0); w = lambda P: P if s > 0 else P[::-1]
        uv = ([cell(c, 0, 0), cell(c, 1, 0), cell(c, 1, 1), cell(c, 0, 1)] if s > 0 else [cell(c, 0, 1), cell(c, 1, 1), cell(c, 1, 0), cell(c, 0, 0)]) if c else flat(4)
        face(w([(xo, 0, -.0045), (xo, 0, -d), (xo, h, -d), (xo, h, -.0045)]), uv); face(w([(xi, 0, -d), (xi, 0, -.0045), (xi, h, -.0045), (xi, h, -d)]), flat(4)); lo, hi = min(x0, x1), max(x0, x1)
        face([(lo, h, -.0045), (hi, h, -.0045), (hi, h, -d), (lo, h, -d)], flat(4)); face([(hi, 0, -.0045), (lo, 0, -.0045), (lo, 0, -d), (hi, 0, -d)], flat(4)); face([(hi, 0, -d), (lo, 0, -d), (lo, h, -d), (hi, h, -d)], flat(4))
    face([(p[0], h, p[1]) for p in pts], flat(5)); face([(p[0], 0, p[1]) for p in pts[::-1]], flat(5)); a, e = b, t - b; y0, y1, z0, z1 = q, h - q, -.004, -d + q
    face([(a, y1, z0), (e, y1, z0), (e, y1, z1), (a, y1, z1)], [cell(pg, 0, 0), cell(pg, min(1, t / .05), 0), cell(pg, min(1, t / .05), 1), cell(pg, 0, 1)])
    face([(e, y0, z1), (a, y0, z1), (a, y1, z1), (e, y1, z1)], [cell(pg, 0, 0), cell(pg, min(1, t / .05), 0), cell(pg, min(1, t / .05), 1), cell(pg, 0, 1)])
    return Part(V, F, UV)
def book_size(): h = random.choice([.178, .198, .205, .216, .23, .24, .255, .28]) + random.uniform(-.003, .003); return random.choice([.014, .018, .022, .026, .031, .038]) * random.uniform(.9, 1.1), h, h * random.uniform(.66, .78)
def books_row(m, x0, x1, y, zf, dmax=.24, hmax=.30, pick=ALL, lean=True):
    """Fill x0..x1 with standing books, fronts near zf (a little uneven). The last one may lean. Returns the end x."""
    x = x0; last = None
    while True:
        t, h, d = book_size(); h = min(h, hmax - .008); d = min(d, dmax)
        if x + t > x1: break
        i = random.choice([k for k in pick if k != last]); last = i; m.add(book(t, h, d, i), 'books', at=(x, y, zf - random.uniform(0, .016) - (dmax - d) * random.uniform(0, .25)), rot=(0, random.uniform(-.8, .8), 0), smooth=0); x += t + random.uniform(.0002, .0012)
    if lean and x1 - x > .035:   # leaning to the left against its neighbour: turn about the lower right edge
        t, h, d = book_size(); h = min(h, hmax - .02); a = min(20, math.degrees(math.asin(min(.9, max(0, x1 - x - t) / h))))
        if a > 3: m.add(book(t, h, min(d, dmax), random.choice(pick)), 'books', at=(x + h * sin(rad(a)) + .0005, y + .0002, zf - .006), rot=(0, 0, a), smooth=0)
    return x
def books_stack(m, x, y, z, n, pick=ALL, rmax=14, cover=None):
    """Lying pile, spines to the front, largest at the bottom. Returns the top height."""
    ss = sorted([book_size() for _ in range(n)], key=lambda s: -s[1] * s[2])
    for k, (t, h, d) in enumerate(ss):   # standing book -> centred -> laid on its side
        p = book(t, h, d, random.choice(pick), cover if k == n - 1 else None).move(0, -h / 2, d / 2).rot(0, 0, 90); lo, _ = p.bounds(); p.move(0, -lo[1], 0).rot(0, random.uniform(-rmax, rmax), 0); m.add(p, 'books', at=(x + random.uniform(-.008, .008), y, z + random.uniform(-.006, .006)), smooth=0); y += t + .0004
    return y

def vessel(m, prof, mt, at=(0, 0, 0), n=32, wall=.005, r=.004, k=1.):
    """Turned vessel: outer profile (r, y) from the base up; the lip and the inside are added."""
    P = fillet([(0, 0)] + prof, [0, r] + [0] * (len(prof) - 1), 2); s = [(max(a, 0), b) for a, b in P]; rt, yt = prof[-1]; ins = [(max(a - wall, .001), max(b, wall)) for a, b in reversed(prof[1:])]
    s += [(rt - wall * .25, yt + wall * .35), (rt - wall * .75, yt + wall * .35)] + ins + [(0, wall)]; return m.add(lathe([(a * k, b * k) for a, b in s], n), mt, at=at, smooth=60)
def curve_prof(pts, n=5): return [(p[0], p[1]) for p in catmull([(a, b, 0) for a, b in pts], n)]
def soil(m, r, y, at=(0, 0, 0), bump=.012, n=20, mt='soil'):
    def f(u, v): a = tau * v; q = r * u; return (q * cos(a), y + bump * (1 - u * u) + .35 * bump * noise.noise(Vector((q * cos(a) * 30, q * sin(a) * 30, r))) * (u < .99), q * sin(a))
    return m.add(grid(f, 5, n, lambda u, v: (.5 + 3 * r * u * cos(tau * v), .5 + 3 * r * u * sin(tau * v)), closed_v=True).flip(), mt, at=at)

def smoothstep(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def leaf(L, W, shape='ovate', droop=.3, fold=.25, curl=0., wave=0., nu=6, nv=4):
    """A leaf from the origin along +z (tip bends down), upper side up. Texture: u along the length, v across."""
    def width(t):
        if shape == 'fiddle': return (.10 + .98 * sin(pi * min(1, t ** .62 * .985)) ** .75 * (.74 + .42 * smoothstep(.25, .75, t))) * .90
        if shape == 'ovate': return sin(pi * t ** .8) ** .8
        if shape == 'round': return sin(pi * t ** .9) ** .55
        if shape == 'lance': return sin(pi * t ** .75) ** 1.1
        if shape == 'heart': return max(0, 1 - ((t - .22) / .78) ** 2) ** .75 if t > .22 else max(0, 1 - ((.22 - t) / .30) ** 2) ** .5
        return sin(pi * t)
    y0 = random.uniform(0, 9)
    def f(u, v):
        s = 2 * v - 1; w = W / 2 * width(min(.999, max(.001, u))); a = droop * u; z = L * (sin(a) / droop if abs(droop) > 1e-3 else u); y = -L * ((1 - cos(a)) / droop if abs(droop) > 1e-3 else 0)
        up = fold * abs(s) * w + curl * s * s * w + wave * L * sin(u * 11 + y0 + s * 2.) * s * s * .5 + wave * L * .3 * noise.noise(Vector((u * 3 + y0, s, 0))); return (s * w, y + up * cos(a), z + up * sin(a))
    return grid(f, nu, nv, lambda u, v: (.02 + .96 * u, .5 + (v - .5) * .96 * max(.12, width(min(.999, max(.001, u))))))
def place_leaf(m, p, mt, at, yaw, pitch, roll=0.):
    """yaw: heading in degrees, pitch: up angle of the leaf at its base."""
    q = p.copy().rot(0, 0, roll).rot(-pitch, 0, 0).rot(0, yaw, 0); return m.add(q, mt, at=at, smooth=75)
