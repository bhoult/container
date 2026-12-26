// The plan set: what every sheet gets, and what it gives back.
import type { Side as View } from '../house/sides.ts';
import type { Extras } from '../ui/setting.ts';
import type { Level, Models } from '../ui/plan.ts';
import type { Design, Setting, Side, Summary } from '../ui/summary.ts';

/** The part of the interface that sheets may ask: the chosen place, parking and lights. */
export interface PlanUi { extras: { get(): Extras }; nowSetting(): Setting }
export interface PlanCtx {
  d: Design; models: Models; L: Level[]; s: Summary; ui: PlanUi;
  /** The cut list as the model itself is made (crates/core/src/plan.rs), put there by index.ts before any sheet is drawn. */ core: Core;
  /** Height of the natural land against the house's level ground, metres, where the place has a measured slope (Hillside); x and z of the design. */ ground?: (x: number, z: number) => number;
  /** The four sides from outside, when the home stands on view. */ sides?: View[];
  /** The last power pole, with the transformer: x and z of the design, only where the place has one (Hillside). */ pole?: [number, number];
}
export interface Sheet { no: string /* G0, A1, F1, C1, S1, E1, P1 ... */; title: string; scale?: string; /** upright paper */ up?: boolean; body: Node; /** one or two sentences under the drawing; the warning is added to every sheet */ foot: string }

/** A hole for a pipe, a cable, a duct or a vent, wanted by the plumbing or the wiring. The cutting sheets show it and give it its place.
 *  In a wall: x and z on the wall's outside plane, y in world metres. In the floor or the roof: x and z. */
export interface Hole { c: string; face: Face; x: number; y?: number; z: number; /** across the hole, metres */ d: number; /** in a few words: "drain of the shower, 2 in" */ what: string; /** sheet that asks for it */ from: string }

export type Face = Side | 'roof' | 'floor';
/** One cut in one face of one box, metres. Walls: as seen from outside, `u` from the left end of the box, `v` up from the underside of its bottom castings.
 *  Roof and floor: seen from above with the box lying along the sheet. A box that runs east and west: u from its west end, v from its south side. One that runs north and south: u from its north end, v from its west side. */
export interface Cut {
  /** the clear hole inside its steel frame: exactly the hole of the model */ clear: [u0: number, v0: number, u1: number, v1: number];
  /** the line to cut: clear hole and allowance, never into rail or post */ line: [u0: number, v0: number, u1: number, v1: number];
  kind: 'window' | 'glass' | 'slider' | 'door' | 'garage' | 'open' | 'stair' | 'flue'; /** number of the opening in the design; -1 for stairs and flues */ op: number; /** the box or link on the other side, where one touches */ to: string | null; /** down to the floor: no sill, the bottom rail stays */ low: boolean; /** in the frame of the cargo doors, not in corrugated wall */ inDoors?: boolean;
}
export interface BoxFace { face: Face; /** length and height of the face, metres */ l: number; h: number; /** what must stay whole: posts at the left and right end, rails below and above (for roof and floor: end and side rails) */ keep: [left: number, right: number, bottom: number, top: number]; doors: boolean; doorsOpen: boolean; cuts: Cut[]; /** stretches where another box or a link touches */ beside: { id: string; u: [number, number]; gap: number }[] }
export interface BoxPlan { id: string; size: 20 | 40; x: number; y: number; z: number; dir: 'x' | 'z'; l: number; w: number; h: number; floor: number; ceil: number; openAir: boolean; /** a storey of a box on end: which box, the how manieth of how many from below, and the side its old floor is on */ storey?: { of: string; size: number; n: number; all: number; stand: Side }; /** the finished inside in plan */ inner?: [x0: number, z0: number, x1: number, z1: number]; /** where the cross members of the floor begin, along u */ members: number[]; faces: BoxFace[] }
/** An opening in an inside wall: `a` to `b` along it in world metres, sill and head over the finished floor. `hinge`: the end it hangs at, or slides to; `swing`: opens towards growing (1) or falling (-1) x or z. */
export interface Gap { kind: 'open' | 'door' | 'pocket' | 'barn' | 'glass' | 'window' | 'slider' | 'fixed'; a: number; b: number; sill: number; head: number; hinge: 'a' | 'b'; swing: 1 | -1; style: string | null; panes: number | null }
/** An inside wall as the model has it: along x (`q` = its middle in z) or along z (`q` in x), from `a` to `b`, `t` thick over all; from the finished floor `y0` to `y1`, `low` = it stops short of the ceiling. */
export interface Part { n: number; c: string; along: 'x' | 'z'; q: number; a: number; b: number; t: number; y0: number; y1: number; low: boolean; gaps: Gap[] }
export interface Core { boxes: BoxPlan[]; /** the inside walls; not in the quick lists of the estimate */ parts?: Part[]; /** piers of the model: middle and top */ piers: [x: number, y: number, z: number][]; /** posts of the decks: foot, top of the deck, number of the deck */ posts: { p: [number, number, number]; top: number; deck: number }[]; /** where flues start and end */ flues: { p: [number, number, number]; top: number }[]; /** side of a pier's head; face width of the frame tube; the gap to slip it in; pitch of the cross members */ pier: number; tube: number; fit: number; cross: number; crossW: number }
