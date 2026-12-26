// Closets and pantry of a home, worked out from its design file alone. The rules are those of the checker (crates/core/src/check.rs, `storage`; in words: docs/STORAGE-MODELS.md): change both together.
import { cd, cw, FT, type DContainer, type Design, type DItem, type DRoom, type Side } from './summary.ts';

/** Metres. main: hanging space of the main bedroom with its dressing room; all: of the whole home; pantry: food shelves; pantryWalkIn: in a room of its own; dressing: the main bedroom has a dressing room; bedrooms: rooms to sleep in, 0 where the only bed is in the living room or in a loft over it. */
export interface Store { main: number; all: number; pantry: number; pantryWalkIn: boolean; dressing: boolean; bedrooms: number }
/** The first number in a model's name is its width in cm. */
const width = (m: string) => +(m.split('_').find(w => /^\d+$/.test(w)) ?? 0) / 100;
export const hanging = (m: string) => /^(wardrobe_|closet_(?!shoes))/.test(m) ? width(m) : 0;
export const food = (m: string) => m.startsWith('pantry_corner') ? 1.2 : /^(k_tall_pantry|pantry_(?!door))/.test(m) ? width(m) : 0;

const faceOf = (c: DContainer, s: Side) => s === 'north' ? c.z : s === 'south' ? c.z + cd(c) : s === 'east' ? c.x + cw(c) : c.x;
/** The widest gap one can walk through from one room into the one beside it (0: none). */
function gap(d: Design, a: DRoom, b: DRoom): number {
  const box = (id: string) => d.containers.find(c => c.id === id), ca = box(a.c), cb = box(b.c); if (!ca || !cb || Math.abs(ca.y - cb.y) > 0.1 || a.outdoor || b.outdoor) return 0;
  const level = (id: string) => { const c = box(id); return c && Math.abs(c.y - ca.y) < 0.1 ? c : undefined; }, on = (p: number, q: number, v: number) => v > Math.min(p, q) && v < Math.max(p, q); let top = 0;
  for (const i of [0, 1]) for (const [p, q] of [[a, b], [b, a]]) {
    if (Math.abs(p.rect[i + 2] - q.rect[i]) > 0.25) continue; const e = (p.rect[i + 2] + q.rect[i]) / 2, j = 1 - i, v0 = Math.max(p.rect[j], q.rect[j]), v1 = Math.min(p.rect[j + 2], q.rect[j + 2]), sides: Side[] = i ? ['north', 'south'] : ['west', 'east']; let run = 0;
    for (let k = 0; k < Math.floor(Math.max(0, (v1 - v0) / 0.02)); k++) {
      const v = v0 + 0.01 + k * 0.02;
      const part = (d.partitions ?? []).some(w => level(w.c) && Math.abs(w.from[i] - w.to[i]) < 0.01 && Math.abs(w.from[i] - e) < 0.2 && (w.h ?? 3) > 1.2 && on(w.from[j], w.to[j], v) && !(w.openings ?? []).some(o => o.type !== 'window' && o.type !== 'fixed' && on(o.span[0], o.span[1], v)));
      const side = (c: DContainer) => sides.some(s => { const f = faceOf(c, s); return Math.abs(f - e) < 0.2 && (i ? on(c.x, c.x + cw(c), v) : on(c.z, c.z + cd(c), v)) && !(d.openings ?? []).some(o => { const n = level(o.c); return !!n && /^(open|door|slider|garage)$/.test(o.type) && sides.includes(o.side) && on(o.span[0], o.span[1], v) && (n === c ? o.side === s : o.side !== s && Math.abs(faceOf(n, o.side) - f) < 0.16); }); });
      run = part || d.containers.some(c => Math.abs(c.y - ca.y) < 0.1 && !c.open_air && side(c)) ? 0 : run + 0.02; top = Math.max(top, run);
    }
  }
  return top;
}
const holds = (r: DRoom, i: DItem, m = 0) => i.p[0] >= r.rect[0] - m && i.p[0] <= r.rect[2] + m && i.p[2] >= r.rect[1] - m && i.p[2] <= r.rect[3] + m;
export function store(d: Design): Store {
  const items = d.items ?? [], R = d.rooms, at = items.map(i => i.on === 'ground' ? -1 : i.on ? R.findIndex(r => r.id === i.on) : ((q: number) => q >= 0 ? q : R.findIndex(r => !!r.outdoor && holds(r, i)))(R.findIndex(r => !r.outdoor && holds(r, i, 0.02))));
  const long = (i: DItem, f: (m: string) => number) => f(i.m) * Math.abs(i.s?.[0] ?? 1), sum = (r: number, f: (m: string) => number) => items.reduce((s, i, k) => at[k] === r ? s + long(i, f) : s, 0), bed = (r: number) => Math.max(0, ...items.map((i, k) => at[k] !== r ? 0 : i.m.startsWith('bed_king') ? 5 : /^(bed_.*queen|murphy_)/.test(i.m) ? 4 : i.m.startsWith('bed_double') ? 3 : /^(bed_|bunk_)/.test(i.m) ? 1 : 0));
  const inside = R.map((_, i) => i).filter(i => !R[i].outdoor), sleeps = inside.filter(i => /^(bedroom|kids|loft)$/.test(R[i].type) || bed(i) > 0), dressing = (r: DRoom) => r.type === 'closet' || /dressing|closet|wardrobe/i.test(r.name), area = (r: number) => (R[r].rect[2] - R[r].rect[0]) * (R[r].rect[3] - R[r].rect[1]);
  const doors = inside.filter(r => !sleeps.includes(r) && R[r].type !== 'kitchen' && (dressing(R[r]) || R[r].type !== 'bath')).map(r => ({ r, to: sleeps.filter(s => gap(d, R[r], R[s]) >= (dressing(R[r]) ? 0.55 : 1.3)) }));
  const reach = (s: number) => sum(s, hanging) + doors.filter(x => x.to.includes(s)).reduce((v, x) => v + sum(x.r, hanging), 0), main = [...sleeps].sort((a, b) => bed(b) - bed(a) || +(R[b].type === 'bedroom') - +(R[a].type === 'bedroom') || reach(b) - reach(a) || area(b) - area(a))[0];
  const all = (f: (m: string) => number) => items.reduce((s, i, k) => at[k] >= 0 && !R[at[k]].outdoor ? s + long(i, f) : s, 0), cm = (v: number) => Math.round(v * 100) / 100;
  return { main: main === undefined ? 0 : cm(reach(main)), all: cm(all(hanging)), pantry: cm(all(food)), pantryWalkIn: inside.some(r => /pantry/i.test(R[r].name) && sum(r, food) > 0.895), dressing: main !== undefined && doors.some(x => x.to.includes(main) && dressing(R[x.r]) && sum(x.r, hanging) > 0), bedrooms: sleeps.some(i => /^(bedroom|kids)$/.test(R[i].type)) ? sleeps.length : 0 };
}

/** Whole feet, as people say it: "13 ft"; half feet below five. */
const feet = (m: number) => { const f = m / FT; return `${f < 5 ? Math.round(f * 2) / 2 : Math.round(f)} ft`.replace('.5', '½').replace(/^0½/, '½'); };
export function closetText(s: Store) {
  if (!s.all) return 'None'; if (!s.bedrooms) return feet(s.all); const room = s.bedrooms > 1 ? 'the main bedroom' : 'the bedroom';
  return s.main ? `${feet(s.main)} in ${room}${s.dressing ? '’s dressing room' : ''}${s.all - s.main > 0.1 ? `, ${feet(s.all)} in all` : ''}` : `${feet(s.all)}, none in ${room}`;
}
export const pantryText = (s: Store) => !s.pantry ? 'None' : s.pantryWalkIn ? `Walk-in, ${feet(s.pantry)} of shelves` : `${feet(s.pantry)} wide`;
/** The two rows for the lists of facts. */
export const storeRows = (s: Store): [string, string][] => [['Closets', closetText(s)], ['Pantry', pantryText(s)]];
