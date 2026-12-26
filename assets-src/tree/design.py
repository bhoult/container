# Writes designs/c40-40-20-tree.json: the Christmas Tree House, exactly 40 containers. python3 assets-src/tree/design.py [out.json]
# Nine storeys. Wide ones (1, 3, 5, 7) are the boughs, narrow ones between them stand back; the stair turns up in the middle of all of them, at the same place.
import sys, os, json
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../'); H, W, L4, L2 = 2.896, 2.438, 12.192, 6.058; Y0 = .05; Y = [round(Y0 + i * H, 3) for i in range(9)]
r3 = lambda v: round(v, 3)
BOUGH, NECK, BARK = ['#1f6238', '#235f3a', '#1b5a34'], '#174a2c', '#5d3f2a'
C, LK, O, P, RM, I, K, S, RF = [], [], [], [], [], [], [], [], []
def box(id, size, x, z, lv, dir, color, **k): C.append(dict(id=id, size=size, x=r3(x), z=r3(z), y=Y[lv], dir=dir, color=color, **k))
def link(id, h, lv): LK.append(dict(id=id, x=r3(-h), z=r3(-h), y=Y[lv], size=[r3(2 * h), r3(2 * h)]))
def op(c, side, t, a, b, head, sill=0, **k): O.append(dict(c=c, side=side, type=t, span=[a, b], **({'sill': sill} if sill else {}), head=head, **k))
def room(id, name, t, c, rect, **k): RM.append(dict(id=id, name=name, type=t, c=c, rect=[r3(v) for v in rect], **k))
def part(c, a, b, *o): P.append({'c': c, 'from': [r3(v) for v in a], 'to': [r3(v) for v in b], **({'openings': [dict(type=t, span=[p, q], head=h, **k) for t, p, q, h, k in o]} if o else {})})
at = None
def it(m, x, z, r=0, y=0, on=None, **k): I.append(dict(m=m, p=[round(x, 3), y, round(z, 3)], **({'r': r} if r else {}), on=on or at, **k))
def st(a, b, size=.10, **k): S.append(dict({'from': [r3(v) for v in a], 'to': [r3(v) for v in b]}, size=size, **k))
def deck(rect, lv, **k): K.append(dict(rect=[r3(v) for v in rect], y=r3(Y[lv] + .10), on_roof=True, rail_style='steel', **k))
STORE = dict(store=True); w15, w3 = 1.5 * W, 3 * W; hl = L2 / 2; ZP = 1.358; XP = 1.164  # half of 3 widths; half a short box; centre lines of the walls round the stair

# ---------------------------------------------------------------- the forty boxes
for i, n in enumerate('ABC'): box('T' + n, 20, -w15 + i * W, -hl, 0, 'z', BARK)                                                       # 3: the trunk
RING = L4 / 2 + W; HOLE = RING - 2 * W                                                                                               # 8: the lowest bough, pairs of long boxes round a hall
for j, n in enumerate('ab'):
    q = HOLE + j * W; c = BOUGH[j]
    box('S1' + n, 40, -HOLE, q, 1, 'x', c); box('N1' + n, 40, HOLE - L4, -q - W, 1, 'x', c); box('E1' + n, 40, q, HOLE - L4, 1, 'z', c); box('W1' + n, 40, -q - W, -HOLE, 1, 'z', c)
link('H1', HOLE, 1)
for i, n in enumerate('ABCDE'): box(n + '2', 40, -2.5 * W + i * W, -L4 / 2, 2, 'z', NECK, **(STORE if n in 'A' else {}))               # 5: living
h3 = L4 / 2 - W / 2
def ring(lv, l, size, h, stores):                                                                                                     # four boxes round a hall, each at the end of the one before
    box(f'S{lv}', size, -h, h, lv, 'x', BOUGH[0], **(STORE if 'S' in stores else {})); box(f'N{lv}', size, h - l, -h - W, lv, 'x', BOUGH[2], **(STORE if 'N' in stores else {}))
    box(f'E{lv}', size, h, h - l, lv, 'z', BOUGH[1], **(STORE if 'E' in stores else {})); box(f'W{lv}', size, -h - W, -h, lv, 'z', BOUGH[1], **(STORE if 'W' in stores else {})); link(f'H{lv}', h, lv)
ring(3, L4, 40, h3, 'NEW')                                                                                                           # 4
def cross(lv, wings, col, stores):                                                                                                   # three short boxes side by side, one before and one behind them, and wings
    n = 3 + 2 * wings
    for i in range(n): m = 'ABCDE'[i + (0 if wings else 1)]; box(f'{m}{lv}', 20, -n / 2 * W + i * W, -hl, lv, 'z', col[i % len(col)], **(STORE if m in stores else {}))
cross(4, 0, [NECK], 'BD'); box('N4', 20, -hl, -hl - W, 4, 'x', NECK, **STORE); box('S4', 20, -hl, hl, 4, 'x', NECK)                    # 5
cross(5, 1, BOUGH, 'AE'); box('N5', 20, -hl, -hl - W, 5, 'x', BOUGH[2], **STORE); box('S5', 20, -hl, hl, 5, 'x', BOUGH[0], **STORE)     # 7
cross(6, 0, [NECK], '')                                                                                                              # 3
h7 = L2 / 2 - W / 2; ring(7, L2, 20, h7, 'NESW')                                                                                      # 4
box('C8', 20, -W / 2, -hl, 8, 'z', BOUGH[0])                                                                                          # 1
assert len(C) == 40, len(C)

# ---------------------------------------------------------------- columns: every corner that hangs over the storey below stands on a stick of candy
def posts(lv, boxes, y0, size, free):
    got = []
    for c in C:
        if c['id'] not in boxes: continue
        dx, dz = (L4 if c['size'] == 40 else L2, W) if c['dir'] == 'x' else (W, L4 if c['size'] == 40 else L2)
        for x in (c['x'] + .14, c['x'] + dx - .14):
            for z in (c['z'] + .14, c['z'] + dz - .14):
                if free(x, z) and not any(abs(x - p) + abs(z - q) < .75 for p, q in got): got.append((x, z))
    for x, z in got: st([x, y0, z], [x, Y[lv], z], size, shape='candy')
    return got
n1 = posts(1, [k + j for k in ('S1', 'N1', 'E1', 'W1') for j in 'ab'], .05, .28, lambda x, z: max(abs(x), abs(z)) > 3.3)
n3 = posts(3, ['S3', 'N3', 'E3', 'W3'], Y[2], .20, lambda x, z: max(abs(x), abs(z)) > 6.2)
n5 = posts(5, ['A5', 'E5'], Y[4], .18, lambda x, z: abs(x) > 5)
n7 = posts(7, ['S7', 'N7', 'E7', 'W7'], Y[6], .16, lambda x, z: (abs(z) > 3.2 and abs(x) < 3 and abs(z) < 5.4) or (abs(x) > 3.8 and abs(z) < 2.9))

# The corners of the trunk, of storey 4, 5 and 6 lie over each other. Columns carry them through the two halls; on storey 2 they stand inside the walls.
for lv in (1, 3):
    for q in (-1, 1): [st([q * 3.52, Y[lv] + .17, w * 2.90], [q * 3.52, Y[lv] + 2.846, w * 2.90], .20, shape='candy') for w in (-1, 1)]
for q in (-1, 1): [st([q * 3.585, Y[2] + .02, w * 2.90], [q * 3.585, Y[3], w * 2.90], .10) for w in (-1, 1)]

# ---------------------------------------------------------------- rooms
def shaft(c, wide, *south):  # walls round the stair; the way off it is in the south wall, at the landing
    part(c, (-wide, ZP), (wide, ZP), ('open', .17, 1.07, 2.10, {})); part(c, (-wide, -ZP), (wide, -ZP))
    if wide < 1.2: part(c, (-wide, -ZP), (-wide, ZP)); part(c, (wide, -ZP), (wide, ZP))
hw = W / 2
# trunk
room('entry', 'Entrance in the trunk', 'entry', 'TB', [-w15, ZP, w15, hl]); room('stair0', 'Foot of the stair', 'hall', 'TB', [-hw, -ZP, hw, ZP]); room('cloak', 'Boots and coats', 'utility', 'TC', [hw, -hl, w15, ZP]); room('boiler', 'Heat and water', 'utility', 'TB', [-hw, -hl, hw, -ZP]); room('wash', 'Washroom', 'bath', 'TA', [-w15, -hl, -hw, ZP])
shaft('TB', hw); part('TA', (-w15, ZP), (-hw, ZP), ('door', -2.9, -2.05, 2.10, {})); part('TC', (hw, ZP), (w15, ZP), ('door', 2.05, 2.9, 2.10, {}))
op('TB', 'south', 'door', -.50, .50, 2.30, entry=True, style='arched plank walnut leaded', canopy=False); op('TB', 'west', 'open', 1.52, 2.72, 2.30); op('TB', 'east', 'open', 1.52, 2.72, 2.30); op('TB', 'east', 'door', -2.55, -1.70, 2.10)
for c, a in (('TA', -2.45), ('TC', 2.45)): op(c, 'south', 'window', a - .45, a + .45, 2.10, .95, style='round')
# the workshop
room('hall', "Santa's workshop", 'office', 'H1', [-HOLE, -HOLE, HOLE, HOLE]); room('bench', 'Toy benches', 'office', 'S1a', [-HOLE, HOLE, RING, RING]); room('wrap', 'Wrapping and packing', 'office', 'E1a', [HOLE, -RING, RING, HOLE])
room('kitchen', 'Cocoa kitchen', 'kitchen', 'N1a', [-RING + 3.0, -RING, HOLE, -HOLE]); room('pantry', 'Pantry', 'utility', 'N1a', [-RING, -RING, -RING + 3.0, -HOLE]); room('mail', 'Mail room', 'office', 'W1a', [-RING, -HOLE, -HOLE, HOLE - .2]); room('office', "Santa's office", 'office', 'W1a', [-RING, HOLE - .2, -HOLE, RING])
shaft('H1', XP)
for s, c, lo, hi in (('north', 'S1a', -3.3, 3.3), ('south', 'N1a', -3.3, 3.3), ('west', 'E1a', -2.7, 2.7), ('east', 'W1a', -2.7, 2.7)): op(c, s, 'open', lo, -.2, 2.30, style='beam'); op(c, s, 'open', .2, hi, 2.30, style='beam')
op('S1a', 'south', 'open', -3.3, 2.3, 2.30, style='beam'); op('S1a', 'south', 'open', 2.7, 8.2, 2.30, style='beam'); op('E1a', 'east', 'open', -8.2, -2.7, 2.30, style='beam'); op('E1a', 'east', 'open', -2.3, 3.3, 2.30, style='beam')
op('N1a', 'north', 'open', -5.2, -1.2, 2.30, style='beam'); op('N1a', 'north', 'open', -.8, 3.3, 2.30, style='beam'); op('N1a', 'north', 'open', -8.2, -5.9, 2.30, style='beam'); op('W1a', 'west', 'open', -3.3, 3.1, 2.30, style='beam'); op('W1a', 'west', 'open', 3.8, 8.2, 2.30, style='beam')
for q in 'ab': z = {'a': [-6.096, -HOLE], 'b': [-RING, -6.096]}[q]; part('N1' + q, (-RING + 3.0, z[0]), (-RING + 3.0, z[1]), *([('door', -5.3, -4.45, 2.10, {})] if q == 'a' else []))
for q in 'ab': x = {'a': [-6.096, -HOLE], 'b': [-RING, -6.096]}[q]; part('W1' + q, (x[0], HOLE - .2), (x[1], HOLE - .2), *([('door', -5.3, -4.45, 2.10, {})] if q == 'a' else []))
for a, b in ((-3.0, -.9), (-.4, 1.7), (2.9, 5.0), (5.6, 7.7)): op('S1b', 'south', 'window', a, b, 2.30, .75, panes=3)
for a, b in ((-7.7, -5.6), (-2.0, .1), (.8, 2.9)): op('E1b', 'east', 'window', a, b, 2.30, .75, panes=3)
for a, b in ((-4.6, -2.9), (.6, 2.3)): op('N1b', 'north', 'window', a, b, 2.30, 1.10, panes=2)
for a, b in ((-2.2, -.1), (.6, 2.7), (4.9, 7.0)): op('W1b', 'west', 'window', a, b, 2.30, .75, panes=3)
# where Santa lives
zN = L4 / 2; room('living', 'Fireside', 'living', 'C2', [-w15, ZP, w15, zN]); room('stair2', 'Stair to the toys', 'hall', 'C2', [-hw, -ZP, hw, ZP]); room('pass', 'Passage', 'hall', 'D2', [hw, -ZP, w15, ZP]); room('bedroom', "Santa's bedroom", 'bedroom', 'C2', [-hw, -zN, w15, -ZP])
room('closet', "Santa's dressing room", 'utility', 'B2', [-w15, -3.0, -hw, ZP]); room('bath', "Santa's bath", 'bath', 'B2', [-w15, -zN, -hw, -3.0]); room('bunks', "Elves' bunks", 'bedroom', 'E2', [w15, -zN, 2.5 * W, zN])
shaft('C2', hw); part('B2', (-w15, ZP), (-hw, ZP)); part('B2', (-w15, -3.0), (-hw, -3.0)); part('D2', (hw, ZP), (w15, ZP), ('open', 1.95, 2.95, 2.30, {})); part('D2', (hw, -ZP), (w15, -ZP), ('door', 2.0, 2.85, 2.10, {}))
for a, b in ((1.70, 3.60), (4.0, 5.75)): op('C2', 'west', 'open', a, b, 2.30, style='beam'); op('C2', 'east', 'open', a, b, 2.30, style='beam')
op('D2', 'west', 'open', -5.75, -1.75, 2.30, style='beam'); op('C2', 'west', 'door', -2.75, -1.90, 2.10); op('C2', 'west', 'door', -4.95, -4.10, 2.10); op('D2', 'east', 'door', -.45, .40, 2.10)
op('B2', 'south', 'window', -3.2, -1.7, 2.20, .60, panes=2); op('C2', 'south', 'door', -.50, .50, 2.20, style='glass'); op('D2', 'south', 'window', 1.7, 3.2, 2.20, .60, panes=2); op('E2', 'south', 'window', 4.1, 5.6, 2.10, .80, panes=2, style='casement')
op('C2', 'north', 'window', -.75, .75, 2.10, .80, panes=2, style='casement'); op('D2', 'north', 'window', 1.7, 3.2, 2.10, .80, panes=2, style='casement'); op('B2', 'north', 'window', -2.8, -2.0, 2.10, 1.40, style='awning'); op('E2', 'north', 'window', 4.1, 5.6, 2.10, .80, panes=2, style='casement')
for a in (-4.6, -1.9, 1.0, 3.6): op('E2', 'east', 'window', a, a + .8, 2.10, 1.0, style='round')
# the toy hall
room('gifts', 'The hall of toys', 'living', 'H3', [-h3, -h3, h3, h3]); room('shopfront', 'Toys for the good', 'living', 'S3', [-h3, h3, h3 + W, h3 + W]); shaft('H3', XP)
op('S3', 'north', 'open', -4.5, -1.7, 2.30, style='beam'); op('S3', 'north', 'open', -1.4, 1.4, 2.30, style='beam'); op('S3', 'north', 'open', 1.7, 4.5, 2.30, style='beam')
for a in (-4.3, -1.6, 1.1, 3.8): op('S3', 'south', 'window', a, a + 2.1, 2.30, .55, panes=3)
# trains, reindeer, the plan for the night, the lookout
room('stair4', 'Landing', 'hall', 'C4', [-hw, -hl, hw, hl]); room('trains', 'Train room', 'living', 'S4', [-hl, hl, hl, hl + W]); shaft('C4', hw); op('C4', 'south', 'open', -.80, .80, 2.30)
op('S4', 'south', 'door', -.50, .50, 2.20, style='glass'); op('S4', 'south', 'window', -2.5, -1.0, 2.20, .60, panes=2); op('S4', 'south', 'window', 1.0, 2.5, 2.20, .60, panes=2)
room('stable', 'Reindeer loft', 'utility', 'C5', [-w15, -hl, w15, hl]); shaft('C5', hw)
for s in ('west', 'east'):
    for lv in '56': op('C' + lv, s, 'open', 1.55, 2.72, 2.30, style='beam'); op('C' + lv, s, 'open', -2.72, -1.55, 2.30, style='beam')
room('flight', 'The plan for the night', 'office', 'C6', [-w15, -hl, w15, hl]); shaft('C6', hw); op('C6', 'south', 'door', -.50, .50, 2.20, style='glass')
for c, a in (('B6', -2.45), ('D6', 2.45)): op(c, 'south', 'window', a - .75, a + .75, 2.20, .60, panes=2); op(c, 'north', 'window', a - .75, a + .75, 2.20, .60, panes=2)
room('stair7', 'Last turn of the stair', 'hall', 'H7', [-h7, -h7, h7, h7]); shaft('H7', XP)
room('lookout', "Under the star", 'living', 'C8', [-hw, -hl, hw, hl]); op('C8', 'south', 'door', -.50, .50, 2.20, style='glass'); op('C8', 'north', 'window', -.75, .75, 2.20, .60, panes=2)
for a in (-2.4, 1.5): op('C8', 'east', 'window', a, a + .9, 2.10, .85, style='round'); op('C8', 'west', 'window', a, a + .9, 2.10, .85, style='round')
for n, lv in (('stair0', 0), ('hall', 1), ('stair2', 2), ('gifts', 3), ('stair4', 4), ('stable', 5), ('flight', 6), ('stair7', 7)): it('stair_tower', 0, 0, 90, on=n)

# ---------------------------------------------------------------- walls
fin = lambda set, tint=None: dict(set=set, **(dict(tint=tint) if tint else {}))
for id, w in dict(office=fin('paint_matte', '#24483a'), stable=fin('pine_boards'), flight=fin('paint_matte', '#22344f'), lookout=fin('shiplap', '#f1e8d6'), trains=fin('paint_matte', '#2c5945'), bunks=fin('shiplap', '#efe4cc'), bench=fin('shiplap', '#f1e6cf'), wrap=fin('shiplap', '#f1e6cf'), mail=fin('shiplap', '#f1e6cf'), wash=fin('tile_subway', '#f3f1ea'), bath=fin('tile_subway', '#f3f1ea'), stair7=fin('pine_boards'), entry=fin('pine_boards')).items(): next(r for r in RM if r['id'] == id)['wall'] = w
for id, f in dict(wash='floor_hex', bath='floor_hex', cloak='floor_slate', boiler='floor_concrete', entry='floor_slate', stable='wood_deck').items(): next(r for r in RM if r['id'] == id)['floor'] = fin(f)
next(r for r in RM if r['id'] == 'kitchen')['panels'] = [dict(side='north', span=[-5.21, .16], y=[.91, 1.5], set='tile_zellige', tint='#e6dfcf')]; next(r for r in RM if r['id'] == 'bedroom')['accent'] = dict(east=fin('paint_matte', '#24483a')); next(r for r in RM if r['id'] == 'living')['accent'] = dict(west=fin('paint_matte', '#24483a'))

# ---------------------------------------------------------------- furniture
RED, GOLD, GREEN, CREAM = '#a3121e', '#c99a3a', '#1c4a2c', '#f2ead8'
at = 'entry'; it('coat_hooks', 3.557, 2.16, -90, .62); it('shoe_bench_90', 3.37, 2.16, -90); it('closet_100', -3.557, 2.16, 90); it('closet_shoes_60', -1.72, 1.403); it('rug_round_160', 0, 2.17); it('star_lantern', -1.62, 2.25); it('star_lantern', 1.62, 2.25); it('garland_200', 0, 1.403, 0, 2.42, s=[.55, .7, 1])
at = 'cloak'; it('washer_dryer_stack', 3.23, -2.929); it('utility_sink_60', 2.55, -2.929); it('coat_hooks', 3.557, -.92, -90, .62); it('boots', 3.38, -1.15, -90); it('boots', 3.38, -.70, -90); it('snow_shovel', 1.319, -.55, 90); it('sled', 1.62, .55, 0); it('closet_shoes_60', 3.557, .40, -90); it('laundry_basket', 1.62, -1.35) if 0 else None
at = 'boiler'; it('battery_box', 0, -2.929, 0, .45); it('drying_rack_wall', -.70, -1.403, 180, 1.2) if 0 else None; it('shelf_wall_90', -1.119, -2.15, 90, 1.4) if 0 else None; it('log_rack_indoor', -.85, -2.70) if 0 else None
at = 'wash'; it('shower_90x90', -3.0, -2.929); it('toilet_wall', -3.557, -1.25, 90); it('toilet_roll', -3.557, -.80, 90, .7); it('vanity_60', -3.557, -.20, 90); it('mirror_round_60', -3.557, -.20, 90, 1.25); it('towel_rail', -1.319, -1.6, -90, 1.0); it('bath_mat', -3.0, -1.65)
at = 'hall'; it('bench_160', 1.42, 0, 90); it('train_table_240', 0, 2.62); it('toy_shelf_180', -1.85, -1.95, 45) if 0 else None
it('rocking_horse', -2.75, -2.75, 0, tint={}); it('rocking_horse', -1.35, -2.75); it('rocking_horse', .05, -2.75); it('teddy_big', 2.95, -2.95, -45); it('gifts_b', 2.25, -3.10, 10); it('nice_list', -1.209, 0, -90); it('nutcracker_150', 1.65, 1.95, 30); it('nutcracker_150', -1.65, 1.95, -30)
it('xmas_tree_in', -2.85, 2.80, 0, s=[1.2, 1.2, 1.2]); it('gifts_a', -2.85, 1.70, 90, s=[.8, .8, .8]); it('garland_200', 1.209, 0, 90, 2.2); it('garland_200', 0, -1.403, 180, 2.2); it('mail_sack', -2.95, .55, 60) if 0 else None
for x, z in ((-2.35, -2.35), (2.35, -2.35), (-2.35, 1.2), (2.35, 2.35)): it('star_lantern', x, z)
at = 'bench'
for i, x in enumerate((-1.95, .65, 3.95, 6.65)): it('toy_bench_200', x, 8.02, 180); it('kid_chair', x - .45, 7.26, 180, tint=dict(a=[RED, GREEN][i % 2])); it('kid_chair', x + .50, 7.24, 175, tint=dict(a=[GREEN, RED][i % 2]))
it('toy_bench_200', 6.15, 4.17); it('tool_wall_180', 6.15, 3.758, 0, 1.05); it('kid_chair', 5.8, 4.93, 10, tint=dict(a=RED)); it('toy_shelf_180', 8.434, 5.92, -90) if 0 else None; it('toy_shelf_120', 8.434, 4.95, -90); it('toy_shelf_120', 8.434, 6.85, -90); it('toy_shelf_180', -3.557, 5.0, 90); it('tool_wall_180', -3.557, 7.25, 90, 1.05); it('toys_box', -3.35, 6.7, 90); it('toys_box', -3.35, 7.5, 90, tint=dict(a=GREEN))
it('garland_200', -1.75, 3.758, 0, 2.38, s=[.7, .5, 1]) if 0 else None
for x in (-1.9, 1.9, 5.0, 7.2): it('pendant_linear_120', x, 7.3)
for x in (-1.75, 1.75, 6.15): it('pendant_a', x, 4.8, tint=dict(a=GREEN))
at = 'wrap'
it('conveyor_300', 7.25, .95, 90); it('conveyor_300', 7.25, -2.10, 90); it('dining_table_200', 5.0, -6.2, 90); it('gifts_b', 5.0, -6.7, 20, .74, s=[.8, .7, .8]); it('gifts_a', 5.0, -5.8, 80, .74, s=[.7, .7, .7]); it('gifts_a', 8.05, -7.80, -90); it('gifts_b', 7.9, -6.95, 10); it('gifts_a', 7.9, -4.75, 90); it('gifts_b', 8.05, 3.15, 0); it('gifts_a', 5.2, 3.05, 0); it('toy_shelf_180', 4.85, -8.434)
it('kid_chair', 6.35, .4, 90, tint=dict(a=RED)); it('kid_chair', 6.35, -2.4, 90, tint=dict(a=GREEN)); it('kid_chair', 4.15, -6.2, 90, tint=dict(a=RED)); it('teddy_big', 4.12, 3.20, 180)
for z in (-6.2, -2.1, 1.0): it('pendant_linear_120', 7.0 if z > -5 else 5.0, z, 90)
at = 'kitchen'; q = -8.434
for m, x in (('k_base_60', -4.9), ('k_base_60', -4.3), ('k_base_sink_80', -3.6), ('k_base_dishwasher_60', -2.9), ('k_base_60', -2.3), ('k_base_oven_60', -1.7), ('k_base_60', -1.1), ('k_fridge_90', -.29)): it(m, x, q)
it('k_hood_60', -1.7, q, 0, 1.55); it('k_wall_open_60', -2.35, q, 0, 1.5); it('k_wall_open_60', -1.10, q, 0, 1.5); it('k_end_panel', -5.21, q); it('k_island_180', -2.9, -6.40)
for x in (-3.5, -2.9, -2.3): it('bar_stool_a', x, -5.62, 180)
it('c_mugs', -4.9, -8.15, 0, .91); it('c_kettle', -2.3, -8.15, 0, .92); it('c_jars', -4.35, -8.2, 0, .91); it('c_bread', -3.3, -6.45, 20, .91); it('c_fruit_bowl', -2.4, -6.4, 0, .91); it('dining_table_200', 1.7, -7.05); it('bench_160', 1.7, -7.75); it('bench_160', 1.7, -6.35); it('candles', 1.7, -7.05, 0, .74); it('chandelier_ring', 1.7, -7.05); it('pendant_a', -3.4, -6.4, tint=dict(a=RED)); it('pendant_a', -2.4, -6.4, tint=dict(a=RED)); it('garland_200', 0, -3.758, 180, 2.4, s=[.5, .5, 1]) if 0 else None; it('rug_runner_70x240', -2.9, -7.35, 90)
at = 'pantry'
for z in (-7.83, -5.25): it('pantry_open_120', -8.434, z, 90)
it('pantry_open_90', -8.434, -6.76, 90)
it('pantry_open_90', -6.9, -8.434); it('pantry_open_120', -5.584, -7.35, -90); it('basket_a', -7.2, -4.05)
at = 'mail'
it('letter_wall_180', -7.35, -3.558); it('letter_wall_180', -4.88, -3.558); it('dining_table_200', -7.0, .85, 90); it('office_chair', -6.15, .9, -90, tint=dict(a=RED)); it('mail_sack', -7.95, -1.75, 30); it('mail_sack', -7.95, 2.85, 200); it('mail_sack', -7.0, 2.95, 140); it('c_cookbook', -7.0, 1.4, 90, .74) if 0 else None; it('books_stack_b', -7.1, 1.5, 0, .74); it('table_lamp_a', -7.05, .15, 0, .74, tint=dict(a=GREEN)); it('clock_wall', -3.758, 0, -90, 1.7); it('pendant_linear_120', -7.0, .85, 90); it('pendant_linear_120', -7.0, -2.2, 90)
at = 'office'
it('santa_chair', -6.0, 7.75, 180); it('desk_120', -6.0, 6.80, 0, s=[1.4, 1, 1.15]); it('table_lamp_a', -6.55, 6.75, 0, .74, tint=dict(a=GREEN)); it('globe', -5.45, 6.75, 0, .74); it('books_stack_a', -6.05, 6.70, 20, .74); it('armchair_b', -6.6, 5.25, 0); it('armchair_b', -5.4, 5.25, 0); it('rug_persian_160x230', -6.0, 6.0, 90, tint=dict(a='#6d1420', b='#d9bf86')); it('bookshelf_120', -3.93, 5.6, -90); it('bookshelf_120', -3.93, 6.85, -90); it('nice_list', -8.0, 3.503) if 0 else None; it('star_chart', -7.6, 3.503, 0, 1.1); it('floor_lamp_b', -8.1, 7.9, 45); it('chandelier_ring', -6.62, 5.9); it('gifts_b', -4.1, 8.05, 10)
at = 'living'
it('fireplace_arch_120', -3.557, 3.35, 90); it('sofa_240', -.45, 3.45, -90, tint=dict(a='#7a1a22', b='#e9dfc8', c=GREEN)); it('armchair_b', -2.35, 5.25, 160); it('rug_persian_160x230', -2.10, 3.45, 0, tint=dict(a='#6d1420', b='#d9bf86')); it('coffee_table_a', -1.75, 3.45, 90); it('xmas_tree_in', 3.0, 5.35, 0, s=[1.2, 1.2, 1.2]); it('gifts_a', 1.92, 5.42, 10, s=[.75, .8, .8]); it('bookshelf_120', 3.40, 2.55, -90); it('teddy_big', 3.15, 3.65, -90); it('garland_200', -2.44, 1.403, 0, 2.2, s=[.88, 1, 1]); it('floor_lamp_b', -3.25, 5.65, 135); it('log_basket', -3.25, 2.2) if 0 else None; it('chandelier_ring', 0, 4.6); it('star_lantern', 2.4, 3.0); it('record_player', 0, 0) if 0 else None
at = 'pass'; it('closet_200', 1.319, .15, 90); it('sconce_b', 3.557, 1.0, -90, 1.8)
at = 'bedroom'
it('bed_king', 2.42, -3.95, -90, tint=dict(a='#5a3a26', b='#f1e9d8', c='#8f1822')); it('nightstand_a', 3.34, -5.35, -90); it('nightstand_a', 3.34, -2.55, -90); it('table_lamp_a', 3.34, -5.35, 0, .52, tint=dict(a=GREEN)); it('table_lamp_a', 3.34, -2.55, 0, .52, tint=dict(a=GREEN)); it('dresser_120', 0, -1.65, 180); it('mirror_round_60', 0, -1.403, 180, 1.15); it('armchair_a', .38, -5.45, 8, tint=dict(a='#7a1a22', b='#5a3a26')); it('rug_200x300', 1.4, -3.95, 0, tint=dict(a='#e7ddc6', b='#8f1822')); it('garland_200', 3.557, -3.95, -90, 2.2); it('mirror_full', -.85, -3.45, 90) if 0 else None
at = 'closet'; it('closet_open_200', -3.557, -1.93, 90); it('closet_open_200', -3.557, .10, 90); it('closet_100_mirror', -1.319, .60, -90); it('mirror_full', -1.55, -.75, -90) if 0 else None; it('ottoman_storage', -2.1, -.4, 90) if 0 else None
at = 'bath'; it('shower_120x80', -3.557, -5.36, 90); it('toilet_wall', -3.557, -4.15, 90); it('toilet_roll', -3.557, -3.70, 90, .7); it('vanity_90', -1.95, -3.045, 180); it('mirror_rect_90', -1.95, -3.045, 180, 1.2); it('towel_rail', -1.319, -5.45, -90, 1.0); it('bath_mat', -2.35, -5.3, 90)
at = 'bunks'
for i, z in enumerate((-3.75, -1.62, 1.77, 3.90)): it('bunk_built_in', 4.24, z, 90, tint=dict(a=[RED, GREEN][i % 2], b='#efe6d2', c=[GREEN, RED][i % 2]))
it('closet_200', 5.996, -.05, -90, tint=dict(a='#efe6d2')); it('rug_runner_70x240', 5.25, 2.9, 0); it('rug_runner_70x240', 5.25, -2.9, 0); it('toys_box', 5.80, 5.4, -90, tint=dict(a=RED)); it('teddy_big', 5.55, -5.45, -30); it('rocking_horse', 4.75, 5.25, 0); it('sconce_b', 5.996, 2.55, -90, 1.8); it('sconce_b', 5.996, -2.95, -90, 1.8)
at = 'gifts'; q = h3 - .10
for x in (-3.72, -1.86, 0, 1.86, 3.72): it('toy_shelf_180', x, -q)
for z in (-2.9, -1.0, .9, 2.8): it('toy_shelf_180', -q, z, 90); it('toy_shelf_180', q, z, -90)
for i, z in enumerate((-2.1, -.7, .7)): it('rocking_horse', -2.75, z, 90)
it('xmas_tree_in', 2.75, 2.75, 0, s=[1.25, 1.25, 1.25]); it('gifts_a', 2.70, 1.75, 0); it('gifts_b', 2.0, 3.45, 30); it('gifts_a', 2.75, -.4, 90); it('teddy_big', 2.7, -1.6, -90); it('nutcracker_150', 1.6, -2.0, 160); it('nutcracker_150', -1.6, -2.0, 200); it('santa_chair', 1.85, 0, 90); it('garland_200', 1.209, 0, 90, 2.2); it('garland_200', -1.209, 0, -90, 2.2); it('garland_200', 0, -1.403, 180, 2.2)
for x, z in ((-2.8, -2.8), (2.8, -2.8), (-2.8, 2.6), (2.8, .6)): it('star_lantern', x, z)
at = 'shopfront'; q = h3 + W - .10
for x in (-.55, 2.15): it('window_seat_180', x, q - .27, 180, tint=dict(a=GREEN, b='#efe6d2', c=RED))
it('nutcracker_150', -3.9, 6.75, 180); it('rocking_horse', -2.9, 6.6, 180); it('teddy_big', 4.3, 6.75, 180); it('teddy_big', 4.95, 6.80, 170); it('gifts_a', 6.0, 6.65, 0); it('toy_shelf_180', 7.215, 6.05, -90); it('toy_shelf_180', -4.777, 6.05, 90)
for x in (-3.2, 0, 3.2, 5.6): it('pendant_b', x, 5.75)
at = 'trains'; it('train_table_240', -1.68, 4.25); it('toy_shelf_120', 2.929, 4.25, -90); it('armchair_a', 1.55, 4.75, -120, tint=dict(a='#7a1a22', b='#5a3a26')); it('star_lantern', -1.7, 4.25); it('star_lantern', 1.6, 4.25)
at = 'stable'
for q in (-1, 1):
    for z in (-.95, .92): it('stall_180', q * 2.12, z, -q * 90)
    it('reindeer_wood', q * 3.10, -.72, 90 if q < 0 else -90); it('lantern_floor', q * 3.2, 2.5) if 0 else None
    it('star_lantern', q * 1.62, 0)
it('garland_200', 0, 1.403, 0, 2.42, s=[.5, .5, 1]) if 0 else None; it('sled', -2.95, 2.45, 90); it('bench_120', 2.55, 2.68, 180); it('basket_blankets', 3.25, -2.6)
at = 'flight'
it('dining_table_200', 2.35, .1, 90); it('globe', 2.35, .75, 0, .74); it('books_stack_b', 2.4, -.5, 0, .74); it('table_lamp_a', 2.3, .15, 0, .74, tint=dict(a=GREEN)); it('star_chart', 3.557, -.65, -90, 1.05); it('star_chart', 3.557, .65, -90, 1.05); it('moon_phases', 0, -1.403, 180, 1.5); it('star_ceiling', 2.44, -1.75, 90, s=[1, 1, 1.1]); it('star_ceiling', -2.44, -1.75, 90, s=[1, 1, 1.1]); it('office_chair', 1.68, .7, 90, tint=dict(a=RED)); it('bookshelf_120', -3.40, -.65, 90); it('bookshelf_120', -3.40, .65, 90); it('desk_120', -1.68, 0, -90) if 0 else None; it('armchair_a', -2.35, 2.2, 150, tint=dict(a='#7a1a22', b='#5a3a26')); it('nice_list', -1.319, 0, -90); it('orrery', -2.75, -2.35); it('pendant_linear_120', 2.35, .1, 90); it('star_lantern', -2.4, 0); it('telescope_brass', 2.55, 2.1, 0) if 0 else None
at = 'stair4'; it('garland_200', 0, 1.403, 0, 2.42, s=[.55, .6, 1]); it('star_lantern', 0, 2.2)
at = 'stable'; it('star_lantern', 0, 2.2)
at = 'flight'; it('star_lantern', -.82, 1.72)
at = 'stair7'; it('sconce_b', 1.71, 1.5, -90, 1.8) if 0 else None; it('garland_200', 1.209, 0, 90, 2.2)
at = 'lookout'; it('window_seat_180', 0, -2.665, 0, tint=dict(a=GREEN, b='#efe6d2', c=RED)); it('pouf', -.78, 2.45, 0, tint=dict(a=RED)); it('teddy_big', -.80, -1.95, 60); it('star_ceiling', 0, -1.75, 90); it('star_lantern', -.82, 1.72)

# ---------------------------------------------------------------- what hangs on the tree, and what lies under it
top = lambda lv: Y[lv] + H; at = 'ground'
def ornament(x, z, lv, n, i, big=True):  # on an arm at the upper edge of a bough
    nx, nz = n; o = .52; y = top(lv) - .20; st([x, y + .02, z], [x + nx * (o + .03), y + .02, z + nz * (o + .03)], .035); it('bauble_large' if big else 'bauble_small', x + nx * o, z + nz * o, 0, y, tint=dict(a=[RED, GOLD, '#1d4f8f', '#d4d6d8', '#6a1f63'][i % 5]))
SO, EA, WE = (0, 1), (1, 0), (-1, 0)
for i, (x, b) in enumerate(((-7.35, 1), (-5.0, 1), (-.65, 0), (2.30, 1), (5.30, 0), (8.12, 0))): ornament(x, RING, 1, SO, i, b)
for i, (z, b) in enumerate(((7.4, 1), (5.2, 1), (3.3, 0), (.45, 0), (-3.9, 1), (-8.1, 0))): ornament(RING, z, 1, EA, i + 1, b)
for i, (z, b) in enumerate(((7.6, 0), (3.6, 1), (-3.2, 1), (-5.6, 1), (-7.6, 1))): ornament(-RING, z, 1, WE, i + 2, b)
R3 = h3 + W; R5 = 2.5 * W; R7 = h7 + W
for i, (x, b) in enumerate(((-6.1, 1), (-1.9, 0), (.80, 0), (3.5, 0), (6.6, 1))): ornament(x, R3, 3, SO, i + 1, b)
for i, z in enumerate((6.1, 3.3, .5, -2.3, -5.1)): ornament(R3, z, 3, EA, i + 3); ornament(-R3, z, 3, WE, i)
for i, x in enumerate((-2.1, 0, 2.1)): ornament(x, hl + W, 5, SO, i + 2)
for i, x in enumerate((-4.88, 4.88)): ornament(x, hl, 5, SO, i)
for i, z in enumerate((-1.6, 1.6)): ornament(R5, z, 5, EA, i + 3); ornament(-R5, z, 5, WE, i + 1)
for i, x in enumerate((-3.0, -.6, 1.2, 3.1)): ornament(x, R7, 7, SO, i, i % 2 == 0)
for i, z in enumerate((-2.6, .1, 2.9)): ornament(R7, z, 7, EA, i + 1); ornament(-R7, z, 7, WE, i + 3)
for lv, R0, sides in ((1, RING, 'sew'), (3, R3, 'sew'), (7, R7, 'sew')):  # garlands along the upper edges of the boughs
    n = round(2 * R0 / 2.1); w = 2 * R0 / n
    for k in range(n):
        a = -R0 + (k + .5) * w; s = [w / 2.06, 1, 1]
        for q in sides: it('garland_200', *{'s': (a, R0, 0), 'e': (R0, a, 90), 'w': (-R0, a, -90)}[q], top(lv) - .03, s=s)
for x in (-2.02, 0, 2.02): it('garland_200', x, hl + W, 0, top(5) - .03)
for q in (-1, 1): it('garland_200', q * 4.88, hl, 0, top(5) - .03, s=[1.15, 1, 1]); [it('garland_200', q * R5, z, q * 90, top(5) - .03) for z in (-2, 0, 2)]
it('tree_star', 0, 0, 0, top(8), s=[1.35, 1.2, 1.35])
for x, z, r, y, k in ((0, hl + W, 0, Y[5] + .72, 3.0), (0, R7, 0, Y[7] + .72, 3.0), (R5, 0, 90, Y[5] + .72, 3.0), (-R5, 0, -90, Y[5] + .72, 3.0), (R7, 0, 90, Y[7] + .72, 3.0), (-R7, 0, -90, Y[7] + .72, 3.0), (R3, 0, 90, Y[3] + .72, 3.0), (-R3, 0, -90, Y[3] + .72, 3.0)): it('xmas_wreath', x, z, r, y, s=[k, k, 2])
it('gift_giant', 5.6, 5.3, 12, .05, tint=dict(a=RED, b=GOLD)); it('gift_giant', 7.1, 3.3, -20, .05, tint=dict(a=GREEN, b=CREAM), s=[.8, .9, .8]); it('gift_giant', 5.2, 3.1, 30, .05, tint=dict(a='#1d4f8f', b='#d4d6d8'), s=[.6, .6, .6]); it('gift_giant', 6.9, .6, 8, .05, tint=dict(a=CREAM, b=RED), s=[.95, .75, .95])
it('sleigh', -5.7, 5.6, -18, .05); it('reindeer_wood', -2.9, 6.6, -18, .05)
for q in (-1, 1): it('nutcracker_150', q * 1.75, 3.55, 0, .05); [it('candy_cane_120', q * 1.35, z, 90 if q < 0 else -90, .05 if z < 9.2 else 0) for z in (5.4, 7.4, 9.6, 11.6)]
it('heat_pump', -1.2, -4.2, 180, .05); it('heat_pump', 1.2, -4.2, 180, .05); it('meter_box', -2.4, -3.029, 180, 1.2)
for q in (-1, 1):
    for x in (4.27, 5.47):
        for z in (-1.9, 0, 1.9): it('solar_panel', q * x, z, 0, top(5) + .06)

# ---------------------------------------------------------------- terraces on the boughs
deck([-HOLE, zN, 2.5 * W, RING], 2, rail=['south', 'west']); deck([2.5 * W, zN, RING, RING], 2, rail=['south', 'east', 'north'])
deck([-hl, hl + W, hl, h3 + W], 4, rail=['south', 'west', 'east']); deck([-hl, hl, hl, hl + W], 6, rail=['south', 'east', 'west'])
deck([-W / 2, hl, W / 2, h7 + W], 8, rail=['south', 'east', 'west']); K.append(dict(rect=[-1.6, 3.03, 1.6, 4.3], y=.14, boards='x'))
room('terrace', 'Terrace on the first bough', 'roofdeck', 'C2', [-HOLE, zN, RING, RING], outdoor=True); room('balcony', 'Terrace on the second bough', 'roofdeck', 'S4', [-hl, hl + W, hl, h3 + W], outdoor=True); room('launch', 'Launching deck', 'roofdeck', 'C6', [-hl, hl, hl, hl + W], outdoor=True); room('nest', 'Balcony under the star', 'roofdeck', 'C8', [-W / 2, hl, W / 2, h7 + W], outdoor=True); room('porch', 'Under the tree', 'deck', 'TB', [-1.6, 3.03, 1.6, 4.3], outdoor=True)
at = 'terrace'; it('sofa_out_200', 6.5, 6.62, 0, tint=dict(b='#efe6d2', c=RED)); it('lounge_chair_out', 4.2, 6.75, 20, tint=dict(b='#efe6d2')); it('lounge_chair_out', 7.95, 7.6, -90, tint=dict(b='#efe6d2')); it('coffee_table_out', 6.4, 7.65); it('xmas_tree', -3.1, 7.9); it('xmas_tree', 8.0, 6.6) if 0 else None; it('bench_out', -1.6, 8.05, 180); it('lantern_out', 5.3, 7.9)
at = 'balcony'; it('lounge_chair_out', -2.2, 6.4, 15, tint=dict(b='#efe6d2')); it('lounge_chair_out', 2.2, 6.4, -15, tint=dict(b='#efe6d2'))
at = 'launch'; it('sleigh', -.95, 4.62); it('teddy_big', 2.4, 4.9, 20)
at = 'nest'; it('telescope_brass', -.65, 4.9, 180)

d = dict(id='c40-40-20-tree', name='The Christmas Tree House', tagline="Forty containers stacked into a Christmas tree, with Santa's workshop inside", description="Exactly forty containers, nine storeys, with a gold star on top. The wide storeys are the boughs, and what stands out over the storey below rests on sticks of candy. Presents and the sleigh wait under the tree. The workshop fills the lowest bough: toy benches, a wrapping line, the mail room, Santa's office and a kitchen for cocoa. Above it Santa lives with a fire, a wide bed and a long closet, and the elves have bunks. Then come the hall of toys, a train room, the reindeer loft, the room where the night is planned, and a lookout under the star. Fifteen of the forty are closed stores for finished toys. A winding stair climbs through all of it.", sleeps=10, order=900, tour=dict(leave='nest', skip=['wash', 'cloak', 'boiler', 'pantry', 'closet', 'bath']),
 palette=dict(shell=BOUGH[0], trim='#f2ead8', wall=dict(set='plaster', tint='#f4ead6'), floor=dict(set='floor_oak'), ceiling=dict(set='plaster', tint='#f8f2e4'), item_tints={'k_': dict(a=GREEN, b='#efe6d2', c='#a98b52'), 'pantry_': dict(a='#efe6d2'), 'closet_': dict(a='#efe6d2', b=GREEN, c='#a98b52'), 'closet_open': dict(a='#efe6d2', b='#b98a5a', c='#a98b52'), 'towel': dict(a='#8f1822', b='#efe6d2', c='#8f1822'), 'bookshelf': dict(b='#7a1a22'), 'vanity_': dict(a=GREEN), 'rug_runner': dict(a='#6d1420', b='#d9bf86'), 'toy_shelf': dict(a='#7c1520'), 'sleigh': dict(a='#8f101b'), 'dresser_120': dict(a=GREEN), 'shoe_bench': dict(b='#8f1822'), 'candy_cane': dict(a=GREEN)}),
 containers=C, links=LK, openings=O, partitions=P, rooms=RM, items=I, decks=K, roofs=RF, steel=S, foundation=dict(rect=[-9.2, -9.2, 9.2, 9.2], thick=.5, anchors=4 * (len(n1) + 6)), hero=dict(eye=[15.5, 2.6, 31], look=[0, 13.0, 0], fov=52))
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else R + 'designs/c40-40-20-tree.json'; top = []
    for k, v in d.items(): top.append(json.dumps(k) + ': ' + ('[\n  ' + ',\n  '.join(json.dumps(x, ensure_ascii=False) for x in v) + '\n ]' if isinstance(v, list) and v and isinstance(v[0], dict) else json.dumps(v, ensure_ascii=False)))
    open(out, 'w').write('{\n ' + ',\n '.join(top) + '\n}\n'); print(out, len(C), 'boxes', len(RM), 'rooms', len(I), 'items', len(S), 'steel', [len(n1), len(n3), len(n5), len(n7)])
