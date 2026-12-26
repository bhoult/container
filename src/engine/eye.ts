// The eye: how bright and how warm the picture is developed. It reads the light that falls on what the camera looks at (as a photographer does with a hand-held
// meter), not how pale or dark things are, so nothing pumps when a white wall comes into view. Outdoors that is one number. Indoors every room has its own: post.ts finds
// out which rooms take up how much of the picture and mixes their light, so that the exposure is already right for the next room while one still stands in its doorway.
// post.ts also adds a small correction from the picture itself.
import * as THREE from 'three';
import type { Ctx } from '../state';
import * as lighting from './lighting';
import { KEEPS, outside } from '../world/sky';
type Room = lighting.RoomLight;
const GREY = new THREE.Color(1, 1, 1), lum = (c: THREE.Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
// linear sRGB to cone response (Hunt, Pointer, Estevez) and back: white balance happens there, as in a camera
const M = new THREE.Matrix3().set(0.4002, 0.7076, -0.0808, -0.2263, 1.1653, 0.0457, 0, 0, 0.9182).multiply(new THREE.Matrix3().set(0.4124, 0.3576, 0.1805, 0.2126, 0.7152, 0.0722, 0.0193, 0.1192, 0.9505)), Mi = M.clone().invert();
const list = (m: THREE.Matrix3) => m.elements.map(v => v.toFixed(6)).join(', ');
/** White balance for light of the colour w. Brightness stays: that is the exposure's business alone. */
export const BALANCE = /* glsl */`const mat3 CONE = mat3( ${list(M)} ), RGB = mat3( ${list(Mi)} );
    vec3 balance( vec3 c, vec3 w ) { vec3 one = CONE * vec3( 1.0 ), k = one / ( CONE * w ); return RGB * ( k * ( CONE * c ) ) / dot( RGB * ( k * one ), vec3( 0.2126, 0.7152, 0.0722 ) ); }`;
/** So many rooms can be told apart in the picture. */
export const ROOMS = 24;
/** Light on things in the open at a clear noon (sky and sun together). */
const NOON = 3.4;
/** Mean light in a room with good windows at that hour. */
export const ROOM = 0.32;
/** Share of the way that the eye follows when a room is darker than that: most of it by day, less from dusk on, so that evening looks like evening. How strong
 *  lamps and fires are next to the daylight is settled in gi.rs; how bright the picture gets is settled here and nowhere else. */
const follows = (dark: number) => THREE.MathUtils.lerp(0.85, 0.62, THREE.MathUtils.smoothstep(dark, 1.5, 4));

export class Eye {
  /** stops to add so that a mid grey thing comes out mid grey, in the open or in a room with ROOM light; what the rooms in view add to it is worked out in post.ts */ ev = 0; /** colour of the light outdoors that is taken for white */ hue = new THREE.Color(1, 1, 1);
  /** the rooms: boxes, and for each the colour of its light and in w how strong it is, 1 for the brightest (`peak`) */ lo = Array.from({ length: ROOMS }, () => new THREE.Vector4()); hi = Array.from({ length: ROOMS }, () => new THREE.Vector4()); lit = Array.from({ length: ROOMS }, () => new THREE.Vector4()); count = 0; peak = 1;
  /** the room the camera stands in, counted as a small part of the picture: colour times strength, and the part */ own = new THREE.Vector4(); /** how far the eye follows a dark room */ follow = 1; /** how far the colour of a room's light is taken for white */ tint = 0.5; /** how fast the eye closes and opens for the rooms, share per frame */ close = 1; open = 1;
  /** how far eyes would have gone over to night vision, 0 to 1 */ rods = 0; /** Christmas lights are on, 0 to 1: with those before them eyes keep their sense of colour in weaker light */ festive = 0; /** 1 inside a room, 0 outside, moving slowly between */ inside = 0;
  private jump = true; private seen = new WeakMap<Room, { v: number; c: THREE.Color }>(); private room: Room | null = null;
  constructor(private ctx: Ctx) {}
  snap() { this.jump = true; }
  /** Mean colour of the light in a room, from its light volume; worked out again only when that has changed. */
  private roomColour(r: Room): THREE.Color {
    const t = r.vol[0].value; if (!t) return new THREE.Color(1, 1, 1); let s = this.seen.get(r); if (s && s.v === t.version) return s.c;
    const f = THREE.DataUtils.fromHalfFloat, m = [0, 0, 0]; r.vol.forEach((v, i) => { const d = v.value?.image.data as unknown as Uint16Array | undefined; if (d) for (let k = 0; k < d.length; k += 4) m[i] += f(d[k]); });
    const c = new THREE.Color(m[0], m[1], m[2]); const l = lum(c); if (l > 1e-9) c.multiplyScalar(1 / l); else c.setRGB(1, 1, 1); this.seen.set(r, s = { v: t.version, c }); return c;
  }
  update(dt: number) {
    const o = outside.now; if (!o) return; const L = o.light, p = this.ctx.camera.position;
    const air = new THREE.Color(0, 0, 0); for (let i = 1; i < 5; i++) air.add(L.sky[i]); air.multiplyScalar(0.14).add(L.sky[0].clone().multiplyScalar(0.45)).multiplyScalar(Math.PI).add(L.sun.clone().multiplyScalar(0.3 + 0.35 * L.sunDir.y));
    const Eo = Math.max(1e-4, lum(air)), dark = Math.max(0, Math.log2(NOON / Eo)); // stops below noon
    // the room the camera stands in; the last one is kept while the eye is still on its way out
    let here: Room | null = null; for (const r of this.ctx.home()?.rooms ?? []) if (!r.outdoor && p.x > r.lo.x - 0.1 && p.x < r.hi.x + 0.1 && p.y > r.lo.y - 0.3 && p.y < r.hi.y + 0.3 && p.z > r.lo.z - 0.1 && p.z < r.hi.z + 0.1) { here = r; break; } if (here) this.room = here;
    const door = (lighting.shared as Record<string, { value: unknown }>).indoor; if (door && this.jump) door.value = +!!here; /* after a jump nobody walked through a door */ const given = door?.value; const slow = 1 - Math.exp(-dt / 0.7); this.inside = typeof given === 'number' ? given : this.jump ? +!!here : this.inside + (+!!here - this.inside) * slow; if (this.jump && !here) this.room = null;
    // evening and night stay darker than day, as one remembers them; indoors much less so
    let ev = Math.log2(Math.PI / Eo) + 0.45 * (1 - THREE.MathUtils.smoothstep(dark, 3, 5.5)) - 0.09 * Math.min(dark, 3) - 0.25 * Math.max(0, dark - 3) - 0.25 * THREE.MathUtils.smoothstep(dark, 4.5, 6); this.rods = o.night * (1 - this.inside); { const { uStrN: n, uStrMean: { value: m } } = lighting.strings; this.festive = n.value ? Math.min(1, m.x * 0.2126 + m.y * 0.7152 + m.z * 0.0722) : 0; } const w = new THREE.Color(1, 1, 1).lerp(air.multiplyScalar(1 / Eo), 0.5 - 0.4 * THREE.MathUtils.smoothstep(dark, 0.8, 2) + 0.1 * THREE.MathUtils.smoothstep(dark, 4, 6) + 0.2 * o.snow * THREE.MathUtils.smoothstep(dark, 0.8, 2) * (1 - o.night)); // snow is known to be white
    const wish = KEEPS * (L.ambient ?? 0); /* light that a visitor has turned up or down is to be seen, not made up for; in a room only as far as it lives on daylight */
    ev += (Math.log2(Math.PI / ROOM) - 0.25 - ev) * this.inside + wish * (1 - this.inside * THREE.MathUtils.smoothstep(dark + (L.ambient ?? 0), 2.5, 6)); this.follow = follows(dark); this.tint = 0.5 * (1 - THREE.MathUtils.smoothstep(dark, 6.5, 9)); // at night only lamps are left, and their light is balanced in the bake already
    const part = (s: number) => this.jump ? 1 : 1 - Math.exp(-dt / s); this.close = part(0.45 + 0.35 * this.inside); this.open = part(0.8 + 0.4 * this.inside); /* from room to room more slowly than through the front door */ const k = part(ev < this.ev ? 0.45 : 0.8); this.ev += (ev - this.ev) * k; this.hue.lerp(w, k); this.survey(this.jump); this.jump = false;
  }
  /** What post.ts has to know of the rooms. */
  private survey(all: boolean) {
    const rooms = (this.ctx.home()?.rooms ?? []).filter(r => !r.outdoor).slice(0, ROOMS); this.count = rooms.length; this.peak = Math.max(0.0012, ...rooms.map(r => r.probeLum.value)); this.own.set(0, 0, 0, 0); let work = all ? ROOMS : 1;
    rooms.forEach((r, i) => { const e = Math.max(0.0012, r.probeLum.value) / this.peak, s = this.seen.get(r); if (s?.v !== r.vol[0].value?.version && work-- > 0) this.roomColour(r); const c = this.seen.get(r)?.c ?? GREY; // after a change of light one room per frame is read again
      this.lo[i].set(r.lo.x - 0.02, r.lo.y - 0.3, r.lo.z - 0.02, 0); this.hi[i].set(r.hi.x + 0.02, r.hi.y + 0.3, r.hi.z + 0.02, 0); this.lit[i].set(c.r, c.g, c.b, e); if (r === this.room) this.own.set(c.r * e, c.g * e, c.b * e, 1).multiplyScalar(0.02); });
  }
}
