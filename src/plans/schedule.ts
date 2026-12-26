// The list for the window maker: every window and outside door with its order size, its glass, and the way out of every bedroom.
import { h, type Kid } from '../ui/dom.ts';
import { beside, both, Draw, flow, ft, head, inch, list, mm, para, pxPerM, SCALES, table } from './base.ts';
import { clearOf, ESCAPE, KEEP, LESS, sleepers, units, type Sleep, type Unit } from './glass.ts';
import { says, slides } from './slide.ts';
import type { PlanCtx, Sheet } from './types.ts';

const IN = 0.0254, by = (a: number, b: number) => [ft(a), ' × ', ft(b), h('small', null, ` ${mm(a)} × ${mm(b)}`)], FT2 = 0.3048 ** 2, area = (m2: number) => `${(m2 / FT2).toFixed(1)} ft²`, cap = (s: string) => s[0].toUpperCase() + s.slice(1), num = (u: Unit) => u.tags.join(' and ');
/** What the bedroom needs of this window, in few words for the table. */
const NEED = { door: 'way out', any: 'way out', hinge: 'way out: hinges for escape', pair: 'way out: no post between the sashes', no: 'way out: FAILS, see the next sheet' } as const;

/** A sash that stands open, from above: what is left to climb through. */
function sash(pair: boolean): Draw {
  const s = SCALES[2], k = pxPerM(s), W = pair ? 1.23 : 0.69, g = new Draw(pair ? 470 : 300, 196, k, 34, 116), f = 0.05, d = 0.08, ln = (pair ? W / 2 : W) - f, lose = pair ? KEEP.pair / 2 : KEEP.escape; g.r(-0.09, 0, 0, d, 'thin grey'); g.r(W, 0, W + 0.09, d, 'thin grey'); g.r(0, 0, f, d, 'main white'); g.r(W - f, 0, W, d, 'main white');
  g.r(f + 0.012, d + 0.01, f + 0.06, d + 0.01 + ln * (pair ? 0.35 : 0.33), 'main white'); const a0 = pair ? lose : lose, a1 = pair ? W - lose : W - f; if (pair) g.r(W - f - 0.06, d + 0.01, W - f - 0.012, d + 0.01 + ln * 0.35, 'main white'); g.l(f, d / 2, W - f, d / 2, 'hid');
  g.dimX([0, W], g.Y(0) + 34, { out: 1, size: 8, say: () => 'size of the frame', from: g.Y(0) + 4 }); g.dimX([a0, a1], g.Y(0) + 14, { out: 1, size: 8, say: () => 'clear', from: g.Y(0) + 4 });
  g.text(8, 12, pair ? 'Two sashes without a post' : 'One sash', { size: 9.5, at: 'start', bold: true }); g.text(8, 190, pair ? `Clear: the frame less ${inch(KEEP.pair)}, in frames of 48 in and more.` : `Clear: the frame less ${inch(KEEP.hinge)}, with escape hinges ${inch(KEEP.escape)}.`, { size: 8.5, at: 'start' }); g.text(g.X(W / 2), g.Y(d) - 12, 'outside', { size: 8.5, cls: 'soft' }); return g;
}
function verdict(s: Sleep): Kid[] {
  const t = s.best; if (!t) return ['', '', '', '', h('b', null, 'FAILS: no window and no door to the outside.')]; const u = t.u, as = clearOf(u, 'hinge'), o = clearOf(u, 'any'), size = [ft(t.w), ' × ', ft(t.h), h('small', null, ` ${mm(t.w)} × ${mm(t.h)}`)], tail = [size, area(t.w * t.h), t.v === 'door' ? 'floor' : inch(t.sill, 8)];
  return [`${num(u)}: ${u.what.toLowerCase().replace(/, .*/, '')}`, ...tail, t.v === 'door' ? 'Passes: a door straight outside.' : t.v === 'any' ? 'Passes with any hinge.' : t.v === 'hinge' ? `Passes only with hinges made for escape. With ordinary ones ${inch(o.w)} is left, ${o.w < ESCAPE.w ? 'too narrow' : `only ${area(o.w * o.h)}`}.` : t.v === 'pair' ? [h('b', null, `Fails as drawn: `), `with a post between the sashes ${inch(as.w)} is left of each. Passes as two sashes that close on each other without a post (French casement).`] : h('b', null, `FAILS: ${t.lacks}.`)];
}
export function schedule(c: PlanCtx, from: number): Sheet[] {
  const U = units(c), S = sleepers(c); if (!U.length) return []; const best = new Map(S.map(s => [s.best?.u, s] as const)), glass = U.filter(u => u.safe.length), low = U.filter(u => u.falls), no = [`A${from}`, `A${from + 1}`];
  const D = slides(c), note = (u: Unit): Kid => { const s = best.get(u), g = D.find(q => q.u === u); return [u.entry ? 'front door' : '', u.to && u.from !== 'wall' ? `to ${u.to}` : '', s && s.best!.v !== 'door' ? NEED[s.best!.v] : s ? 'way out' : '', u.falls ? 'opening limiter' : '', g ? says(g) : ''].filter(Boolean).join('; '); };
  const row = (u: Unit): Kid[] => [num(u), u.room, u.what, by(u.w, u.h), D.some(g => g.u === u && !g.boxed) ? ['leaf ', by(u.w + 4 * IN, u.h + IN)] : by(u.w - LESS, u.h - LESS), u.sill < 0.01 ? 'floor' : [inch(u.sill), h('small', null, ` ${mm(u.sill)}`)], u.panes.length ? u.safe.length ? cap(u.safe.join(', ')) : 'no' : '', note(u)];
  const other = S.filter(s => !s.bedroom), fail = S.filter(s => s.bedroom && (!s.best || s.best.v === 'no')), pair = S.filter(s => s.best?.v === 'pair');
  return [
    { no: no[0], title: 'Windows and doors', body: flow(table(['No.', 'Room', 'What', 'Clear hole, width × height', 'To order, width × height', 'Sill', 'Safety glass', 'Notes'], U.map(row), { cls: 'glass' }), list([
      ['The numbers are those of the cutting sheets. ', U.some(u => u.from === 'link') ? 'Numbers with a g stand in the frames of the glass rooms, not in steel. ' : null, U.some(u => u.from === 'wall') ? 'D numbers stand in inside walls. ' : null, 'Ways through without a door are not listed.', D.length ? ` ${D.length === 1 ? 'One door slides' : `${D.length} doors slide`} between two boxes; the sheet with the rules for inside walls says how to hang ${D.length === 1 ? 'it' : 'them'}.` : null],
      `To order: ${inch(LESS)} less than the clear hole both ways, for foam and shims. Give the maker both sizes. A window without "casement" or "awning" does not open.`,
      'The sill is the lower edge of the clear hole over the finished floor.', glass.length ? `Tempered (or laminated) glass, with the maker's mark in the corner of each pane: ${glass.length} of ${U.filter(u => u.panes.length).length}. The reasons stand on the next sheet.` : null,
      'Ask for glass and frames of U 0.30 or lower: that is what the 2021 energy code asks in zones 3 to 7, and in zone 3 glass with SHGC 0.25 or less. Lower still helps: the walls of bare steel lose more than the code likes (sheet "The whole home against the energy code"). The steel frame behind them is a cold bridge: pack it with foam tape and foam before the lining closes.',
    ].filter(Boolean) as Kid[])), foot: 'Measure every hole in the finished steel before you order. Handles, screens and the side of the hinges are for you to choose; the model shows one way.' },
    { no: no[1], title: 'Ways out of the bedrooms, and safety glass', body: flow(
      fail.length || pair.length ? para(h('b', null, fail.length ? `Before anything is cut: ${fail.map(s => s.room.name).join(', ')} ${fail.length === 1 ? 'has' : 'have'} no way out that passes. ` : ''), pair.length ? `${pair.length === 1 ? 'One room passes' : `${pair.length} rooms pass`} only with another window than the model shows: ${pair.map(s => s.room.name).join(', ')}.` : null) : null,
      table(['Room', 'Best way out', 'Clear when open', 'Area', 'Sill', 'Against IRC R310'], S.map(s => [s.bedroom ? s.room.name : `${s.room.name} (a bed stands there)`, ...verdict(s)]), { cls: 'glass' }),
      beside('300px 470px', sash(false).node('One sash that stands open', { fit: true }), sash(true).node('Two sashes without a post', { fit: true })),
      beside('1fr 1fr', h('div', null, head('A way out of every bedroom'), list([
        `Every room to sleep in needs one window or outside door that opens without key or tool to at least ${area(ESCAPE.area)} clear, ${both(ESCAPE.h, 2)} high and ${both(ESCAPE.w, 2)} wide, not more than ${both(ESCAPE.sill, 2)} over the floor. At ground level 5.0 ft² are enough. A way through another room or a glass room does not count.`,
        `An open sash fills part of its frame. The sums here use one maker's list: width less ${inch(KEEP.hinge)} with ordinary hinges and ${inch(KEEP.escape)} with escape hinges, height less ${inch(KEEP.high)}. Others differ. Have the maker write the clear opening on the order.`,
        other.length ? 'Rooms with a bed that are not called bedrooms are in the table too: the building office will ask about them.' : null,
      ].filter(Boolean)), low.length ? [head('Low windows over a drop'), list([`${low.map(num).join(', ')}: the sash begins under 24 in and the ground lies more than 6 ft below. The code wants a limiter that stops it at 4 in and lets go for escape.`])] : null), h('div', null, head('Where the glass must be safety glass'), list([
        'In every door, hinged, sliding or folding.', 'Beside a door: within 24 in of its edges, when the glass begins under 60 in.', 'Large panes: over 9 ft², beginning under 18 in and ending over 36 in from the floor.', 'By a tub, shower, sauna or hot tub: within 60 in of it, beginning under 60 in.', 'By a stair: within 36 in of the steps, or 60 in of its foot, beginning under 36 in over them.',
        'The table counts on the safe side: a pane near a door is listed whatever way the door swings, and one listed pane makes the whole window safety glass.',
      ])))), foot: 'R310, R308.4 and R312.2 of the International Residential Code as building offices print them. States and towns change them: ask yours before you order.' },
  ];
}
