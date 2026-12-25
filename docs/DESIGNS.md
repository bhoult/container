# Writing a design

One JSON file per home in `designs/`. The exact schema, with a comment on every field, is `crates/core/src/spec.rs`; unknown fields are errors. `designs/c1-40-longhouse.json` is a working example. Everything is in **world metres**: x to the right, z towards the viewer (the front is +Z, south), y up, ground at 0. Centre the home near the origin.

## Numbers that must hold
- 20 ft container: 6.058 long; 40 ft: 12.192; both 2.438 wide, 2.896 high. `x`,`z` is the least corner; `dir` the long axis; `y` the underside: 0.45 on piers (0.30 to 0.60), plus 2.896 per storey, so an upper floor on 0.45 sits at 3.346.
- Containers side by side touch (gap 0 to 0.10). Real containers carry load on their corners: an upper one should sit corner on corner, or cantilever or bridge with visible support.
- Finished inside: walls 0.10 in from the outside, floor 0.17 above the underside, 2.506 clear height, 2.24 wide.
- Structure: cutting a long side away needs a beam: keep `head` of an `open` at 2.35 or lower, and leave at least 0.3 m of wall at the corners.
- Clearances: passages 0.75 (0.65 beside a bed), doors 0.70 to 0.90 wide and 2.05 high, 0.90 in front of kitchen units and appliances, 0.55 in front of a toilet, shower at least 0.80, bed access on at least one long side, stove 0.35 from walls (on a hearth plate), less where stone, tile, brick or steel stands behind it (the wall's own finish, or a panel from the floor to 0.4 above the stove; at both walls in a corner), dining chair 0.60 behind.
- **Stairs follow the US residential code (IRC R311.7)**, so that the plans hold up when somebody wants to build one: steps at most 196 mm high and at least 254 mm deep, 914 mm clear width, 2.03 m headroom under the edge of the well. For the 2.896 m from floor to floor this makes 15 risers and a run of 3.56 m, about 1.00 m wide over all: `stair_straight`, `stair_straight_left`, `stair_straight_right` are built to these numbers; their sidecars give `footprint` and `opening` (well 1.02 x 3.19 m; nothing may hang below the ceiling at its edge). `stair_spiral_140` is 1.50 m across in spite of its name (well 1.54 x 1.52 m), allowed as a main stair in many places but tight; use `stair_alt` and `ladder_loft` only for a loft or as a second way, never as the only stair to a bedroom. Codes differ from place to place, so say nothing that promises approval.
- Windows: `sill` and `head` above the finished floor; bedrooms need an escape window (0.6 x 0.9 clear); bathroom windows high.

## Pieces
- **openings** are holes in a container's side; `span` is world x for north/south sides, world z for east/west. `open` joins two touching containers (give it once, both walls are cut). `entry: true` marks the front door.
- **partitions** are inside walls on their centre line; give `openings` with doors.
- **rooms** are rectangles that tile the inside (to partition centre lines and container outsides). Finishes and `accent` walls hang on them. Outdoor rooms (`"outdoor": true`, type deck, porch, roofdeck) light the furniture standing there.
- **items**: `m` model name (see `public/assets/models/index.json` for names, sizes, anchors, tints), `p` = [x, height above that room's floor, z], `r` degrees anticlockwise seen from above. 0 faces +Z (south), 90 faces +X (east), 180 north, −90 west. Wall items: the point is the centre of their back at their bottom edge, on the finished wall face (0.10 inside the container's outside; 0.045 from a partition's centre line). Ceiling items: height 0 means "at the ceiling". Rooms without any ceiling item get downlights by themselves.
- `on: "ground"` stands something outside on the land.
- **palette.item_tints** sets colours by model-name prefix, so that a kitchen or a set of chairs matches. Where several prefixes fit, the longest wins (`k_island` before `k_`).
- **hero** is the thumbnail and the first frame of the tour: a flattering three-quarter view, eye 1.6 to 4 m high, 9 to 16 m away, fov 35 to 50.
- **tour** is optional: without it the path is worked out from the rooms. `"tour": {"inside": [{"room":"kitchen","eye":[x,1.6,z],"look":[x,y,z]}]}` puts a room's stop where you want it (the camera keeps its own eye height; the spot must be floor one can stand on). It does not touch the baked light.

## Check your design
`target/release/bake --check [ids or paths]` (build it with `tools/prep.sh`, or `cargo build --release -p bake`) prints what is wrong in plain English: rooms that do not tile, rooms nobody can reach, passages under 0.65 m, furniture in walls, doors or other furniture, missing rooms and appliances, unknown names. `FIX` lines must go; `note:` lines are advice. Models that do not exist yet are skipped, so run it again when they do.

`target/release/bake --tour-check [ids or paths]` finds the moments in the tour when something closer than 0.6 m (a wall, a post, a door leaf, a cupboard) fills a third of the picture for more than 0.7 s, worst first, with what it is and where. Clear glass does not count, and trees and plants outside are not looked at. `--trace` prints every moment. The cure is a viewpoint in `tour.inside`, for the room where it happens or the one before.

## More pieces (all optional)
- **Styles of openings** (`style`, words in any order). Window: `fixed`, `casement`, `awning` (hinged at the top), `louvre` (bathrooms), `clerestory`; `timber` anywhere gives oak frames instead of aluminium in the trim colour. Sliders: `bifold` (folding leaves; `open: 1` stacks them at one side). Doors: `glass`, `half` (glazed top), `panel`, `plank`, `flush`, `steel`; a door wider than 1.25 m gets two leaves. `open` type: `beam` shows the steel beam and posts of the cut. A `door` in the wall between two boxes that touch becomes an inside door through both walls (`panel`, `plank`, `glass`, `barn`, `pocket`).
- **Partition openings**: `door` (`style`: `panel`, `flush`, `plank`, `glazed`), `glass`, `pocket`, `barn`, `open`, `window` (a hole), and for a porch inside a container `slider` and `fixed` (outside-grade glazing, `panes`, `open`, `entry`). `hinge: "b"` puts hinge or pocket at the end of the span; `swing: 1` opens towards +z or +x, `-1` the other way.
- **Porch inside a container**: a room of type `porch` (not `outdoor`), a partition with `slider`, and `open` cuts in the outside walls. No lamps are added to it.
- **links**: glazed passages between boxes that do not touch: `"links": [{"id":"L","x":-0.7,"z":-1.2,"y":0.45,"size":[1.4,2.4]}]` (least corner, outside size along x and z). Use its id as `c` for its room, its glazing (`glass` or `door` openings on its free sides), and an `open` on each side that lies against a box.
- **steel**: visible columns, beams, struts: `"steel": [{"from":[x,y,z],"to":[x,y,z],"size":0.15,"shape":"box"}]` (`i` for an I-beam; `set` for timber).
- **decks**: `rail` sides with `rail_style` `steel`, `glass`, `cable` or `timber` and `rail_gaps` [x, z, width]; a side against a wall needs none. A deck higher than 1.2 m that is not `on_roof` stands on posts (`support`: `posts`, `brackets`, `none`). Steps: as many as the height needs.
- **roofs**: `shed`, `gable`, `butterfly` (standing-seam metal, boarded `soffit`, `gutter: false` to leave gutters off), `flat`, `canopy` (thin), `green` (sedum). `high` names the high side of a shed, or for gable and butterfly the way the ridge or valley runs (`north` = along z, `east` = along x). `tint`, `soffit_tint`. A gable roof over boxes that stand side by side gets walls up to the roof in the finish of the box below; `walls: false` leaves them open, and over a passage they are always open.
- **stairs**: place the stair in the lower room. The generator cuts the ceiling, the lower container's roof, the upper container's floor (the `opening` in the model's sidecar), lines the shaft and puts a rail round it upstairs, open where the stair arrives. The way off a stair is over the opening's -z edge in the model's own directions.
- **flues**: place only the stove. Pipe, ceiling collar and cowl are added up to 0.7 m above whatever roof is over it. Do not place `flue_1m` or `flue_cowl` yourself.
- **Upstairs, roof decks and anything under a bridge**: always give items `on: "<room id>"`; the position alone finds the first room in the list that holds it.
- **rooms**: `ceiling_style` (`battens`, `slats`, `beams`); `panels`: `[{"side":"north","span":[0,2.4],"y":[0.91,1.45],"set":"tile_zellige","tint":"#dfe6e0"}]` for tiled upstands, panelling or a stone wall behind the stove; an `accent` with `"set": "corrugated"` leaves the container's steel showing (`tint` for its paint).
- **containers**: behind closed cargo doors (`doors` without `doors_open`) the finished wall stands 0.20 m inside the box, not 0.10, clear of the door frame. Open cargo doors (`doors_open`) fold back flat along both long sides and cover them from 0.03 to 1.23 m from that end: keep openings, decks' rails and lamps out of that stretch. `skirt` closes the gap to the ground (a texture set or `slats`); `clad` takes `boards`: `vertical`, `horizontal` or `flat`.
- **palette.skirting**: `board`, `shadow` or `none`.

## Cost
`cost` is a rough range for a finished home in thousands of US dollars (2026), built by a contractor on a prepared, level site. It is an order of magnitude for comparing homes, not a quote. **The unit prices below are assumptions from general knowledge (written 2026-12), not taken from quotes, price lists or a cited source, and they vary a lot by region: good for comparing these homes with each other, not for a budget.** Get local quotes before relying on any figure. The small homes were estimated from quantities in the file, low to high, in thousands:
- container delivered: 4.5 to 6 (20 ft), 7 to 9 (40 ft), one-trip high cube; foundations, crane and connections 8 to 14, plus 3 to 5 for each further container
- cutting and steel frames: 0.45 to 0.8 per metre of opening; insulation, linings, floors, inside walls: 1.05 to 1.55 per m2 of floor (13.1 m2 in a 20 ft, 26.8 m2 in a 40 ft)
- windows and glass doors: 0.8 to 1.25 per m2; deck: 0.22 to 0.38 per m2
- kitchen with appliances 5 to 8 (compact), 9 to 15 (full), 15 to 26 (island); bathroom 6 to 18; laundry 1.5 to 2.5; stove and flue 3.5 to 6, stone fireplace 10 to 16
- electricity, water, heat pump 11 to 17 (20 ft) up to 20 to 30 (two 40 ft); solar with battery and water tank 14 to 22; pergola, cladding, roof, glazed link as extras
- contingency 10 to 15 % on the sum
Not included: land, permits and design, driveway, well or septic, furniture.

## What makes a home (every design)
Kitchen, bathroom, bedroom (a bed that is always a bed or a good murphy bed), living space, laundry (even if it is a combined machine in a cupboard), a **fireplace or stove**, windows that frame something, an entrance with somewhere for coats and shoes, storage, lamps for the evening, an outdoor place to sit. Furnished as if people live there: books, plants, a throw, pans, towels, art, not a showroom.
