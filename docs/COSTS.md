# What the homes might cost, and how we worked it out

`src/ui/cost.ts` measures each home's design file and multiplies the quantities by the unit prices below. Prices are US dollars, installed by a contractor, **United States average, 2025 to 2026**, looked up on 2026-12-25. Nothing here is a quote. `node --experimental-strip-types tools/costs.mts` prints all homes and checks them; `--prices` writes the table of unit prices at the end of this file, `--home <id>` one home line by line.

## How far to trust it
- **What is solid:** prices of containers (sellers' lists), national statistics of what new homes cost per square foot, the share a general contractor takes, solar per watt.
- **What is middling:** most trade prices come from consumer cost guides. They mostly describe *replacement* jobs, they copy from each other, and their ranges are 2 to 4 times wide. We took a middle that several of them share.
- **What is our own assumption:** marked *own* in the tables. Above all: the price of cutting and framing an opening on site, the price of a pier, small custom things (a cantilever's supports, a glazed room between boxes), and how much of the work a couple can do.
- The range shown for a home is about ±15 to 20 % round our middle. That is the spread of bids for a *known* plan, not the uncertainty of our prices. Before land is bought or a builder is chosen, think of ±30 %.
- Pages that we could open are marked **read**; for the others (marked *summary*) the site refused automated reading and the figure comes from the text a search engine showed. Check those by hand before you lean on them.

## Sources for the big items
| Item | Source and date | What it says | |
|---|---|---|---|
| Containers, one trip, delivered | [Container One](https://containerone.net/blogs/news/how-much-does-a-shipping-container-cost-complete-2026-price-breakdown), 24 March 2026 | 20 ft standard new $3,500 to $5,500; 40 ft high cube new $5,000 to $8,000; delivery is 15 to 40 % of it, and $500 to $1,500 more in the mountain West and rural Midwest | read |
| | [Container One, product page](https://containerone.net/products/40-ft-shipping-container-high-cube-1-trip-40hc1trip), 2026 | 40 ft high cube one trip $4,971 delivered (sale) | *summary* |
| | [Container News](https://container-news.com/20ft-vs-40ft-shipping-container-prices-what-you-pay-in-2026-and-why/), Dec 2026 | 20 ft standard one trip $3,000, 40 ft high cube one trip $4,600, without delivery | *summary* |
| | [Conexwest](https://www.conexwest.com/shipping-containers-sale/20ft-high-cube-shipping-containers/amp), 2026 | 20 ft high cube from $3,605, 40 ft high cube one trip from $5,575, before delivery | *summary* |
| Crane, stacking, foundation | [Conexwest, home against traditional home](https://www.conexwest.com/blog/shipping-container-home-cost-vs-traditional-home-full-2026-price-breakdown), 2026 | crane $500 to $2,500 a day; stacking $1,000 to $3,000 for each upper container; site and foundation $5,000 to $15,000; structural changes $5,000 to $20,000; permits $2,000 to $10,000; engineer $1,500 to $5,000 | read |
| | a guide of 2026 found by search, page not identified | crane with operator $600 / $1,600 / $4,000 a day (low, middle, high) | *summary* |
| Piers | [This Old House](https://www.thisoldhouse.com/foundations/foundation-repair-cost), 2026; [HomeGuide, helical piers](https://homeguide.com/costs/helical-piers-cost) | $1,000 to $3,000 a pier in *repair* work; screw piles for new decks $300 to $500 | *summary* |
| Cutting and framing openings | [Conexwest, changing a container](https://www.conexwest.com/blog/much-cost-modify-shipping-container-2025-real-numbers-breakdown), 2025 | cutting $50 to $100 a linear foot, reinforcement extra; doors, windows and insulation by the job | read |
| | a cost guide found by search, page not identified | welded frames round openings $50 to $100 a foot; all steelwork of a home $5,000 to $15,000 | *summary* |
| Steel beams | [Angi](https://www.angi.com/articles/how-much-does-steel-i-beam-cost.htm), March 2026; [HomeGuide](https://homeguide.com/costs/steel-beam-cost) | $100 to $400 a linear foot installed, average job $3,200 | *summary* |
| Closed-cell spray foam | [This Old House](https://www.thisoldhouse.com/roofing/spray-foam-insulation-cost), April 2026; [LatestCost](https://latestcost.com/spray-foam-insulation-cost-per-square-foot-project/), 2026; [Inspect & Test](https://inspectandtest.net/guides/spray-foam-insulation-cost/), 2026 | at 2 inches $2.50 to $5.80 / ft²; $2.50 to $4.00; $1.00 to $2.00 per board foot | *summary* |
| Mineral wool, stiff boards | [HomeGuide, blown-in insulation](https://homeguide.com/costs/blown-in-insulation-cost); [Angi, insulation](https://www.angi.com/articles/how-much-does-insulation-cost.htm), 2026; [LatestCost, Rockwool](https://latestcost.com/how-much-does-rockwool-insulation-cost/), 2026 | rockwool $1.90 to $4.20 / ft² installed, R 3.2 to 4.1 an inch; mineral wool $1.40 to $4; stiff boards outside $3 to $7 / ft² installed | *summary* |
| Drywall, paint | [Estimators.us](https://estimators.us/?p=26772), Nov 2026; [Improovy](https://www.improovy.com/interior-painting-cost/), 2026 | drywall $1.60 to $3.75 / ft²; painting $1.90 to $3.60 / ft² for walls, $6.75 per ft² of floor with trim and ceilings | read |
| Floors | [This Old House](https://www.thisoldhouse.com/flooring/flooring-cost) | hardwood $6 to $18 / ft² | *summary* |
| Windows | [LatestCost, aluminum casements](https://latestcost.com/aluminum-casement-windows-prices-installed-costs-estimates/), 2026 | $35 to $100+ per ft² installed, $800 to $1,800 a window, $1,200 on average; large ones $1,000 to $3,000+ | read |
| | [Fixr](https://www.fixr.com/costs/casement-window-installation), 2026 | $815 on average for a replacement | *summary* |
| Sliding and folding doors | [Angi](https://angi.com/articles/sliding-door-cost.htm), 2026; [Fixr](https://origin-2.fixr.com/costs/sliding-patio-door-installation); [HomeGuide, bifold](https://homeguide.com/costs/bifold-doors-cost); [Swivl](https://swivl.tech/cost-guide-customer/multi-slide-folding-glass-doors) | two panels $2,000 to $4,000, average $2,555 to $2,756; folding and multi-slide $800 to $2,000 a foot of width | *summary* |
| Outside and inside doors | [LawnStarter](https://www.lawnstarter.com/blog/?p=78648), 2026; [Angi](https://angi.com/articles/how-much-does-installing-exterior-door-cost.htm), 2025; [Homewyse](https://www.homewyse.com/services/cost_to_install_prehung_door.html), May 2026 | front door $600 to $4,145, average $1,265 to $1,453; inside door, prehung, $529 to $804 | *summary* |
| Standing-seam roof | [This Old House](https://www.thisoldhouse.com/roofing/standing-seam-metal-roof-cost), 31 March 2026 | steel $4.59 to $8.55 / ft²; all metals $8 to $39 | read |
| | [Angi](https://angi.com/articles/how-much-does-it-cost-install-standing-seam-metal-roof.htm), May 2026; [Resident](https://resident.com/home-and-living/2026/04/28/standing-seam-metal-roof-cost-in-2026-what-it-really-costs-and-what-to-expect), April 2026 | steel $10 to $16 / ft²; $10 to $18 | *summary* |
| Green roof | [HomeAdvisor](https://www.homeadvisor.com/cost/roofing/green-roof), 2025; [HomeGuide](https://homeguide.com/costs/green-roof-cost) | sedum $10 to $25 / ft² | *summary* |
| Timber cladding | [Fixr](https://fixr.com/costs/cedar-siding-installation), 2026; [This Old House](https://www.thisoldhouse.com/siding/cedar-siding-cost) | cedar $5 to $16 / ft² | *summary* |
| Kitchen cupboards | [Inch Calculator](https://www.inchcalculator.com/new-cabinets-cost-guide/), 2026; [Cabinet IQ](https://cabinetiq.com/learn/kitchen-cabinet-cost-per-linear-foot/), 2026 | stock $100 to $350, semi-custom $150 to $650 a linear foot installed | *summary* |
| Bathrooms and pipes | [Angi, rough-in](https://angi.com/articles/what-does-it-cost-run-new-plumbing-toilet-shower-and-sink-room-adjacent-other-bathroom.htm), 2025; [LatestCost](https://latestcost.com/construction-plumbing-rough-cost/), 2026; [This Old House, adding a bathroom](https://www.thisoldhouse.com/bathrooms/cost-to-add-a-bathroom), 2026 | pipes for a bathroom $1,500 to $6,500; a new house $4 to $9 / ft² or $8,000 to $20,000; a whole added bathroom $21,000 to $49,000 with its walls (used only as a ceiling) | *summary* |
| Electricity | [HomeGuide](https://www.homeguide.com/costs/electrical-wiring-cost); [Fixr](https://waycoservices.fixr.com/costs/electrical-wiring); [Voltflow](https://www.voltflow.net/blog/new-construction-electrical-cost-per-square-foot-2026), 2026 | new house $4 to $9 / ft²; $4 to $7; $10.34 with service, panel and permits | *summary* |
| Heat pumps | [EnergySage](https://www.energysage.com/heat-pumps/how-much-does-a-mini-split-cost/), 2025 | $19,556 for the average system of 3.7 tons, up to $8,000 a zone | read |
| | [Filterbuy](https://filterbuy.com/heating-cooling/mini-splits/cost/mini-split-installation-cost/), 2026 | one zone $1,200 to $5,500, two $4,000 to $9,000, three $6,500 to $11,000, four $9,000 to $13,500 | read |
| Fresh-air ventilation | [LatestCost](https://latestcost.com/erv-ventilation-system-cost-u-s-home/), 2026 | $2,000 / $3,800 / $6,500 for a house | read |
| Wood stove and chimney | [LatestCost](https://latestcost.com/how-much-does-it-cost-install-woodstove/), 3 Oct 2026 | with a new insulated chimney $2,000 / $4,000 / $7,000, above $8,000 with a fine stove or a long chimney | read |
| | [HomeGuide](https://homeguide.com/costs/wood-stove-installation-cost) | $2,300 to $7,000 | *summary* |
| Fireplaces | [LatestCost](https://latestcost.com/cost-stone-fireplace-chimney/), 16 Oct 2026; [DG Floors](https://dgfloors.com/linear-gas-fireplace/), 3 Aug 2026 | stone with chimney $15,000 to $45,000, average $28,000; linear gas $4,500 to $10,000 | read |
| | [Angi](https://www.angi.com/articles/stone-fireplace-cost.htm), 2026 | stone fireplace $4,000 to $15,000, average $8,000 | *summary* |
| Stairs | [Fixr](https://origin-2.fixr.com/costs/interior-staircase-installation); [Angi, spiral](https://www.angi.com/articles/spiral-staircase-cost.htm), 2026 | straight $1,900 to $5,000; spiral $3,000 to $15,000, average $10,400 | *summary* |
| Decks and rails | [SimplyWise](https://www.simplywise.com/blog/cost-to-build-deck/), Oct 2026 | treated pine $25 to $35 / ft², cedar $30 to $50, composite $40 to $60; rails a foot: pine $35 to $60, aluminum $60 to $90, cable $80 to $150; steps $120 to $200 each | read |
| Patio on the roof | [LatestCost](https://latestcost.com/rooftop-deck-cost-per-square-foot/), 11 Oct 2026 | over a sound roof $25 / $50 / $100+ per ft² (low, average, high), of it framing $8 to $25; rails and stairs $40 to $150 a foot; engineer $500 to $4,000 | read |
| | [HomeGuide](https://homeguide.com/costs/rooftop-deck-cost), 2026 | $35 to $120 / ft² with rails | *summary* |
| On a slope | [Block Renovation](https://www.blockrenovation.com/guides/building-your-house-on-a-slope-yes-its-possible), 7 May 2026 | "10 to 20 % more than the same house on flat ground"; retaining walls $30 to $50 a square face foot | read |
| Solar and battery | [EnergySage, first half of 2026](https://www.energysage.com/news/home-energy-market-h1-2026-highlights/) | median $2.57 a watt; the federal credit (25D) ended on 31 December 2025; home batteries $10,000 to $20,000 installed | *summary* |
| Rain tank, hot tub, sauna | [LatestCost, tank](https://latestcost.com/rainwater-harvesting-tank-cost-u-s-homes/), 3 Oct 2026; [LatestCost, hot tub](https://latestcost.com/hot-tub-spa-price-installation-costs/), 6 Oct 2026; [Bob Vila, sauna](https://www.bobvila.com/articles/home-sauna-cost), Dec 2022 | 500 gallons above ground $1,500 to $2,500; hot tub $10,000 to $13,000 for four to six people with $500 to $3,000 for its power; built-in sauna $4,000 to $10,000 | read |
| Contractor | [NAHB, Cost of Constructing a Home 2024](https://eyeonhousing.org/2025/01/cost-of-constructing-a-home-in-2024/), 23 Jan 2025 | of the sales price: overhead 5.7 %, profit 11.0 % | read |
| | [Building Advisor](https://buildingadvisor.com/cost-plus-contract-for-new-home/), Jan 2015 | 14 to 18 % on a new home at cost plus | read |
| Reserve | [Buildertrend](https://buildertrend.com/blog/construction-contingency/), [Schumacher Homes](https://www.schumacherhomes.com/blog/hidden-costs-of-building-a-custom-home-and-how-to-avoid-them), [Cost to Build House](https://www.costtobuildhouse.com/hidden-costs-of-building-a-house), 2026 | 5 to 10 %; at least 10 %; 10 to 20 % | *summary* |
| Parking | [HomeAdvisor, carports](https://www.homeadvisor.com/cost/garages/build-a-carport), 2025; [Angi, garages](https://angi.com/articles/detached-garage-cost.htm), 2026; [HomeGuide, garages](https://www.homeguide.com/costs/detached-garage-cost) | carport $3,154 to $9,620, average $6,291; two-car garage $19,200 to $33,600, or $50 to $100 / ft² | *summary* |
| | [Bob Vila, gravel](https://www.bobvila.com/articles/gravel-driveway-cost/), July 2022 | $1.25 to $1.80 / ft² (other guides up to $4.00) | read |
| Christmas lights | [Angi](https://www.angi.com/articles/diy-christmas-decor-your-home.htm), 2025; [HomeAdvisor](https://www.homeadvisor.com/cost/seasonal/install-holiday-lighting), 2025 | hanging $2 to $5 a linear foot, lights $0.50 to $2 a foot, average house $443; $1,000 to $1,800 for a large house | *summary* |
| Lights in the yard | [Kohl's](https://www.kohls.com/product/prd-7292371/puleo-international-lighted-outdoor-wire-frame-deer-3-pc-set.jsp), [Walmart](https://www.walmart.com/ip/970512095), December 2026 | a set of three wire deer with LEDs $117 to $170; three trees of light ($240) and path lights ($60) are our own guess | *summary* |

## Cross-check: what finished homes cost for each square foot
| Source | $ per ft² | |
|---|---|---|
| [Prefab Review on one maker of container homes](https://prefabreview.com/blog/honomobo-prices-and-cost), 21 Nov 2023: finished, set up, with site work, without land | 419 ft² $618; 534 ft² $649; 710 ft² $545; 810 ft² $459; 1,201 ft² $383; 1,530 ft² $396 | read |
| [HomeGuide](https://www.homeguide.com/costs/shipping-container-home-cost) and [Angi](https://www.angi.com/articles/shipping-container-homes-cost.htm), 2026 | $150 to $350; custom designs $250 to $400 and more | *summary* |
| [LatestCost, one-box cabin of 160 ft²](https://latestcost.com/cargo-container-homes-cost-2026-price-ranges/), 2026 | $310 to $625 | *summary* |
| [Dwell, homes for sale](https://www.dwell.com/article/affordable-shipping-container-homes-f5ae60bc) (no date) | 320 ft² from $85,800, from the factory, without foundation, delivery and decks: $268 | *summary* |
| [NAHB from the Census survey](https://www.nahb.org/blog/2025/10/square-foot-prices), 8 Oct 2025: *ordinary* custom homes started in 2024, median, without land | US $166; West South Central (with Arkansas) $138; Mountain (with Colorado) $169 | read |

A container home of 320 to 1,600 ft² costs more per square foot than the ordinary custom home, which is two to eight times as large: kitchen, bathroom, heat pump and front door cost the same in a small home, a container is all outside wall, and these designs have a lot of glass, steel and decks.

### What the check does and does not prove
Our estimates are held against the first row, the only published list we could open that gives finished prices by size. For that we leave out decks, solar and our reserve, which the list does not mention. The limits (0.55 to 1.15 times the list between 419 and 1,530 ft²; 0.5 to 1.35 times its nearest end for smaller and larger homes, where the list says nothing) are ours and were set after seeing the results. They catch faults in measuring. They do not prove the prices.

- **Homes of one 20 ft container come out at $915 to $1,575 / ft², above the $310 to $625 of the one guide that speaks of that size.** Ours have a full kitchen, bathroom, heat pump, contractor and reserve on 159 ft²; the guide's page was not opened, so we do not know what it includes. Trust these three least.
- Most larger homes cost more per square foot than the $150 to $350 that cost guides give for container homes. Those guides mostly describe plain homes with few openings.
- Cutting and framing the openings is the price that moves the total most. The guides say $50 to $100 a foot for each of the two; we use $50 a foot of cut and $9 a pound of steel, which is $50 a foot of the usual frame: their low end, because a home has many openings cut in one visit. With the middle of both, $75 and $75, the homes would cost 2 to 9 % more.
- A larger home may cost less than a smaller one that has more solar, roof or steel. By size, bedrooms, bathrooms, floors and decks alone this happens once: the Zigzag is under the Homestead (a far larger roof). `tools/costs.mts` names such pairs, and fails only if the larger home has at least as much of those things too.

### What the program reads by itself
A change in a design file changes the price the next time `tools/design-index.mjs` runs. Counted, among much else:
- **Solar**: items `solar_panel` (one) and `solar_rack_tilted` (three), and `solar` on a roof (rows x cols). A line of its own, a battery another; what each saves if left out, or what a battery adds, stands under "You could also", with the contractor's share and the reserve in it.
- **Patio on the roof**: decks with `on_roof`, with joists from rail to rail, their rails, and the coating of the container's own roof under them, which stays the skin against the weather. A stair indoors pays for holes in floor and roof; one outdoors or in a glass link does not.
- **Piers, footings, frames, joists**: what the building plans draw, see below.
- **Boxes on end** (the Wizard's Tower): turning them up and a second hook on the crane, one slab with its anchors instead of piers, the posts and hoops by the foot, floors built into every storey, the winding stair by the storey, sprinklers, the hat. This home comes out dearer per square foot than any maker's list: `tools/costs.mts` allows it 0.9 to 1.6 times the list instead of 0.55 to 1.15.
- **Steel frames**: every member of `steel` of 0.09 m and more in a steel set, by length and size.
- **A slab instead of piers**: `foundation: { rect, thick, anchors }` in metres. The schema (`spec.rs`) does not know this field yet. Containers standing on their end are not understood: their footprint, height and foam would be measured as if they lay.
- **A slope**: chosen places in `SLOPES` (cost.ts) add a line of 10 to 20 % of the home, the range of the one source above. It is not worked out from the ground: a home on piers with little digging should come out at the low end or under it.

### The same quantities as in the building plans
Since 25 December 2026 the estimate counts what sheets F1, S1 and S5 of the building plans draw, with the plans' own functions (`feet`, `frames`, `terraces` in `src/plans`). The cut lists for them come from `src/plans/quick.ts`, without wasm and without a page. `tools/plans.mts` compares those lists with the 3D core's and every count in the estimate with the sheets, over all homes.

The areas of the inside (foam, lining, ceilings, inside walls, finishes by kind, inside doors) go out with the estimate as `counts`. The plans' sheet of materials makes its pieces from them, so a change in how an area is counted changes that sheet too. The insulation comes the same way, see "Insulation up to the energy code".

| | Before | Now | Price now |
|---|---|---|---|
| Piers | 6 for a 40 ft box, by a rule of its own; $800 each, more under an upper storey | the 8 of the model and those that F1 adds under wide holes | $400 a pier with its column and plate, and $40 a cubic foot of footing, dug, formed and poured. Together $460 to $1,885, mostly $474: between screw piles ($300 to $500) and single piers in repair work ($1,000 to $3,000), at the low end because 4 to 42 of them are made in one visit |
| Footings of posts | posts that start under 1 ft 8 in | all posts that come down to the ground or stand on a porch, once each | $330 and the same $40 a cubic foot |
| Frames and headers | feet round the clear hole at $50; for joints wider than 4 ft 3 in width and height times a factor, at $135 | pounds of every piece on S1 | $9 a pound: $50 a foot for the 3 × 2 in frame (source: $50 to $100), $96 for a 6 × 3 in beam, $156 to $270 for the larger ones (source: $100 to $400) |
| Cuts | feet round the clear hole | feet of the line to cut, 2 1/8 in outside the hole | $50 a foot, as before |
| Joists of a roof terrace | in the $52 a square foot of the terrace | pounds on S5 | $4.50 a pound, half of the frames: straight tubes laid from rail to rail, nothing to fit into a hole. That is $20 a square foot (source: $8 to $25). Boards and blocks $32 a square foot, together $52 as before |
| Holes of a stair | $3,200 | the same way, one price | $4,900, from the average of S1: 269 lb and 50 ft of cuts in floor and roof |

**Not counted twice:** posts and pads of a deck are in the price of the deck, the frame round a flue in the price of the stove, the post under a corner that stands off the corners in `perch`, floor and frame of a glass link in `glassRoom`.

**Who was right, where the two differed**
- *Piers:* the plans. The estimate had 6 for 8 and none under wide holes.
- *Joints:* the plans. In the five-box Court and in the Retreat the design writes a joint once for each box, and the estimate paid for both twice. That is why these two are cheaper now. In homes with two whole frames in each joint (Simple, Family, Pair, Ridge, Wide) it was too low.
- *Porch posts and slanting props:* the estimate. F1 had no footings for the three props of the Cantilever, the prop of the Raft, and for the porch posts of the Pause, Homestead, Boxcar, Wide, Cottage, Pinwheel, Ridge and Ranch. They are on F1 now. Four posts of the Stilts were there twice.
- *The Lighthouse* paid for holes of two stairs that run in the glass link beside the boxes.

**What a home cost after that**, before the insulation of the section below, thousands of dollars, average US. The last four columns show what moved, before contractor and reserve. "Piers" are piers + footings of posts.

| Home | Before | Now | Change | Piers before | Piers now | Piers, $ | Openings, $ | Joints, $ | Stairs and terrace, $ |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| c1-20-hatch | 170 to 246 | 171 to 246 | +0.2 % | 4 + 0 | 6 + 0 | −0.3 | +0.3 | +0.0 | +0.4 |
| c1-20-nook | 153 to 220 | 150 to 217 | −1.7 % | 4 + 0 | 4 + 0 | −1.1 | −1.4 | +0.0 | +0.1 |
| c1-20-perch | 144 to 207 | 142 to 205 | −1.1 % | 4 + 0 | 4 + 0 | −1.1 | −0.5 | +0.0 | +0.1 |
| c1-40-gallery | 197 to 283 | 195 to 281 | −0.9 % | 6 + 0 | 9 + 0 | −0.3 | +6.0 | −7.5 | +0.1 |
| c1-40-longhouse | 205 to 294 | 204 to 292 | −0.7 % | 6 + 0 | 9 + 0 | −0.3 | −1.1 | +0.0 | +0.1 |
| c1-40-pause | 216 to 312 | 218 to 314 | +0.9 % | 6 + 0 | 12 + 4 | +2.5 | +5.0 | −5.8 | +0.1 |
| c1-40-workshop | 213 to 305 | 213 to 305 | +0.0 % | 6 + 0 | 8 + 0 | −0.9 | +1.0 | +0.0 | +0.0 |
| c2-20-crossing | 238 to 342 | 239 to 344 | +0.5 % | 4 + 4 | 6 + 4 | −0.6 | +0.7 | −0.9 | +1.9 |
| c2-20-ell | 210 to 302 | 208 to 299 | −1.1 % | 8 + 0 | 12 + 0 | −0.8 | −0.1 | −1.4 | +0.1 |
| c2-40-20-homestead | 336 to 481 | 333 to 477 | −0.8 % | 10 + 5 | 12 + 5 | −2.3 | −0.3 | +0.0 | +0.0 |
| c2-40-20-loft | 236 to 338 | 238 to 342 | +1.0 % | 6 + 0 | 11 + 0 | −0.4 | +0.7 | +0.0 | +1.9 |
| c2-40-boxcar | 372 to 532 | 375 to 537 | +0.8 % | 10 + 0 | 20 + 6 | +3.6 | +1.4 | −2.5 | +0.2 |
| c2-40-dogtrot | 330 to 472 | 330 to 471 | −0.2 % | 12 + 0 | 19 + 0 | −0.6 | +0.1 | +0.0 | +0.0 |
| c2-40-lantern | 469 to 671 | 466 to 668 | −0.5 % | 12 + 2 | 18 + 2 | −1.2 | +0.1 | −1.1 | +0.0 |
| c2-40-wide | 302 to 433 | 312 to 448 | +3.5 % | 9 + 0 | 16 + 3 | +1.4 | +1.1 | +7.1 | +0.3 |
| c3-20-cottage | 274 to 394 | 274 to 394 | +0.0 % | 8 + 4 | 12 + 6 | −0.9 | +0.8 | +0.1 | +0.0 |
| c3-20-court | 279 to 401 | 277 to 398 | −0.9 % | 10 + 0 | 16 + 0 | −0.6 | −1.8 | +0.0 | +0.1 |
| c3-40-20-easy | 394 to 567 | 397 to 572 | +0.8 % | 11 + 12 | 20 + 12 | −1.1 | +0.8 | +2.9 | +0.2 |
| c3-40-20-stilts | 418 to 601 | 425 to 611 | +1.6 % | 4 + 14 | 4 + 10 | −1.1 | +1.9 | +3.5 | +1.8 |
| c3-40-20-zigzag | 327 to 469 | 326 to 469 | −0.1 % | 14 + 0 | 18 + 0 | −2.4 | +0.6 | +1.7 | −0.3 |
| c3-40-bridge | 443 to 635 | 445 to 638 | +0.4 % | 12 + 0 | 22 + 0 | +0.5 | −0.5 | +0.0 | +1.8 |
| c3-40-pinwheel | 559 to 805 | 564 to 812 | +0.9 % | 16 + 0 | 29 + 4 | +2.4 | +0.9 | +1.1 | +0.1 |
| c3-40-simple | 357 to 511 | 361 to 517 | +1.2 % | 12 + 4 | 18 + 4 | −1.3 | +0.5 | +4.7 | +0.0 |
| c3-40-tee | 423 to 606 | 421 to 603 | −0.5 % | 14 + 0 | 24 + 0 | −0.1 | +0.6 | −2.4 | −0.3 |
| c4-20-cube | 321 to 462 | 320 to 460 | −0.4 % | 6 + 0 | 8 + 0 | −3.0 | +0.8 | −0.8 | +1.8 |
| c4-20-hamlet | 367 to 527 | 365 to 523 | −0.7 % | 16 + 0 | 20 + 0 | −3.1 | +1.0 | −0.4 | +0.0 |
| c4-40-20-raft | 498 to 716 | 498 to 717 | +0.0 % | 9 + 10 | 12 + 7 | −4.0 | +1.8 | +0.6 | +1.6 |
| c4-40-barn | 774 to 1109 | 776 to 1113 | +0.3 % | 18 + 0 | 27 + 0 | −1.9 | +1.3 | +2.9 | +0.0 |
| c4-40-family | 486 to 697 | 501 to 718 | +3.0 % | 9 + 0 | 18 + 0 | −0.3 | +2.0 | +10.2 | +1.9 |
| c4-40-pair | 553 to 789 | 559 to 798 | +1.0 % | 18 + 0 | 30 + 0 | −0.8 | +0.8 | +5.3 | +0.0 |
| c4-mixed-ridge | 433 to 624 | 446 to 642 | +2.9 % | 11 + 5 | 22 + 9 | +0.6 | +2.7 | +6.4 | +1.9 |
| c5-20-lighthouse | 491 to 704 | 478 to 685 | −2.7 % | 6 + 0 | 10 + 0 | −3.2 | +1.3 | −3.9 | −6.3 |
| c5-20-retreat | 468 to 673 | 454 to 652 | −3.1 % | 18 + 0 | 21 + 0 | −4.5 | −0.8 | −8.4 | +0.0 |
| c5-40-20-wintergarden | 611 to 880 | 618 to 891 | +1.3 % | 18 + 0 | 36 + 0 | +1.7 | +7.8 | −2.4 | +0.1 |
| c5-40-cantilever | 639 to 919 | 638 to 918 | −0.1 % | 12 + 3 | 25 + 3 | +2.0 | +2.8 | −7.8 | +2.3 |
| c5-40-ranch | 666 to 951 | 665 to 950 | −0.1 % | 22 + 0 | 42 + 6 | +3.8 | +1.8 | −6.2 | +0.0 |
| c5-court | 549 to 789 | 532 to 765 | −3.0 % | 20 + 0 | 39 + 0 | +1.8 | +1.8 | −18.8 | +0.1 |

The totals move by −3.1 to +3.5 %. The prices for a pound and a pier were chosen inside the ranges of the sources, and at their low end because the smallest homes leave no room: the Hatch stands at 1.30 times the maker's list, which is the limit of `tools/costs.mts`. That limit was not moved then; the insulation below moved it. At $10 a pound and $480 a pier the Hatch would be over it.

The extras that use the same prices moved with them: the garage −3.6 % ($64,600 to $97,000 at the Three-Box), the carport −4 to −5 % ($11,500 to $18,000). What a slope adds follows the foundation of each home. On Hillside the Three-Box came to $404,900 to $604,500 (before: $400,300 to $597,600), the Nook to $168,600 to $253,350 ($171,600 to $257,550), the Ranch to $745,800 to $1,111,700 ($746,600 to $1,112,800).

### Insulation up to the energy code
Until 25 December 2026 the estimate had 2 in of foam in walls and floor and 3 in under the roof: too little under the code of 2021, in the floor by far. Now it counts what the building plans draw, with the same functions (`src/plans/warm.ts`): the skin of the heated boxes is measured from the design, and each region gets the build-up of its climate zone.

| Region | Zone | Walls | Behind cladding | Floor | Roof |
|---|---|---|---|---|---|
| Average US, Arkansas | 3 | foamed full, 2 5/8 in on the average | 1 1/2 in wool board | 7 1/4 in of foam | 6 in of foam |
| Colorado, Front Range | 5 | the same | 3 in | 7 1/4 in | 6 3/4 in |
| Colorado, mountains | 7, the colder of the two there | the same | 3 in | 8 in | 6 3/4 in |

- **Prices.** Foam stays at $1.55 a board foot; for 10,000 board feet and more a firm may ask less. Stiff wool board outside $2.50 for each inch with longer screws, so $3.75 / ft² for 1 1/2 in and $7.50 for 3 in (guide: $3 to $7 / ft² for rigid boards, thickness not given).
- **The floor has more than its table asks in zone 3.** 1 1/4 in below the cross members would do there; the estimate has 2 1/2 in. The difference is $1.94 / ft² before the contractor, about $1,900 for the Three-Box, and saves 12 Btu per hour and °F, a third of what that home is over. The whole home stays over the code either way, so this is a choice, not a rule: `under` in `ZONES`.
- **Foam or boards under the floor.** 2 in of foam and 3 in of stiff board under the members come to U 0.045, the same as foam 1 1/4 in below them, and enough for zone 3. For U 0.036 it takes 4 in of board. We have no price for that work, so nobody should read here that foam is the cheaper way.
- **Two storeys:** a strip of foam 2 ft wide along the outside walls, in the upper floor and under the lower roof sheet, is in the foam.
- **What is not in it:** new plywood on strips of hard foam, cladding on walls that are bare, windows better than U 0.30. The windows are priced as aluminum ones of the middle class; whether those reach U 0.30 is up to the maker, plain aluminum frames do not. Bare steel walls stay short of the code of 2021. The sheet "The whole home against the energy code" has the sum of each home; the last columns below are its results.
- **The Hatch** goes from 1.30 to 1.33 times the maker's list. The limit in `tools/costs.mts` for homes under 419 ft² and over 1,530 ft² went from 1.30 to 1.35 for it. The list ends at 419 ft² and says nothing about a home of 159 ft² that is all skin; the foam is measured and the price was there before, so the limit had to give way, not the foam.

| Home | Before | Now | Change | Foam, board feet | Loss of heat against the code of 2021, zone 3 | the same without the ends of the cross members and the rails between storeys | against the code of 2009 |
|---|---|---|---:|---:|---:|---:|---:|
| c1-20-hatch | 171 to 246 | 173 to 250 | +1.4 % | 3,166 | 116 % | 109 % | 79 % |
| c1-20-nook | 151 to 217 | 153 to 221 | +1.6 % | 3,219 | 116 % | 108 % | 80 % |
| c1-20-perch | 142 to 205 | 145 to 209 | +2.0 % | 3,217 | 118 % | 109 % | 81 % |
| c1-40-gallery | 196 to 280 | 202 to 290 | +3.4 % | 6,206 | 116 % | 103 % | 84 % |
| c1-40-longhouse | 204 to 292 | 209 to 300 | +2.6 % | 6,127 | 116 % | 107 % | 79 % |
| c1-40-pause | 218 to 314 | 223 to 322 | +2.4 % | 5,978 | 117 % | 107 % | 80 % |
| c1-40-workshop | 213 to 305 | 218 to 312 | +2.3 % | 6,084 | 115 % | 107 % | 79 % |
| c2-20-crossing | 239 to 344 | 244 to 351 | +2.1 % | 5,596 | 121 % | 113 % | 83 % |
| c2-20-ell | 208 to 299 | 213 to 306 | +2.4 % | 6,166 | 116 % | 107 % | 79 % |
| c2-40-20-homestead | 334 to 477 | 343 to 490 | +2.7 % | 9,476 | 115 % | 106 % | 80 % |
| c2-40-20-loft | 238 to 342 | 247 to 355 | +3.8 % | 8,218 | 120 % | 114 % | 82 % |
| c2-40-boxcar | 375 to 537 | 386 to 552 | +2.9 % | 12,067 | 116 % | 106 % | 80 % |
| c2-40-dogtrot | 330 to 471 | 340 to 486 | +3.1 % | 12,288 | 116 % | 107 % | 79 % |
| c2-40-lantern | 466 to 668 | 477 to 683 | +2.3 % | 11,415 | 117 % | 105 % | 83 % |
| c2-40-wide | 312 to 448 | 323 to 463 | +3.4 % | 10,743 | 118 % | 104 % | 83 % |
| c3-20-cottage | 275 to 395 | 284 to 407 | +3.1 % | 8,116 | 116 % | 102 % | 82 % |
| c3-20-court | 277 to 398 | 285 to 410 | +3.0 % | 8,881 | 114 % | 105 % | 78 % |
| c3-40-20-easy | 397 to 572 | 411 to 591 | +3.4 % | 13,809 | 116 % | 103 % | 83 % |
| c3-40-20-stilts | 424 to 609 | 435 to 625 | +2.6 % | 12,431 | 122 % | 112 % | 86 % |
| c3-40-20-zigzag | 326 to 469 | 338 to 485 | +3.5 % | 11,727 | 115 % | 105 % | 79 % |
| c3-40-bridge | 445 to 638 | 466 to 668 | +4.7 % | 17,199 | 112 % | 104 % | 75 % |
| c3-40-pinwheel | 564 to 812 | 582 to 837 | +3.1 % | 16,700 | 114 % | 102 % | 79 % |
| c3-40-simple | 362 to 519 | 377 to 540 | +4.1 % | 15,586 | 121 % | 103 % | 89 % |
| c3-40-tee | 421 to 603 | 437 to 626 | +3.8 % | 16,282 | 115 % | 102 % | 81 % |
| c4-20-cube | 321 to 461 | 331 to 475 | +3.1 % | 8,263 | 125 % | 118 % | 85 % |
| c4-20-hamlet | 365 to 523 | 376 to 538 | +2.9 % | 12,553 | 117 % | 108 % | 81 % |
| c4-40-20-raft | 498 to 717 | 514 to 741 | +3.3 % | 15,247 | 116 % | 108 % | 78 % |
| c4-40-barn | 777 to 1114 | 801 to 1149 | +3.1 % | 20,407 | 112 % | 94 % | 82 % |
| c4-40-family | 501 to 719 | 517 to 741 | +3.1 % | 14,807 | 127 % | 118 % | 87 % |
| c4-40-pair | 559 to 798 | 582 to 831 | +4.1 % | 21,740 | 115 % | 100 % | 82 % |
| c4-mixed-ridge | 447 to 643 | 461 to 663 | +3.1 % | 15,470 | 122 % | 112 % | 83 % |
| c5-20-lighthouse | 479 to 687 | 487 to 698 | +1.6 % | 8,117 | 130 % | 124 % | 86 % |
| c5-20-retreat | 453 to 652 | 467 to 671 | +3.0 % | 15,251 | 116 % | 107 % | 80 % |
| c5-40-20-wintergarden | 618 to 891 | 636 to 916 | +2.8 % | 18,132 | 121 % | 104 % | 88 % |
| c5-40-cantilever | 639 to 919 | 660 to 948 | +3.2 % | 21,670 | 121 % | 109 % | 84 % |
| c5-40-ranch | 665 to 950 | 691 to 987 | +3.9 % | 25,907 | 117 % | 101 % | 84 % |
| c5-court | 533 to 765 | 555 to 797 | +4.2 % | 22,161 | 114 % | 103 % | 79 % |

Thousands of dollars, average US. On Hillside the Three-Box came to $422,600 to $631,200 then.

### Heat in every bedroom
The code wants every bedroom to reach 68 °F with its door shut. The heat pump therefore has one indoor unit in the living space and one in each bedroom; a house under 400 ft² has one for all. Before, it was one for every 370 ft². The wiring sheets place the same number (`heatZones` in `src/plans/quick.ts`). The Three-Box went from two units to four, 377 to 540 before, 380 to 544 after it.

### Roofs, stairs and floors as the plans draw them
An independent reader went through the printed plans of the Three-Box on 25 December 2026. The findings moved the estimate in four places:

- **Footings** grew where a roof comes down on them: each wood roof now loads the lines it rests on, half of a porch roof the wall of the house, a stair the posts at its head and foot. One more pier stands where a bottom rail without its wall was longer than 8 ft.
- **Feet of outside stairs** are counted like other posts, $330 and the footing.
- **Roof frames** went from $7.50 to $9.50 a square foot. The old price had purlins and brackets in it; the plans draw rafters, short walls on the rails, ledgers and gutters. It is our own figure.
- **Floors** went from $11.50 to $6.50 (oak look) and from $16 to $7.50 (walnut look). The heights of the plans leave 3/16 in for the finish, and planks of real oak in 3/4 in do not fit: the price is now that of vinyl plank, glued. Thin real wood, 5/16 in, does fit and costs about $5 a square foot more.

Not in the estimate: the longer chimney of sheet "Chimney" with its braces, steel posts instead of wooden ones under high landings beyond the price of the deck, the cover over the foam in the crawl space (ignition barrier). Ask for prices on all three.

| Home | Before | Now | Change |
|---|---|---|---:|
| c1-20-hatch | 173 to 250 | 174 to 251 | +0.5 % |
| c1-20-nook | 153 to 221 | 154 to 222 | +0.5 % |
| c1-20-perch | 145 to 209 | 146 to 210 | +0.6 % |
| c1-40-gallery | 202 to 290 | 201 to 289 | -0.4 % |
| c1-40-longhouse | 209 to 300 | 210 to 301 | +0.4 % |
| c1-40-pause | 223 to 322 | 223 to 321 | -0.2 % |
| c1-40-workshop | 218 to 312 | 221 to 316 | +1.3 % |
| c2-20-crossing | 244 to 351 | 244 to 351 | +0.0 % |
| c2-20-ell | 213 to 306 | 214 to 307 | +0.4 % |
| c2-40-20-homestead | 343 to 490 | 347 to 497 | +1.3 % |
| c2-40-20-loft | 250 to 359 | 247 to 355 | -1.1 % |
| c2-40-boxcar | 389 to 557 | 389 to 556 | -0.1 % |
| c2-40-dogtrot | 340 to 486 | 343 to 490 | +0.8 % |
| c2-40-lantern | 477 to 683 | 479 to 687 | +0.5 % |
| c2-40-wide | 330 to 473 | 330 to 473 | +0.0 % |
| c3-20-cottage | 287 to 412 | 289 to 415 | +0.7 % |
| c3-20-court | 288 to 414 | 290 to 416 | +0.6 % |
| c3-40-20-easy | 414 to 596 | 418 to 601 | +0.9 % |
| c3-40-20-stilts | 439 to 630 | 437 to 628 | -0.4 % |
| c3-40-20-zigzag | 338 to 485 | 341 to 489 | +0.9 % |
| c3-40-bridge | 466 to 668 | 468 to 671 | +0.4 % |
| c3-40-pinwheel | 582 to 837 | 580 to 836 | -0.2 % |
| c3-40-simple | 383 to 548 | 380 to 544 | -0.8 % |
| c3-40-tee | 440 to 630 | 441 to 632 | +0.3 % |
| c4-20-cube | 334 to 480 | 331 to 476 | -0.9 % |
| c4-20-hamlet | 376 to 538 | 376 to 539 | +0.1 % |
| c4-40-20-raft | 514 to 741 | 513 to 739 | -0.2 % |
| c4-40-barn | 801 to 1149 | 802 to 1150 | +0.1 % |
| c4-40-family | 520 to 746 | 517 to 742 | -0.6 % |
| c4-40-pair | 592 to 845 | 591 to 845 | -0.1 % |
| c4-mixed-ridge | 464 to 668 | 465 to 669 | +0.2 % |
| c5-20-lighthouse | 487 to 698 | 485 to 696 | -0.3 % |
| c5-20-retreat | 467 to 671 | 470 to 676 | +0.7 % |
| c5-40-20-tower | 733 to 1061 | 725 to 1050 | -1.1 % |
| c5-40-20-wintergarden | 636 to 916 | 634 to 914 | -0.3 % |
| c5-40-cantilever | 660 to 948 | 652 to 938 | -1.1 % |
| c5-40-ranch | 694 to 991 | 700 to 1001 | +0.9 % |
| c5-court | 558 to 802 | 554 to 797 | -0.7 % |

Thousands of dollars, average US, both columns with the same designs. On Hillside the Three-Box now comes to $426,100 to $636,600.

### Against the old guesses
The old `cost` in the design files was a guess per home. The new middle is higher for all of them, by 26 to 83 %. The largest jumps, 73 to 83 %: the Nook, the Court of three boxes, the Hatch, the Gallery and the Retreat. The smallest, 26 to 33 %: the five-box Court, the Crossing, the Cantilever and the Tee. Every home now carries site set-up, a contractor's share and a reserve, together 31 to 33 % on the work; whether the old guesses held them was never written down. The rest are quantities nobody had counted: metal roofs far larger than the house (Dogtrot, Barn), solar and battery on 159 ft² (Nook), 823 ft² of glass, most of it round the three-storey stair hall (Lighthouse), three bathrooms, a sauna and 872 ft² of decks (Retreat).

## Regions
The regional statistics are for ordinary homes, so we used them as ratios only, on labour mostly. Every unit price has a share of labour; materials and machines change little from place to place.

| | Labour | Materials | Container delivered | Rests on |
|---|---|---|---|---|
| Average US | 1.00 | 1.00 | 1.00 | |
| Arkansas | 0.78 | 0.98 | 1.03 | NAHB: West South Central is 0.83 of the US median. A [table of factors by state](https://roofobservations.com/relative-construction-costs-by-state/) (Jan 2026, by its own account made with an AI model) says 0.80 |
| Colorado, Front Range | 1.08 | 1.01 | 1.06 | NAHB: Mountain is 1.02; custom homes in Denver and Colorado Springs are said to cost $250 to $400 / ft² ([EVstudio](https://evstudio.com/home-building-costs-in-the-rocky-mountain-region/), 14 June 2024, read) |
| Colorado, mountain counties | 1.55 | 1.12 | 1.18 | The same page: Summit County $300 to $600 / ft² with basic finishes, Vail and Aspen $300 to $800 and more; a local builder starts at $350 (*summary*). Snow load, short season, long ways. The resort towns are dearer still |

The split between labour and materials, and so the four rows of numbers, are our *own* fit to these ratios.

## Outside the house
| | US | Source |
|---|---|---|
| Land | shown in the program as *own* rough ranges for a small building plot: US $15,000 to $150,000, Arkansas $10,000 to $60,000, Colorado Front Range $80,000 to $350,000, mountains $60,000 to $400,000. No source gave a figure for such plots; look at listings | [USDA land values, July 2026](https://www.nass.usda.gov/Publications/Todays_Reports/reports/land0726.pdf): farm land $4,500 an acre on average (*summary*). Small building plots cost far more an acre |
| Well with pump | Arkansas $25 to $55 a foot, about 165 ft; Colorado $28 to $65 a foot, about 250 ft, plus $2,500 to $5,000 for the pump | [Well Drilling Costs](https://welldrillingcosts-v2.pages.dev/), 2026 (*summary*, weak) |
| Septic | $3,615 to $12,408 on average; aerobic $10,000 to $25,000; Colorado $10,000 / $19,000 / $35,000 | [Angi](https://angi.com/articles/what-does-it-cost-install-septic-system.htm), 2025; [LatestCost, Colorado](https://latestcost.com/cost-well-septic-system-colorado/), 2026 (*summary*) |
| Power line | $5 to $25 a foot, poles $1,200 to $5,600 each | [HomeGuide](https://www.homeguide.com/costs/cost-to-run-power) (*summary*) |
| Driveway of gravel | $1.25 to $4.00 / ft² | as above |
| Permits, plans, engineer | permits $2,000 to $10,000, plans $2,000 to $15,000, engineer $1,500 to $5,000; architects 5 to 20 % | Conexwest (read); [Bob Vila](https://bobvila.com/articles/how-much-does-an-architect-cost) (*summary*) |
| Furniture | *own* | |

<!-- PRICES: written by tools/costs.mts --prices -->
## Unit prices in use (US average, installed)
"Own" is our assumption; everything else is a middle we chose inside the ranges above. The third column is the share of labour, which follows the region; the fourth the share of the price a couple could save by doing it.

| Name in cost.ts | Price | Labour | Own work | Rests on |
|---|---|---|---|---|
| box20 | $4,700 each | 0 % | 0 % | containers, one trip, high cube, delivered |
| box40 | $6,400 each | 0 % | 0 % | containers, one trip, high cube, delivered |
| paint | $2.4 / ft² | 70 % | 56 % | own: clean, prime and paint the steel outside |
| grade | $3.6 / ft² | 60 % | 12 % | own: strip, level, gravel under the house (gravel pad $4 to $10 with edging) |
| pier | $400 each | 55 % | 0 % | piers; own: column, steel plate, setting out, without its footing |
| footing | $330 each | 55 % | 11 % | own: base of a post, setting out, without its footing |
| dig | $40 / ft³ | 60 % | 0 % | own: footing under a pier or a post, dug, formed, reinforced and poured; the concrete alone is $17 |
| crane | $2,200 each | 40 % | 0 % | crane, a day with operator and travel |
| place | $1,100 each | 80 % | 0 % | own: level, shim, bolt down |
| stack | $1,900 each | 80 % | 0 % | stacking an upper container |
| upright | $2,600 each | 75 % | 0 % | own: turn a container up on its end, hold it, set it on its base plates |
| join | $950 each | 70 % | 0 % | own: bolt together and flash the joint of two boxes |
| perch | $1,900 each | 60 % | 0 % | own: stiffen the box under a corner that does not stand on a corner, with its post on S1 |
| skirt | $17 / ft² | 55 % | 33 % | own |
| skirtStone | $38 / ft² | 60 % | 12 % | own |
| cut | $50 / ft | 85 % | 0 % | cutting, the low end: many openings in one visit |
| weld | $9 / lb | 60 % | 0 % | welded frames and steel beams, by the pound: cut to length, fitted, welded, painted |
| steel | $105 / ft | 50 % | 0 % | steel beams (a tube of 6 inches) |
| timber | $115 / ft³ | 55 % | 11 % | own: about $9.60 a board foot, planed and set |
| trim | $9 / ft | 60 % | 36 % | own: small bars, boards and rails |
| stairStraight | $4,400 each | 50 % | 5 % | stairs, straight |
| stairSpiral | $7,800 each | 35 % | 3 % | stairs, spiral |
| stairTower | $9,800 each | 45 % | 2 % | own: a square winding stair in steel and oak round a shaft, one storey |
| stairOut | $5,200 each | 50 % | 0 % | own: outside steel stair |
| ladder | $700 each | 40 % | 20 % | own |
| well | $4,900 each | 70 % | 0 % | own: cut and frame the floor and the roof under it: on S1 about 270 lb and 50 ft of cuts |
| foam | $1.55 / ft² and inch | 45 % | 0 % | spray foam, closed cell |
| board | $2.5 / ft² and inch | 50 % | 15 % | mineral wool board outside, with longer screws and battens |
| line | $8.4 / ft² | 62 % | 22 % | drywall, paint; studs own |
| ceiling | $8.9 / ft² | 64 % | 19 % | drywall, paint; battens own |
| partition | $13 / ft² | 62 % | 22 % | drywall on both sides, paint; studs own |
| innerFloor | $24 / ft² | 55 % | 3 % | own: joists on the steel beams, plywood, sound layer, in a container on end |
| sub | $3.2 / ft² | 50 % | 30 % | own: seal or change the container floor, new underlay |
| glassRoom | $78 / ft² | 55 % | 3 % | own: insulated floor on footings and the frame of a room between boxes, without glass and roof |
| lid | $34 / ft² | 55 % | 3 % | own: insulated roof of a small room between boxes |
| seal | $1,700 each | 75 % | 0 % | own: joints between such a room and the steel |
| window | $62 / ft² | 25 % | 1 % | windows, aluminum |
| windowEach | $210 each | 70 % | 14 % | windows, setting one |
| hinged | $170 each | 0 % | 0 % | own: extra for a window that opens |
| slider | $62 / ft² | 25 % | 1 % | sliding doors, two panels |
| sliderWide | $46 / ft² | 20 % | 0 % | multi-slide doors, extra for each metre of width over 2 |
| fold | $165 / ft² | 22 % | 0 % | folding doors |
| doorFront | $2,300 each | 30 % | 9 % | front door, a good one |
| doorOut | $1,650 each | 30 % | 9 % | outside doors |
| doorIn | $690 each | 40 % | 24 % | inside doors |
| doorSlide | $980 each | 45 % | 18 % | own: pocket and barn doors |
| garageDoor | $4,300 each | 25 % | 0 % | own: glazed sectional door |
| glassIn | $48 / ft² | 35 % | 0 % | own |
| canopy | $750 each | 40 % | 20 % | own |
| crown | $24 / ft² | 70 % | 0 % | own: insulation, bent battens and plaster on a curve, walnut ribs |
| porthole | $1,900 each | 35 % | 0 % | own: a round window of 0.84 m in a deep copper frame |
| bigStar | $9,500 each | 40 % | 0 % | own: a star of folded brass sheet, 10 ft across, with bulbs, on a mast |
| bauble | $420 each | 35 % | 0 % | own: a painted ball of 1.8 to 2.6 ft on a steel arm, for outside |
| swag | $95 each | 30 % | 0 % | own: garland or wreath for outside |
| showpiece | $2,600 each | 40 % | 0 % | own: sleigh, carved reindeer, giant present, nutcracker or candy cane, for outside |
| bigStar | $9,500 each | 40 % | 0 % | own: a star of folded brass sheet, 10 ft across, with bulbs, on a mast |
| bauble | $420 each | 35 % | 0 % | own: a painted ball of 1.8 to 2.6 ft on a steel arm, for outside |
| swag | $95 each | 30 % | 0 % | own: garland or wreath for outside |
| showpiece | $2,600 each | 40 % | 0 % | own: sleigh, carved reindeer, giant present, nutcracker or candy cane, for outside |
| seam | $11 / ft² | 50 % | 0 % | standing seam, steel |
| frameRoof | $9.5 / ft² | 58 % | 3 % | own: rafters or purlins, short walls on the rails, ledgers, edges, gutters |
| soffit | $6.5 / ft² | 50 % | 20 % | own: boards under the roof |
| thin | $22 / ft² | 50 % | 3 % | own: flat roof or canopy in steel |
| hat | $58 / ft² | 65 % | 3 % | own: a bent steel frame, boards, membrane and slates laid by hand, high up |
| green | $24 / ft² | 45 % | 9 % | green roof |
| gable | $22 / ft² | 55 % | 6 % | own: walls up to a gable roof |
| coat | $4.2 / ft² | 60 % | 42 % | own: rust proofing and white coating on a bare container roof |
| post | $420 each | 50 % | 10 % | own |
| base | $270 / ft | 30 % | 21 % | kitchen cupboards |
| top | $125 / ft | 35 % | 7 % | own: worktop |
| wall | $190 / ft | 30 % | 21 % | kitchen cupboards |
| shelf | $85 / ft | 35 % | 32 % | own |
| tall | $470 / ft | 25 % | 18 % | kitchen cupboards, floor to head height |
| island | $720 / ft | 30 % | 12 % | own: cupboards on both sides, top, power |
| compact | $4,600 each | 20 % | 6 % | own: small kitchen in one piece with sink, hob and fridge |
| sink | $720 each | 30 % | 3 % | own |
| dishwasher | $950 each | 15 % | 0 % | own |
| oven | $1,650 each | 10 % | 0 % | own: oven and hob |
| hood | $560 each | 30 % | 0 % | own |
| fridge | $1,450 each | 0 % | 0 % | own |
| fridgeIn | $2,500 each | 10 % | 0 % | own: behind a door panel, or a wide one |
| closet | $255 / ft | 30 % | 24 % | own: wardrobe or closet fittings, floor to head height |
| built | $1,500 each | 40 % | 28 % | own: window seat, mudroom bench |
| bigBuilt | $3,300 each | 35 % | 18 % | own: folding bed, built-in bunks |
| toilet | $980 each | 30 % | 3 % | own: wall-hung with its frame |
| basin | $520 / ft | 25 % | 8 % | own: cabinet, basin and tap |
| basinSmall | $560 each | 35 % | 7 % | own |
| shower | $270 / ft² | 35 % | 2 % | own: tray, screen, valve |
| bath | $2,100 each | 35 % | 2 % | own |
| bathFree | $3,900 each | 25 % | 1 % | own |
| fittings | $1,300 each | 45 % | 0 % | own |
| screen | $750 each | 30 % | 3 % | own |
| compost | $2,100 each | 20 % | 10 % | own |
| wet | $1,900 each | 60 % | 3 % | own: waterproofing, fan, mirror, rails |
| washer | $1,050 each | 10 % | 0 % | own |
| stackWash | $2,300 each | 8 % | 0 % | own |
| laundryUnit | $300 / ft | 30 % | 21 % | own |
| tub | $680 each | 35 % | 3 % | own |
| sauna | $3,200 each | 35 % | 11 % | saunas; heater, benches and door, without the boards |
| service | $3,400 each | 55 % | 0 % | own: 200 amp panel and connection at the house |
| wiring | $7.4 / ft² | 62 % | 0 % | electricity |
| light | $115 each | 45 % | 0 % | own: fixed lamp with its wiring point |
| water | $2,700 each | 60 % | 0 % | own: water main in, drain out, valves |
| pipes | $1,150 each | 65 % | 0 % | plumbing, for each fixture |
| heater | $2,100 each | 35 % | 0 % | own: hot water, heat pump or tankless |
| zone1 | $4,100 each | 42 % | 0 % | mini-splits, one zone |
| zone | $3,000 each | 42 % | 0 % | mini-splits, each further zone |
| air | $1,500 each | 45 % | 0 % | fresh-air ventilation, small |
| airFt | $1.6 / ft² | 45 % | 0 % | fresh-air ventilation, ducts |
| gasArch | $8,800 each | 50 % | 5 % | own: a sealed gas fire with its pipe through the wall, brick breast, stone arch, mantel |
| sprinkler | $6.5 / ft² | 65 % | 0 % | own: sprinklers in every storey, with their tank and pump |
| stoveS | $5,100 each | 35 % | 0 % | wood stove with insulated chimney and hearth |
| stoveL | $6,600 each | 32 % | 0 % | wood stove, larger |
| hanging | $11,500 each | 25 % | 0 % | own: hanging fireplace; makers ask from under $4,000 to over $19,000 |
| stone | $17,500 each | 55 % | 0 % | stone fireplace with chimney, low end |
| gas | $7,600 each | 40 % | 0 % | linear gas fireplace |
| storey | $1,500 each | 45 % | 0 % | chimney through one more storey |
| panel | $1,130 each | 35 % | 0 % | solar, 440 W at the median price for each watt, inverter and wiring in it |
| solarFix | $2,000 each | 60 % | 0 % | own: a small system costs more for each watt |
| battery | $13,500 each | 25 % | 0 % | home battery |
| trench | $3,200 each | 60 % | 18 % | own: pipes and cable to a building apart |
| deck | $35 / ft² | 50 % | 38 % | decks, between pine and cedar |
| deckHigh | $21 / ft² | 55 % | 6 % | own: extra for a deck on tall posts or brackets |
| deckRoof | $32 / ft² | 50 % | 23 % | roof decks, the average, without rails and joists: blocks, boards |
| joist | $4.5 / lb | 45 % | 5 % | framing of roof decks: straight tubes from rail to rail, about $20 a square foot |
| slab | $6.5 / ft² | 70 % | 11 % | own: concrete slab, forms, gravel and finish |
| concrete | $17 / ft³ | 40 % | 0 % | own: reinforced concrete, placed ($460 a cubic yard) |
| anchor | $160 each | 50 % | 0 % | own: anchor bolt with its plate |
| railWood | $52 / ft | 55 % | 39 % | rails, timber |
| railSteel | $95 / ft | 45 % | 9 % | own: rails, steel; the source has aluminum at $60 to $90 |
| railCable | $125 / ft | 45 % | 14 % | rails, cable |
| railGlass | $190 / ft | 35 % | 2 % | own: rails, glass |
| step | $155 each | 55 % | 39 % | steps |
| pergola | $4,800 each | 45 % | 27 % | own |
| slats | $480 each | 45 % | 32 % | own |
| fence | $36 / ft | 55 % | 44 % | own |
| fire | $1,100 each | 60 % | 48 % | own |
| hotTub | $12,500 each | 15 % | 0 % | hot tub with its power |
| tank | $2,700 each | 35 % | 14 % | rain tank, with pump |
| showerOut | $1,300 each | 50 % | 15 % | own |
| gravel | $3.2 / ft² | 50 % | 20 % | gravel, with base and edging |
| carport | $17.5 / ft² | 50 % | 10 % | carports; a timber or steel one with a metal roof |
| lights | $1.3 / ft | 0 % | 0 % | Christmas lights to buy |
| yard | $440 each | 0 % | 0 % | Christmas lights in the yard to buy: two wire deer, three trees of light, lights along the path |
| hang | $4.2 / ft | 100 % | 0 % | Christmas lights, hung, taken down and lent |

Finishes, extra for each ft² over a painted wall (floors: over the underlay): osb $1, plywood_birch $6, pine_boards $5.5, shiplap $5.5, cedar_clad $10, oak_light $14, walnut $18, wood_black $13, tile_subway $17, tile_zellige $25, tile_large $19, brick_white $15, stone_stack $29, marble_white $44, corten $18, steel_black $16, copper $32, floor_oak $6.5, floor_walnut $7.5, floor_cork $10, floor_concrete $11, floor_slate $19, floor_hex $20, floor_terrazzo $27, wood_deck $13.
