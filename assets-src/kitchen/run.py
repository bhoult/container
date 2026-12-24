# Test rooms: modules set side by side as a design would do it. Used by build.py --run.
from kit import *; import kit
def scene(which, MODELS, g):
    slab, plain, area = g['slab'], g['plain'], g['area']
    items = []
    def put(name, x, y=0, z=0, deg=0):
        items.append([name, round(x, 4), y, z, deg])
        o = MODELS[name]().objects(True)[0]; o.location = (x, -z, y); o.rotation_euler = (0, 0, math.radians(deg))
    def row(names, x, y=0, z=0):   # names with widths, left to right
        for n, w in names:
            if n: put(n, x + w / 2, y, z)
            x += w
    fl = plain('floor', 'a98a66', .5); wl = plain('wall', 'e4dfd5', .9); bs = plain('splash', 'e9e6df', .25)
    if which == 'a':
        kit.TINT.update(a='46584c', b=None, c='8f7443'); slab((-2.6, 2.6), (-.05, 0), (-.1, 4.5), fl); slab((-2.6, 2.6), (0, 2.5), (-.1, 0), wl); slab((-2.7, -2.13), (0, 2.5), (-.1, 4.5), wl); slab((-2.6, 2.6), (2.5, 2.6), (-.1, 4.5), wl); slab((-1.5, 1.72), (.91, 1.40), (0, .008), bs)
        row([('k_fridge_60_panel', .6), ('k_base_60', .6), ('k_base_oven_60', .6), ('k_base_30', .3), ('k_base_sink_80', .8), ('k_base_dishwasher_60', .6), ('k_base_washer_60', .6), ('k_end_panel', .02)], -2.1); row([('k_wall_60', .6), ('k_hood_60', .6)], -1.5, 1.40); row([('k_wall_open_90', .9), ('k_wall_60', .6)], -.30, 1.40)
        put('c_knife_block', -1.33, .91, .17); put('c_boards', -1.06, .91, .06); put('c_pot', -.76, .916, .22); put('c_pan', -.44, .916, .42, 0); put('c_utensils', -.17, .91, .14); put('c_coffee', 1.05, .91, .22); put('c_mugs', .80, .91, .16); put('c_fruit_bowl', 1.42, .91, .33); put('c_jars', 1.45, .91, .10)
        area((.5, 2.3, 4.2), (0, 1, 0), 2.6, 90, (1, .97, .92)); area((2.55, 1.6, 2.4), (-1, .9, .2), 1.5, 70, (1, .93, .84))
    if which == 'b':
        kit.TINT.update(a='46584c', b='6d6f70', c='2b2a28'); slab((-2.6, 3), (-.05, 0), (-.1, 5), fl); slab((-2.6, 3), (0, 2.5), (-.1, 0), wl); slab((-2.2, -2.1), (0, 2.5), (-.1, 5), wl); slab((-2.6, 3), (2.5, 2.6), (-.1, 5), wl)
        put('k_corner_90_wood', -1.65); row([('k_base_oven_60_wood', .6), ('k_base_60_wood', .6), ('k_tall_oven_60_wood', .6), ('k_fridge_60_wood', .6)], -1.2); row([('k_hood_60', .6)], -1.2, 1.55); row([('k_wall_open_60_wood', .6)], -.6, 1.40)
        put('k_base_sink_80_wood', -2.1, 0, 1.30, 90); put('k_base_60_wood', -2.1, 0, 2.0, 90); put('k_end_panel_left_wood', -2.1, 0, 2.31, 90)
        put('k_island_180_wood', .35, 0, 2.25); put('c_fruit_bowl', .5, .91, 2.2); put('c_wine', -.15, .91, 2.3); put('c_bread', -.3, .91, .30); put('c_kettle', -1.85, .91, .25, 30); put('c_toaster', -1.88, .91, 1.98, 90); put('c_dish_rack', -1.8, .91, .72, 90)
        area((.5, 2.3, 4.6), (0, 1, 0), 2.6, 100, (1, .97, .92)); area((2.9, 1.7, 2.6), (-1, .9, .5), 1.5, 80, (1, .93, .84))
    if which == 'l':
        kit.TINT.update(a='7d8f96', c='2b2a28'); slab((-2.6, 2.6), (-.05, 0), (-.1, 4.5), fl); slab((-2.6, 2.6), (0, 2.5), (-.1, 0), wl); slab((-2.6, 2.6), (2.5, 2.6), (-.1, 4.5), wl); slab((-2.7, -2.1), (0, 2.5), (-.1, 4.5), wl)
        put('laundry_cabinet_70', -1.70); put('utility_sink_60', -1.0); put('laundry_counter_130', .02); put('drying_rack_wall', 1.25, 1.35); put('laundry_basket', 1.02, 0, .40, 30)
        area((.5, 2.3, 4.2), (0, 1, 0), 2.6, 90, (1, .97, .92)); area((2.55, 1.6, 2.4), (-1, .9, .2), 1.5, 60, (1, .93, .84))
    json.dump(dict(tints={k: '#' + v for k, v in kit.TINT.items() if v}, items=items), open(os.path.join(RAW, f'run-{which}.json'), 'w'))   # view.ts shows the same room with the real materials
