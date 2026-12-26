// The natural land under a home where the place has measured heights: as terrain.ts has it before it levels the ground for the house, without the small bumps it adds for the eye.
import type { Design, Rect } from '../ui/summary.ts';
/** The relief file has a level block of 8 x 8 points where the house stands (survey.py puts it there for the picture). These are the heights measured there, row by row from the back, west to east, metres: `survey.py hillside --pad`. */
export const YARD = [-0.08, -0.07, -0.09, -0.09, -0.09, -0.11, -0.15, -0.2, -0.12, -0.13, -0.16, -0.18, -0.2, -0.22, -0.26, -0.33, -0.19, -0.22, -0.28, -0.31, -0.34, -0.34, -0.38, -0.47, -0.35, -0.4, -0.46, -0.49, -0.51, -0.43, -0.51, -0.63, -0.58, -0.64, -0.7, -0.72, -0.76, -0.76, -0.75, -0.83, -0.8, -0.83, -0.87, -0.96, -1.0, -1.03, -1.07, -1.06, -0.94, -0.96, -0.95, -1.13, -1.19, -1.15, -1.21, -1.23, -1.22, -1.19, -1.29, -1.43, -1.41, -1.44, -1.46, -1.5];
type Grid = { n: number; h: Float32Array };
/** A copy of the heights with the measured ones in place of the level block. */
export function measured(r: Grid): Float32Array { const h = r.h.slice(), m = (r.n - 1) / 2 - 3; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = (m + j) * r.n + m + i; if (Math.abs(r.h[k]) > 0.01) throw new Error('the relief has no level block under the house any more'); h[k] = YARD[j * 8 + i]; } return h; }
/** How far terrain.ts moves the land towards the front, so that the slope begins where the home ends (setHome). */
export function shift(d: Design) { const D = d as Design & { roofs?: { rect: Rect }[] }; return Math.max(...d.containers.map(c => c.z + (c.link ? c.link[1] : c.dir === 'x' ? 2.438 : c.size === 20 ? 6.058 : 12.192)), ...(d.decks ?? []).map(k => k.rect[3]), ...(D.roofs ?? []).map(r => r.rect[3])) - 3.5; }
export async function landOf(d: Design, place: string): Promise<{ ground?: (x: number, z: number) => number; pole?: [number, number] }> {
  if (place !== 'hillside') return {}; const [{ Relief, loadRelief }, { POLES }] = await Promise.all([import('../world/relief'), import('../world/biomes/hillside')]), r = await loadRelief('hillside_near.rlf'), own = new Relief(r.n, r.cell, measured(r), []), moved = shift(d); return { ground: (x, z) => own.at(x, z - moved), pole: POLES.at(-1) /* farm.ts sets the poles where they are, the land alone moves */ };
}
