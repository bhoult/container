#!/usr/bin/env python3
"""Writes designs/c5-40-20-tower.json (the wizard's tower). design.py [out]; the json is written by this script, so change it here"""
import json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../')
H, BASE = 2.896, .438
cy = [round(.538 + i * H, 3) for i in range(5)]  # undersides of the storeys; the fifth is the lookout
fl = [round(y + .17, 3) for y in cy]
SH, TR, BR = '#282340', '#1b1920', '#b08a4a'
d = dict(id='c5-40-20-tower', name="The Wizard's Tower", tagline='Four containers on end, a stair round a shaft, and a room for the stars under a crooked hat',
 description="Three long containers stand on end, back to back, with a short one beside them and a kitchen lying at their foot. You come in through a round-headed door, pass the potion pantry and climb: a library and a fire on the second floor, a study and a bath under a round window on the third, the bedroom on the fourth, and at the top a lookout with glass on all sides, a brass telescope and a door to the highest terrace. Two more terraces lie on the way, one over the kitchen with a sofa and a roof of solar panels. The black bands round the outside, the posts in the corners of every room and the struts at the back are not decoration: they are what lets a container stand on end, and a slab of concrete holds it all down in the wind. It is tall and slim, with sixty steps, so it needs an engineer, sprinklers and a town that allows it.",
 sleeps=2, order=550, palette=dict(shell=SH, trim=TR, wall=dict(set='plaster', tint='#e8dcc6'), floor=dict(set='floor_walnut'), ceiling=dict(set='plaster', tint='#efe5d3'), item_tints={
 'closet_': dict(a='#2f4a46', b='#b9a58a', c=BR), 'k_': dict(a='#2f4a46', b='#efe8da', c=BR), 'sofa_160': dict(a='#4d1724', b='#b98a3c', c='#e6d9bd'), 'sofa_out': dict(b='#d9cdb4', c='#4d1724'), 'armchair_a': dict(a='#2f4a46', b='#b98a3c'), 'window_seat': dict(a='#332c4c', b='#e6d9bd', c='#b98a3c'), 'ottoman': dict(a='#4d1724'), 'pouf': dict(a='#b98a3c'), 'daybed': dict(a='#332c4c', b='#b98a3c', c='#e6d9bd'),
 'bed_': dict(a='#332c4c', b='#efe8da', c='#b98a3c'), 'rug_': dict(a='#cdbb95', b='#4a2440'), 'rug_runner': dict(a='#cdbb95', b='#4a2440'), 'bookshelf': dict(b='#4d1724'), 'vanity_60': dict(a='#2f4a46'), 'towel': dict(c='#4d1724', b='#d9cdb4'), 'bath_mat': dict(c='#d9cdb4'), 'curtain_': dict(a='#4d1724'), 'office_chair': dict(a='#4d1724'), 'table_lamp': dict(a='#4d1724'), 'throw_': dict(a='#b98a3c'), 'cushion_a': dict(a='#b98a3c'), 'cushion_b': dict(a='#4d1724', b='#e6d9bd'), 'cushion_c': dict(a='#2f4a46'), 'adirondack': dict(c='#332c4c'), 'lounge_chair_out': dict(b='#d9cdb4'), 'pendant_a': dict(a='#1b1920'), 'side_table_a': dict(a='#1b1920'), 'cabinet_low': dict(a='#2f4a46')}),
 containers=[dict(id='A', size=40, x=-H, z=-2.438, y=.10, dir='x', stand='east'), dict(id='B', size=40, x=0, z=-2.438, y=.10, dir='x', stand='west'), dict(id='C', size=40, x=-H, z=0, y=.10, dir='x', stand='east'), dict(id='D', size=20, x=0, z=0, y=.10, dir='x', stand='west'), dict(id='E', size=20, x=-1.10, z=2.438, y=cy[0], dir='x')],
 links=[dict(id='O', x=-H, z=-2.438, y=cy[4], size=[2 * H, 2.438])], openings=[], partitions=[], rooms=[], items=[], decks=[], roofs=[], steel=[], tour=dict(leave='top', inside=[dict(room=r, eye=[.62, 1.6, -.5], look=[2.3, 1.15, -2.0]) for r in ('stair2', 'stair3', 'stair4')]), foundation=dict(rect=[-4.95, -4.50, 5.20, 5.20], thick=.40, anchors=80))
O, P, RM, I, K, S = d['openings'], d['partitions'], d['rooms'], d['items'], d['decks'], d['steel']
def op(c, side, t, a, b, head, sill=0, **k): O.append(dict(c=c, side=side, type=t, span=[a, b], **({'sill': sill} if sill else {}), head=head, **k))
def room(id, name, t, c, rect, **k): RM.append(dict(id=id, name=name, type=t, c=c, rect=rect, **k))
at = None
def it(m, x, z, r=0, y=0, on=None, **k): I.append(dict(m=m, p=[round(x, 3), y, round(z, 3)], **({'r': r} if r else {}), on=on or at, **k))
T = '#4a2a28'; DARK = dict(set='plaster', tint='#28305a'); SLATE = dict(set='floor_slate')

# ---- ground floor
room('hall', 'Hall', 'entry', 'C1', [-H, 0, 0, 2.438], floor=SLATE, wall=dict(set='plaster', tint='#d9c7a4'))
room('bath1', 'Washroom and laundry', 'bath', 'A1', [-H, -2.438, 0, 0], floor=dict(set='floor_hex'), wall=dict(set='tile_zellige', tint='#7fa39a'))
room('pantry', 'Potion pantry', 'utility', 'D1', [0, 0, H, 2.438], floor=SLATE, wall=dict(set='plaster', tint='#3f3854'))
room('stair1', 'Foot of the stair', 'hall', 'B1', [0, -2.438, H, 0], floor=SLATE)
room('kitchen', 'Kitchen', 'kitchen', 'E', [2.35, 2.438, 4.958, 4.876], panels=[dict(side='north', span=[2.36, 4.858], y=[.91, 1.5], set='tile_zellige', tint='#2f4a46')])
room('dining', 'Table', 'dining', 'E', [-1.10, 2.438, 2.35, 4.876], accent=dict(west=dict(set='shiplap', tint='#2f4a46')))
op('C1', 'south', 'door', -2.55, -1.55, 2.50, entry=True, style='arched plank walnut leaded stained', canopy=False)
op('C1', 'east', 'open', .75, 1.95, 2.30, style='beam')
op('A1', 'south', 'door', -2.0, -1.2, 2.10, style='plank walnut', hinge='a', swing=-1)
op('A1', 'north', 'window', -1.75, -1.05, 2.35, 1.40, style='arched frosted awning')
op('B1', 'south', 'open', .25, 1.05, 2.20)
op('D1', 'south', 'open', .55, 2.20, 2.30, style='beam')
op('E', 'west', 'window', 3.10, 4.20, 2.30, .85, style='arched leaded stained', panes=2)
op('E', 'south', 'window', -.55, .35, 2.30, .85, style='arched leaded casement', panes=1)
op('E', 'south', 'window', .95, 1.85, 2.30, 1.0, style='arched leaded casement', panes=1)
op('E', 'south', 'window', 2.95, 4.25, 2.25, 1.12, style='arched leaded', panes=2)
op('E', 'east', 'glass', 3.25, 4.07, 2.35, style='arched leaded stained', panes=1)
at = 'hall'
it('closet_100', -2.796, .69, 90); it('closet_shoes_60', -.60, 2.338, 180); it('coat_hooks', -1.02, 2.338, 180, .6) if 0 else None
it('coat_hooks', -.72, .10, 0, .62); it('shoe_bench_90', -.72, .28, 0); it('rug_round_160', -1.45, 1.25); it('chandelier_ring', -1.45, 1.2); it('umbrella_stand', -1.30, 2.18)
it('mirror_arch', -2.796, 1.50, 90, 1.05) if 0 else None
it('cauldron', -.42, 2.05) if 0 else None
at = 'bath1'
it('shower_90x90', -2.796, -1.80, 90); it('washer_dryer_stack', -2.796, -1.00, 90); it('toilet_wall', -1.40, -2.338); it('toilet_roll', -1.88, -2.338, 0, .7) if 0 else None; it('vanity_60', -.60, -2.338); it('mirror_round_60', -.60, -2.338, 0, 1.25); it('towel_hooks', -.72, -.10, 180, 1.0); it('bath_mat', -1.62, -1.45, 90); it('laundry_basket', -.45, -.75); it('sconce_a', -.98, -2.338, 0, 1.55); it('ceiling_disc', -1.4, -1.2)
at = 'pantry'
it('pantry_potions_90', 2.796, .67, -90); it('pantry_potions_90', 2.796, 1.62, -90); it('cauldron', 1.40, .42, 20); it('cauldron', 2.52, 2.03, 20) if 0 else None; it('rug_kilim_160x230', 1.25, 1.25, 90) if 0 else None; it('star_lantern', 1.2, 1.35)
at = 'stair1'
it('stair_tower', 1.483, -1.219); it('sconce_b', .17, -1.62, 90, 2.0); it('art_d', 1.55, -2.338, 0, 1.75)
at = 'kitchen'
for m, x in (('k_fridge_60', 2.758), ('k_base_60', 3.358), ('k_base_oven_60', 3.958), ('k_base_60', 4.558)): it(m, x, 2.538)
it('k_hood_60', 3.958, 2.538, 0, 1.55); it('k_wall_open_60', 3.33, 2.538, 0, 1.5, s=[.9, 1, 1]); it('k_wall_open_60', 4.54, 2.538, 0, 1.5, s=[.9, 1, 1])
for m, x in (('k_base_60', 2.90), ('k_base_sink_80', 3.60), ('k_base_dishwasher_60', 4.30)): it(m, x, 4.776, 180)
it('k_end_panel', 2.59, 4.776, 180); it('k_end_panel', 4.61, 4.776, 180)
it('c_kettle', 3.75, 2.80, 0, .92); it('c_jars', 3.36, 2.74, 0, .91); it('c_utensils', 4.40, 2.72, 0, .91); it('c_bread', 4.62, 2.85, 0, .91); it('c_fruit_bowl', 2.88, 4.52, 0, .91); it('c_dish_rack', 4.32, 4.52, 180, .91); it('rug_runner_70x240', 3.6, 3.66, 90); it('pendant_linear_120', 3.6, 3.66) if 0 else None
at = 'dining'
it('dining_table_round_90', -.02, 3.66); it('dining_chair_c', .74, 3.66, -90); it('dining_chair_c', -.02, 2.92); it('dining_chair_c', -.02, 4.40, 180); it('dining_chair_c', -.68, 3.66, 90); it('rug_round_160', -.02, 3.66); it('chandelier_ring', -.02, 3.66); it('candles', -.02, 3.62, 0, .74); it('bowl_a', .18, 3.85, 0, .74)
it('cabinet_low_120', 1.42, 4.55, 180); it('plant_mid_a', -.72, 4.42); it('c_wine', 1.15, 4.58, 0, .75) if 0 else None

# ---- second floor
room('library', 'Library', 'living', 'A2', [-H, -2.438, 0, 0], wall=dict(set='plaster', tint=T), ceiling_style='beams')
room('hearth', 'Fireside', 'living', 'C2', [-H, 0, 0, 2.438], ceiling_style='beams')
room('nook', 'Reading corner', 'living', 'D2', [0, 0, H, 2.438], accent=dict(east=dict(set='plaster', tint=T)))
room('stair2', 'Second floor stair', 'hall', 'B2', [0, -2.438, H, 0])
op('A2', 'south', 'open', -2.30, -.90, 2.30, style='beam')
op('C2', 'east', 'open', .30, 1.45, 2.30, style='beam')
op('B2', 'south', 'open', .25, 1.05, 2.20)
op('A2', 'west', 'window', -1.70, -.55, 2.35, .62, style='arched leaded stained', panes=2)
op('B2', 'east', 'window', -1.75, -.70, 1.42, .12, style='arched leaded', panes=1)
op('C2', 'south', 'window', -1.80, -.70, 2.20, 1.10, style='round rose stained')
op('D2', 'south', 'door', .40, 1.38, 2.35, style='arched glass')
op('D2', 'south', 'window', 1.62, 2.52, 2.30, .55, style='arched leaded casement', panes=1)
at = 'library'
it('bookshelf_120', -1.90, -2.188); it('bookshelf_80', -.88, -2.188); it('bookshelf_120', -.32, -1.42, -90); it('window_seat_180', -2.536, -1.08, 90); it('lectern_book', -.50, -.46, -90); it('rug_persian_160x230', -1.55, -1.05, s=[.85, 1, .8]); it('chandelier_ring', -1.5, -1.1); it('cushion_a', -2.50, -.45, 60, .47); it('books_stack_a', -2.45, -1.65, 20, .47)
at = 'hearth'
it('fireplace_arch_120', -2.796, .85, 90); it('sofa_160', -1.22, 1.93, 180); it('rug_persian_160x230', -1.17, .95, 90, s=[.8, 1, .8]); it('pouf', -.95, .75); it('side_table_b', -2.36, 1.95); it('table_lamp_b', -2.36, 1.95, 0, .46); it('candles', -2.45, .45, 90, 1.515); it('clock_wall', -2.796, 1.0, 90, 2.0) if 0 else None; it('cushion_b', -1.75, 1.95, 170, .45); it('throw_draped', -.72, 1.93, 180, .45) if 0 else None; it('vase_b', -2.42, 1.28, 90, 1.515)
at = 'nook'
it('bookshelf_120', 2.646, .84, -90); it('armchair_b', 2.10, 1.76, -125); it('floor_lamp_b', 2.62, 1.60, -90) if 0 else None; it('pouf', 1.75, .92); it('owl_perch', 1.42, .36, -20); it('side_table_a', 1.95, .40); it('globe', 1.95, .40, 0, .60); it('rug_160x230', 1.45, 1.25, 90); it('star_lantern', 1.62, 1.25)
at = 'stair2'
it('stair_tower', 1.483, -1.219); it('sconce_b', .17, -1.62, 90, 2.0); it('art_h', 1.45, -2.338, 0, 1.65); it('moon_phases', 1.95, -.10, 180, 1.20)

# ---- third floor
room('study', 'Study', 'office', 'A3', [-H, -2.438, 0, 0], wall=dict(set='plaster', tint='#2f4a46'), ceiling=DARK)
room('bath2', 'Bath under the round window', 'bath', 'C3', [-H, 0, 0, 2.438], floor=dict(set='floor_hex'), wall=dict(set='tile_zellige', tint='#4a5f8a'))
room('stair3', 'Third floor stair', 'hall', 'B3', [0, -2.438, H, 0])
op('A3', 'east', 'door', -1.02, -.20, 2.10, style='pocket plank walnut', hinge='a')
op('A3', 'south', 'door', -1.75, -.95, 2.10, style='plank walnut', hinge='b', swing=-1)
op('A3', 'north', 'window', -1.75, -.65, 2.35, .92, style='arched leaded casement', panes=2)
op('C3', 'south', 'window', -2.05, -1.05, 2.15, 1.15, style='round rose stained')
op('B3', 'south', 'door', .25, 1.15, 2.35, style='arched glass')
op('B3', 'east', 'window', -1.75, -.70, 1.42, .12, style='arched leaded', panes=1)
at = 'study'; it('sconce_b', -.42, -2.338, 0, 1.75)
it('daybed', -2.336, -1.218, 90); it('desk_120', -1.20, -2.038); it('office_chair', -1.20, -1.45, 180); it('globe', -.78, -2.05, 0, .74); it('table_lamp_b', -1.62, -2.08, 0, .74); it('books_stack_a', -1.15, -2.12, 15, .74); it('shelf_wall_120', -2.796, -1.218, 90, 1.45); it('star_ceiling', -1.48, -1.22); it('bookshelf_80', -.32, -1.80, -90) if 0 else None; it('rug_round_160', -1.0, -1.0) if 0 else None; it('pendant_a', -1.2, -1.75)
at = 'bath2'
it('bath_freestanding_160', -1.55, 1.86, 180); it('vanity_90', -2.796, .66, 90); it('mirror_arch', -2.796, .66, 90, 1.2); it('toilet_wall', -.17, .98, -90); it('towel_hooks', -.55, .10, 0, 1.0); it('bath_mat', -1.45, 1.05); it('plant_mid_b', -2.52, 1.62) if 0 else None; it('sconce_a', -2.796, .22, 90, 1.6); it('chandelier_ring', -1.5, 1.2); it('bath_stool', -.42, 1.62) if 0 else None
at = 'stair3'
it('stair_tower', 1.483, -1.219); it('sconce_b', .17, -1.62, 90, 2.0); it('art_b', 1.45, -2.338, 0, 1.70); it('star_chart', 1.95, -.10, 180, .85)

# ---- fourth floor
room('bed1', 'Bedroom', 'bedroom', 'C4', [-H, -1.06, 0, 2.438], wall=dict(set='plaster', tint='#d9cdb6'), accent=dict(south=dict(set='plaster', tint='#26304f')))
room('dressing', 'Closets', 'closet', 'A4', [-H, -2.438, 0, -1.06], wall=dict(set='plaster', tint='#26304f'))
room('stair4', 'Fourth floor stair', 'hall', 'B4', [0, -2.438, H, 0])
op('A4', 'east', 'door', -1.0, -.20, 2.10, style='pocket plank walnut', hinge='a')
op('A4', 'south', 'open', -2.72, -.45, 2.30, style='beam')
op('A4', 'north', 'window', -1.95, -.95, 2.35, .95, style='arched leaded', panes=1)
op('C4', 'south', 'window', -2.30, -1.30, 2.25, 1.25, style='round rose stained')
op('C4', 'east', 'window', .55, 1.50, 2.30, .80, style='arched casement leaded', panes=1)
op('B4', 'south', 'window', 1.30, 2.40, 1.62, .15, style='arched leaded', panes=1)
op('B4', 'east', 'window', -1.75, -.70, 1.42, .12, style='arched leaded', panes=1)
at = 'bed1'
it('bed_queen_b', -1.80, 1.21, 180); it('nightstand_wall', -.62, 2.338, 180, .45); it('table_lamp_a', -.62, 2.19, 0, .63, s=[.7, .7, .7]); it('rug_160x230', -1.70, .85); it('chandelier_ring', -1.6, 1.0)
it('closet_200_mirror', -2.796, -1.22, 90, on='dressing');
at = 'dressing'
it('dressing_table_90', -.17, -1.76, -90); it('bath_stool', -.98, -1.76, 90); it('mirror_round_60', -.62, -2.338, 0, 1.25) if 0 else None; it('ceiling_disc', -1.3, -1.6)
at = 'stair4'
it('stair_tower', 1.483, -1.219); it('sconce_b', .17, -1.62, 90, 2.0); it('star_chart', 1.45, -2.338, 0, 1.55); it('art_a', .70, -.10, 180, 1.0)

# ---- the lookout
room('lookout', 'Lookout', 'living', 'O', [-H, -2.438, H, 0], ceiling=DARK)
G = 'arched leaded'
for a, b in ((-2.62, -1.52), (-1.40, -.30), (.30, 1.40), (1.52, 2.62)): op('O', 'north', 'glass', a, b, 2.45, style=G, panes=1)
for s in ('west', 'east'): op('O', s, 'glass', -2.18, -1.28, 2.45, style=G, panes=1); op('O', s, 'glass', -1.16, -.26, 2.45, style=G, panes=1)
op('O', 'south', 'glass', -2.62, -1.72, 2.45, style=G, panes=1); op('O', 'south', 'door', -1.50, -.60, 2.45, style='arched glass')
for a, b in ((.30, 1.40), (1.52, 2.62)): op('O', 'south', 'glass', a, b, 2.45, style=G, panes=1)
at = 'lookout'
it('window_seat_180', -2.536, -1.22, 90); it('orrery', -1.62, -1.85); it('telescope_brass', -.55, -1.55, 195); it('star_ceiling', -1.45, -1.22); [it('sconce_b', x, z, r, 1.72) for x, z, r in ((-1.46, -2.338, 0), (1.46, -2.338, 0), (-1.61, -.10, 180), (1.46, -.10, 180))]; it('rug_persian_160x230', -1.25, -1.15, 90, s=[.85, 1, .8]);

# ---- outside
room('porch', 'Front step', 'deck', 'C1', [-2.90, 2.50, -1.18, 4.05], outdoor=True)
room('patio', 'Patio over the kitchen', 'roofdeck', 'D2', [-1.04, 2.52, 4.90, 4.82], outdoor=True)
room('terrace', "Astronomer's terrace", 'roofdeck', 'B3', [.05, .05, 2.84, 2.38], outdoor=True)
room('top', 'Terrace of the lookout', 'roofdeck', 'O', [-2.84, .05, -.05, 2.38], outdoor=True)
K.append(dict(rect=[-2.90, 2.50, -1.18, 4.05], y=.69, boards='x', steps=['south']))
K.append(dict(rect=[-1.04, 2.56, 4.90, 4.82], y=3.59, on_roof=True, boards='x', rail=['south', 'east', 'west', 'north'], rail_style='steel'))
K.append(dict(rect=[.06, .06, 2.84, 2.38], y=6.485, on_roof=True, boards='x', rail=['south', 'east'], rail_style='steel'))
K.append(dict(rect=[-2.84, .06, -.06, 2.38], y=12.278, on_roof=True, boards='x', rail=['south', 'east', 'west'], rail_style='steel'))
d['roofs'].append(dict(type='hat', rect=[-3.35, -2.84, 3.35, .42], y=14.93, rise=4.9, tint='#3b3454'))
d['roofs'].append(dict(type='canopy', rect=[-.75, 2.55, 5.15, 5.49], y=6.02, posts=[[-.62, 4.72, 3.59], [2.1, 4.72, 3.59], [4.80, 4.72, 3.59], [4.80, 2.68, 3.59]], set='steel_painted', tint=TR, soffit='cedar_clad', solar=[dict(cols=3, rows=2, lying=True)]))
at = 'patio'
it('sofa_out_200', 3.75, 3.10); it('coffee_table_out', 3.75, 4.05); it('lounge_chair_out', 2.25, 4.15, 110); it('planter_square', 4.5, 4.4); it('planter_square', -.62, 4.38); it('lantern_out', -.6, 2.9); it('table_out', 0, 0) if 0 else None; it('string_lights_4m', 2.2, 3.6) if 0 else None; it('light_wall_out', 1.50, 2.44, 0, 2.0)
at = 'terrace'
it('adirondack', 2.05, 1.35, -110); it('side_table_b', 1.55, 2.0) if 0 else None; it('planter_square', .50, 1.98); it('lantern_out', 2.6, 2.1); it('bench_out', 1.0, 2.0, 180) if 0 else None; it('light_wall_out', 1.4, .0, 0, 2.0)
at = 'top'
it('adirondack', -2.05, 1.55, 160); it('adirondack', -.85, 1.60, 200); it('lantern_out', -1.45, 1.75); it('planter_square', -2.42, .45)
at = 'porch'
it('lantern_out', -2.72, 2.75); it('doormat', -2.05, 2.80); it('light_wall_out', -2.72, 2.438, 0, 1.9); it('planter_square', -1.45, 3.7)
at = 'ground'
it('solar_rack_tilted', -6.2, .3, 0); it('solar_rack_tilted', -6.2, 2.4, 0); it('heat_pump', 3.7, -1.2, 90); it('vent_cap', -2.896, .85, -90, 4.08); it('meter_box', 2.896, -1.9, 90, .3); it('path_gravel_edge_200', -2.05, 6.2, 90) if 0 else None; it('planter_long_120', -2.0, -3.2) if 0 else None; it('bench_out', 6.1, 2.2, 90) if 0 else None

# ---- steel: posts, floor beams, hoops, struts
def st(a, b, size=.10, **k): S.append(dict({'from': [round(v, 3) for v in a], 'to': [round(v, 3) for v in b]}, size=size, **k))
for box, xs, zs, n in (('A', (-2.766, -.20), (-2.308, -.13), 4), ('B', (.20, 2.766), (-2.308, -.13), 4), ('C', (-2.766, -.20), (.13, 2.308), 4), ('D', (.20, 2.766), (.13, 2.308), 2)):
    for i in range(n):
        for x in xs:
            for z in zs: st([x, .125 if i == 0 else cy[i], z], [x, cy[i] + H if i + 1 < n else ({4: 12.17, 2: 6.14}[n]), z])
        if i and box != 'B':
            for z in zs: st([xs[0] + .05, cy[i] + .06, z], [xs[1] - .05, cy[i] + .06, z], .10)
w = .052; X, Z = H + w, 2.438 + w
for i in (1, 2, 3, 4):
    y = cy[i] + .05; st([-X, y, -Z - .05], [-X, y, Z + .05]); st([-X + .05, y, -Z], [X - .05, y, -Z])
    if i < 3: st([X, y, -Z - .05], [X, y, Z + .05]); st([-X + .05, y, Z], [X - .05, y, Z])
    else: st([X, y, -Z - .05], [X, y, w + .05]); st([w + .05, y, w], [X - .05, y, w]); st([w, y, w - .05], [w, y, Z + .05]); st([-X + .05, y, Z], [w - .05, y, Z])
for q in (-1, 1): st([q * 2.93, 6.20, -2.40], [q * 4.55, .06, -2.31], .115); st([q * 2.77, 6.20, -2.47], [q * 2.77, .06, -4.10], .115)
d['hero'] = dict(eye=[14.6, 3.2, 18.6], look=[.6, 8.6, 0], fov=52)
if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else R + 'designs/c5-40-20-tower.json'
    top = []
    for k, v in d.items(): top.append(json.dumps(k) + ': ' + ('[\n  ' + ',\n  '.join(json.dumps(x, ensure_ascii=False) for x in v) + '\n ]' if isinstance(v, list) and v and isinstance(v[0], dict) else json.dumps(v, ensure_ascii=False)))
    open(out, 'w').write('{\n ' + ',\n '.join(top) + '\n}\n'); print(out, len(I), 'items', len(S), 'steel')
