# The second eighteen

This was the brief for their designers. The homes as built are in `designs/`; where they differ, the plan or the light had a reason: the Barn's gable covers the hall and low roofs the wings, so that daylight comes in along both sides; the Winter Garden is dusty rose instead of plum; the Crossing has a spiral stair inside, a straight one outside, and a glass porch for its terrace; the Hatch's lifted wall stays up as a roof.

Eighteen more homes, so that there are 36: seven of one container, eight of two, eight of three, seven of four, six of five. Each has to differ from every other in what it is for, in its outline and in its colours. `c2-40-lantern` (two boxes, one roof, a high glass living room between them) is the first and shows how the new pieces are used.

| Id | Name | Order | Boxes | The idea in one line | Roof | Outside |
|---|---|---|---|---|---|---|
| `c1-20-hatch` | The Hatch | 12 | 1 x 20 | One room for two that changes: by day a sofa and a table, at night a wall bed (`murphy_queen`); the long south side is all folding glass under a big lifted flap | thin canopy as the lifted flap | bright yellow-orange, white trim |
| `c1-40-pause` | The Pause | 22 | 1 x 40 | A covered porch cut right through the middle of one box: living and kitchen on one side, bedroom and bath on the other | long flat roof with deep eaves | pale sage steel, cedar in the porch |
| `c1-40-workshop` | The Workshop | 23 | 1 x 40 | For one who makes things: a workshop with a glazed garage door and north light at one end, living and sleeping at the other | shed, high to the north, solar panels to the south | galvanised grey, oxide-red door frames |
| `c2-20-crossing` | The Crossing | 33 | 2 x 20 | One box laid crosswise over the other: a covered terrace under one end, a roof deck on the other; the smallest footprint with a real upstairs | flat, bare steel | ink blue below, birch-white above |
| `c2-40-boxcar` | The Boxcar | 32 | 2 x 40 | End to end, 80 ft long and one room deep, every room with the same view, along one platform | one very long shed over house and platform | railway red-brown, black trim, numbers in white |
| `c2-40-20-homestead` | The Homestead | 230 | 40 + 20 | A house, a workshop and a wide roof between them for the truck, the firewood and rainy-day work | gable over all three | barn red and galvanised roof |
| `c3-20-cottage` | The Cottage | 311 | 3 x 20 | Three short boxes side by side under a steep gable: a square little house of 24 by 20 ft that looks like a house | steep gable, chimney | white boards, grey-blue door and shutters |
| `c3-40-pinwheel` | The Pinwheel | 325 | 3 x 40 | Three wings turning around a glass hall in the middle: one to live in, one to sleep in, one for children or guests; each has its own corner of the garden | flat on the wings, the glass hall higher | sand, dark bronze trim, one wing in cedar |
| `c3-40-20-easy` | The Easy House | 335 | 2 x 40 + 20 | For growing old in: everything on one level and step-free from the drive to the shower, wide doors, turning circles of 1.52 m in bath, bedroom and kitchen, a room for a helper | shed with a covered path to the car | warm grey, terracotta clad entrance |
| `c3-40-20-stilts` | The Stilts | 345 | 2 x 40 + 20 | Up among the trees: a double-width home a storey above the ground on steel legs, with the 20 ft box below as entrance, stairs and store, and room for car, hammock and firewood under the house | low gable or flat | forest green, black steel |
| `c4-20-cube` | The Cube | 415 | 4 x 20 | Two on two: 16 by 20 ft on the ground, two storeys, a roof terrace; the least land and the least outside wall for its size | roof terrace and a thin canopy | charcoal below, larch above |
| `c4-40-20-raft` | The Raft | 440 | 2 x 40 + 2 x 20 | Upside down: bedrooms cool on the ground, the living room above them, crosswise and wide, with the view, and sheltered space below its ends | flat, broad eaves | dark slate below, weathered steel (corten) above |
| `c4-40-barn` | The Barn | 425 | 4 x 40 | A black barn: a pair of boxes on each side and a high hall under the ridge between them, for a family that cooks and eats together | tall gable over everything | black boards, oak doors, light inside |
| `c4-40-pair` | The Pair | 435 | 4 x 40 | Two households on one deck: a two-bedroom home and a one-bedroom home for parents (or grown children), each with its own front door and kitchen, and a shared porch between | two sheds leaning towards each other | teal-grey one, ochre the other |
| `c5-20-lighthouse` | The Lighthouse | 535 | 5 x 20 | Three storeys on a small plot: entrance and kitchen, two bedrooms above, and on top one room of glass and a deck all round | flat with a lantern roof | white, with a red top storey |
| `c5-40-ranch` | The Ranch | 540 | 5 x 40 | One floor, four bedrooms, a room 24 ft wide in the middle and a porch along the whole front | broad low gables | cream and saddle brown, black windows |
| `c5-40-20-wintergarden` | The Winter Garden | 515 | 5, 40 and 20 | Rooms on all sides of a high glass hall with trees in it: garden, dining room and fireplace in January | glass hall higher than everything round it, green roofs below | deep plum brown and glass |
| `c5-40-20-tower` | The Wizard's Tower | 550 | 3 x 40 and 1 x 20 on end, 1 x 20 lying | A tower of standing boxes for two and their books: one room to a floor round a square stair, a lookout for the stars on top. `docs/TOWER.md` is its structure | a crooked hat of slates with a copper band | dark violet, black hoops, brass and stained glass |

## What each needs
- Everything in `docs/DESIGNS.md`: the numbers, the American house rules, and "What makes a home".
- A plan somebody would want to live in: walk it in your head with shopping, laundry, a guest, wet boots, a night-time trip to the bathroom. `docs/PLAN-REVIEW.md` shows what was wrong with the first eighteen.
- `bake --check` with no `FIX` and as few notes as possible; `tools/questions.mts` with only the engineer (and the stove's own line) left, or a good reason.
- The same finish as the existing homes: 90 to 200 items according to size, a palette of its own with `item_tints`, lamps for the evening, things lying about that tell who lives there, planting and seats outside.
- Only models, textures and pieces that exist. If a home needs a small addition to the generator, say so and work round it.
- `hero`: the picture in the gallery and the first frame; it must show the idea at one glance.

## Two more, on request
- `c3-40-simple`, The Three-Box: three equal 40 ft boxes side by side, for people who want to build it themselves. Few and equal holes, all water in the middle box, one plain gable over two boxes, the third one carries the terrace.
- `c5-40-20-tower`, The Wizard's Tower: containers standing on end, which nobody should do lightly. `docs/TOWER.md` has the sums that hold it up.
- `c40-40-20-tree`, The Christmas Tree House: forty containers in the shape of a Christmas tree, with Santa's workshop, his home, the elves' bunks and a hall of toys. For fun. `docs/TREE.md` says how it is built up; `assets-src/tree/design.py` writes the design file.

All homes got closets, a pantry and, where the roof allows it, a terrace with solar panels at the same time (`docs/STORAGE-MODELS.md`).
