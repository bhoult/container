// What a second reading of a home's sheets found and the program does not settle yet. It stands right after the cover, so that nobody orders or cuts before these are answered.
import { flow, para, table } from './base.ts';
import type { PlanCtx, Sheet } from './types.ts';
const OPEN: Record<string, [string, string, string][]> = {
  'c3-40-simple': [
    ['P1, P5, P9', 'Plumber', 'The main shower has no vent that counts. Its drain joins the main pipe after the kitchen sink and the washer, and a pipe that carries those may not serve as its vent. Give the shower a vent of its own, or bring its drain into the branch of the main bathroom before anything else joins.'],
    ['S6, P1, E3', 'Carpenter, plumber, electrician', 'The two drain vents, the duct of the range hood and the ducts of the bath fans go sideways through the bearing wall under the ridge (line 1b) on their way out. S6 does not show these openings. Mark all five on that wall before it is framed. No stud under a rafter is cut without a header.'],
    ['C2', 'Welder', 'The hole for the range hood ends 1/8 in from the sill of that wall: no room for its rim. Move it 6 in to the south, and the duct with it.'],
    ['C3, hole g', 'Welder', 'The hole for the cable to the terrace comes out behind the ledger of the porch roof. Move it west, past the end of that roof.'],
    ['A6, A10, E1, E2', 'Electrician', 'An open sliding door covers pantry switch v and counter socket 6, the other one covers dressing room switch c. Put them where no door slides.'],
    ['A6, A10', 'Carpenter', 'The door between dressing room and bedroom meets wall W5 before it is wholly open: 29 1/4 in stay clear, not 31 1/2. Let it slide the other way, or make it narrower.'],
    ['E2', 'Electrician', 'No lamp is drawn on the outside stair and on the terrace. The stair needs one at its top landing and one at its foot, switched from both ends.'],
    ['C1, C3, E8', 'Building office', 'Four tubes for fresh air come out less than 3 ft from a window that opens. Units that blow in and out by turns may be allowed there: ask, with the maker\'s papers, before the holes are cut. Else move them.'],
    ['S6, F1', 'Carpenter', 'S6 gives one height for all four posts of the porch roof. It fits post 22 only. Measure each post from its own pier.'],
    ['A1, S8', 'Mason', 'The plate under the stove on the floor plan shows its place, not its size. It must reach 18 in in front of the stove door.'],
  ] };
export function openPoints(c: PlanCtx): Sheet[] { const L = OPEN[c.d.id]; return L ? [{ no: 'G1', title: 'Not settled yet', body: flow(para('These sheets were read twice against each other. The points below are known to be wrong or unanswered. Settle each one with the person named before anything is ordered or cut.'), table(['Sheets', 'Who', 'What'], L)), foot: 'This list holds what was found, not everything there may be. The engineer and the building office read the whole set.' }] : []; }
