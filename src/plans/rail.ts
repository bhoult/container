// The railings of the decks in words. Apart from decks.ts, which the estimate reads too: that one must not need any drawing.
import type { Side } from '../ui/summary.ts';
import { ft } from './base.ts';
import { decksOf, flights, type Deck } from './decks.ts';
import { area } from './struct.ts';
import type { PlanCtx } from './types.ts';

type C = Pick<PlanCtx, 'd' | 'core'> & Partial<Pick<PlanCtx, 'models'>>;
// Railings. A gap belongs to the side it lies nearest to, as Deck::gaps in crates/core/src/spec.rs has it.
export function gaps(k: Deck, s: Side): [number, number][] { const r = k.rect, off = (g: readonly number[], s: Side) => s === 'north' ? Math.abs(g[1] - r[1]) : s === 'south' ? Math.abs(g[1] - r[3]) : s === 'west' ? Math.abs(g[0] - r[0]) : Math.abs(g[0] - r[2]); return (k.rail_gaps ?? []).filter(g => off(g, s) < 0.5 && (['north', 'south', 'east', 'west'] as Side[]).every(o => o === s || off(g, o) > off(g, s))).map(g => { const m = s === 'north' || s === 'south' ? g[0] : g[1]; return [m - g[2] / 2, m + g[2] / 2]; }); }

/** Which sides of a deck have a railing, and which have none and why, in words. */
export function railing(c: C, k: Deck, drop = k.y): string {
  const S: Side[] = ['north', 'east', 'south', 'west'], has = S.filter(s => k.rail?.includes(s)), holes = has.flatMap(s => gaps(k, s).map(([a, b]) => `${ft(b - a, 1)} on the ${s} side`)), wall = (s: Side) => { const r = k.rect, [x, z] = s === 'north' ? [(r[0] + r[2]) / 2, r[1] - 0.2] : s === 'south' ? [(r[0] + r[2]) / 2, r[3] + 0.2] : s === 'west' ? [r[0] - 0.2, (r[1] + r[3]) / 2] : [r[2] + 0.2, (r[1] + r[3]) / 2]; return c.core.boxes.some(b => { const a = area(b); return x >= a[0] && x <= a[2] && z >= a[1] && z <= a[3] && b.y < k.y + 0.6 && b.y + b.h > k.y + 1.2; }) || c.d.containers.some(q => q.link && Math.abs(q.y - k.y) < 0.6 && x >= q.x && x <= q.x + q.link[0] && z >= q.z && z <= q.z + q.link[1]) /* a glass room */; }, next = (s: Side) => { const r = k.rect, [x, z] = s === 'north' ? [(r[0] + r[2]) / 2, r[1] - 0.15] : s === 'south' ? [(r[0] + r[2]) / 2, r[3] + 0.15] : s === 'west' ? [r[0] - 0.15, (r[1] + r[3]) / 2] : [r[2] + 0.15, (r[1] + r[3]) / 2]; return decksOf(c.d).some(o => o !== k && Math.abs(o.y - k.y) < 0.25 && x > o.rect[0] && x < o.rect[2] && z > o.rect[1] && z < o.rect[3]); };
  /* only where a stair begins or ends at this very edge and at the height of the boards; one that passes by or stands on the deck leaves the drop open */
  const near = (s: Side) => flights(c).some(f => { const up = Math.abs(f.y0 - k.y) < 0.3; if (f.box || !up && Math.abs(f.y1 - k.y) > 0.3) return false; const T = f.kind === 'spiral' ? [f] : up ? f.feet : f.tops, x = T.reduce((q, t) => q + t.x, 0) / T.length, z = T.reduce((q, t) => q + t.z, 0) / T.length, r = k.rect, ns = s === 'north' || s === 'south', off = Math.abs(s === 'north' ? z - r[1] : s === 'south' ? z - r[3] : s === 'west' ? x - r[0] : x - r[2]), along = ns ? Math.abs(f.x - x) < 0.3 : Math.abs(f.z - z) < 0.3; return off < (f.kind === 'spiral' ? 1.2 : 0.5) && (f.kind === 'spiral' || along) && (ns ? x > r[0] - 0.1 && x < r[2] + 0.1 : z > r[1] - 0.1 && z < r[3] + 0.1); });
  const why = (s: Side) => wall(s) ? 'a wall' : next(s) ? 'the next deck' : (k as { steps?: Side[] }).steps?.includes(s) ? 'steps down' : near(s) && drop > 0.762 ? 'the stair arrives' : drop > 0.762 ? 'none in the design, needs one' : 'open', off = S.filter(s => !has.includes(s)); if (!has.length && drop <= 0.762) return 'none needed: under 30 in';
  return [has.length ? `${has.length === 4 ? 'on all four sides' : `on the ${has.join(', ').replace(/, ([^,]*)$/, ' and $1')} side${has.length > 1 ? 's' : ''}`}${holes.length ? `, gap ${holes.join(', ')}` : ''}` : '', ...off.map(s => `${s}: ${why(s)}`)].filter(Boolean).join('; ');
}

