// Rain and snow: what falls (weather-fall.ts), where it may fall (weather-shelter.ts), what it does to surfaces (engine/surface-weather.ts).
import * as THREE from 'three';
import type { Home } from '../house/home';
import type { Biome, Conditions, Ctx, PrecipitationLike } from '../state';
import { settings } from '../engine/quality';
import { around, falling as rainNow, melt } from '../engine/surface-weather';
import { shared } from '../engine/lighting';
import { veg } from './veg-material';
import { setWaterWeather } from './water';
import { air, Falling, MAX_LAMPS, MAX_ROOMS } from './weather-fall';
import { GlassWeather } from './weather-glass';
import { Shelter, WX_LAYER } from './weather-shelter';
import { DEPTH, SnowLayer } from './weather-snow';

const AROUND: Record<Biome, [number, number]> = { forest: [0.55, 0.16], creek: [0.42, 0.22], lake: [0.16, 0.35], meadow: [0.14, 0.35], desert: [0.06, 0.6], ozark: [0.5, 0.2], buffalo: [0.4, 0.22], aspen: [0.3, 0.25], redrock: [0.12, 0.45], hillside: [0.4, 0.22] };
const LUX = 1 / 15000; // light units per lux, as in crates/core/src/gi.rs
export class Precipitation implements PrecipitationLike {
  shelter: Shelter; /** the cars' place (extras/parking.ts) has a snow layer of its own, so that the home's keeps its fineness */ private parkEye: Shelter; private parkSnow: SnowLayer; private parked = 0; private parkHome: Home | null = null; fall = new Falling(); glass: GlassWeather; snow: SnowLayer; private home: Home | null = null; private panes: { p: THREE.Vector3; n: THREE.Vector3; area: number; room: number }[] = []; private outs: { p: THREE.Vector3; c: THREE.Color }[] = []; private pits: THREE.Vector3[] = []; private t = 0; private lampAge = 0;
  constructor(private ctx: Ctx) { this.shelter = new Shelter(ctx.renderer); this.glass = new GlassWeather(ctx.renderer); this.snow = new SnowLayer(this.shelter); this.snow.onEaves = e => this.eaves(e); this.parkEye = new Shelter(ctx.renderer, false); this.parkSnow = new SnowLayer(this.parkEye); ctx.scene.add(this.parkSnow.group); ctx.scene.add(this.fall.group, this.snow.group); ctx.camera.layers.enable(WX_LAYER); }
  setHome(h: Home | null) {
    this.home = h; this.panes = []; this.outs = []; this.pits = (h?.info.lamps ?? []).filter(l => l.fire && (l.room < 0 || h!.info.rooms[l.room]?.outdoor)).slice(0, 3).map(l => new THREE.Vector3(...l.p)); this.glass.setHome(h); this.snow.setHome(h); this.fall.setEaves(null); const dry = (h?.info.rooms ?? []).filter(r => !r.outdoor).slice(0, MAX_ROOMS); air.uRoomN.value = dry.length; dry.forEach((r, i) => { air.uRoomA.value[i].set(...r.lo); air.uRoomB.value[i].set(...r.hi); }); if (!h) { this.shelter.set(null); return; } this.parked = -1; this.shelter.set(h.group); /* and the parking when it is built: park() */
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
  /** Called when everything must be at rest at once (a new home, a test picture). */
  async prepare() { this.park(); if (this.ctx.state.weather === 'rain' && this.ctx.state.season === 'summer' && this.glass.empty) this.glass.warm(); await this.layer(); }
  /** The snow layer and the eaves for the drips: made when the first weather comes that needs them. */
  private async layer() { const s = this.ctx.state; if (this.home && (s.season === 'winter' || s.weather === 'rain')) { const q = settings(this.ctx).extras; await Promise.all([this.snow.build(this.home, q), this.parkHome && s.season === 'winter' ? this.parkSnow.build(this.parkHome, q) : null]); } }
  /** Has a place for cars been built, changed or taken away? Then rain and snow look again. */
  private park() {
    const g = this.ctx.scene.getObjectByName('parking'), v = g?.userData.box ? g.userData.version as number : 0; if (v === this.parked || !this.home) return; this.parked = v; this.parkHome = v ? { group: g, info: { items: [], panes: [], rooms: [], lamps: [], atlas: [1, 1], ground: { rect: [0, 0, 0, 0], atlas: [0, 0, 0, 0] } } } as unknown as Home : null; this.parkSnow.setHome(this.parkHome); this.parkEye.set(v ? g! : null); this.shelter.set(this.home.group, v ? [g!] : []);
  }
  /** Drips let go every few centimetres along the eaves, more where the edge collects water. */
  private eaves(e: Float32Array) { const p: number[] = []; for (let i = 0; i < e.length; i += 7) { if (e[i + 5] < 0.35) continue; const r = Math.sin(e[i] * 91.7 + e[i + 2] * 57.3) * 43758.5, h = r - Math.floor(r); if (h > (e[i + 1] > 2 ? 0.28 : 0.08)) continue; p.push(e[i] + e[i + 3] * 0.006, e[i + 1] - 0.012, e[i + 2] + e[i + 4] * 0.006, h * 37 % 1, e[i + 1] - e[i + 5] < 0.02 ? -1000 : e[i + 1] - e[i + 5]); } this.fall.setEaves(new Float32Array(p.slice(0, 5 * 1300))); }
  update(dt: number, c: Conditions) {
    this.t += dt; this.shelter.update(Math.min(dt, 0.05)); const { camera, state } = this.ctx, on = !state.wire; const u = veg.uWind.value, L = Math.hypot(u.x, u.y) || 1, gust = 1 + 0.22 * Math.sin(this.t * 0.7) * Math.sin(this.t * 0.31 + 1), sp = c.wind * 5; const wx = u.x / L * sp, wz = u.y / L * sp; rainNow.uRain.value = c.rain; around.uAround.value.fromArray(AROUND[state.biome]); setWaterWeather(c.rain, u.x / L * c.wind, u.y / L * c.wind);
    if (Math.max(c.rain, c.snowfall, c.wet, c.snow) > 0.004) { const s = c.rain >= c.snowfall ? 7.5 : 0.95 / 0.55; this.shelter.setSlope(wx / s, wz / s); air.uTime.value = shared.time.value; for (let i = 0; i < 6; i++) air.uSky.value[i].copy(c.light.sky[i]); const hpx = this.ctx.renderer.domElement.height || 1080; air.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / hpx; if ((this.lampAge += dt) > 0.25 || dt > 0.015) { this.lampAge = 0; this.lamps(c); } }
    for (let i = 0; i < 3; i++) { const q = this.pits[i]; melt.uMelt.value[i].set(q?.x ?? 0, q?.z ?? 0, 0.62, q ? Math.min(1, c.light.fire * 1.5) : 0); }
    const land = this.ctx.world() as { snowDepth?: number; snowPatchy?: number } | null; melt.uLay.value.set(Math.min(1.2, (land?.snowDepth ?? DEPTH) / DEPTH), land?.snowPatchy ?? 0);
    void this.layer(); this.snow.update(c.snow, on); this.parkSnow.update(c.snow, on); const cold = Math.max(0, c.snow * 1.6 - 0.6), q = settings(this.ctx); this.glass.extras = q.extras; this.glass.update(dt, camera, c.rain, c.wet, cold * 0.8, Math.max(cold * 0.9, c.rain * 0.35), on);
    this.fall.share = q.drops; this.fall.update(dt, camera, c.rain, c.snowfall, wx * gust, wz * gust, on);
  }
}
