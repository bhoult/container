# Closets and pantry: the models and the rule

All of them exist (2026-12-25) with the names, sizes and origins below. The checker measures them by name (`target/release/bake --check id`).

**The number in a name is its width in cm, and that is the width that counts.** All stand on the floor with the middle of their back at the origin (`p` = that point on the finished wall face, height 0), front to +Z at `r` 0. Same as `wardrobe_*` and `k_*`. Sizes are width x depth x height in metres. Rooms are 2.24 wide and 2.50 high inside.

## Closets with doors: `closet_*`, 0.60 deep (0.63 with handles), 2.35 high
Built in: flat sides, plinth and cornice, so that they stand in a corner, between walls or side by side. Tint `a` = doors and body, `c` = handles.
| name | size | doors | free floor in front |
|---|---|---|---|
| `closet_60` | 0.60 x 0.60 x 2.35 | one panelled door; coats by the front door, a narrow niche | 0.60 |
| `closet_100` | 1.00 x 0.60 x 2.35 | two panelled doors, locker above | 0.55 |
| `closet_100_mirror` | 1.00 x 0.60 x 2.35 | the same, one door a full-length mirror | 0.55 |
| `closet_150` | 1.50 x 0.60 x 2.35 | two **sliding** doors, one a full-length mirror | 0.65 to walk; nothing swings |
| `closet_200` | 2.00 x 0.60 x 2.35 | four panelled doors, lockers above, drawers below the middle pair | 0.55 |
| `closet_200_mirror` | 2.00 x 0.60 x 2.35 | two **sliding** doors, one a full-length mirror | 0.65 to walk; nothing swings |
| `closet_240` | 2.40 x 0.60 x 2.35 | three **sliding** doors, the middle one a full-length mirror | 0.65 to walk; nothing swings |

## Walk-in fittings without doors: `closet_open_*`, 0.56 deep, 2.30 high, with their own warm light
For dressing rooms, or behind a curtain. Oak and painted panels; clothes of two people. Tint `a` = panels, `b` = boxes and some of the clothes.
| name | size | what |
|---|---|---|
| `closet_open_100` | 1.00 x 0.56 x 2.30 | hers: long hanging with dresses and coats, shelf with hat boxes above, shoes below |
| `closet_open_150` | 1.50 x 0.56 x 2.30 | his: double hanging with shirts and trousers; shelves and drawers |
| `closet_open_200` | 2.00 x 0.56 x 2.30 | both: long hanging, drawers with a tray on top and shelves over it, double hanging, shoes |
| `closet_corner_100` | 1.00 x 1.00 x 2.30, an L | like `k_corner_90`: the room's corner is at (-0.50, 0); runs go on at x = +0.50 facing +Z, and at z = 1.00 turned by +90. For a right-hand corner turn it by -90. Counts as 1.00 |
| `closet_shoes_60` | 0.60 x 0.35 x 2.30 | shelves with shoes, boots and bags. Counts as the place for shoes, not as hanging space |
| `shoe_cabinet_80` | 0.80 x 0.20 x 1.05 | closed shoe cupboard with tilting fronts for a narrow hall; a bowl for keys on top (`top` 1.05). Tint `a` |
| `dressing_table_90` | 0.90 x 0.55 x 1.50 | dressing table 0.42 deep with drawers, lit mirror and a stool half under it; leave 0.60 in front. Not hanging space |

## Pantry with doors: like the kitchen's fronts, 2.20 high, 0.60 deep (0.63 with handles)
Same height, depth and tint slots (`a` fronts, `c` handles) as `k_tall_pantry_60`, so they join a kitchen run; each also `_wood` (oak fronts). They follow `palette.item_tints` of `pantry_`: give it the same hex as `k_`.
`pantry_30` (tall pull-out, needs 0.60 in front) · `pantry_45` · `pantry_90` (double doors) · `pantry_30_wood` `pantry_45_wood` `pantry_90_wood`

## Open pantry: `pantry_open_*`, 0.35 deep, 2.20 high
Oak shelves full of jars, tins, baskets, sacks, bottles, vegetables. Tint `a` = the frame.
`pantry_open_60` · `pantry_open_90` · `pantry_open_120` · `pantry_corner_90` (an L in 0.90 x 0.90, legs 0.35 deep, the room's corner at (-0.45, 0), runs go on at x = +0.45 and, turned by +90, at z = 0.90; counts as 1.20 m of shelves) · `pantry_door_rack` (0.50 x 0.12 x 1.50, wall, hang it at 0.35; beside or behind a door; does not count as width)

## Good to know
- **Corner pieces in a right-hand corner** (`closet_corner_100`, `pantry_corner_90`, like `k_corner_90`): `r: -90`, and `p` lies on the side wall, half the piece's width (0.50 or 0.45) in front of the corner: for the corner of north and east at (5.996, -1.119) that is `[5.996, 0, -0.669]` for the pantry. In a left-hand corner `r: 0` and `p` on the back wall, the same distance to its right.
- Clothes stand 2 cm out of the open closets: 0.58 deep in all.
- **A pantry to walk into**: a room with `"Pantry"` in its `name` (type `utility`, or `closet`) with `pantry_open_*` on one side or two. One side needs a room 1.10 wide between the walls (0.35 shelf + 0.75 passage), two sides 1.45, an L of `pantry_corner_90` 1.25 x 1.25.
- **A closet to walk into**: a room of type `closet` with `closet_open_*`. One side needs 1.35 between the walls (0.60 + 0.75), both sides 1.95: a whole container is 2.24. Add a `mirror_full` or a closet with a mirrored door.
- **No room for 0.60?** Closets 0.60 deep leave 1.64 beside them in a container; a queen bed across the box (2.10 long) then has to turn along it.

## The standard for every home
Widths are of full-depth hanging space (a wardrobe or closet at least 0.55 m deep, 1.9 m high) or, for the pantry, of food storage from floor to head height.
- **The main bedroom, for two people**, in the room itself or in a dressing room that opens from it: at least **2.0 m** (6 ft 7) in homes of two containers or more; at least **1.5 m** (4 ft 11) in a home of one 40 ft; at least **1.0 m** in a home of one 20 ft. More where there is room: a home of 3 or more containers should offer a walk-in closet or a wall of 3 m, and hers should not be an afterthought: long hanging for dresses and coats, shelves, drawers, a place for shoes, a full-length mirror and light.
- **Every other bedroom, bunk room or studio bed**: at least **0.9 m**.
- **Near the front door**: hooks or a coat closet, and a place for shoes.
- **A pantry in every home**: at least 0.3 m (a tall pull-out) in a home of one 20 ft; 0.6 m in a home of one 40 ft or two 20 ft; **0.9 m** from two containers with a 40 ft upwards; homes for five or more, or of four and five containers: a pantry to walk into, or 1.5 m.
- It must stay a good plan: escape windows free, passages of 0.75 m, doors that open, the tour's pictures not filled by a cupboard.

## What `bake --check` asks (lines that begin with `closets:`, `entrance:`, `pantry:`)
- **Counted by name**, times the item's own `s[0]`: `wardrobe_*` and `closet_*` (not `closet_shoes_60`) as hanging space; `k_tall_pantry_60`, `pantry_*` (not `pantry_door_rack`) as food shelves. **A dresser does not count**, because the standard asks for hanging space: use it as an extra.
- **Bedrooms** are rooms of type `bedroom`, `kids`, `loft`, and any room with a `bed_*`, `bunk_*` or `murphy_*` in it. A `daybed` in an office is a sofa. **The main bedroom** is the one with the widest bed (king, queen, double, single); among equals a real bedroom, then the one with more closets, then the larger room. It needs 2.0 m in homes of two containers or more, 1.5 m in one 40 ft, 1.0 m in one 20 ft; every other bedroom 0.9 m.
- **What stands in the next room counts too** when that room opens from the bedroom through a doorway and is a dressing room (type `closet`, or "dressing", "closet" or "wardrobe" in its name, whatever its type), or when there is no wall between them (a gap of 1.3 m or more; never a kitchen or bath). A dressing room between two bedrooms counts for the main one, else a share each. A closet in a hall behind the bedroom's door does not count: name that part of the hall "Dressing room" only if it is one.
- In a home of one 20 ft container the closet may stand anywhere indoors.
- **One has to be able to walk there**: a closet, a wardrobe or food shelves count only when a way 0.55 m wide leads from the door of the room to a place to stand 0.5 m deep before them, round beds and sofas and never over them. A bed 2.1 m long across a container shuts off everything behind it. Otherwise: "nobody can walk to its front", and the piece counts as nothing. A wall bed (`murphy_*`) counts as folded up.
- **Entrance**: within 4.5 m of the front door on the same floor hooks (`coat_hooks`, `mudroom_120`) or a closet that is not in a bedroom, and a place for shoes (`shoe_*`, `closet_shoes_60`, `mudroom_120`, `closet_60`). In a home with a mudroom that has a door of its own to the outside this is only a note.
- **Pantry**, all food shelves of the home together: 0.3 m in one 20 ft, 0.6 m in one 40 ft or two 20 ft, 0.9 m in larger homes; from four containers or five sleepers 1.5 m, or a room with "Pantry" in its name with at least 0.9 m of shelves in it.
- Notes, not faults: homes of three containers or more with neither a dressing room nor 3 m; no full-length mirror in the main bedroom or its dressing room (`closet_*_mirror`, `closet_150`, `closet_240`, `mirror_full`, `dressing_table_90` count).
- **Free floor in front**: sliding doors and open fittings 0.60 at least and 0.75 to be comfortable; hinged closets 0.55 and 0.70; `pantry_30/45/90` 0.60 and 0.90; `shoe_cabinet_80`, `dressing_table_90` 0.50 and 0.60. The corner pieces are checked for running into things only.
