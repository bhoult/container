"""Clothes, folded cloth, shoes: soft things shaped by profile functions with folds."""
from props import *
def N(*a): return noise.noise(Vector(a))
def garment(m, at, W=.44, L=.75, kind='shirt', mt='navy:cloth', sleeve=.58, ry=0, th=.045, folds=3.2, amp=.012, hanger=True, collar=True, seed=None, nu=16, nv=26, hang_mt='wood_light'):
    """Hangs from a rail at `at` (hook top) in the plane x = 0: shoulders along z, folds deepen towards the hem."""
    sd = seed if seed is not None else random.uniform(0, 99); drop = .062
    with m.at(*at, 0, ry, 0):
        if hanger:
            m.add(tube([(0, -.030, 0)] + arc_pts((0, -.012, 0), .013, 250, -20, 7, 'zy')[::-1][:0] + [(0, -.055, 0), (0, -.030, 0), (0, -.022, .010), (0, -.008, .013), (0, .001, .004), (0, .001, -.006), (0, -.006, -.012)], .0016, 5), 'lib_steel_brushed')
            m.add(tube(catmull([(0, -.078 - .055, -.19), (0, -.078 - .018, -.10), (0, -.066, 0), (0, -.078 - .018, .10), (0, -.078 - .055, .19)], 3), [.0075] * 13, 6, flat=1.05), hang_mt)
        hw = W / 2; top = -.072
        def body(u, v):   # u down, v around
            y = L * u ** 1.15; k = smoothstep(0, .062, y); w = .055 + (hw - .055) * min(1, y / drop) ** .8 if y < drop else hw * (1 + .10 * (y - drop) / L * (1.8 if kind == 'dress' else 1) + .012 * sin(y * 9 + sd)); a = tau * v; s, c = sin(a), cos(a); t = (.010 + (th * .5 - .010) * smoothstep(0, .16, y)) * (1 + .25 * N(y * 3, sd, 1)); z = w * math.copysign(abs(c) ** .75, c); f = amp * smoothstep(.10, L * .9, y) * (1.6 if kind in ('dress', 'coat') else 1)
            x = t * s + f * (sin(z / hw * folds * 2.1 + sd + 1.5 * N(y * 1.5, sd, 0)) + .8 * N(z * 14 + sd, y * 2.2, 0)) + .006 * N(z * 30, y * 12 + sd, 3) * k; return (x, top - y - .010 * smoothstep(.3, 1, u) * N(z * 6 + sd, 9, 0), z)
        m.add(grid(body, nu, nv, closed_v=True), mt, smooth=70)
        if collar:
            for r, h, k in ((.052, .030, 1.), (.060, .024, .8)): m.add(grid(lambda u, v: ((.018 + .010 * u) * sin(tau * v) * k, top + .006 + h * (1 - u) * (1 - .35 * (cos(tau * v) > .6)) - .012 * u, (r + .010 * u) * cos(tau * v)), 2, 16, closed_v=True), mt, smooth=60)
        if sleeve:
            for sg in (-1, 1):
                l = sleeve; P = [(.004 + .010 * N(sd, t * 2, sg) * t - .012 * t * t * sg * (-1 if sd % 2 > 1 else 1), top - drop - .005 - l * t, sg * (hw - .012 + .030 * sin(t * 2.6) - .010 * t)) for t in np.linspace(0, 1, 11)]; ln = len(P)
                def slv(u, v): i = min(ln - 2, int(u * (ln - 1))); f = u * (ln - 1) - i; p = np.array(P[i]) * (1 - f) + np.array(P[i + 1]) * f; a = tau * v; r = .052 * (1 - .42 * u) * (.55 + .45 * smoothstep(0, .12, u)); q = 1 + .18 * N(u * 9 + sd, v * 5 * 1.0 if v < .5 else (1 - v) * 5, sg) ; return (p[0] + r * .62 * cos(a) * q, p[1] + .012 * cos(a * 2 + u * 22) * .4 * (1 - abs(u - .5)), p[2] + r * sin(a) * q)
                m.add(grid(slv, 12, 10, closed_v=True).flip(), mt, smooth=70)
def trousers(m, at, L=.52, W=.17, mt='denim:cloth', ry=0):
    """Folded over the bar of a hanger."""
    sd = random.uniform(0, 99)
    with m.at(*at, 0, ry, 0):
        m.add(tube([(0, -.055, 0), (0, -.030, 0), (0, -.022, .010), (0, -.008, .013), (0, .001, .004), (0, .001, -.006), (0, -.006, -.012)], .0016, 5), 'lib_steel_brushed'); m.add(tube([(0, -.055, 0), (0, -.14, -.19), (0, -.14, .19), (0, -.055, 0)], .0024, 5), 'lib_steel_brushed')
        def f(u, v): s = 2 * u - 1; y = -.137 - abs(s) ** 1.02 * L * (1 if s > 0 else .93); x = math.copysign(min(1, abs(s) / .05) ** .5, s) * (.010 + .006 * abs(s)) + .004 * N(y * 7, v * 4, sd); return (x, y, (2 * v - 1) * W * (1 - .10 * abs(s)) + .006 * N(y * 4, sd, 7))
        for o in (0, .007): m.add(grid(lambda u, v: tuple(np.array(f(u, v)) + np.array([math.copysign(o, u - .5), o * .5, 0])), 20, 8), mt, smooth=70)
def coat_hooked(m, at, L=.95, W=.40, mt='navy:cloth', seed=1., sleeve=.56, depth=.07, nu=16, nv=40, buttons='black'):
    """An open-collared coat hanging from one hook by its loop, against a wall (faces +z)."""
    sd = seed; env = lambda y: .026 + (W * .40 - .026) * smoothstep(-.02, .19, y) ** .9 + W * .10 * smoothstep(.15, L, y)
    def z_at(x, y, front=True):
        w = env(y); c = max(-1, min(1, x / w)); s = math.sqrt(1 - c * c) ** .75; d = .020 + (depth * .5 - .020) * smoothstep(0, .25, y); amp = .013 * smoothstep(.10, .8, y); ph = c * 3.1 + sd
        return max(.002, d + d * s * (1 if front else -1) + (amp * (sin(ph * 1.9 + .9 * N(y * 1.7, sd, 5)) + .5 * sin(ph * 3.7 + 2 * y + sd)) + .007 * N(x * 16, y * 6, sd)) * s * front)
    def patch(a, b, c, d, o, mat_, n=(5, 4)):
        def f(u, v): p = [(a[i] * (1 - v) + b[i] * v) * (1 - u) + (d[i] * (1 - v) + c[i] * v) * u for i in (0, 1)]; return (p[0], -p[1], z_at(p[0], p[1]) + (o if not callable(o) else o(u, v)))
        g = grid(f, *n); g = g if newell(g.V[list(g.F[0])])[2] > 0 else g.flip(); m.add(g, mat_, smooth=75)
    with m.at(*at):
        m.add(grid(lambda u, v: (lambda y, c, s: (env(y) * c + .010 * sin(y * 4 + sd) * smoothstep(0, .5, y), -y - .012 * smoothstep(.8, 1, u) * N(c * 3, sd, 3), z_at(env(y) * c, y, s >= 0)))(L * u, cos(tau * v), sin(tau * v)), nu, nv, closed_v=True), mt, smooth=80)
        patch((-.022, .012), (.022, .012), (.012, .33), (.004, .33), .003, 'black_matte:cloth'); patch((.012, .30), (.105, .24), (.125, L - .004), (.026, L - .004), .007, mt, (12, 4))   # dark opening, overlapping front
        for g in (-1, 1):
            patch((g * .016, -.004), (g * .050, .040), (g * .086, .118), (g * .026, .095), lambda u, v: .012 + .008 * v, mt); patch((g * .026, .090), (g * .092, .128), (g * .070, .185), (g * .012 if g > 0 else g * .002, .330), lambda u, v: .010 + .004 * v, mt)
            patch((g * .070, L * .56), (g * .150, L * .55), (g * .152, L * .55 + .045), (g * .070, L * .56 + .045), .009, mt, (2, 4))
        for k in range(3): y = .37 + .12 * k; m.add(cyl(.0095, .004, 12, .001).rot(90, 0, 0), buttons, at=(.045, -y, z_at(.045, y) + .006))
        m.add(tube([(-.014, -.006, .012), (0, .006, .012), (.014, -.006, .012)], .0018, 5), 'black')
        for sg in (-1, 1):
            def slv(u, v): y = .085 + sleeve * u; a = tau * v; k = smoothstep(0, .34, u); r = .047 * (.30 + .70 * k) * (1 - .24 * u); q = 1 + .20 * N(u * 6 + sd * sg, 2.2 * abs(2 * v - 1), sg); cx = sg * (env(.085) * .62 * (1 - k) + (W * .425) * k + .014 * sin(u * 3)); return (cx + r * cos(a) * q, -y + .008 * sin(a * 2 + u * 17) * .5, depth * .50 + .016 * u + r * .74 * sin(a) * q)
            m.add(grid(slv, 13, 12, closed_v=True).flip(), mt, smooth=80)
def scarf(m, at, L=.75, mt='ochre:cloth', w=.10, seed=0.):
    with m.at(*at):
        for k, (l, dx, z0) in enumerate(((L, -.030, .030), (L * .82, .028, .040))): m.add(grid(lambda u, v: (dx * smoothstep(0, .2, u) + (v - .5) * w * (.45 + .55 * smoothstep(0, .4, u)) + .008 * sin(u * 5 + k), .012 * (1 - u * 20 if u < .05 else 0) - l * u, z0 + .010 * sin(v * 9 + u * 3 + k + seed) + .012 * smoothstep(0, .1, u)), 16, 9), mt, smooth=75)
def tote(m, at, w=.34, h=.36, mt='cream:cloth', strap=.24, d=.055):
    with m.at(*at):
        y0 = -strap - h
        m.add(grid(lambda u, v: (w / 2 * math.copysign(abs(cos(tau * v)) ** .45, cos(tau * v)) * (.94 + .06 * u), y0 + h * u, .006 + d * .5 + d * .5 * math.copysign(abs(sin(tau * v)) ** .8, sin(tau * v)) * (1.05 - .55 * u ** 2) + .008 * N(cos(tau * v) * 4, u * 3, sin(tau * v) + 3) * (sin(tau * v) > 0)), 10, 28, closed_v=True).flip(), mt, smooth=70); m.add(prism(ellipse(w / 2 * .94, d * .5, 24, 3), .006, .002), mt, at=(0, y0, .006 + d * .5))
        for z, k in ((.030, .8), (.046, 1.)): m.add(tube(catmull([(-w * .22, y0 + h - .03, z), (-w * .13 * k, -.10, z - .004), (0, .004, .030), (w * .13 * k, -.10, z - .004), (w * .22, y0 + h - .03, z)], 5), .0085, 6, flat=.22, up=(0, 0, 1)), mt)
def folded(m, x, y, z, w, d, items, face=1):
    """Stack of folded clothes; items: list of (thickness, material). The folded edge looks forward."""
    for t, mt in items:
        ww, dd = w * random.uniform(.92, 1.03), d * random.uniform(.93, 1.0); l = 2 if t > .022 else 1; tt = t / l; sd = random.uniform(0, 99); dx, ry = random.uniform(-.006, .006), random.uniform(-2, 2)
        for i in range(l):
            p = rbox(ww - .004 * i, tt * 1.04, dd - .003 * i, tt * .5, 3).warp(lambda a, b, c: (a + .003 * N(b * 40, c * 9, sd), b + .0035 * N(a * 8, c * 8, sd) - .003 * (abs(a / ww * 2) ** 6), c + .003 * N(a * 12, sd, b * 30))); m.add(p, mt, at=(x + dx, y + tt * (i + .5), z + random.uniform(-.003, .003)), rot=(0, ry, 0), smooth=80)
        y += t
    return y
def shoe(m, x, y, z, yaw=0, kind='sneaker', col='white', sole='cream', L=.285, side=1):
    """One shoe, toe towards +z. kind: sneaker, loafer, chelsea."""
    sh = {'sneaker': .030, 'loafer': .016, 'chelsea': .022}[kind]; hw = lambda u: L * (.115 + .045 * sin(pi * min(1, u * 1.25)) * .6 + .055 * smoothstep(.35, .75, u)) * (1 - smoothstep(.80, 1.02, u) ** 2 * .72) * (.72 + .28 * smoothstep(0, .10, u)); off = lambda u: side * L * .022 * sin(pi * u) - side * .012 * smoothstep(.7, 1, u)
    top = {'sneaker': lambda u: .062 + .034 * smoothstep(.12, .0, u) + .016 * smoothstep(.5, .25, u) - .046 * smoothstep(.45, .92, u), 'loafer': lambda u: .060 + .018 * smoothstep(.12, 0, u) - .030 * smoothstep(.5, .92, u), 'chelsea': lambda u: .075 + .080 * smoothstep(.44, .30, u) - .046 * smoothstep(.42, .92, u)}[kind]
    with m.at(x, y, z, 0, yaw, 0):
        o = [(off(u) + hw(u), (u - .5) * L) for u in np.linspace(.0, 1, 10)] + [(off(u) - hw(u), (u - .5) * L) for u in np.linspace(1, 0, 10)]; m.add(prism([(a * 1.03, b * 1.015) for a, b in o], sh, .004, top_r=.004), sole)
        def up(u, v): uu = .012 + .976 * u; a = pi * v; w = hw(uu) * .97; h = top(uu) * min(1, .35 + 1.2 * math.sqrt(max(0, sin(pi * min(1, uu * .5 + .5)))) if uu > .5 else 1); c = cos(a); e = 2.6 if uu < .45 else 2.; nar = 1 - (.32 if kind == 'chelsea' else .22) * sin(a) * smoothstep(.55, .2, uu); return (off(uu) + w * math.copysign(abs(c) ** (2 / e), c) * nar, sh - .004 + h * sin(a) ** (2 / e), (uu - .5) * L * .985 + (0.004 if u in (0,) else 0))
        m.add(grid(up, 12, 8).flip(), col, smooth=75); m.add(grid(lambda u, v: up(0, v) if u else (off(0), sh, up(0, v)[2] - .002), 1, 8), col, smooth=0)
        u0, u1 = (.03, .40) if kind != 'chelsea' else (.04, .30); um, du = (u0 + u1) / 2, (u1 - u0) / 2
        def hole(i, j): t = tau * j; q = i * .999; u = um + du * q * cos(t); v = .5 + .27 * q * sin(t); p = np.array(up(u, v)); return tuple(p + np.array([0, .0016, 0]))
        m.add(grid(hole, 2, 12, closed_v=True).flip(), 'black_matte', smooth=75); m.add(tube([hole(1, j / 12) for j in range(12)], .0026, 4, closed=True), col)
        if kind == 'sneaker': [m.add(tube([(off(u) - hw(u) * .42, sh - .001 + top(u) * .985, (u - .5) * L), (off(u), sh + .003 + top(u), (u - .5) * L), (off(u) + hw(u) * .42, sh - .001 + top(u) * .985, (u - .5) * L)], .0024, 3), 'cream') for u in (.44, .50, .56, .62)]
def pair(m, x, y, z, kind='sneaker', col='white', sole='cream', gap=.108, yaw=0, L=.285):
    for s in (-1, 1): shoe(m, x + s * gap / 2, y, z + random.uniform(-.008, .008), yaw + s * random.uniform(0, 4), kind, col, sole, L, -s)
