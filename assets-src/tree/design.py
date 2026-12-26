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
room('hall', "Santa's workshop", 'living', 'H1', [-HOLE, -HOLE, HOLE, HOLE]); room('bench', 'Toy benches', 'office', 'S1a', [-HOLE, HOLE, RING, RING]); room('wrap', 'Wrapping and packing', 'office', 'E1a', [HOLE, -RING, RING, HOLE])
room('kitchen', 'Cocoa kitchen', 'kitchen', 'N1a', [-RING + 3.0, -RING, HOLE, -HOLE]); room('pantry', 'Pantry', 'utility', 'N1a', [-RING, -RING, -RING + 3.0, -HOLE]); room('mail', 'Mail room', 'office', 'W1a', [-RING, -HOLE, -HOLE, HOLE - .2]); room('office', "Santa's office", 'office', 'W1a', [-RING, HOLE - .2, -HOLE, RING])
shaft('H1', XP)
for s, c, lo, hi in (('north', 'S1a', -3.3, 3.3), ('south', 'N1a', -3.3, 3.3), ('west', 'E1a', -3.3, 3.3), ('east', 'W1a', -3.3, 3.3)): op(c, s, 'open', lo, -.2, 2.30, style='beam'); op(c, s, 'open', .2, hi, 2.30, style='beam')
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
room('closet', 'Red coats', 'utility', 'B2', [-w15, -3.0, -hw, ZP]); room('bath', "Santa's bath", 'bath', 'B2', [-w15, -zN, -hw, -3.0]); room('bunks', "Elves' bunks", 'bedroom', 'E2', [w15, -zN, 2.5 * W, zN])
shaft('C2', hw); part('B2', (-w15, ZP), (-hw, ZP)); part('B2', (-w15, -3.0), (-hw, -3.0)); part('D2', (hw, ZP), (w15, ZP), ('open', 1.95, 2.95, 2.30, {})); part('D2', (hw, -ZP), (w15, -ZP), ('door', 2.0, 2.85, 2.10, {}))
for a, b in ((1.70, 3.60), (4.0, 5.75)): op('C2', 'west', 'open', a, b, 2.30, style='beam'); op('C2', 'east', 'open', a, b, 2.30, style='beam')
op('D2', 'west', 'open', -5.75, -1.75, 2.30, style='beam'); op('C2', 'west', 'door', -2.75, -1.90, 2.10); op('C2', 'west', 'door', -4.95, -4.10, 2.10); op('D2', 'east', 'door', -.45, .40, 2.10)
op('B2', 'south', 'window', -3.2, -1.7, 2.20, .60, panes=2); op('C2', 'south', 'glass', -.50, .50, 2.20); op('D2', 'south', 'window', 1.7, 3.2, 2.20, .60, panes=2); op('E2', 'south', 'window', 4.1, 5.6, 2.10, .80, panes=2, style='casement')
op('C2', 'north', 'window', -.75, .75, 2.10, .80, panes=2, style='casement'); op('D2', 'north', 'window', 1.7, 3.2, 2.10, .80, panes=2, style='casement'); op('B2', 'north', 'window', -2.8, -2.0, 2.10, 1.40, style='awning'); op('E2', 'north', 'window', 4.1, 5.6, 2.10, .80, panes=2, style='casement')
for a in (-4.6, -1.9, 1.0, 3.6): op('E2', 'east', 'window', a, a + .8, 2.10, 1.0, style='round')
# the toy hall
room('gifts', 'The hall of toys', 'living', 'H3', [-h3, -h3, h3, h3]); room('shopfront', 'Toys for the good', 'living', 'S3', [-h3, h3, h3 + W, h3 + W]); shaft('H3', XP)
op('S3', 'north', 'open', -4.5, -1.7, 2.30, style='beam'); op('S3', 'north', 'open', -1.4, 1.4, 2.30, style='beam'); op('S3', 'north', 'open', 1.7, 4.5, 2.30, style='beam')
for a in (-4.3, -1.6, 1.1, 3.8): op('S3', 'south', 'window', a, a + 2.1, 2.30, .55, panes=3)
# trains, reindeer, the plan for the night, the lookout
room('stair4', 'Landing', 'hall', 'C4', [-hw, -hl, hw, hl]); room('trains', 'Train room', 'living', 'S4', [-hl, hl, hl, hl + W]); shaft('C4', hw); op('C4', 'south', 'open', -.80, .80, 2.30)
op('S4', 'south', 'glass', -.50, .50, 2.20); op('S4', 'south', 'window', -2.5, -1.0, 2.20, .60, panes=2); op('S4', 'south', 'window', 1.0, 2.5, 2.20, .60, panes=2)
room('stable', 'Reindeer loft', 'living', 'C5', [-w15, -hl, w15, hl]); shaft('C5', hw)
for s in ('west', 'east'):
    for lv in '56': op('C' + lv, s, 'open', 1.55, 2.72, 2.30, style='beam'); op('C' + lv, s, 'open', -2.72, -1.55, 2.30, style='beam')
room('flight', 'The plan for the night', 'office', 'C6', [-w15, -hl, w15, hl]); shaft('C6', hw); op('C6', 'south', 'glass', -.50, .50, 2.20)
for c, a in (('B6', -2.45), ('D6', 2.45)): op(c, 'south', 'window', a - .75, a + .75, 2.20, .60, panes=2); op(c, 'north', 'window', a - .75, a + .75, 2.20, .60, panes=2)
room('stair7', 'Last turn of the stair', 'hall', 'H7', [-h7, -h7, h7, h7]); shaft('H7', XP)
room('lookout', "Under the star", 'living', 'C8', [-hw, -hl, hw, hl]); op('C8', 'south', 'glass', -.50, .50, 2.20); op('C8', 'north', 'window', -.75, .75, 2.20, .60, panes=2)
for a in (-2.4, 1.5): op('C8', 'east', 'window', a, a + .9, 2.10, .85, style='round'); op('C8', 'west', 'window', a, a + .9, 2.10, .85, style='round')
for n, lv in (('stair0', 0), ('hall', 1), ('stair2', 2), ('gifts', 3), ('stair4', 4), ('stable', 5), ('flight', 6), ('stair7', 7)): it('stair_tower', 0, 0, 90, on=n)

# ---------------------------------------------------------------- terraces on the boughs
deck([-HOLE, zN, RING, RING], 2, rail=['south', 'east', 'west']); deck([-h3, hl + W, h3 + W, h3 + W], 4, rail=['south', 'east', 'west']); deck([-hl, hl, hl, hl + W], 6, rail=['south', 'east', 'west']); deck([-h7, hl, h7 + W, h7 + W], 8, rail=['south', 'east', 'west'])
room('terrace', 'Terrace on the first bough', 'roofdeck', 'C2', [-HOLE, zN, RING, RING], outdoor=True); room('balcony', 'Terrace on the second bough', 'roofdeck', 'S4', [-h3, hl + W, h3 + W, h3 + W], outdoor=True); room('launch', 'Launching deck', 'roofdeck', 'C6', [-hl, hl, hl, hl + W], outdoor=True); room('nest', 'Balcony under the star', 'roofdeck', 'C8', [-h7, hl, h7 + W, h7 + W], outdoor=True)

d = dict(id='c40-40-20-tree', name='The Christmas Tree House', tagline="Forty containers stacked into a Christmas tree, with Santa's workshop inside", description='x', sleeps=2, order=900,
 palette=dict(shell=BOUGH[0], trim='#f2ead8', wall=dict(set='plaster', tint='#f4ead6'), floor=dict(set='floor_oak'), ceiling=dict(set='plaster', tint='#f8f2e4'), item_tints={}),
 containers=C, links=LK, openings=O, partitions=P, rooms=RM, items=I, decks=K, roofs=RF, steel=S, foundation=dict(rect=[-9.2, -9.2, 9.2, 9.2], thick=.5, anchors=4 * (len(n1) + 6)), hero=dict(eye=[21, 3.4, 27], look=[0, 12.6, 0], fov=50))
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else R + 'designs/c40-40-20-tree.json'; top = []
    for k, v in d.items(): top.append(json.dumps(k) + ': ' + ('[\n  ' + ',\n  '.join(json.dumps(x, ensure_ascii=False) for x in v) + '\n ]' if isinstance(v, list) and v and isinstance(v[0], dict) else json.dumps(v, ensure_ascii=False)))
    open(out, 'w').write('{\n ' + ',\n '.join(top) + '\n}\n'); print(out, len(C), 'boxes', len(RM), 'rooms', len(I), 'items', len(S), 'steel', [len(n1), len(n3), len(n5), len(n7)])
