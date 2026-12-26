# The Wizard's Tower: how it stands

`c5-40-20-tower`: three 40 ft high-cube boxes on end, one 20 ft box on end beside them, one 20 ft box lying at their foot. This page is the structure on paper, made before the model. The sums are in `tools/tower-sums.py` (run it: it prints every number used here).

**This is a planning check, not a design.** It shows that the shape is reasonable and how big the pieces are. A structural engineer licensed where the tower stands has to design it, and the building official has to agree: four storeys and a lookout are more than the house code (IRC, three storeys) covers, so the building code (IBC) and sprinklers are likely, and many places stop houses at 35 ft. The tower is 49 ft to the hat's brim and 71 ft to the star on its tip.

## The plan
North is up; metres; the four standing boxes share the corner at 0, 0.

| Box | Stands | From x, z to x, z | Holds, from the ground up |
| --- | --- | --- | --- |
| A | 40 ft on end, north-west | -2.90, -2.44 to 0, 0 | bath and laundry, library, study, closets |
| B | 40 ft on end, north-east | 0, -2.44 to 2.90, 0 | the stair, all the way |
| C | 40 ft on end, south-west | -2.90, 0 to 0, 2.44 | hall, hearth, bathroom, bedroom, roof terrace |
| D | 20 ft on end, south-east | 0, 0 to 2.90, 2.44 | potion pantry, reading corner, terrace |
| E | 20 ft lying, along the south | -1.10, 2.44 to 4.96, 4.88 | kitchen and table, patio on its roof |

- A standing box is 2.90 x 2.44 m in plan (its old height and width) and 12.19 m high. Its old **floor** looks to the middle of the tower, its old **roof** to the weather. Four boxes back to back make a square of 5.79 x 4.88 m: a bundle is far stiffer than four single posts, and wind can only push on the outside of it.
- The cargo door end is the weakest end, so it is **up**; the closed front end is down.
- D is half as high and E lies: the tower steps down to the south and east like buttresses. The tall, plain north side has four raking struts instead.
- **Storeys are 2.896 m**, not the 3.05 m of the first idea: the height of a lying box. So a stair, a wall and a door are the same as in every other home here. Box: 0.438 (closed end wall, pipes) + 4 x 2.896 + 0.17 (floor of the lookout) = 12.19 m. The lookout's floor is level with the top of the box. Clear height inside is 2.51 m.

## Why a box on end needs help
A lying box carries its load to four corner posts. On end these posts lie flat, and the load runs down the four long **rails**, two of them only 60 mm tubes. The corrugated walls carry shear well, but their ribs now lie flat, so they carry **no** weight. So:

1. **Posts.** A steel tube 102 x 102 x 6.4 mm (4 x 4 x 1/4 in) in each inner corner of each standing box, welded to the rail, from the base plate to the top: 16 posts. They carry all the weight and all the pull. One sees them in the corners of every room.
2. **Hoops.** At each floor a ring of the same tube round the whole bundle outside, and floor beams inside from post to post. The rings tie the four boxes together, take the wind from the ribs to the side walls and hold the posts straight. They are the black bands on the outside.
3. **Frames.** Every hole has a tube frame. No hole comes nearer than 0.17 m to a corner, none cuts a rail or a post, and in no storey does a box lose all four walls: one always stays whole. Wide passages get a portal: two posts and a beam.
4. **Seams.** Where two boxes touch, their rails are welded together at every hoop and in between.
5. **Struts.** Two pairs of raking tubes from the third floor's hoop to the slab at the north corners.
6. **Slab and anchors.** One slab under everything, and 1 in anchor bolts through a base plate under each post.

## Loads taken
| | |
| --- | --- |
| Boxes | 38 kN (3.9 t) for 40 ft, 23 kN for 20 ft |
| Floors: beams, joists, boards, ceiling, sound layer | 1.0 kPa |
| Walls: insulation, studs, boards | 0.45 kPa |
| Roof terraces | 0.9 kPa |
| People and furniture | 1.9 kPa (40 psf), also on the terraces |
| Snow | 1.4 kPa at most; people on a terrace weigh more, so they decide |
| Hat with its lining 27 kN, lookout 17 kN, posts and beams under the hat 4 kN, stair 3 kN a storey | |
| Wind (ASCE 7-22) | 115 mph, open country (exposure C), Kd 0.85, G 0.85, 0.8 before and 0.5 behind |
| Ground | carries 72 kPa (1500 psf), the least the code gives without a soil test |
| Not looked at | earthquake, swaying in gusts, uneven settling, lifting the boxes |

## Results
| What | Load | Holds | |
| --- | --- | --- | --- |
| Everything above the slab | 541 kN, with people 742 kN | | |
| Wind pressure | 1.19 kPa at 5 m, 1.43 at 12 m, 1.53 at 17 m | | |
| Wind from north or south | 164 kN push, 1663 kNm at the foot | | strength level |
| Wind from east or west | 115 kN, 1045 kNm | | strength level |
| Tipping over with the slab | 1037 kNm (0.6 W) | 4022 kNm (0.6 D) | 3.9 times |
| Tipping over without the slab | 998 kNm | 0.62 of it | **not enough: the slab is needed** |
| Sliding | 98 kN | 312 kN | 3.2 times |
| Pressure on the ground | 22 kPa | 72 kPa | the push stays in the middle third |
| Pull in one post, wind on a corner | 89 kN, 71 with the struts | 723 kN steel; four bolts 424 kN | the weld and the concrete round the bolts decide |
| Weight on one post, with wind | 162 kN | 483 kN between two floors | 0.34 |
| Pull at the third floor, above box D | 57 kN | the posts run through, no joint there | |
| Shear in the walls, first storey | 16 kN per m of whole wall, 19 more from the twist above D | more than 60 for 1.6 to 2 mm sheet welded all round | |
| Floor beam 102 x 102 x 4.8, 2.70 m | 4.7 kNm; sags 2.8 mm | 32 kNm; 1/360 is 7.5 mm | |
| Slab 0.40 m, edge | 36 kNm/m | No. 5 bars every 300 mm, top and bottom, both ways | |

What the numbers say:
- **Weight is easy, wind is not.** A tower this slim and this light wants to lift on the windward side. The slab (10.15 x 9.70 x 0.40 m, 39 m3) weighs twice as much as the tower: it is the ballast, and the bolts are what holds the tower to it.
- **The struts are not what keeps it up.** They take a fifth off the pull in the worst post and make the tall side stiffer, so that it sways less. Without them the sums still close.
- A thinner slab with a deeper edge would do as well. It must reach below frost: with the usual pads of insulation or a deeper edge beam.
- The box E stands on the same slab, so that kitchen and tower settle together.

## The way of a load, as drawn in the model
- Person on a floor: joists, floor beam, post, base plate, slab, ground.
- Wind on a wall: ribs and studs, hoop above and below, side walls as shear plates, posts (one side pulls, the other pushes), bolts, slab.
- Hat and lookout: their steel frame stands on the top hoop, right over the walls of A and B: a post in each corner of the lookout, a ring of beams under its ceiling and one more beside the stair. The floor in the hat lies on them, and the hat's bent ribs stand on the ring.
- Terraces on C and D: on the beams of the next floor, above the old end walls, never on the thin roof sheet.

## Building it
A 40 ft box weighs 4 t with its first steel in. A crane lays it on timbers, the posts and the first frames go in while it lies, then it is turned up on its closed end (two cranes, or one with a second hook) and set on its plates. Order: slab, A, B, weld, C, D, weld, hoops, struts, then holes, floors and the stair, E, lookout, hat. Keep each box braced until its neighbour is welded to it. The holes are cut last: a whole wall is the best brace.

## Living in it
- 60 steps to the lookout, 15 more into the hat, which stands wide enough for a room with a daybed: 2.0 m clear and more over 2.3 x 1.6 m beside the stair, 3.3 m in its middle. It has one way down and small windows, so it is a place to sit, not a bedroom. The stair is square with turning treads: 15 risers of 193 mm, 914 mm wide, 269 mm deep on the walking line, 166 mm at the narrow end, a landing at every floor.
- Every sleeping and living storey has a window to climb out of; at the third floor the terrace on D is the place to wait. A home this high needs sprinklers and linked smoke alarms on every floor.
- Big furniture comes up over the terraces with a hoist, not up the stair.
- The fire is a sealed gas fire that breathes through the wall behind it. A wood stove would need a chimney higher than the hat.
