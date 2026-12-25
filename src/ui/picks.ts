// What one of the two likes and has noted, as a link for the other one's phone or computer. It stands behind the # of the address, which browsers keep to themselves: nothing of it reaches the server.
import type { Ui } from './ui';
import { h } from './dom';

export const LONGEST = 500;
interface Sent { n: string; l: string[]; t: Record<string, string> }
const pack = (o: Sent) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(s: string): Sent | null {
  try { const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); if (typeof o?.n !== 'string' || !o.n.trim() || !Array.isArray(o.l)) return null; const t: Record<string, string> = {}; for (const [k, v] of Object.entries(o.t ?? {})) if (typeof v === 'string' && v.trim()) t[k] = v.slice(0, LONGEST); return { n: o.n.trim().slice(0, 24), l: o.l.filter((x: unknown) => typeof x === 'string'), t }; } catch { return null; }
}
export function picksLink(ui: Ui, i: number) {
  const t: Record<string, string> = {}; for (const s of ui.list) { const v = ui.notes(s.id)[i]; if (v) t[s.id] = v; }
  const u = new URL(location.pathname, location.href); u.hash = `picks=${pack({ n: ui.names.get()[i], l: ui.list.filter(s => ui.likes(s.id)[i]).map(s => s.id), t })}`; return u.href;
}
/** Puts what a link brought into the half of the heart that belongs to its sender. That half is replaced, the other one stays as it is. */
export function takePicks(ui: Ui, hash: string): { text: string; undo?: () => void } | null {
  const m = /^#picks=([\w-]+)$/.exec(hash); if (!m) return null; const got = unpack(m[1]); if (!got) return { text: 'This link is damaged. Ask for a new one.' };
  const names = ui.names.get(), used = (i: number) => ui.list.some(s => ui.likes(s.id)[i] || ui.notes(s.id)[i]), same = names.findIndex(n => n.toLowerCase() === got.n.toLowerCase()); const at = same >= 0 ? same : !names[1] && !used(1) ? 1 : !names[0] && !used(0) ? 0 : !names[1] ? 1 : !names[0] ? 0 : -1;
  if (at < 0) return { text: `These are the picks of ${got.n}, but the halves here belong to ${names[0]} and ${names[1]}. Change one of the names to ${got.n} and open the link again.` };
  const was = ui.half(at), before = [...names] as [string, string], l = got.l.filter(id => ui.find(id)); const next = [...names] as [string, string]; next[at] = got.n; ui.names.set(next); ui.setHalf(at, { likes: l, notes: got.t }); const n = Object.keys(got.t).filter(id => ui.find(id)).length;
  return { text: `${got.n} likes ${l.length === 1 ? 'one home' : `${l.length || 'no'} homes`}${n ? ` and has written ${n === 1 ? 'a note' : `${n} notes`}` : ''}. That is here now.`, undo: () => { ui.names.set(before); ui.setHalf(at, was); } };
}
/** The notes of both for one home, read only. */
export const noteLines = (ui: Ui, id: string) => ui.notes(id).map((v, i) => v ? h('p', { class: `noted h${i}` }, h('b', null, ui.who(i)), ' ', v) : null).filter(Boolean) as HTMLElement[];
