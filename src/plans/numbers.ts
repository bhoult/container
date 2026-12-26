// The numbers of the steel sheets. Which of them a home has depends on the home, so every sheet asks here before it sends people to another.
import { bearing } from './bearing.ts';
import { stacks } from './upright.ts';
import type { PlanCtx } from './types.ts';

export type Key = 'buy' | 'loads' | 'work' | 'hand' | 'on' | 'tower' | 'wood' | 'stair' | 'flue';
type C = Pick<PlanCtx, 'd' | 'core'>;
const HAS: Record<Key, (c: C) => boolean> = {
  buy: () => true, loads: () => true, work: () => true, hand: () => true,
  /* terraces, solar panels, glass links */ on: c => { const d = c.d as unknown as { decks?: { on_roof?: boolean }[]; items?: { m: string }[]; roofs?: { solar?: unknown[] }[] }; return (d.decks ?? []).some(k => k.on_roof) || (d.items ?? []).some(i => /^solar_/.test(i.m)) || (d.roofs ?? []).some(r => r.solar?.length) || c.d.containers.some(k => k.link); },
  tower: c => stacks(c).length > 0, wood: c => bearing(c).roofs.some(l => l.area > 1), stair: c => ((c.d as unknown as { items?: { m: string }[] }).items ?? []).some(i => /^stair_/.test(i.m) && i.m !== 'stair_tower'), flue: c => c.core.flues.length > 0 };
const KEYS = Object.keys(HAS) as Key[];
export const sheet = (c: C, key: Key) => { if (!HAS[key](c)) throw new Error(`plans: ${c.d.name} has no sheet about ${key}`); return `S${KEYS.filter(k => HAS[k](c)).indexOf(key) + 1}`; };
export const hasSheet = (c: C, key: Key) => HAS[key](c);
