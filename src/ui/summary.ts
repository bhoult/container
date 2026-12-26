// Facts about a home worked out from its design file. Pure, so that tools/design-index.mjs (Node) and the page share it.
import { store, type Store } from './storage.ts';
export type Rect = [number, number, number, number]; // x0 z0 x1 z1
export type Side = 'north' | 'south' | 'east' | 'west';
export interface DContainer { id: string; size: 0 | 20 | 40; link?: [number, number]; x: number; z: number; y: number; dir: 'x' | 'z'; color?: string; doors?: Side; doors_open?: boolean; open_air?: boolean; /** a closed store for goods, nobody walks into it */ store?: boolean; /** it stands on end, its old floor to this side */ stand?: Side; /** one storey of such a box: which box, the storey from 0, how many, and its foot */ cell?: { box: string; n: number; of: number; foot: number } }
export interface DOpening { c: string; side: Side; type: 'open' | 'window' | 'glass' | 'slider' | 'door' | 'garage'; span: [number, number]; sill?: number; head: number; panes?: number; entry?: boolean; open?: number; style?: string; /** of a door between two boxes, as in a partition */ hinge?: 'a' | 'b'; swing?: number }
export interface DPartOpening { type: 'open' | 'door' | 'pocket' | 'barn' | 'glass' | 'window' | 'slider' | 'fixed'; panes?: number; entry?: boolean; span: [number, number]; hinge?: 'a' | 'b'; swing?: number }
export interface DPartition { c: string; from: [number, number]; to: [number, number]; h?: number; t?: number; openings?: DPartOpening[] }
export interface DRoom { id: string; name: string; type: string; c: string; rect: Rect; outdoor?: boolean }
export interface DItem { m: string; p: [number, number, number]; r?: number; s?: [number, number, number]; on?: string }
export interface DDeck { rect: Rect; y: number; boards?: 'x' | 'z'; steps?: Side[]; rail?: Side[]; on_roof?: boolean }
export interface Design {
  id: string; name: string; tagline: string; description: string; sleeps?: number; order?: number; cost?: [number, number]; palette: { shell: string }; containers: DContainer[]; openings?: DOpening[]; partitions?: DPartition[]; rooms: DRoom[]; links?: { id: string; x: number; z: number; y: number; size: [number, number] }[]; items?: DItem[]; decks?: DDeck[]; roofs?: { type: string; rect: Rect; y: number; rise?: number; solar?: { cols: number; rows?: number }[] }[];
  hero?: { eye: [number, number, number]; look: [number, number, number]; fov?: number };
}
export interface Setting { biome: string; season: string; weather: string; hour: string }
export interface Cam { eye: [number, number, number]; look: [number, number, number]; fov: number }
export interface Shot { setting: Setting; cam: Cam; v: string } // how the picture was taken; v changes with the picture
/** What the gallery needs to know about each home without its whole file. */
export interface Summary {
  id: string; name: string; tagline: string; description: string; order: number; n: number; n20: number; n40: number; area: number; outdoor: number; beds: number; baths: number; sleeps: number; levels: number; size: [number, number, number]; cost: [number, number] | null; /** the estimate for each region (cost.ts), dollars; tools/design-index.mjs adds it */ est?: Record<string, [number, number]>;
  boxes: { x: number; y: number; z: number; w: number; d: number; color: string; open: boolean; glass: boolean; /** height, of a box on end */ h?: number }[]; /** a pointed roof: its brim, height and rise */ hat?: [number, number, number, number, number, number]; /** the middle of a big star on the roof */ star?: [number, number, number]; decks: [number, number, number, number, number][]; shot: Shot | null; every?: Record<string, Shot>; // pictures in every place: 'desert-winter'
  store: Store; // closets and pantry
}
export const W = 2.438, H = 2.896, L20 = 6.058, L40 = 12.192, INSET = 0.1, FLOOR = 0.17, BASE = 0.438;
/** A box that stands on end becomes one container for each storey, as in Design::parse (spec.rs): <id>1, <id>2 and so on from below. */
export function storeys<T extends { containers: DContainer[] }>(d: T): T {
  if (d.containers.some(c => c.stand && !c.cell)) d.containers = d.containers.flatMap(c => { if (!c.stand || c.cell) return [c]; const L = c.size === 20 ? L20 : L40, of = Math.floor((L - BASE - 2.676) / H) + 1; return Array.from({ length: of }, (_, n) => ({ ...c, id: `${c.id}${n + 1}`, y: c.y + BASE + n * H, dir: (c.stand === 'east' || c.stand === 'west' ? 'x' : 'z') as 'x' | 'z', doors: undefined, cell: { box: c.id, n, of, foot: c.y } })); }); return d;
}
/** Real boxes, each one once: of a box on end its lowest storey. */
export const boxes = <C extends DContainer>(d: { containers: C[] }) => d.containers.filter(c => c.size && !c.cell?.n);
/** Glazed passages between containers count as containers in everything but their number. Call once on a file just read. */
export function ready(d: Design): Design { storeys(d); for (const l of d.links ?? []) if (!d.containers.some(c => c.id === l.id)) d.containers.push({ id: l.id, size: 0, link: l.size, x: l.x, z: l.z, y: l.y, dir: 'x' }); return d; }
export const cw = (c: DContainer) => c.link ? c.link[0] : c.dir === 'x' ? (c.stand ? H : c.size === 20 ? L20 : L40) : W;
export const cd = (c: DContainer) => c.link ? c.link[1] : c.dir === 'x' ? W : c.stand ? H : (c.size === 20 ? L20 : L40);
/** How far a finished wall stands in from the container's outer face. Behind cargo doors that stay shut there is a second wall. */
export const inset = (c: DContainer, s: Side) => c.doors === s && !c.doors_open ? 2 * INSET : c.stand === s ? FLOOR : INSET;
export const rectArea = (r: Rect) => Math.abs((r[2] - r[0]) * (r[3] - r[1]));
/** A room between its walls. The design's own rectangles run to the outside of the containers and to the middle of partitions; furniture only has what lies inside. */
export function clear(d: Design, r: DRoom): Rect {
  if (r.outdoor) return r.rect; const y = d.containers.find(c => c.id === r.c)?.y ?? 0, level = d.containers.filter(c => !c.open_air && Math.abs(c.y - y) < 1.2), ids = new Set(level.map(c => c.id)), [x0, z0, x1, z1] = r.rect, at = (a: number, b: number, v: number) => v > Math.min(a, b) - 0.01 && v < Math.max(a, b) + 0.01;
  const OPP: Record<Side, Side> = { north: 'south', south: 'north', east: 'west', west: 'east' };
  const edge = (side: Side) => {
    const ns = side === 'north' || side === 'south', q = side === 'north' ? z0 : side === 'south' ? z1 : side === 'west' ? x0 : x1, [a, b] = ns ? [x0, x1] : [z0, z1], into = side === 'north' || side === 'west' ? 1 : -1, face = (c: DContainer, s: Side) => s === 'north' ? c.z : s === 'south' ? c.z + cd(c) : s === 'west' ? c.x : c.x + cw(c), N = 31, got: number[] = [];
    for (let i = 0; i < N; i++) {
      const v = a + (b - a) * (i + 0.5) / N; let t = 0;
      for (const c of level) if (Math.abs(face(c, side) - q) < 0.06 && (ns ? at(c.x, c.x + cw(c), v) : at(c.z, c.z + cd(c), v)) && !(d.openings ?? []).some(o => o.type === 'open' && ids.has(o.c) && at(o.span[0], o.span[1], v) && (o.c === c.id ? o.side === side : o.side === OPP[side] && Math.abs(face(d.containers.find(e => e.id === o.c)!, o.side) - q) < 0.16))) t = Math.max(t, inset(c, side) + (face(c, side) - q) * into);
      for (const p of d.partitions ?? []) { if (!ids.has(p.c) || (p.h ?? 3) < 2) continue; const alongX = Math.abs(p.to[0] - p.from[0]) > Math.abs(p.to[1] - p.from[1]); if (alongX !== ns) continue; const w = ns ? p.from[1] : p.from[0]; if (Math.abs(w - q) < 0.15 && (ns ? at(p.from[0], p.to[0], v) : at(p.from[1], p.to[1], v))) t = Math.max(t, (w - q) * into + (p.t ?? 0.09) / 2); }
      got.push(Math.max(0, t));
    } return got.sort((m, n) => m - n)[N >> 1] * into; /* what holds for most of that side */
  };
  return [x0 + edge('west'), z0 + edge('north'), x1 + edge('east'), z1 + edge('south')];
}

export function summary(d: Design, shot: Shot | null = null): Summary {
  ready(d); const cs = d.containers, inside = d.rooms.filter(r => !r.outdoor); const has = (t: string) => inside.filter(r => r.type === t).length;
  // Floor area as the trade counts it: the containers' outside footprint on every level, plus any indoor room built between them.
  const covered = (x: number, z: number, y: number) => cs.some(c => !c.open_air && Math.abs(c.y - y) < 1 && x > c.x - 0.06 && x < c.x + cw(c) + 0.06 && z > c.z - 0.06 && z < c.z + cd(c) + 0.06);
  let between = 0; for (const r of inside) { const y = cs.find(c => c.id === r.c)?.y ?? 0; const [x0, z0, x1, z1] = r.rect, k = 0.1; for (let x = x0 + k / 2; x < x1; x += k) for (let z = z0 + k / 2; z < z1; z += k) if (!covered(x, z, y)) between += k * k; }
  const area = cs.filter(c => !c.open_air).reduce((s, c) => s + cw(c) * cd(c), 0) + (between > 0.6 ? between : 0);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const c of cs) { [c.x, 0, c.z].forEach((v, i) => lo[i] = Math.min(lo[i], v)); [c.x + cw(c), c.y + H, c.z + cd(c)].forEach((v, i) => hi[i] = Math.max(hi[i], v)); }
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return {
    id: d.id, name: d.name, tagline: d.tagline, description: d.description, order: d.order ?? 0, n: boxes(d).length, n20: boxes(d).filter(c => c.size === 20).length, n40: boxes(d).filter(c => c.size === 40).length, area: r2(area), outdoor: r2((d.decks?.length ? d.decks : d.rooms.filter(r => r.outdoor)).reduce((s, r) => s + rectArea(r.rect), 0)),
    beds: has('bedroom') + has('kids'), baths: has('bath'), sleeps: d.sleeps ?? 0, levels: new Set(cs.map(c => Math.round(c.y / H))).size, size: [r2(hi[0] - lo[0]), r2(hi[2] - lo[2]), r2(hi[1])], cost: d.cost ?? null,
    boxes: cs.filter(c => !c.cell?.n).map(c => ({ x: c.x, y: c.cell?.foot ?? c.y, z: c.z, w: cw(c), d: cd(c), color: c.color ?? d.palette.shell, open: !!c.open_air && !c.store, glass: !!c.link, ...(c.cell ? { h: c.size === 20 ? L20 : L40 } : {}) })), ...hat(d), ...star(d), decks: (d.decks ?? []).map(k => [...k.rect.map(r2), k.y] as [number, number, number, number, number]), shot,
    store: store(d),
  };
}

const star = (d: Design): Pick<Summary, 'star'> => { const i = (d.items ?? []).find(i => i.m === 'tree_star'); return i ? { star: [i.p[0], Math.round((i.p[1] + 2.35) * 100) / 100, i.p[2]] } : {}; };
const hat = (d: Design): Pick<Summary, 'hat'> => { const r = (d.roofs ?? []).find(r => r.type === 'hat'); return r ? { hat: [...r.rect, r.y, r.rise ?? 4] } : {}; };
export const FT = 0.3048;
export const ft2 = (m2: number) => `${Math.round(m2 / FT / FT / 5) * 5 >= 1000 ? (Math.round(m2 / FT / FT / 5) * 5).toLocaleString('en-US') : Math.round(m2 / FT / FT / 5) * 5} ft²`;
export const m2 = (a: number) => `${a < 100 ? a.toFixed(1) : Math.round(a)} m²`;
/** 11′ 3″ */
export const ftin = (m: number) => { let i = Math.round(m / FT * 12); const f = Math.floor(i / 12); i -= f * 12; return i ? `${f}′ ${i}″` : `${f}′`; };
export const metres = (m: number) => `${m.toFixed(m < 10 ? 2 : 1)} m`;
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
/** so many containers that the sums for footings, steel, wiring and pipes, made for a home, say nothing about them */ export const vast = (d: Design) => d.containers.length > 12;
/** the largest number of containers with a button of its own in the gallery; what has more shares the last one */ export const MANY = 6;
export const word = (n: number) => NUM[n] ?? String(n);
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? '' : 's'}`;
export const bedsText = (s: { beds: number }) => s.beds ? plural(s.beds, 'bedroom') : 'Studio';
/** "One 40 ft and two 20 ft containers" */
export function makeup(s: { n20: number; n40: number }) { const a: string[] = []; if (s.n40) a.push(`${word(s.n40)} 40 ft`); if (s.n20) a.push(`${word(s.n20)} 20 ft`); return `${cap(a.join(' and '))} container${(s.n20 || s.n40) === 1 ? '' : 's'}`; }
/** What the range holds and leaves out: docs/DESIGNS.md, "Cost". */
