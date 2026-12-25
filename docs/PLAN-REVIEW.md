# The 18 plans, looked at by someone who has to live in them

Written 2026-12-24 from the numbers in `designs/*.json` as they stood at commit 390a5f9, before anything was changed. What was changed afterwards, and why, is at the end.

**Read this first.** The rules below are the usual points of the International Residential Code (IRC), the model that most US states and counties start from. **Local rules decide**: every place adopts its own edition with its own changes, and some have none for a cabin. This is a reading of drawings, not a permit check, and it replaces no engineer or architect. Containers used as houses need an engineer in any case, for the cut walls, the foundations and the upper floors.

## The rules used, and where they come from

| Point | Rule | Source |
|---|---|---|
| Size of a bedroom or living room | 70 sq ft (6.5 m2), at least 7 ft (2.13 m) each way; kitchens excepted | R304, read at up.codes, "minimum room areas" (up.codes/s/minimum-room-areas) |
| Ceiling | 7 ft (2.13 m); 6 ft 8 in in a bathroom | R305, Minneapolis attic bedroom handout |
| Way of escape from every bedroom | A window or door to the outside with a clear opening of 5.7 sq ft (5.0 at ground level), 24 in high, 20 in wide, sill at most 44 in (1.12 m), opened without tools | R310, Duluth (Minnesota) handout 213 |
| Hall | 36 in (0.914 m) clear | R311.6, up.codes/s/hallways |
| Front door | One side-hinged door, 32 in (0.813 m) clear when open at 90 degrees, 78 in high | R311.2, up.codes/s/egress-door; "side-hinged" from memory |
| Stairs | Steps at most 7 3/4 in high, at least 10 in deep; 36 in wide; 6 ft 8 in headroom | R311.7, Timnath (Colorado) stair guide |
| Spiral stairs | 26 in clear width, steps at most 9 1/2 in high, 7 1/2 in deep at 12 in from the narrow edge (newer editions count differently), 6 ft 6 in headroom | the same guide; "newer editions" from memory |
| Toilet | 15 in (0.38 m) from its middle to anything at each side, 21 in (0.53 m) free in front | R307 points to its figure (up.codes/s/toilet-bath-and-shower-spaces); the two numbers are from memory and a secondary explainer |
| Wood stove | 36 in (0.91 m) to anything that burns, unless the stove's listing or a proper shield allows less; 12 in is the usual floor even with a shield | from memory (NFPA 211); the maker's manual decides |
| Bedroom reached only through a bathroom | Not in the IRC itself as far as I know, but some places forbid it: Minneapolis does in so many words | Minneapolis attic bedroom handout |
| Homes up to 400 sq ft | Appendix AQ, "tiny houses", relaxes some points, but only where it has been adopted | up.codes/s/tiny-houses; details from memory |

How it was measured: rooms between finished walls; a hinged door loses about 5.5 in (0.14 m) between its opening in the design and the clear way past the open leaf; toilets to the nearest fixed thing, towel radiators included.

## What nearly all homes share

1. **Ceilings are fine everywhere**: 2.506 m, 8 ft 2 1/2 in. A clear inside width of 2.238 m (7 ft 4 in) passes the 7 ft rule with four inches to spare, so nobody may thicken the walls much: six inches of insulation inside instead of four would end every bedroom in these plans. More insulation has to go outside.
2. **70 sq ft needs 2.91 m of length** in one container. Seven bedrooms are shorter: Nook, Gallery, the second rooms of the Double, two of the Ridge House, the third rooms of the Family House and the Courtyard House.
3. **Halls inside one container are 31 to 35 in**, not 36: hall, wall and a bathroom that still works do not quite fit into 7 ft 4 in. Thirteen homes have a hall, and ten of those are short.
4. **No front door is safely 32 in clear.** Openings of 0.95 m give 31.9 in, those of 0.90 m 30 in, the Nook 28 in. Cut every front door 1.00 m wide and hang a 36 in leaf. It costs nothing at this stage. The Perch and the Gallery have only sliding doors, and the rule asks for one that swings.
5. **Escape windows are drawn as fixed glass.** Unless a window's `style` says `casement`, it is modelled as a pane that does not open. Nearly every bedroom has a hole that is big enough; the window in it must be ordered as a casement. It is the cheapest important line in this review.
6. **Every stove stands nearer than 36 in to furniture** (2 to 33 in), and most are 5 to 15 in from a wall behind stone, tile or steel. Tile on a stud wall is not a shield by itself: it needs non-combustible board and an air gap, or a stove listed for the distance. The sofa and the chair can simply be moved; the wall needs a decision before it is built.
7. **Toilets are often an inch or two short at the side** (12 to 14 in where 15 are asked), mostly because of a standard vanity or shower next to them. It is a matter of the order of three things on one wall.
8. **Straight stairs pass** (steps 7.6 by 10 in, 36 in clear, 6 ft 8 in headroom). **The spiral stair is at the limit**: steps 8.8 in high pass, but it is 25 to 26 in wide between post and rail and about 7.3 in deep where older editions ask for 7.5. Buy one that is listed, 5 ft across or, better, 5 ft 6 in.
9. **In every main bedroom one container wide the bed stands against a wall**, so one of the two climbs over the other. A queen bed (5 ft 3 in) and two ways of 2 ft need 9 ft 3 in of length, and the wardrobe then has to go somewhere else. The Family Tee, the Family House, the Ridge House and the two big homes have a bed with two sides.
10. **Storage is thin in all the small homes**: one 1 m wardrobe for two people. Vacuum cleaner, suitcases, tools and the ironing board have no place in any home under three containers.

## Rules against homes

Numbers in **bold** miss the rule. "Fixed" = big enough, but drawn as glass that does not open. Toilet: smaller side / front, in inches. Door: clear width. Wall by the stove: nearest wall, then nearest furniture, in inches.

| Home | Smallest bedroom, sq ft | Escape from bedrooms | Narrowest hall, in | Toilet side / front | Front door, in | Stairs | Stove: wall / furniture |
|---|---|---|---|---|---|---|---|
| Nook `c1-20-nook` | **39** (5 ft 3 in deep) | fixed, 27 x 38 in, sill 37 | none | **10** / 64 | **28** | none | 6 / 14 |
| Perch `c1-20-perch` | one room, 108 | **no window that opens wide enough at the bed**; the slider in the same room | none | **7** (towel radiator, 13 to the wall) / 38 | **slider only** | none | 11 / 28 |
| Gallery `c1-40-gallery` | **65** | ok, casement | none | **12** / 43 | **slider only**, 26 | none | 5 / 16 |
| Longhouse `c1-40-longhouse` | 72 | fixed, 27 x 52, sill 30 | **31** | **13** / 27 | 31.9 | none | 9 / 18 |
| Ell `c2-20-ell` | 78 | ok, slider | **33** | **14** / 25 | **30** | none | 14 / 14 |
| Lookout `c2-40-20-loft` | 143 with the stair well, about 108 without | upstairs: fixed windows; slider only to the roof deck | none | 16 / 73 | **30** | straight, ok | 8 / 17 |
| Dogtrot `c2-40-dogtrot` | 106 | ok, doors to the breezeway | **34** | 18 / **19** (towel radiator) | **30** | none | 10 / 17 |
| Double `c2-40-wide` | **61** | ok, casements | **31** | **14** / 27 | 31.9 | none | in stone / 10 |
| Courtyard `c3-20-court` | 80 (studio 79) | ok, sliders | 34 (laundry hall) | 18 / 62 | **30** | none | 8 / 7 |
| Zigzag `c3-40-20-zigzag` | 82 | ok, sliders | **34** | 16 / 22 | **30** | none | 6 / 15 |
| Bridge `c3-40-bridge` | 116 | guest ok; upstairs fixed, 33 x 42, slider to the roof deck | **33** guest, **35** upstairs | 16 / **17** (towel radiator) | 31.9 | **spiral only** | 8 / 17 |
| Family Tee `c3-40-tee` | 85 | main ok; both children's rooms fixed | **34** | **13** / 25 | 31.9 | none | in stone / 7 |
| Hamlet `c4-20-hamlet` | 103 | guest ok; bedroom house fixed, 36 x 36, sill 43 | 41 | **13** / 33 | **30** | none | 14 / 28 |
| Family House `c4-40-family` | **66** | main: slider to a balcony; children's rooms fixed, west sill **47** | 40 | **9** (towel radiator, 12 to the vanity) / 24 | 31.9 | straight, ok | in stone / 2 |
| Ridge House `c4-mixed-ridge` | **56**, **66** | main ok; second and guest fixed | 36, just | **13** / 23 | 31.9 | spiral, to the lookout only | 8 / 16 |
| Retreat `c5-20-retreat` | 101 | ok, doors | none | 15 / 32 | **31** | none | 11 / 23 |
| Cantilever `c5-40-cantilever` | 81 | all fixed; main 31 x 66, sill 18 | **32** | **14** / 26 | 31.9 | **spiral only** | hangs free / 26 |
| Courtyard House `c5-court` | **68** | main ok; second and third fixed | **32** | 16 / 62 | 31.9 | none | set in the wall / 33 |

A slider to a roof deck or a balcony is a door to the outside, but not a way to the ground: upstairs bedrooms also want a window from which a ladder can be reached.

## Home by home

### The Nook, `c1-20-nook`, 142 sq ft inside
**Works:** the window seat over the whole width is the best place in any of the small homes. Entrance in the middle, so nothing is a corridor. Hooks and boots at the door.
**After a month:** the bed fills the back from wall to wall and is climbed over from its foot; whoever sleeps by the north window climbs over the other. Making it is a sport. The television hangs at the foot of the bed, so one cannot watch while the other sleeps. A washing machine under the counter and nowhere to hang the washing. Clothes for two have only the space under the bed. A guest does not sleep here.
**Known drawback, argued:** in 20 ft with a window seat, kitchen and bath, the bed can have either its width or a way beside it; a bed as wide as the house is what makes this one a cabin, and it should be sold as a cabin for weekends, not as a home for two.

### The Perch, `c1-20-perch`, 142 sq ft
**Works:** the deck is the living room, and the whole south side opens to it. Bath and washing machine behind one door.
**After a month:** no table indoors: every breakfast in the rain is eaten on the sofa. The bed stands in an alcove 5 ft 4 in wide and is left over its foot. Wet boots stay outside or stand in the kitchen, and the coat hooks hang in the bathroom above the washing machine. No door that swings; you come home through a 7 ft sheet of glass, straight onto the rug. The kitchen unit is 32 in from the stove, and so is whoever cooks.

### The Gallery, `c1-40-gallery`, 290 sq ft
**Works:** the covered porch, truly dry, with coats, boots and firewood. Three windows to the south. A quiet bedroom, two doors away from the kitchen.
**After a month:** the bathroom is the corridor. When one showers, the other cannot leave the bedroom or get to bed; a visitor who needs the toilet walks up to the bedroom door. Coats hang outdoors and are cold and damp in winter. The table is 28 in wide with a chair 16 in from the stove. One 1 m wardrobe. Television in the bedroom only.

### The Longhouse, `c1-40-longhouse`, 284 sq ft
**Works:** the most complete of the one-box homes: a hall to the bedroom, a real kitchen in a sensible order, table, sofa, two ways outside. The bath has a window. The nearest to a home for every day in one container.
**After a month:** you come in between the laundry cupboard and the table, and wet boots stand on the kitchen floor. The hall is 31 in wide: a laundry basket scrapes both walls. Fridge and oven side by side with no counter between. The washing machine runs six feet from the sofa. Television in the bedroom only. A guest gets the sofa.

### The Ell, `c2-20-ell`, 307 sq ft
**Works:** the glass hall separates day from night, and the deck in the corner is out of the wind. Bath next to the bedroom. The bedroom opens to the deck.
**After a month:** the hall is lovely and has one row of hooks, no bench and no closet. The table folds from the wall and seats two. From bed to coffee you pass the front door. The bed fills the corner, five inches short of the television on the wall at its foot. A guest gets a 160 cm sofa.

### The Lookout, `c2-40-20-loft`, 430 sq ft
**Works:** a bedroom that is a place of its own, with morning sun and the roof deck; stairs that pass the code; a large bathroom; entrance with bench, hooks, console and laundry. The noise of the kitchen stays downstairs.
**After a month:** the way to the toilet at night: down 15 steps, turn round at the bottom, and back past the front door to the far end, about 27 ft in all. Laundry goes up and down the same way. Fridge and oven side by side.
**Known drawback, argued:** turning the stair round makes the way no shorter (it then begins at the far end of the bedroom), and a WC upstairs would have to stand either in the only passage to the roof deck or where the bed is, so the choice is between a toilet and the lookout; who minds should take the Ell or the Longhouse.

### The Dogtrot, `c2-40-dogtrot`, 563 sq ft
**Works:** the best two-person home here with a guest: noise, smoke and visitors on one side, sleep on the other. Each side has a toilet, so nobody crosses at night. Pantry, long counter, table with bench. Laundry with a back door.
**After a month:** in January you cross 12 ft of cold in pyjamas to make coffee, and carry the washing the other way. Guests and hosts share the one shower, between their bedrooms. The laundry is a 1.1 m wide passage. No coat hooks in the bedroom wing.
**Known drawback, argued:** the way outdoors is the idea of a dogtrot, it is 3.6 m long and under the big roof from door to door, and because each wing has its own toilet it is a way for the morning and not for the night; it makes sense wherever winters are short.

### The Double, `c2-40-wide`, 586 sq ft
**Works:** the only small home with a room nearly 16 ft wide; island, table and fire in one space. Mudroom unit at the front door. Proper laundry with a counter. Main bedroom at the far end.
**After a month:** the second bedroom is 61 sq ft: with a double bed there is a strip to stand in and one wardrobe. The hall is 31 in wide with four doors. Television and fireplace share the east wall, side by side, and the sofa looks at the joint between them. All bedrooms share one bathroom, and guests wait.

### The Courtyard, `c3-20-court`, 416 sq ft
**Works:** every room looks at the fire garden; the studio is a real guest room with a door. Bath and laundry beside it.
**After a month:** from bed to bath you walk through the kitchen, the living room, and the laundry hall: three rooms and 30 ft, past guests at the table. The bedroom door opens beside the fridge, so the kitchen's noise and smell are the bedroom's. The kitchen's worktop is an L with one short free piece. A floor lamp stands 7 in from the stove.

### The Zigzag, `c3-40-20-zigzag`, 563 sq ft
**Works:** the clearest plan of the middle sizes. Entrance with laundry, bench and hooks; bedroom and its bath at one end, office with daybed and a second shower at the other. Light on two sides of each room.
**After a month:** little. The way from the office to the shower goes through the entrance and the kitchen. The laundry stands in the entrance hall. Pantry and extra counter are across the walkway from the kitchen. The bedroom wing has no place for bed linen.

### The Bridge, `c3-40-bridge`, 854 sq ft
**Works:** a covered terrace under the bridge, a view, a dressing room, the guests in a house of their own with bath and desk. Pantry and eight feet of counter.
**After a month:** you go from the kitchen to the washing machine across the terrace (roofed), and everything for the bedroom goes up a spiral stair: no mattress, no wardrobe and no sprained ankle ever gets up it. No toilet downstairs in the main house: you climb the spiral or borrow the guests'. Guests come in from the open deck in the rain, while the laundry has the door under the roof.
**Known drawback:** guest rooms reached from outdoors make sense, since they are guests; but their door should be the roofed one.

### The Family Tee, `c3-40-tee`, 868 sq ft
**Works:** everything on one level: parents at one end, children at the other, a great room between them. Two bathrooms, a mudroom with its own door, a pantry.
**After a month:** the mudroom has a side door, but the front door opens straight into the living room, and that is where boots will be. The children's bathroom is 1.29 m wide with 13 in beside the toilet. Dressing room of 21 sq ft is the way to the main bath. Television and fireplace again next to each other on one wall, which is a sensible answer here, since the sofa faces both.

### The Hamlet, `c4-20-hamlet`, 593 sq ft
**Works:** a room for coats and boots, at last; a glass porch as a draught lobby; the guest house with shower, desk and its own door, far enough away for a month's visit.
**After a month:** the washing machine is in the kitchen, there is no dryer, and the bathroom is at the other end of three houses from the sofa: 40 ft. The boardwalk to the guests is open to the sky. Dining for four in a passage. Much outside wall for little inside: the dearest home to heat for its size.
**Known drawback:** the guest house stands alone by design and has its own shower, so nobody has to cross in the rain at night.

### The Family House, `c4-40-family`, 1,151 sq ft
**Works:** the most ordinary plan and therefore the best for daily life: entry, laundry with toilet, one big room, straight stairs, three bedrooms, two baths, a dressing room.
**After a month:** the third bedroom is 66 sq ft, four short. To the main bedroom you go through its dressing room, fine. Laundry is downstairs and the clothes upstairs. The toilet downstairs is squeezed between a vanity and a radiator. The furniture around the fireplace is within its heat.

### The Ridge House, `c4-mixed-ridge`, 866 sq ft
**Works:** long view, covered entrance with a mudroom unit in the middle of the house, guests at one end with their own shower, hosts at the other, the lookout as a study.
**After a month:** the second and the guest bedroom are 66 and 56 sq ft: a double bed and an 18 in strip. Washer and dryer stand in the bathroom in front of the shower. Stairs, front door and kitchen meet in one place. The television stands beside the stove, 16 in away.

### The Retreat, `c5-20-retreat`, 702 sq ft
**Works:** a holiday in five houses: sauna, shower and a cooling deck; two bedrooms with their own bathrooms; every room with its own weather.
**After a month:** from the main bedroom to the kitchen is a few steps of open deck, in the rain, every morning. The laundry is behind the sauna: out of the bedroom's only door, round the house and up the bathing deck, some 40 ft. The guests cross the terrace under an open pergola. The front door opens into the kitchen.
**Known drawback, argued:** going outdoors between rooms is the idea, and both bedrooms have bathrooms, so it holds for a retreat; but the daily way from bed to kitchen should be dry, and it is not: each roof ends a foot past its wall and leaves 1.26 m of open sky.

### The Cantilever House, `c5-40-cantilever`, 1,456 sq ft
**Works:** a stair hall and a mudroom apart from the living room, laundry with toilet, sauna with shower, a large kitchen with island; three bedrooms and two baths upstairs.
**After a month:** the only stair to three bedrooms is a spiral 5 ft across. In a house at this price that is the wrong place to save: every bed goes in over the roof terrace. The passage to the main bedroom is 32 in wide. The laundry is a floor below the clothes.

### The Courtyard House, `c5-court`, 1,154 sq ft
**Works:** all on one level around a garden, a real back entrance with mudroom, laundry and sink, pantry, dressing room, main bedroom away from all others. Children or guests in the east wing with their own bath.
**After a month:** the glass corridor to the third bedroom is 32 in wide. The third bedroom is 68 sq ft. The garden office is reached from outside only, which is a virtue for an office and none in February. The front door leads through the laundry: honest, but not how visitors expect it.

## What I would change, most valuable first

1. **Gallery:** a way to the bedroom that is not the bathroom, and a door that swings.
2. **Courtyard:** a way to the bedroom that is not the kitchen.
3. **Perch:** a table indoors, a way beside the bed, a door that swings.
4. **Bridge:** the guests' door under the roof, where the laundry's is now.
5. **Retreat:** a roof over the way from bed to kitchen.
6. **Double:** a second bedroom of 70 sq ft and a hall one can walk through with a basket.

For all others the first purchase should be the same two things: front doors with a 36 in leaf, and bedroom windows that open.

## What was changed

Six homes, one commit each, so that each can be taken or left. Names, containers and decks stay. The light and the pictures of these six have to be made again. Pictures: `docs/plan-review/<id>-before.png` and `-after.png` (blue in the Retreat's: roofs).

| Home | Change | Before | After | What it costs |
|---|---|---|---|---|
| Gallery | A hall along the closed north side to the bedroom; bathroom beside it; table and stove on the north wall, kitchen and sofa under the south windows; hinged glass door; hooks indoors | bedroom through the bathroom; 65 sq ft; toilet 12 in; stove 16 in from a chair; slider only | own hall, 36 in; 70 sq ft; toilet 15 in; stove 31 in from the table; hinged door | The kitchen is 1.2 m plus a washing machine under the worktop, not 1.8 m; no television in the bedroom |
| Courtyard | Bedroom and studio change places | bed to bath through three rooms, 30 ft | bed to bath 8 ft, through the hall | The guest or worker in the studio now passes the kitchen, or uses the glass door to the garden |
| Perch | A table for two under a big window that swings up like a hatch; hinged glass door with a canopy; stove in a corner of tile | no table indoors; slider only; toilet 13 in from the wall | table and bench for two; 34 in door; toilet 15 in | The south side no longer slides open over 2.5 m |
| Bridge | The room under the bridge becomes the guests' entrance, with bench and hooks beside the laundry, and gets a door to their hall | guests come in from the open deck; halls 33 and 35 in | dry way in; halls 36 in; an escape window upstairs | The laundry is no longer a closed room; the low cupboard stays |
| Retreat | Thin roofs over the gap between kitchen and bedroom and between guests and living room; a glass door from the bedroom to the bathing deck | 1.26 m of open sky on the way to breakfast; 40 ft from bed to laundry and shower | roofed from door to door; 25 ft | A little less sky between the houses |
| Double | Inside walls moved by 4 to 14 in | second bedroom 61 sq ft; hall 31 in; toilet 14 in | 70 sq ft; 36 in; 15 in; a 2 m wardrobe in the main bedroom | The laundry is 1.32 m wide, not 1.46; the living room loses 6 in |

In five of the six the front door is now wide enough for a 36 in leaf (about 34 in clear). In the Bridge it stays at 31.9 in, because a wider leaf would hit the spiral stair.

**Not solved, on purpose:** the bed of the Perch still fills its alcove; one gets in from the lower half of its open side. A way of 2 ft beside it would cost the sofa. The Nook, the Lookout, the Dogtrot and the Hamlet are argued for above.

**Next, if there is another round:** the third bedrooms of the Family House and the Courtyard House and the two small ones of the Ridge House need 4 to 23 in more length each; the Longhouse needs 5 in more hall; and every unstyled bedroom window should become `casement`.
