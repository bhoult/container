# The building plans: where their numbers come from

The button "Building plans" on a home's page opens a set of sheets: cover, floor plans and everything about the inside (A), footings (F), cutting (C), steel (S), wiring (E), plumbing (P). A home of more than twelve containers (the Christmas tree) gets only the cover, a key to the boxes and the sheets about the plan and the inside: the sums behind the others are made for houses. They are made anew from the design each time; nothing is drawn by hand. This page says how the A, cutting, steel and footing sheets are worked out, what is assumed, and which sources were read.

**They are not a structural design.** Every section and every footing is a starting size for the engineer. Wind, earthquake, uplift and welds are not worked out at all. The warning at the foot of every sheet says so.

## Where a size comes from
| What | From | Proved by |
|---|---|---|
| Every hole: place, clear size, line to cut | `crates/core/src/plan.rs`, from the same functions that cut the holes of the mesh | `crates/core/tests/house.rs`, `the_cut_list_is_the_mesh`: rays through every hole of every home pass, rays beside it hit steel |
| Posts and rails that must stay | `crates/core/src/shell.rs`, the constants the mesh is built with | `cuts_leave_posts_and_rails` |
| Piers and deck posts | `piers()` in `house.rs`, `legs()` in `outside.rs`: the mesh calls them too | as above, and `tools/plans.mts` |
| Steel, loads, footings, terrace joists | `src/plans/struct.ts`, `piers.ts`: numbers only, no drawing and no page | `tools/plans.mts`: sums written a second time |
| The same for the estimate, without wasm | `src/plans/quick.ts` writes the cut lists of the walls and the piers of `plan.rs` and `house.rs` a second time | `tools/plans.mts` compares it with the core over all homes: change both together |
| Inside walls and the holes in them | `parts()` in `plan.rs`, from the function that builds them in the mesh; numbered in `src/plans/inner.ts` | `the_wall_list_is_the_mesh`: rays against both faces of every wall and through every door |
| Windows, ways out, safety glass | `src/plans/glass.ts`, on the cut list | `tools/plans-in.mts`: the verdict on every bedroom worked out a second time from the design file |
| Build-ups and R values | `src/plans/layers.ts`, on `INSET`, `FLOOR`, `CEIL` and the ribs of `shell.rs` | `tools/plans-in.mts`: ribs against the source, U between bounds by hand |
| Materials | `estimate(d).counts` in `src/ui/cost.ts`; pieces in `src/plans/stuff.ts` | the areas are the lines of the estimate |
| Four sides | the pictures of the print sheet (`src/house/sides.ts`), heights from the cut list | every hole that faces out stands at its place, once |
| Lines on which wood roofs rest | `src/plans/bearing.ts`; S2, F1 and the estimate take their loads from it | `tools/plans-load.mts`: what comes down on all lines is the weight of the roof, and it arrives at the footings |
| Decks and outside stairs | `src/plans/decks.ts`, `stair.ts`; steps, run and heights from the model | the same: heights, spans, brace, one footing in one place, risers and treads against the code |
| Chimneys, air for the fire, doors between two boxes | `src/plans/flue.ts`, `slide.ts` | the same: height over everything within 10 ft, a hole for the air, doors counted alike on A4, A8, A13 and in the estimate |
| Order of work | `src/plans/order.ts`: every sheet that names a step asks it | no sheet of F, C or S speaks of welding on or after crane day |
| Sheets | `interior.ts`, `schedule.ts`, `layers.ts`, `stuff.ts`, `elevations.ts`, `cutting.ts`, `steel.ts`, `timber.ts`, `roof.ts`, `stair.ts`, `flue.ts`, `footings.ts` | `tools/plans.mts` reads the printed tables back, feet and millimetres, and holds them against the design files |

Run the check with `tools/wasm.sh` and `node --experimental-transform-types tools/plans.mts`: it asks the same wasm as the page (`--table` prints the quantities, `--ways` lists the bedrooms without a good way out, `--svg folder` writes the drawings).

## The box
ISO high cube, 9 ft 6 in. The sizes of rails, posts, floor and castings in the model were compared with two makers' specifications. Bottom side rail about 6 in high, cross members about 4 3/4 in every 12 in, plywood 1 1/8 in, wall sheet 1/16 in with ribs 1 7/16 in deep, thicker near the ends, roof sheet 5/64 in. Boxes differ, so sheet C0 asks to measure one's own before the first mark.

## Round a hole
- **The frame stands in the line of the wall**: tube HSS 3×2×3/16, 2 in wide as one sees it, 3 in through the wall. The cut is larger than the clear hole by the tube and 1/8 in to slip it in, 2 1/8 in on each side.
- **Next to a corner post or a rail there is no tube.** The cut ends at the steel, which is that side of the frame.
- **Header:** the frame tube lies flat over the hole wherever that is strong and stiff enough. In the homes as they are, that goes up to about 1.75 m (5 ft 9 in) in a long wall under a roof with snow, 1.4 m under a terrace, 1.2 m under an upper storey, and 2.15 m (7 ft) in an end wall under a roof. Everywhere else a deeper tube stands on edge, 3 in through the wall: 4, 6, 8 or 10 in high, the first that is strong and stiff enough. The cut goes up by its depth.
- **Order:** up to 1.3 m the sheet is cut first and the frame set the same day. Over wider holes posts and header go in before the wall comes out, and the wall below stays until the box is on its piers.
- **Two holes closer than about 4 in** share one post, 2 in or 3 in wide.
- **In the frame of the cargo doors** nothing is cut: a frame is set into it.

## Loads and how a header is chosen
Pounds per square foot: snow or people on the roof 30, the roof itself 15, a terrace 60 with 10 for its boards, rooms 40, floors 15. A long wall carries half the box, a strip of 4 ft; an end wall 2 ft, because the corrugated roof and the cross members span to the long sides. A wood roof is left out of that strip: it comes down on its own lines, see "Roofs of wood". Each storey above adds its floor, and 95 lb per foot for its wall. The two walls of a joint between boxes both get the steel of the one with the larger load.

The whole load lies on the header from post to post; the sheet over it is not counted as help. Bending stress stays under 30,000 lb per square inch (0.6 of 50,000), sag under 1/360 of the span. The tube tables hold for the full wall; ordinary A500 tube counts with 0.93 of it. Posts carry over 10,000 lb at this height and are never the weak part; the check looks at that too.

**What can make it wrong:** more snow than 30, a heavy green roof, wind on a wall with little sheet left. S2 shows how much of each wall stays and says where to ask.

## Upper boxes that do not stand on corners
Where a corner of an upper box comes down on the middle of a wall, S2 asks for a post HSS 4×3×3/16 inside that wall and F1 puts a pier under it. Where a box reaches out over nothing, S2 and F1 only say so. The sums on F1 put its free corners on the nearest pier, which is not how a cantilever works: there the engineer starts afresh.

## Terraces, panels, glass links
Joists HSS 3×2×3/16 on edge every 16 in, from top side rail to top side rail (8 ft), with 70 lb per square foot: 59 % used. Nothing rests on the roof sheet. Steel for them is on S5, not in the list of S1. Links are only described: the glass maker measures on site. What they stand on and the beams of their roofs are nobody's drawing yet, so F1 has a row with a question mark for each.

## Roofs of wood
A container carries on its rails, never on its roof sheet. So every roof stands on lines: a short wall on a top rail or on the two rails of a joint, a beam from rail to rail, a ledger on a wall, or a row of posts. `bearing.ts` looks for these lines under each roof of the design and gives each its part of the load, by simple beams from line to line; what reaches out goes to the last line. In the Three-Box the ridge lies over the joint of A and B: a wall 4 ft 9 7/8 in high carries it there with 360 lb per foot, the two eaves 223 each. Headers (S2), footings (F1) and the estimate take these numbers. Where the design shows nothing that could carry a line, S6 says so in bold and no other sheet counts it: that is a question to the engineer, for example at both eaves of the Ranch's middle roof.

The top of the roofing stays where the model has it. Rafters, boards and roofing are thicker than the model's 4 3/4 in, so the rafters hang lower by the difference. Not worked out: wind that lifts, snow that slides or drifts onto a lower roof.

## Decks and stairs
Every deck has joists, beams, posts and footings with their own heights (F2, F3): boards, joists, beam, post, concrete, from the top down. Low ones stand on concrete, posts over 4 ft are steel and braced. Where a post of a porch roof and one of a deck stand in one place there is one footing.

An outside stair is two steel channels with grating (S7). Its risers, treads and run are those of the model. Half of it, 555 lb a string, rests on the posts of the landing, half on footings of its own. The stair with half steps is no way out by the house code, and the sheet says it.

## Chimney
3 ft over the place where it leaves the roof and 2 ft over everything within 10 ft, movable things like a pergola or a parasol counted. Most chimneys of the models end lower: S8 gives both numbers, the model stays as it is. The Three-Box needs 3 ft 3 1/2 in more because of its pergola. These two rules, the brace from 5 ft on and the clearances are from memory of the code and of makers' papers, not read again for this page: the papers of the pipe go first.

## One order of work
S3 has it for all trades. Weld first, then drains in their straps, then foam below, then the crane, and from there on bolts only: no flame and no disc on a box that has foam. So the boxes are made ready on timbers on the land itself, not in a workshop far away. Foam over an open crawl space needs a cover that the code takes as an ignition barrier, or a product tested without one; the examples on A11 are from memory of the code.

## Doors that slide between two boxes
There is no wall there to slide into, only two steel sheets with foam. The leaf hangs on a rail before the lining, 2 1/4 in into the room, on the side where the wall is free (`slide.ts`). Five such doors in the Barn, the Pinwheel and the Tower find no free wall: their sheets say to take a door on hinges.

## Footings
Load: all dead weight and three quarters of people and snow together. It is shared among the piers of a side by the length each one has, upper boxes come down at their corners. Side of the footing: load divided by 1,500 lb per square foot, the code's figure for clay without a test, rounded up to 2 in, 18 in at least, and as thick as it reaches out beside the pier, 8 in at least. The bottom at least 12 in under undisturbed land and under the frost.

More piers than the model has stand under the posts of wide holes that go down to the floor, and between them so that no bottom rail without its wall spans more than 8 ft.

Posts of a porch stand on its boards but need a footing under them: F1 has one for every post thicker than 4 1/2 in that ends on a deck, for roof posts, and for props that lean. They carry their part of the roof by the lines of S6. Where a pad of the deck meets such a footing, F2 or F3 says to pour one block.

On the hillside each pier's height comes from the measured land (`src/plans/land.ts`). The relief that the picture is made of has a level block of 12 by 12 m under the house, and the program levels more for the yard. The plans do not take that: they use the heights measured there, which fall by about 1.4 m from the back of the block to its front. The survey from the air can be off by a foot.

## The inside
**Inside walls.** Sizes run from the outside of the steel at the same corner as on the C sheets, to finished faces. The model's wall is 90 mm: a 2×3 stud with 1/2 in drywall on both sides. Its door holes are 2.10 m high, enough for a ready-made 80 in door with its frame. Ready-made pocket frames want a 2×4 wall: that is said on the sheet, the model stays as it is. Wood for things that hang goes by the names of the models (`RULES` in `inner.ts`); grab bars are not in the model, their boards are listed all the same.

**The four sides** need the home on view, because its own mesh is drawn. `plans.html` has none and leaves these two sheets out.

**Ways out (R310).** Clear: 5.7 square feet, 24 in high, 20 in wide, sill at most 44 in. What an open casement leaves free comes from one maker's list: width of the frame less 8.06 in with ordinary hinges, 5.48 in with escape hinges, height less 3.61 in; two sashes without a post between them less 13.1 in, up to 72 in high. The frame is 1/2 in smaller than the hole. A two-sash window with a post, as the model shows it, needs about 0.66 m for each sash with escape hinges and 0.72 m with any.

**Safety glass (R308.4)** is taken on the safe side: a pane within 24 in of a door counts whatever way the door swings, and one such pane makes the whole window safety glass.

**The build-up** (`src/plans/warm.ts`, numbers; `layers.ts`, drawings). Drawn for climate zone 3; `ZONES` has what the others take. The rooms stay as the model has them, so the missing R value goes under the floor and under the roof sheet:
- *Walls:* foamed full, 2 in over the ribs, 3 3/8 in in the grooves. No room for more in 0.10 m. Stiff mineral wool outside only where the design has cladding, 1 1/2 in in zone 3, 3 in from zone 4 on. It comes on top of the 45 mm that the model gives battens and boards.
- *Floor:* the bays between the cross members full, 4 3/4 in, and a closed layer of 2 1/2 in below them (3 1/4 in in zone 7). It reaches 1 3/4 in below the rails. The table of zone 3 would be content with 1 1/4 in below them (U 0.044); the rest is there to pay for the bare walls, and zones 4 to 6 get the same floor.
- *Roof:* 6 in of foam under every roof sheet, 6 3/4 in from zone 4 on; 7 1/8 in are there. Nothing on top, also not under a pitched roof: the sheet is welded to cold rails and carries heat to them, 0.04 Btu per hour, °F and foot of edge with 3 in of foam below and 8 in of wool on top. That roof looks like U 0.019 in a cut along the box and is U 0.031.
- *Between two storeys:* the outer 2 ft of the upper floor's bays foamed full along all outside walls, and 3 in of foam under the lower roof sheet there.
- *Terrace on S5:* nothing lies on the sheet, so its height is as before. Between the sheet and the joists are 1 15/16 in, in twelve homes 1 3/4 in: 1 1/2 or 1 in of board would fit and still let water run.

**What it is worth.** Steel carries heat 2,000 times as well as foam, so reckoning straight ways side by side flatters these parts. `tools/heat.mts` does each cut as a sum in two dimensions, with ribs, studs in all places, tubes and cross members on a grid of 1/16 in; `warm.ts` has plain formulas that stay within 4 % of it. An earlier version of these sheets had the walls at U 0.064 and took 3 in of foam sprayed round the members for enough: the sum gives 0.068 for a long wall, 0.080 for an end with its deeper ribs, and 0.053 for that floor. R 6.5 per inch of foam, 4 for mineral wool, 15 % wood in the walls, joists in deep roof foam as a sixth of the area. Where wool lies outside the steel, the cold edges of the sheet are in the U.

| Zone, 2021 code | Wall U | Floor U | Roof U | Drawn: long wall, end | with wool and boards | floor | roof |
|---|---:|---:|---:|---:|---:|---:|---:|
| 3 | 0.060 | 0.047 | 0.026 | 0.068, 0.080 | 0.052, 0.059 | 0.032 | 0.026 |
| 4 | 0.045 | 0.047 | 0.024 | the same | 0.045, 0.049 | 0.032 | 0.024 |
| 5, 6 | 0.045 | 0.033 | 0.024 | the same | 0.045, 0.049 | 0.032 | 0.024 |
| 7 | 0.045 | 0.028 | 0.024 | the same | 0.045, 0.049 | 0.027 | 0.024 |

**The whole home.** The code also takes a home whose areas times U add up to no more than with its table (total UA, R402.1.5), heat bridges of the frame included. `whole()` adds up walls, tubes round the holes, floor, roof, windows at U 0.30, the ends of the cross members over ground or air, and the rails between two storeys. The ends are welded to rails as cold as the air: 0.135 Btu per hour and °F each, reckoned as a bar that the room warms along its length; a foot of wall between two storeys 0.27. With them no home reaches the code of 2021 in zone 3: they are 12 to 30 % over, the Three-Box 21 %. Without them, as many do this sum, the Barn (94 %) and the Pair (100 %) make it, the Three-Box stands at 103 %, the others are up to 24 % over. All pass the code of 2009 that Arkansas enforces, at 75 to 89 %, but only with windows of U 0.30: with U 0.50, the most that code allows, they stand at 96 to 111 %, the Three-Box at 103 %, and 6 of 37 pass. The sheet says so for each home and what would close the gap: new 3/4 in plywood on 3/8 in strips of hard foam over the members, wool and cladding on the bare walls, windows of U 0.25. With all three 33 of the 37 pass in zone 3, the Three-Box at 97 %, not the Lookout, the Cube, the Family House and the Lighthouse; 25 in zone 4, none in zones 5 to 7. There a home of bare boxes needs a deeper lining as well.

**Boxes on end** count storey by storey: all four walls as ends, no ends of cross members (their floors are built in new), the lowest floor like one over open ground.

**Not in the sum:** glass rooms between boxes, corner posts, screws and ledgers, leaks, and wind in the gap between two stacked boxes: it has to be closed airtight all round. What a rail that is not quite as cold as the air would spare is not in it either.

`tools/plans-warm.mts` measures the skin of every home a second time by points, counts the ends of the cross members and the edges between storeys again, reads the printed sums back, and holds the foam against the materials list and the estimate.

**Materials.** The areas are those that the estimate pays for, and the insulation is the same `goods()`. It counts inside walls by their length in the design, which may reach to the outside of a box; the sheet gives both figures. Studs every 16 in and 15 % more, drywall and boards 10 % more, tile 15 %, paint 375 square feet a gallon.

## Beside the estimate (`src/ui/cost.ts`)
The estimate counts with the functions of these sheets: piers and footings of F1, frames, headers and cuts of S1, joists of S5. `tools/plans.mts` reads the counts out of the estimate's lines and holds them against the sheets. Prices, and what is in another price so that nothing is paid twice: `docs/COSTS.md`. So a new rule for a header or a footing moves the prices too: run `tools/costs.mts` after it.

- The estimate counts on level ground. On a slope it adds a share of the whole, not the taller piers of these sheets.
- Both walls of a joint have a whole frame of their own. If the engineer lets one header serve both, plans and estimate are high there.

## Wiring (E) and plumbing (P)
**A plan to price from and to work along, not an approved design.** The licensed electrician, the licensed plumber, the person who designs the septic system and the local office have the last word. Every point, pipe and hole comes from the design; what a design does not show but the rules want (water heater, panel, alarms, fans, valves, cleanouts, outside taps) is placed by rule, and the last sheets (E8, P9) list it as added.

| File in `src/plans/` | What it does |
|---|---|
| `rooms.ts` | walls, doorways, windows and things of a design as an electrician meets them; where a hole may go in floor, wall and roof |
| `kit.ts` | buildings, places of heater and panel, the ways for cables from box to box |
| `wires.ts` | sockets, switches, lamps, alarms, fans, ducts, heat pumps |
| `power.ts` | circuits, breakers, load (220.82), service, solar and battery, meter, lengths |
| `route.ts` | shortest way on a grid of 0.1 m round posts, piers and stair wells |
| `pipes.ts` | fixtures, drains with their falls, vents, water, holes, the way to the sewer |
| `ceiling.ts` | the ceiling cut along the box, once with cables (E3) and once with pipes (P7) |
| `septic.ts` | where tank and field could lie on the hillside, and the heights on the way |
| `over.ts` | the pale plan under the signs, and labels that keep off each other |
| `electrical.ts`, `power-sheets.ts`, `power-lists.ts` | sheets E1 to E8 |
| `plumbing.ts`, `plumb-sheets.ts`, `plumb-lists.ts` | sheets P1 to P9 |

The order of the work comes from `order.ts`, which belongs to the steel sheets: P7 and E3 quote its step numbers and never tell an order of their own. The files up to `pipes.ts` know nothing of a page, so Node can ask them. `pipeHoles` and `wireHoles` hand every hole to the cutting sheets.

**The checks.** `node --experimental-transform-types tools/pipes.mts` (`--home id`, `--level`, `--table`) goes through all homes twice, on level ground and on the hillside. It reads the walls out of the design files a second time and looks for: sockets in a window, a door, the air or a shower, or in a wall a door slides into (pipes too); wall farther than 6 ft and counter farther than 24 in from a socket; things without a point, points without a circuit, circuits over their breaker or cable, with 80 % for what runs for hours; load and busbar; alarms, fans, fresh air, lamps without a switch; a meter behind the heat pump; fixtures not joined to the main, to a heater, to the outlet or to a vent; drains that run up or fall too little; vents that lie flat under the rim; pipes in windows and corner posts; pipes through steel without a hole on the list; things too near a stove, its pipe or its chimney, measured from the design file with its own idea of what a wall is; alarms on two circuits; ducts that end under a roof or without a hole; bedrooms without fresh air, two units side by side; a heater without the holes for pan and relief valve; an entrance whose switch is out of reach and no note about it; pipes along a box at the height of its joists; 2 in pipe in the lining of an outside wall; a word about testing with air, or a file under docs/ on a sheet; tank and field too near the house or higher than the pipe; words like NaN on a sheet. `tools/plans.mts` then holds each hole against posts, rails, cross members and the big holes. Run both after a change to a design: a moved toilet can land on a cross member, and the sheet says by how much its box must come forward.

### Assumed
- **Cable** NM-B beside or behind the studs; over the ceiling across a box between two joists, along it on top of them, never through one; in 1 1/4 in conduit with bushings wherever it goes through steel, four cables at most. Boxes of a joint are never bridged by a stiff pipe: cables and PEX pass in sleeves with slack, drains with a rubber coupling.
- **Outside walls** have 2×2 studs and a lining 4 in deep from the outer face of the steel. The room behind the drywall in a groove of the sheet is 3 3/8 in: 1 in of foam and a pipe of 1 1/2 in at the most (1.9 in outside). So every pipe in an outside wall stands in a groove, whose places come from the steel sheet (`grooves` in `rooms.ts`), or the wall comes forward there; 2 in pipe (washer) stands in a joint of two boxes, an inside wall, or a box 3 in deep in front. P6 lists every place where a wall comes forward.
- **Ceiling** joists 2×4 on edge from side wall to side wall. What crosses the box lies between two of them, 2 5/8 in over the drywall; what runs along it lies on top of them, under the first inch of foam. A strip of 8 in under water pipes stays free of foam. Vents over the ceiling are 1 1/2 in, 2 in where they are longer than 40 ft (906.2). Under a bath on an upper floor the joists sit lower; P6 says how much.
- **Cold and hot water** run over the ceiling on the warm side of the foam, drains under the floor in the foam of the underside, hung from the lips of the cross members before the crane comes. `hang` in `pipes.ts` says how far a drain sticks out below each box; F1 and P7 print it. Where the side between two boxes is open up to its rail, or two wings do not touch, water goes to the next wing under the floor, in foam with heat cable.
- **Load** 3 VA per square foot, plates of usual machines (range 9.6 kW, heater 4.5 kW, dryer 5 kW, dishwasher 1.2 kW). Service 100 or 200 A, never less than the load; 225 A busbar where the panels need it (705.12).
- **Drains** 3 in at 1/8 in to the foot, 2 in and less at 1/4 in. A bath hangs on the wet vent of its basin where the lengths allow; else each fixture has its own vent, and the pipe from its trap goes to the foot of that vent first.
- **Tests** of drains and vents with water only, 10 ft high for 15 minutes (312.1, 312.2); never with air.
- **Water heater** indoors: the 3/4 in pipe of the relief valve ends 2 in over an open funnel beside the tank (the air gap of 504.6 in the heater's own room). From the funnel and from the pan a pipe of 1 in each leads through a hole of its own to the outside, 6 in over the ground (504.7).
- **Water** 1 in main, 3/4 in branches, 1/2 in to a fixture, by fixture units at about 50 lb per square inch.
- **House sewer** goes round the home to one place, 10 ft from the water main where there is such a way; where there is none, P9 says so (603.2).
- **Stoves** Nothing electric, no plastic pipe and no hole for one within 36 in of a stove, an open fire or its pipe (NFPA 211, `COOL` in `rooms.ts`); 18 in behind a wall, over the ceiling and beside the insulated chimney on the floors above. An opening without a door is not a wall. Ceiling lamps that a design hangs nearer move away, machines stay where the design has them, and E8 says so. The wall round a stove counts like a fireplace: no wall sockets (our reading of 210.52(A); E3 says what to do if the inspector sees it otherwise).
- **Ducts** Bath fans blow out through the side wall between two ceiling joists or up through the roof, and where a second roof lies over the boxes on through it, clear of the solar panels; the range hood through the wall behind it or the roof. E3 lists each with its way, length and end. Where a hood has no way out it only cleans the air, and E8 says so. The dryer is one with a heat pump and no duct; its circuit is still 30 A with the 5,000 VA the rule counts.
- **Alarms** of a building hang on one circuit, the one with the lamps used most.
- **Fresh air** One unit in every bedroom first, then in the living space.
- **What blows out and what draws in** (`toOpen`, `freshAt` in `wires.ts`): ducts end 3 ft or more from doors and windows that open, 10 ft from every fresh-air unit or 3 ft above it (M1504.3); a unit hangs lower on the wall where that helps, and where a bedroom would get none, the hood has no way out and says so. Drain vents end 10 ft from windows, doors and units or 3 ft above them (904.5; the Ohio text of 2011 says 2 ft, newer ones 3). Beside an upper storey a vent goes up along its wall to 28 in over its roof. Two homes have a bath fan 2 ft from the bathroom's own window: E8 says so.
- **Switches** stand beside the latch. Where no wall is free there, the wired switch goes to the other side of the doorway or the next wall, and a battery switch on the door frame works the same lamps by radio. That it does not replace the wired one (210.70) we saw only summarised.
- **Gas and fire** Gas pipes are not drawn, only named on P9: two homes have a gas fire. Chimneys and air for the fire are on the chimney sheet.
- **Solar** 440 W a panel with a small inverter each, 1,450 kWh a year for each kW at the best slope; shares for other sides from a small sum of sun heights and a cloudy sky. Shade is not in it.
- **On the hillside** the last pole with the transformer has the place it has in the picture. The front looks towards the morning sun, so the back slope of a roof is the better one for panels. The front falls 25 to 57 in 100, too steep for a drain field (the state rule lets go of 12 with a fill); behind the house the land falls 4 to 11 in 100 away from it. Tank and field are drawn there, 100 ft from any well. Water and power come from behind too: these three are to be planned together, after the soil test.

### Arkansas
The sheets draw what satisfies both the National Electrical Code of 2023 and that of 2026 as the state has adopted it, the stricter one where they differ, and keep AFCI and GFCI where the state lets go of them. E8 and P9 name the differences. Read on 25 December 2026:
- **Electricity:** 17 CAR § 210-401 and 402: NEC 2026 with changes. No AFCI or GFCI asked for over 130 V outside articles 680 and 682; none in a laundry but within 6 ft of a sink; none for refrigerator and microwave; a socket at islands. An owner may wire the home they live in unless a town or county says otherwise. That the edition is in force since September 2026 we saw only summarised.
- **Plumbing:** law 17-38-302(1): the same for owners. The state code of 2018 follows the International Plumbing Code of 2018; only its cover could be read. The numbers come from the Ohio code of 2011, an official reprint of the same model code with the same section numbers.
- **Septic:** the state's rule on onsite wastewater: permits, test pits, distances, tank sizes, 370 gallons a day for three bedrooms, trenches 24 in wide and 18 to 24 in deep, a second area kept free, cleanouts, no drop in size, no wild speed in a steep pipe. A lot of 10 acres may be free of the permit: only seen summarised.

### Sources for these sheets
**Read:** the three Arkansas texts (labor.arkansas.gov, healthy.arkansas.gov); Ohio Plumbing Code 2011, chapters 3, 4, 6, 7 and 9 and section 504; the state of Washington's text of M1504.3 (2020); NEC 2023, 210.52 with drawings (mikeholt.com).

**Only seen summarised, or known from practice:** the other articles of the NEC (210.8, 210.11, 210.12, 210.70, 220.82, 240.4, 250, 300.4 with (E) for cables under a roof sheet, 314.16, 406.4, 406.9, 406.12, 680, 690, 705, 706), IRC M1505, M1501.1, M1503.3, R303.10, R314, R315, P3105, NFPA 211. Two points move: the waiver of GFCI for outdoor heat pumps (210.8(F)) ended on 1 September 2026, and a longer one was asked for; the 2026 code counts 2 VA per square foot, which makes the load smaller than on E4.

**To be settled by the trades:** heights of the connections, hangers, the breaker of the heat pump (its plate decides), size of the water pipes, depth of the main against frost, the septic system as a whole.

## Boxes on end
`src/plans/upright.ts`. The core gives such a box storey by storey (`storey` in `BoxPlan`), with the rails that are its corners now as what must stay whole. Its cutting sheet puts the storeys together again: one sheet for each box, drawn lying with its foot at the left, holes numbered from below. A header there carries one floor and its wall; what is higher up goes down in the posts. The slab sheet shows the plates, and a last S sheet the tower's own frame (the design's `steel`), its sums (from `tools/tower-sums.py`, kept by the design's id) and the order of building.

## Not in the plans
Turning a box up on its end, a tower in an earthquake or in gusts: only the engineer can work them out.

## Sources
**Read:**
- Tube sizes, weights, I and S: alibre.com, table of rectangular HSS. The square post 3×3×3/16 is worked out from its size.
- Ground 1,500 lb per square foot for clay, 2,000 sand, 3,000 gravel; footings 12 in deep and below frost, projection and thickness: Ohio Administrative Code 4101:8-4-01 (chapter 4 of the International Residential Code).
- Rooms and decks 40 lb per square foot: Minnesota Rules 1309.0301 (IRC table R301.5). Decks 1.5 times the load of the rooms beside them, up to 100: Washington Administrative Code 51-50-1607 (building code, table 1607.1). Hence 60 for a terrace.
- Railing 36 in where it drops more than 30 in: Washington Administrative Code 51-51-0312 (IRC R312).
- A person on fire watch for at least half an hour, 35 ft clear: OSHA 29 CFR 1910.252.
- Lead in container paint, test kits, masks for hot work, falls from the roof, stands: OSHA fact sheet FS-3626, "Working safely while repairing intermodal containers".
- Chemicals in container floors: a toxicology report of 2017 on treated plywood (phoxim, chlorfenapyr, cypermethrin, imidacloprid; dust mask when sanding, seal).
- Short runs, back-step, against warping: TWI, Job knowledge 36.
- Order of the cuts in a wall, priming the same day: discovercontainers.com. Taking out long sides, stiffening the top rail: budgetshippingcontainers.co.uk.
- Rails, cross members, sheets, castings, floor, tare: specification of a 40 ft box (8 ft 6 in) from shipped.com; "Technical specifications for purpose-built containers", published with a permit of Mercer Island.
- Ways out of bedrooms, R310: Boulder County, Colorado, handout B10; ProVia, sheet on egress sizes. Safety glass, R308.4: Boulder County, handout B30.
- What an open casement leaves free: Weather Shield, opening sizes of the Premium casement; Marvin, manuals of the Essential casement and the Ultimate French casement.
- Energy code: table of R values 2009 to 2021, Building America Solution Center (PNNL); U factors of 2021, sheet of Utah Clean Energy; climate zones by county, PNNL 2021. Arkansas keeps to a code of 2009 since 2015: energycodes.gov.
- Total UA as a way through the code: Building Safety Journal of the ICC, on the codes of 2015 and 2018; a study guide for energy inspectors (open-exam-prep.com) on that of 2021: heat bridges of the frame count, windows and doors stay in the sum, the limit on sun through the glass (SHGC 0.25 in zone 3) holds all the same, and windows may not be worse than U 0.48 in zones 4 and 5 and 0.40 in 6 to 8 on the average. The text of the code itself was not read.

**Only seen summarised in search results:** weight of an empty 40 ft high cube (3,900 kg, carriers' tables); railing load of 200 lb at the top (IRC R301.5); 60 lb per square foot for decks of homes (Weyerhaeuser); 42 in railings in some states; ready-made pocket door frames need a wall of 3 1/2 in studs (Johnson Hardware); closed-cell foam as vapor brake from 1 1/2 in on (Building Science Corporation); 1/2 in drywall over foam (IRC R316.4); foam R 6.3 to 7.3 per inch (makers and one independent test); one more measure from a list besides the skin (R401.2.5 and R408.2 of 2021).

**From general knowledge, to be confirmed by the engineer or the welder:** U values of the code of 2009 (wall 0.082, floor 0.047, roof 0.035, windows 0.50 in zone 3); that many leave the ends of steel members out of the sum; foam in passes of about 2 in; snow of 30 lb per square foot, 15 for roof and floor, 95 lb per foot of wall; empty weights of 5,300 and 8,700 lb, on the heavy side; masks with P100 filters; welding wire and rods; braces for piers over 4 ft; banks no steeper than 1 in 2; no gap wider than 4 in in a railing; a limiter on low windows more than 6 ft over the ground (R312.2); 36 in round a stove without papers; floor U of zone 7 (0.028); coverage of paint, share of waste; R of films, plywood and drywall.

<!-- SECTIONS: written by tools/plans.mts --sections -->
## Sections in use
| Section | lb per ft | I, in4 | S, in3 | I the flat way | Area, in2 | For |
|---|---:|---:|---:|---:|---:|---|
| HSS 3×2×3⁄16 | 5.59 | 1.86 | 1.24 | 0.98 | 1.65 | frames, posts, sills, small headers |
| HSS 3×3×3⁄16 | 6.87 | 2.61 | 1.74 | 2.61 | 2.02 | one post between two holes |
| HSS 4×2×3⁄16 | 6.87 | 3.88 | 1.94 | 1.29 | 2.02 | round stair wells |
| HSS 6×2×3⁄16 | 9.42 | 11.1 | 3.7 | 1.91 | 2.78 | round stair wells |
| HSS 4×3×3⁄16 | 8.15 | 5.24 | 2.62 | 3.35 | 2.4 | headers over wide holes |
| HSS 6×3×3⁄16 | 10.7 | 14.3 | 4.77 | 4.84 | 3.15 | headers over wide holes |
| HSS 8×3×1⁄4 | 17.32 | 37.6 | 9.4 | 7.9 | 5.09 | headers over wide holes |
| HSS 10×3×1⁄4 | 20.72 | 67.4 | 13.5 | 9.79 | 6.09 | headers over wide holes |
| HSS 10×3×3⁄8 | 30.03 | 92.8 | 18.6 | 13 | 8.83 | headers over wide holes |

Loads in lb per square foot: snow 30, roof 15, room 40, floor 15, patio 60, deck 10, wall 95 (wall: lb per foot of its length). Ground 1500. Empty boxes 5300 and 8700 lb.

## What the rule gives
Header for a load in lb per foot (180: roof with snow, 340: roof terrace, 495: a storey above, 655: a storey with a terrace on its roof) and a clear width, with how much of the section is used.

| lb per ft | 1.3 m (4 ft 3) | 2 m (6 ft 7) | 3 m (9 ft 10) | 4 m (13 ft 1) | 5 m (16 ft 5) | 6 m (19 ft 8) |
|---:|---|---|---|---|---|---|
| 180 | 3×2×3⁄16 flat, 40 % | 4×3×3⁄16, 26 % | 4×3×3⁄16, 86 % | 6×3×3⁄16, 74 % | 8×3×1⁄4, 54 % | 8×3×1⁄4, 94 % |
| 340 | 3×2×3⁄16 flat, 75 % | 4×3×3⁄16, 49 % | 6×3×3⁄16, 60 % | 8×3×1⁄4, 53 % | 10×3×1⁄4, 57 % | 10×3×1⁄4, 99 % |
| 495 | 4×3×3⁄16, 21 % | 4×3×3⁄16, 72 % | 6×3×3⁄16, 87 % | 8×3×1⁄4, 77 % | 10×3×1⁄4, 84 % | 10×3×3⁄8, 104 % |
| 655 | 4×3×3⁄16, 27 % | 4×3×3⁄16, 95 % | 8×3×1⁄4, 44 % | 10×3×1⁄4, 57 % | 10×3×3⁄8, 80 % | 10×3×3⁄8, 138 % |
