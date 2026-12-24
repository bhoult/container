# Base units, corner, end panels, compact kitchens.
from cab import *
def unit(name, w, wood, top=True, body=True):
    m = Kit(name, wood); x = w / 2; m.meta = dict(category='kitchen', anchor='floor', tags=['kitchen', 'base'], top=TOP, tints=dict(a='#6d7a6a', b='#ffffff', c='#3a3835'))
    if body: m.body(-x, x)
    if top: m.top(-x, x)
    return m
def base_60(n, wd): m = unit(n, .6, wd); m.drawers(-.3, .3); return m
def base_door_60(n, wd): m = unit(n, .6, wd); m.door(-.3, .3, F0, F1, 'r'); return m
def base_30(n, wd): m = unit(n, .3, wd); m.front(-.15, .15, F0, F1); m.grip(0, F1, .3, ln=.12); return m
def base_sink_80(n, wd):
    m = unit(n, .8, wd, top=False); h = m.bowl(0, .335, .54, .39); m.top(-.4, .4, [h]); m.door(-.4, 0, F0, F1, 'r'); m.door(0, .4, F0, F1, 'l'); m.tap(0, .075); m.soap(.215, .078)
    m.drape('lib_linen', [(.640, .800), (.640, .905), (.632, .9165), (.560, .9165)], -.20, .17, folds=1.3, amp=.0028, t=.0035, nu=22, nv=16, seed=2); return m
def base_oven_60(n, wd):
    m = unit(n, .6, wd); m.oven_face(F1 - .5965, towel=True); m.front(-.3, .3, F0, F1 - .598, slab=True, grain='y'); m.hob(0, .315, .58, .51, 'hob_60'); return m
def base_dishwasher_60(n, wd):
    m = unit(n, .6, wd); m.front(-.3, .3, F0, F1); m.grip(0, F1, .6, ln=.30); return m
def compact_180(n, wd):
    m = Kit(n, wd); m.meta = dict(category='kitchen', anchor='floor', tags=['kitchen', 'compact'], top=TOP, tints=dict(a='#6d7a6a', b='#ffffff', c='#3a3835')); a, b, c, d = -.9, -.35, .25, .9
    m.body(-.9, .9); h = m.bowl((b + c) / 2, .335, .46, .38); m.top(-.9, .9, [h], ends='lr'); m.fridge_low(a, b); m.door(b, (b + c) / 2, F0, F1, 'r'); m.door((b + c) / 2, c, F0, F1, 'l'); m.drawers(c, d)
    m.hob((c + d) / 2, .315, .29, .51, 'hob_30'); m.tap((b + c) / 2, .075, .26, .17); m.soap(.16, .078); m.drape('lib_linen', [(.640, .790), (.640, .905), (.632, .9165), (.545, .9165)], -.17, .16, folds=1.3, amp=.0028, t=.0035, nu=22, nv=16, seed=2); return m
def compact_120(n, wd):
    m = Kit(n, wd); m.meta = dict(category='kitchen', anchor='floor', tags=['kitchen', 'compact'], top=TOP, tints=dict(a='#6d7a6a', b='#ffffff', c='#3a3835'))
    m.body(-.6, .6); h = m.bowl(.085, .335, .30, .38); m.top(-.6, .6, [h], ends='lr'); m.fridge_low(-.6, -.1); m.front(-.1, .6, F1 - .145, F1); m.grip(.25, F1, .7); m.door(-.1, .25, F0, F1 - .145, 'r'); m.door(.25, .6, F0, F1 - .145, 'l')
    m.hob(.43, .315, .29, .51, 'hob_30'); m.tap(.085, .075, .26, .17); m.soap(-.045, .078); return m
def fridge_low(m, a, b):
    """Under-counter fridge: steel door with a recessed grip along its top, vented toe kick."""
    g = GAP / 2; m.box(STEEL, (a + g, b - g), (F0 + g, .842), (FRONT - .035, FRONT + .004), r=.003, grain='y'); m.box(BLACK, (a + g, b - g), (.842, F1 - g), (FRONT - .035, FRONT - .020), r=0, skip='-z'); m.box(STEEL, (a + g, b - g), (.866, F1 - g), (FRONT - .035, FRONT + .004), r=.002, grain='x'); m.vents(a + .06, b - .06)
Kit.fridge_low = fridge_low
MODELS = {}
def both(name, f): MODELS[name] = lambda: f(name, False); MODELS[name + '_wood'] = lambda: f(name + '_wood', True)
for k, f in dict(k_base_60=base_60, k_base_door_60=base_door_60, k_base_30=base_30, k_base_sink_80=base_sink_80, k_base_oven_60=base_oven_60, k_base_dishwasher_60=base_dishwasher_60, k_compact_180=compact_180, k_compact_120=compact_120).items(): both(k, f)
