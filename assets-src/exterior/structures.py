"""Pergola, screens, awning, fences and paths."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from plants import *
G = 'lib_steel_galvanized'; K = 'lib_rubber_black'; B = 'lib_steel_black'; O = 'lib_oak_light'; C = 'lib_oak_light'
@model
def pergola_300x240():
    m = Model('pergola_300x240', 'structure', 'floor', ['shade', 'outdoor'], proxy=300, extra=dict(note='Posts stand at x +-1.45, z +-1.15; clear height 2.28.')); W, D, H = 3.0, 2.4, 2.5
    for sx in (-1, 1):
        for sz in (-1, 1): x, z = sx * 1.45, sz * 1.15; m.box(.08, 2.28, .08, B, x, .01, z, b=.004, base=True); m.box(.16, .010, .16, B, x, 0, z, b=.002, base=True); [m.screw(x + a * .06, .010, z + b * .06, .009, .010, G, 'y') for a in (-1, 1) for b in (-1, 1)]
        m.box(.08, .10, D - .02, B, sx * 1.45, 2.34, 0, b=.004)
    for sz in (-1, 1): m.box(W - .18, .10, .08, B, 0, 2.34, sz * 1.15, b=.004)
    n = 13
    for i in range(n): m.box(.042, .11, D + .16, C, -1.45 + 2.9 * i / (n - 1), 2.445, 0, b=.004, grain='z')
    for i in range(n):
        for sz in (-1, 1): m.box(.004, .06, .06, G, -1.45 + 2.9 * i / (n - 1) + (.024 if i < n - 1 else -.024), 2.42, sz * 1.15, b=0)
    return m
@model
def screen_slats_120():
    m = Model('screen_slats_120', 'structure', 'floor', ['screen', 'outdoor'], proxy=500); w, h = 1.20, 2.10
    for y in (.045, h - .020): m.box(w, .040, .040, B, 0, y, 0, b=.003)
    for s in (-1, 1): m.box(.040, h - .025, .040, B, s * (w / 2 - .020), .025, 0, b=.003, base=True); m.box(.10, .010, .14, B, s * (w / 2 - .050), 0, 0, b=.002, base=True); [m.screw(s * (w / 2 - .050) + .0, .010, z, .007, .007, G, 'y') for z in (-.05, .05)]
    m.box(w - .08, .012, .040, B, 0, 1.06, -.012, b=.002); n = 17
    for i in range(n): m.box(.036, h - .125, .060, C, -w / 2 + .070 + (w - .14) * i / (n - 1), .0675 + (h - .125) / 2, .004, b=.004)
    return m
@model
def awning_240():
    m = Model('awning_240', 'structure', 'wall', ['shade', 'outdoor'], proxy=1100, extra=dict(note='Origin on the wall at the underside of the awning; the tie rods reach 0.62 above it. Fix the underside at 2.2 m or more.')); w, d = 2.40, 1.10
    m.box(w, .10, .008, B, 0, .05, .004, b=.001); m.box(w, .10, .045, B, 0, .05, d - .0225, b=.003)
    for s in (-1, 1): m.box(.045, .10, d - .05, B, s * (w / 2 - .0225), .05, (d - .045) / 2 + .004, b=.003)
    n = 19
    for i in range(n): m.box(.036, .070, d - .055, C, -w / 2 + .095 + (w - .19) * i / (n - 1), .050, (d - .045) / 2 + .003, b=.003, grain='z')
    for x in (-.45, .45): m.box(.030, .024, d - .05, B, x, .012, (d - .045) / 2 + .004, b=.002)
    for s in (-1, 1):
        x = s * (w / 2 - .0225); a, b = Vec((x, .105, d - .16)), Vec((x, .575, .030)); m.tube([a, b], .007, B, seg=8); t = a.lerp(b, .5); q = a.lerp(b, .58); m.tube([t, q], .012, G, seg=8); m.box(.075, .13, .008, B, x, .575, .004, b=.002); m.box(.010, .05, .045, B, x, .575, .026, b=.002); m.box(.010, .05, .055, B, x, .115, d - .16, b=.002)
        for y in (.53, .62): m.screw(x, y, .008, .008, .007, G)
    # clear sheet on top keeps the rain off
    m.box(w - .01, .006, d - .01, 'glass_sheet', 0, .106, d / 2, b=.001); [m.box(.040, .008, d - .02, B, x, .112, d / 2, b=.001) for x in (-w / 2 + .022, 0, w / 2 - .022)]; return m
@model
def green_wall_120():
    m = Model('green_wall_120', 'structure', 'wall', ['plant', 'outdoor'], proxy=200); w, h = 1.20, 2.00; q = m.r
    m.box(w, h, .040, 'leaf_core', 0, h / 2, .030, b=.002)
    for s in (-1, 1): m.box(.030, h + .03, .085, B, s * (w / 2 + .006), h / 2, .0425, b=.002)
    for y in (0, h): m.box(w + .04, .030, .085, B, 0, y, .0425, b=.002)
    sd = 3.1; b = Batch(m, 'leaf_small')
    for i in range(3300):   # patches of four plants, thicker in the middle of each patch
        x, y = q.uniform(-1, 1) * (w / 2 - .02), q.uniform(.03, h - .03); k = noise.noise(Vec((x * 2.6 + sd, y * 2.2, 0))); d2 = noise.noise(Vec((x * 6, y * 6, sd))); z = .055 + .055 * max(0, d2 + .35) + q.random() * .035; kind = 0 if k < -.12 else 1 if k < .10 else 2 if k < .28 else 1
        l, wd, c = [(.060, .042, (0, 0, 1)), (.075, .020, (1, 1, 2)), (.045, .034, (2, 1, 2))][kind]; dv = Vec((q.gauss(0, .5), q.gauss(-.35 if kind != 1 else -.1, .45), .55)).normalized(); b.add(*leafgeo(Vec((x, y, z)), dv, Vec((q.gauss(0, .3), 1, .2)), l * q.uniform(.6, 1.25), wd * q.uniform(.8, 1.2), q.choice(c), Vec((dv.x * .4, .45, .9)).normalized()))
    b.done()
    for x, y in ((-.36, 1.52), (.30, 1.18), (-.12, .62), (.42, .45), (-.45, .95), (.10, 1.80)):   # sword ferns hanging out
        c = Batch(m, 'grass_blade')
        for i in range(26):
            a = q.uniform(-1.3, 1.3); L = q.uniform(.16, .28); P = [Vec((x + sin(a) * L * t * .8, y + L * (.35 * t - .95 * t * t) + cos(a) * .05 * t, .07 + .16 * t * (1 - .35 * t))) for t in (0, .33, .66, 1)]; V, F, N, U = ribbon(m, P, .022, 'grass_blade', q.choice((0, 1)), side=Vec((cos(a), 0, -.2)).normalized()); c.add(V, F, N, U); c.add(V, [f[::-1] for f in F], [r[::-1] for r in N], [r[::-1] for r in U])
        c.done()
    return m
def boards(m, w, y0, n, h=.090, gap=.022, t=.020, z=0, x=0):
    for i in range(n): m.box(w, h, t, C, x, y0 + h / 2 + i * (h + gap), z, b=.003)
@model
def fence_100():
    m = Model('fence_100', 'structure', 'floor', ['fence', 'outdoor'], proxy=572, extra=dict(note='One metre along X: post at x=-0.5, boards reach the next post; close a run with fence_post.')); m.box(.060, 1.20, .060, B, -.5, 0, 0, b=.004, base=True); m.box(.064, .006, .064, B, -.5, 1.20, 0, b=.0015, base=True); boards(m, .985, .08, 10, z=.041); m.box(.040, 1.10, .025, C, 0, .62, .019, b=.003); return m
@model
def fence_post():
    m = Model('fence_post', 'structure', 'floor', ['fence', 'outdoor'], proxy=12); m.box(.060, 1.20, .060, B, 0, 0, 0, b=.004, base=True); m.box(.064, .006, .064, B, 0, 1.20, 0, b=.0015, base=True); return m
@model
def gate_out():
    m = Model('gate_out', 'structure', 'floor', ['fence', 'outdoor', 'gate'], proxy=800, extra=dict(note='1.10 between post centres; the leaf is node hinge_gate, turns about Y (opens towards +Z with a negative angle).')); X = .55
    for s in (-1, 1): m.box(.080, 1.28, .080, B, s * X, 0, 0, b=.004, base=True); m.box(.086, .008, .086, B, s * X, 1.28, 0, b=.002, base=True)
    for y in (.28, 1.02): m.cyl(.010, .09, G, -X + .052, y - .045, .030, seg=10); m.box(.03, .05, .006, G, -X + .040, y, .042, b=.001)
    m.hinge('hinge_gate', -X + .052, 0, .030); w = .955
    for y in (.13, 1.13): m.box(w, .040, .030, B, .004, y, .012, b=.003)
    for s in (-1, 1): m.box(.040, 1.04, .030, B, .004 + s * (w / 2 - .02), .11, .012, b=.003, base=True)
    m.beam((-.44, .15, .010), (.44, 1.11, .010), .035, .020, B, b=.003, up=(0, 0, 1)); boards(m, w, .08, 10, z=.038, x=.004)
    m.box(.11, .035, .010, G, .425, .86, .053, b=.002); m.cyl(.006, .17, G, .40, .86, .062, seg=8, axis='x'); m.tube(fillet([(.36, .80, .052), (.36, .80, .092), (.36, .94, .092), (.36, .94, .052)], .02, 3), .007, B, seg=8); m.endhinge(); m.box(.035, .05, .012, G, X - .045, .86, .050, b=.002); return m
@model
def stepping_stones():
    m = Model('stepping_stones', 'path', 'floor', ['path', 'outdoor'], proxy=60, extra=dict(note='Five slabs over 2.9 m along Z, stride 0.62, 2 cm proud of the ground and 6 cm deep.')); q = m.r
    for i in range(5):
        n = 9; a0 = q.random() * 6; rx, rz = q.uniform(.27, .33), q.uniform(.21, .25); p = [(rx * cos(a0 + 2 * pi * k / n) * q.uniform(.86, 1.1), rz * sin(a0 + 2 * pi * k / n) * q.uniform(.86, 1.1)) for k in range(n)]
        with m.at(T((.09 if i % 2 else -.09) + q.uniform(-.03, .03), 0, 1.24 - i * .62), R('X', q.uniform(-.8, .8)), R('Z', q.uniform(-.8, .8))): m.extrude(rpoly(p, .05, 2), .085, 'lib_ground_rock', 'y', at=(0, -.062, 0), b=.009, off=(q.random(), q.random()))
    return m
@model
def path_gravel_edge_200():
    m = Model('path_gravel_edge_200', 'path', 'floor', ['path', 'outdoor'], proxy=40, extra=dict(note='Two metres of gravel path along X, 0.95 wide, steel edging; repeat to length.')); q = m.r; w, l = .95, 2.0; prof = lambda x, z: .012 + .020 * (1 - (2 * z / w) ** 2) + .005 * noise.noise(Vec((x * pi, z * 6, 0)))
    m.grid(lambda u, v: ((u - .5) * l, prof(sin(2 * pi * u) * .5, (.5 - v) * w), (.5 - v) * w), 20, 10, 'lib_ground_gravel', uvm=lambda i, j: (i * l / 20, j * w / 10))
    for s in (-1, 1): m.box(l, .13, .006, 'lib_corten', 0, -.025, s * (w / 2 + .003), b=.001)
    for i in range(150): r = q.uniform(.006, .015); x, z = q.uniform(-.49, .49) * l, q.uniform(-.49, .49) * w; m.blob(r, 'lib_ground_gravel', x, prof(sin(2 * pi * (x / l + .5)) * .5, z) + r * .25, z, sub=1, amp=.25, sq=(1.2, .7, 1), ang=70)
    for i in range(22): s = q.choice((-1, 1)); r = q.uniform(.008, .018); m.blob(r, 'lib_ground_gravel', q.uniform(-.49, .49) * l, r * .3, s * (w / 2 + q.uniform(.02, .12)), sub=1, amp=.25, sq=(1.2, .7, 1), ang=70)
    return m
if __name__ == '__main__': run()
