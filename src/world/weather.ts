// Rain and snow: what falls (weather-fall.ts), where it may fall (weather-shelter.ts), what it does to surfaces (engine/surface-weather.ts).
import * as THREE from 'three';
import type { Home } from '../house/home';
import type { Conditions, Ctx, PrecipitationLike } from '../state';
import { settings } from '../engine/quality';
import { adopt, falling as rainNow } from '../engine/surface-weather';
import { shared } from '../engine/lighting';
import { veg } from './veg-material';
import { setWaterWeather } from './water';
import { air, Falling, MAX_LAMPS } from './weather-fall';
import { Shelter, WX_LAYER } from './weather-shelter';

const LUX = 1 / 15000; // light units per lux, as in crates/core/src/gi.rs
export class Precipitation implements PrecipitationLike {
  shelter: Shelter; fall = new Falling(); private home: Home | null = null; private panes: { p: THREE.Vector3; n: THREE.Vector3; area: number; room: number }[] = []; private outs: { p: THREE.Vector3; c: THREE.Color }[] = []; private t = 0; private lampAge = 0;
  constructor(private ctx: Ctx) { this.shelter = new Shelter(ctx.renderer); ctx.scene.add(this.fall.group); ctx.camera.layers.enable(WX_LAYER); }
  setHome(h: Home | null) {
    this.home = h; this.panes = []; this.outs = []; if (!h) { this.shelter.set(null); return; } adopt(h.group, r => !!h.rooms[r]?.outdoor); this.shelter.set(h.group);
    for (const q of h.info.panes) { const a = new THREE.Vector3(...q.a), b = new THREE.Vector3(...q.b), d = b.clone().sub(a); const w = Math.hypot(d.x, d.z); this.panes.push({ p: a.clone().add(b).multiplyScalar(0.5), n: new THREE.Vector3(...q.n), area: Math.abs(w * d.y), room: q.room }); }
    for (const l of h.info.lamps) if (!l.fire && (l.room < 0 || h.info.rooms[l.room]?.outdoor)) this.outs.push({ p: new THREE.Vector3(...l.p), c: new THREE.Color(1, 0.72, 0.42).multiplyScalar(l.lm * LUX / (4 * Math.PI)) });
  }
  /** The lights that rain and flakes pass through: lit windows and lamps outside, the nearest ones first. */
  private lamps(c: Conditions) {
    const h = this.home; let n = 0; if (h) {
      const cam = this.ctx.camera.position, warm = new THREE.Color(1.25, 0.94, 0.62), k = Math.min(1, c.light.lamps * 1.5); const all = [...this.panes.filter(q => h.rooms[q.room]).map(q => ({ p: q.p, d: q.n, a: q.area, c: new THREE.Color(1, 1, 1).lerp(warm, k).multiplyScalar(h.rooms[q.room].probeLum.value / Math.PI) })), ...(c.light.lamps > 0 ? this.outs.map(o => ({ p: o.p, d: undefined, a: 0, c: o.c.clone().multiplyScalar(c.light.lamps) })) : [])].sort((a, b) => a.p.distanceToSquared(cam) - b.p.distanceToSquared(cam));
      for (const l of all) { if (n >= MAX_LAMPS) break; air.uLampP.value[n].set(l.p.x, l.p.y, l.p.z, l.a); if (l.d) air.uLampD.value[n].copy(l.d); air.uLampC.value[n].copy(l.c); n++; }
    } air.uLampN.value = n;
  }
  update(dt: number, c: Conditions) {
    this.t += dt; const { camera, state } = this.ctx, on = !state.wire; const u = veg.uWind.value, L = Math.hypot(u.x, u.y) || 1, gust = 1 + 0.22 * Math.sin(this.t * 0.7) * Math.sin(this.t * 0.31 + 1), sp = c.wind * 5; const wx = u.x / L * sp, wz = u.y / L * sp; rainNow.uRain.value = c.rain; setWaterWeather(c.rain, u.x / L * c.wind, u.y / L * c.wind);
    if (c.rain > 0.004 || c.snowfall > 0.004) { const s = c.rain >= c.snowfall ? 7.5 : 0.95 / 0.55; this.shelter.setSlope(wx / s, wz / s); air.uTime.value = shared.time.value; for (let i = 0; i < 6; i++) air.uSky.value[i].copy(c.light.sky[i]); const hpx = this.ctx.renderer.domElement.height || 1080; air.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / hpx; if ((this.lampAge += dt) > 0.25 || dt > 0.015) { this.lampAge = 0; this.lamps(c); } }
    this.fall.share = settings(this.ctx).drops; this.fall.update(dt, camera, c.rain, c.snowfall, wx * gust, wz * gust, on);
  }
}
