// The eye: how bright and how warm the picture is developed. It reads the light that falls on the place where the camera stands (as a photographer does with
// a hand-held meter), not the picture, so nothing pumps while the camera turns. post.ts adds a small correction from the picture itself.
import * as THREE from 'three';
import type { Ctx } from '../state';
import * as lighting from './lighting';
import { outside } from '../world/sky';
type Room = lighting.RoomLight;
const lum = (c: THREE.Color) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
// linear sRGB to cone response (Hunt, Pointer, Estevez) and back: white balance happens there, as in a camera
const M = new THREE.Matrix3().set(0.4002, 0.7076, -0.0808, -0.2263, 1.1653, 0.0457, 0, 0, 0.9182).multiply(new THREE.Matrix3().set(0.4124, 0.3576, 0.1805, 0.2126, 0.7152, 0.0722, 0.0193, 0.1192, 0.9505)), Mi = M.clone().invert();
/** Light on things in the open at a clear noon (sky and sun together). */
const NOON = 3.4;
/** Mean light in a room with good windows at that hour. */
const ROOM = 0.32;
/** Stops the eye opens for a room that is `gap` stops darker than that. It follows only in part: most of the way by day, less from dusk on, so that evening looks like evening. How strong
 *  lamps and fires are next to the daylight is settled in gi.rs; how bright the picture gets is settled here and nowhere else. */
const indoors = (gap: number, dark: number) => gap * (gap < 0 ? 1 : THREE.MathUtils.lerp(0.85, 0.62, THREE.MathUtils.smoothstep(dark, 1.5, 4)));

export class Eye {
  /** stops to add so that a mid grey thing standing here comes out mid grey */ ev = 0; /** white balance, linear sRGB to linear sRGB */ white = new THREE.Matrix3(); /** how far eyes would have gone over to night vision, 0 to 1 */ rods = 0; /** 1 inside a room, 0 outside, moving slowly between */ inside = 0;
  private jump = true; private hue = new THREE.Color(1, 1, 1); private seen = new WeakMap<Room, { v: number; c: THREE.Color }>(); private room: Room | null = null;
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
    let ev = Math.log2(Math.PI / Eo) + 0.45 * (1 - THREE.MathUtils.smoothstep(dark, 3, 5.5)) - 0.09 * Math.min(dark, 3) - 0.25 * Math.max(0, dark - 3) - 0.25 * THREE.MathUtils.smoothstep(dark, 4.5, 6); this.rods = o.night * (1 - this.inside); const w = new THREE.Color(1, 1, 1).lerp(air.multiplyScalar(1 / Eo), 0.5 - 0.4 * THREE.MathUtils.smoothstep(dark, 0.8, 2) + 0.1 * THREE.MathUtils.smoothstep(dark, 4, 6) + 0.2 * o.snow * THREE.MathUtils.smoothstep(dark, 0.8, 2) * (1 - o.night)); // snow is known to be white
    if (this.room && this.inside > 0) { const E = Math.max(0.0012, this.room.probeLum.value), k = this.inside; ev += (Math.log2(Math.PI / ROOM) - 0.25 + indoors(Math.log2(ROOM / E), dark) - ev) * k; w.lerp(new THREE.Color(1, 1, 1).lerp(this.roomColour(this.room), 0.5 * (1 - THREE.MathUtils.smoothstep(dark, 6.5, 9))), k); } // at night only lamps are left, and their light is balanced in the bake already
    const k = this.jump ? 1 : 1 - Math.exp(-dt / (ev < this.ev ? 0.45 : 0.8)); this.jump = false; this.ev += (ev - this.ev) * k; this.hue.lerp(w, k);
    const a = new THREE.Vector3(this.hue.r, this.hue.g, this.hue.b).applyMatrix3(M), b = new THREE.Vector3(1, 1, 1).applyMatrix3(M); this.white.copy(Mi).multiply(new THREE.Matrix3().set(b.x / a.x, 0, 0, 0, b.y / a.y, 0, 0, 0, b.z / a.z)).multiply(M);
    const y = new THREE.Vector3(1, 1, 1).applyMatrix3(this.white); this.white.multiplyScalar(1 / (y.x * 0.2126 + y.y * 0.7152 + y.z * 0.0722)); // brightness is the exposure's business alone
  }
}
