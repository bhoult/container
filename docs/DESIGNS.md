# Writing a design

One JSON file per home in `designs/`. The exact schema, with a comment on every field, is `crates/core/src/spec.rs`; unknown fields are errors. `designs/c1-40-longhouse.json` is a working example. Everything is in **world metres**: x to the right, z towards the viewer (the front is +Z, south), y up, ground at 0. Centre the home near the origin.

## Numbers that must hold
- 20 ft container: 6.058 long; 40 ft: 12.192; both 2.438 wide, 2.896 high. `x`,`z` is the least corner; `dir` the long axis; `y` the underside: 0.45 on piers (0.30 to 0.60), plus 2.896 per storey, so an upper floor on 0.45 sits at 3.346.
- Containers side by side touch (gap 0 to 0.10). Real containers carry load on their corners: an upper one should sit corner on corner, or cantilever or bridge with visible support.
- Finished inside: walls 0.10 in from the outside, floor 0.17 above the underside, 2.506 clear height, 2.24 wide.
- Structure: cutting a long side away needs a beam: keep `head` of an `open` at 2.35 or lower, and leave at least 0.3 m of wall at the corners.
- Clearances: passages 0.75 (0.65 beside a bed), doors 0.70 to 0.90 wide and 2.05 high, 0.90 in front of kitchen units and appliances, 0.55 in front of a toilet, shower at least 0.80, bed access on at least one long side, stove 0.35 from walls (on a hearth plate), dining chair 0.60 behind.
- Windows: `sill` and `head` above the finished floor; bedrooms need an escape window (0.6 x 0.9 clear); bathroom windows high.

## Pieces
- **openings** are holes in a container's side; `span` is world x for north/south sides, world z for east/west. `open` joins two touching containers (give it once, both walls are cut). `entry: true` marks the front door.
- **partitions** are inside walls on their centre line; give `openings` with doors.
- **rooms** are rectangles that tile the inside (to partition centre lines and container outsides). Finishes and `accent` walls hang on them. Outdoor rooms (`"outdoor": true`, type deck, porch, roofdeck) light the furniture standing there.
- **items**: `m` model name (see `public/assets/models/index.json` for names, sizes, anchors, tints), `p` = [x, height above that room's floor, z], `r` degrees anticlockwise seen from above. 0 faces +Z (south), 90 faces +X (east), 180 north, −90 west. Wall items: the point is the centre of their back at their bottom edge, on the finished wall face (0.10 inside the container's outside; 0.045 from a partition's centre line). Ceiling items: height 0 means "at the ceiling". Rooms without any ceiling item get downlights by themselves.
- `on: "ground"` stands something outside on the land.
- **palette.item_tints** sets colours by model-name prefix, so that a kitchen or a set of chairs matches.
- **hero** is the thumbnail and the first frame of the tour: a flattering three-quarter view, eye 1.6 to 4 m high, 9 to 16 m away, fov 35 to 50.
- **tour** is optional: without it the path is worked out from the rooms.

## What makes a home (every design)
Kitchen, bathroom, bedroom (a bed that is always a bed or a good murphy bed), living space, laundry (even if it is a combined machine in a cupboard), a **fireplace or stove**, windows that frame something, an entrance with somewhere for coats and shoes, storage, lamps for the evening, an outdoor place to sit. Furnished as if people live there: books, plants, a throw, pans, towels, art, not a showroom.
