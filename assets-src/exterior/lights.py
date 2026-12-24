"""Outdoor lights. Each lists its lamps in the sidecar."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
G = 'lib_steel_galvanized'; B = 'lib_steel_black'; PB = 'lib_plastic_black'; E = matdef('emit_warm', 'fff0d6', emit=5.)
def spot(p, d, lm, cone, k=2700): return {'p': p, 'lm': lm, 'k': k, 'type': 'spot', 'dir': d, 'cone': cone}
def pt(p, lm, k=2700): return {'p': p, 'lm': lm, 'k': k, 'type': 'point'}
@model
def light_wall_out():
    m = Model('light_wall_out', 'light', 'wall', ['light', 'outdoor'], proxy=40, lights=[spot([0, .012, .078], [0, -1, 0], 420, 70), spot([0, .188, .078], [0, 1, 0], 260, 70)]); r = .036; z = .078
    m.box(.062, .110, .012, B, 0, .10, .006, b=.002); m.box(.026, .026, .034, B, 0, .10, .026, b=.002)
    m.lathe([(r - .003, .012), (r - .003, .0), (r, .0), (r, .20), (r - .003, .20), (r - .003, .188)], B, 28, at=(0, 0, z), ang=35)
    for y, s in ((.012, -1), (.188, 1)): m.lathe([(r - .003, y), (0, y)][::s if s < 0 else 1], E, 24, at=(0, 0, z)) if s > 0 else m.lathe([(0, y), (r - .003, y)], E, 24, at=(0, 0, z))
    return m
@model
def light_bollard():
    m = Model('light_bollard', 'light', 'floor', ['light', 'outdoor', 'path'], proxy=50, lights=[pt([0, .70, 0], 350)]); w = .09
    m.box(.14, .008, .14, B, 0, 0, 0, b=.002, base=True); m.box(w, .62, w, B, 0, .008, 0, b=.003, base=True); m.box(w, .045, w, B, 0, .755, 0, b=.003, base=True)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box(.010, .13, .010, B, sx * (w / 2 - .006), .627, sz * (w / 2 - .006), b=.001, base=True); m.screw(sx * .056, .008, sz * .056, .006, .005, G, 'y')
    m.box(.052, .125, .052, E, 0, .628, 0, b=.004, base=True)
    for i in range(4): m.box(w - .002, .004, w - .002, B, 0, .648 + i * .029, 0, b=.0008)
    return m
@model
def light_step():
    m = Model('light_step', 'light', 'wall', ['light', 'outdoor', 'steps'], proxy=30, lights=[spot([0, .034, .022], [0, -.85, .53], 120, 95)]); w, h = .20, .075
    m.extrude(rpoly(rect(w, h, .006, 3, 0, h / 2)), .006, B, b=.0015, holes=[rect(w - .040, .022, .004, 2, 0, .034)]); m.mesh([(-w / 2 + .019, .022, .002), (w / 2 - .019, .022, .002), (w / 2 - .019, .046, .002), (-w / 2 + .019, .046, .002)], [(0, 1, 2, 3)], E)
    m.extrude([(.004, .046), (.026, .040), (.026, .0435), (.004, .054)], w - .036, B, 'x', at=(-w / 2 + .018, 0, 0), b=.0008); return m
@model
def light_path():
    m = Model('light_path', 'light', 'floor', ['light', 'outdoor', 'path'], proxy=40, lights=[spot([0, .515, 0], [0, -1, 0], 220, 150)])
    m.cyl(.012, .56, B, 0, -.05, 0, seg=12, b=0); m.lathe([(.032, 0), (.030, .006), (.013, .018)], B, 16); m.lathe([(.016, .490), (.018, .495), (.018, .528), (.012, .535)], B, 14)
    m.lathe([(.095, .528), (.097, .531), (.060, .552), (.020, .566), (.006, .572), (.006, .580), (0, .581)], B, 28, ang=35); m.lathe([(0, .530), (.045, .530), (.094, .5285)][::1], B, 28); m.lathe([(0, .5265), (.034, .5265), (.036, .530)], E, 20); return m
@model
def lantern_out():
    m = Model('lantern_out', 'light', 'floor', ['light', 'outdoor', 'decor'], proxy=70, lights=[pt([0, .135, 0], 90, 2100)]); w, h = .20, .34
    m.box(w, .022, w, B, 0, .012, 0, b=.003, base=True); [m.box(.03, .012, .03, B, sx * .075, 0, sz * .075, b=.002, base=True) for sx in (-1, 1) for sz in (-1, 1)]
    for sx in (-1, 1):
        for sz in (-1, 1): m.box(.014, h, .014, B, sx * (w / 2 - .010), .034, sz * (w / 2 - .010), b=.0015, base=True)
    for a in range(4):
        with m.at(R('Y', 90 * a)): m.box(w - .030, .012, .010, B, 0, .040, w / 2 - .010, b=.001); m.box(w - .030, .012, .010, B, 0, .034 + h - .006, w / 2 - .010, b=.001); m.box(w - .034, h - .020, .002, 'glass_lantern', 0, .034 + h / 2, w / 2 - .010, b=0)
    y = .034 + h; V = [(sx * w * .56, y, sz * w * .56) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(sx * w * .56, y + .012, sz * w * .56) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(sx * .038, y + .085, sz * .038) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    m.mesh(V, [(0, 1, 2, 3)] + [(r * 4 + (i + 1) % 4, r * 4 + i, (r + 1) * 4 + i, (r + 1) * 4 + (i + 1) % 4) for r in range(2) for i in range(4)] + [(11, 10, 9, 8)], B, ang=20); m.box(.060, .035, .060, B, 0, y + .080, 0, b=.003, base=True); m.box(.090, .008, .090, B, 0, y + .115, 0, b=.002, base=True)
    m.tube(fillet([(-.05, y + .08, 0), (-.05, y + .20, 0), (.05, y + .20, 0), (.05, y + .08, 0)], .045, 5), .004, B, seg=7); m.lathe([(.034, .034), (.036, .037), (.036, .118), (.032, .124), (.012, .120), (0, .119)], 'candle_wax', 20, ang=50); m.cyl(.0012, .016, 'lib_plastic_black', 0, .118, 0, seg=5, b=0)
    m.lathe([(0, .130), (.006, .137), (.0065, .144), (.003, .158), (0, .170)], E, 10, ang=80); return m
matdef('candle_wax', 'efe6d2', .5)
if __name__ == '__main__': run()
