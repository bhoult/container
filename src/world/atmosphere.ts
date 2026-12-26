// Sky, sun, haze and the light they give, for every season, weather and hour, moving smoothly from one to the next.
// Both ends of a change are prepared in target(); each frame then only blends: the dome, the environment map, the six-part summary, the sun, the air.
import * as THREE from 'three';
import type { AtmosphereLike, Biome, Conditions, Ctx, Hour, State, WorldLike } from '../state';
import { LOOK } from '../engine/look-settings';
import { loadSky, type Sky } from './sky-decode';
import { Dome, EnvMaker, fromBearing, lowAt, lowSky, outside, summarise, sunOf, turnTo } from './sky';
import { LOW_H, LOW_W, air, skyLow } from './haze';
import { SunShadow, setSunTaps, useSunMap } from './sun';

const LAMPS: Record<Hour, number> = { morning: 0, noon: 0, golden: 0.6, dusk: 1, night: 1 };
export function skyName(s: State) { if (s.weather !== 'sun') return s.hour === 'night' ? 'overcast_night' : s.hour === 'dusk' ? 'overcast_dusk' : 'overcast_day'; return s.season === 'winter' && s.hour === 'noon' ? 'winter_noon' : `clear_${s.hour}`; }
/** Seconds a change takes. */
export const FADE = 2.5;

/** Ground mist by place: strength per metre and depth in metres on a clear morning. */
const MIST: Record<Biome, [number, number]> = { forest: [0.009, 9], creek: [0.006, 6], lake: [0.006, 4], meadow: [0.004, 3], desert: [0, 5], ozark: [0.0025, 9], buffalo: [0.004, 5], aspen: [0.003, 4], redrock: [0.001, 5], hillside: [0.0022, 5] };
const HOUR_MIST: Record<Hour, number> = { morning: 0.5, noon: 0, golden: 0.3, dusk: 0.45, night: 0.35 };
interface Aim { snow: number; wet: number; rain: number; snowfall: number; wind: number; night: number; lamps: number; fire: number; az: number; el: number; sun: THREE.Color; sky: THREE.Color[]; clear: number[]; mist: number; depth: number; share: number; glow: number }
/** The air of a setting: extinction of clear air per metre (red, green, blue: blue goes first, so distance turns blue) and the mist. */
function airOf(s: State): Pick<Aim, 'clear' | 'mist' | 'depth' | 'share' | 'glow'> {
  const falling = s.weather === 'rain', winter = s.season === 'winter'; let clear = falling ? (winter ? [18, 19, 20] : [5, 5.5, 6.2]) : s.weather === 'cloud' ? [1.5, 1.75, 2.2] : [0.5, 0.8, 1.5]; if (s.biome === 'desert' && !falling) clear = [0.55, 0.7, 1.0];
  if (s.biome === 'aspen' || s.biome === 'redrock') clear = falling ? (winter ? [9, 9.5, 10] : [1.7, 1.9, 2.2]) : s.weather === 'cloud' ? [0.7, 0.85, 1.1] : [0.26, 0.42, 0.8]; // thin dry air: peaks stay sharp at ten kilometres, and a shower only veils them
  if ((s.biome === 'ozark' || s.biome === 'buffalo') && s.weather === 'sun') clear = winter ? [0.7, 1.05, 1.8] : [0.95, 1.45, 2.5]; // warm damp air: every ridge bluer than the one before it
  let [mist, depth] = MIST[s.biome]; mist *= HOUR_MIST[s.hour]; if (winter) mist *= 0.6; if (s.weather === 'cloud') { mist = mist * 0.7 + 0.0006; depth = Math.max(depth, 14); } if (falling) { mist = mist * 0.5 + (s.biome === 'forest' ? 0.0045 : 0.0022); depth = 28; }
  return { clear: clear.map(v => v * 1e-4), mist, depth, share: s.biome === 'forest' ? 0.35 : 0.6, glow: s.biome === 'forest' ? 0.55 : 0.8 };
}
/** What throws light up at a house is not the bare colour of the grass: decks, paths and trodden earth belong to it, and blades and leaves shine. Snow stays nearly as it is. */
const around = (g: THREE.Color) => { const l = g.r * 0.21 + g.g * 0.72 + g.b * 0.07, k = l > 0.45 ? 0.08 : 0.42; return new THREE.Color(g.r + (0.25 - g.r) * k + 0.025, g.g + (0.215 - g.g) * k + 0.025, g.b + (0.175 - g.b) * k + 0.03); };
const STRIP = 64;
/** The next drawn frame, or a tenth of a second in a tab that nobody looks at. */
const nextFrame = () => new Promise<void>(r => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
const mixN = (a: number, b: number, k: number) => a + (b - a) * k;

export class Atmosphere implements AtmosphereLike {
  sun = new THREE.DirectionalLight(0xffffff, 1); shadow: SunShadow; dome = new Dome(); private env: EnvMaker; private ends: THREE.WebGLCubeRenderTarget[] = []; private live: THREE.WebGLCubeRenderTarget | null = null;
  private from!: Aim; private to!: Aim; private now!: Aim; private t = 1; private rate = 1 / FADE; private started = false; private dirty = false; private skies: [Sky, Sky] | null = null; private rots = [0, 0]; private level = ''; private used: Sky[] = []; private box = new THREE.Box3(); private done?: () => void; private lo = [0, 0, 0]; private hi = [0, 0, 0];
  /** How much brighter or darker than usual the light of the sky and the sun is, in stops (0: as the hour and the weather give it): what is asked for, and how far it has come. Lamps, fires and Christmas lights stay as they are. */ private asked = 0; private stops = 0;
  private speck = new THREE.WebGLRenderTarget(1, 1); private blind = new THREE.PerspectiveCamera(1, 1, 0.001, 0.002); // draws nothing but the shadow maps
  conditions: Conditions = { snow: 0, wet: 0, rain: 0, snowfall: 0, wind: 0.3, night: 0, sunDir: new THREE.Vector3(0, 1, 0), sun: new THREE.Color(), light: { sky: Array.from({ length: 6 }, () => new THREE.Color(0.3, 0.3, 0.3)), sunDir: new THREE.Vector3(0, 1, 0), sun: new THREE.Color(), lamps: 0, fire: 0 }, haze: new THREE.Color(0.5, 0.55, 0.6), hazeDensity: 0.0012 };
  constructor(private ctx: Ctx) {
    const q = LOOK[ctx.quality()]; this.shadow = new SunShadow(q.shadowMap, q.shadowLand); ctx.renderer.initRenderTarget(this.shadow.map as THREE.WebGLRenderTarget); useSunMap(this.shadow.raw); this.sun.castShadow = true; (this.sun as any).shadow = this.shadow; this.env = new EnvMaker(ctx.renderer);
    ctx.scene.background = null; ctx.scene.fog = new THREE.FogExp2(0x8090a0, 0.001); ctx.scene.add(this.sun, this.sun.target, this.dome);
  }
  private async sky(name: string): Promise<Sky> { try { return await loadSky(name); } catch { return loadSky('clear_noon'); } } // only while images are still being made
  async target(s: State, world: WorldLike | null, snap: boolean) {
    const sky = await this.sky(skyName(s)); await this.bring(sky, snap || !this.started); if (this.t < 1 && this.started) { this.rate = 4; await new Promise<void>(r => { if (snap) { this.t = 1; r(); } else this.done = r; }); } // a change during a change: hurry the first one along
    const az = (world?.sunAzimuth(s.hour) ?? 150) * Math.PI / 180, rot = turnTo(sky, az), dir = new THREE.Vector3(...sky.meta.sun.dir), el = Math.asin(dir.y); const sun = sunOf(sky); if (s.hour === 'night') sun.multiplyScalar(Math.min(1, 0.0011 / Math.max(1e-6, sun.r, sun.g, sun.b))); const ground = around(world?.ground(s.season) ?? new THREE.Color(0.2, 0.2, 0.15)), tint = world?.horizon(s.season) ?? new THREE.Color(1, 1, 1);
    const sum = summarise(sky, rot, ground, tint, sun, dir.y), winter = s.season === 'winter', falling = s.weather === 'rain', dark = s.weather !== 'sun' ? 0.7 : 0;
    const aim: Aim = { snow: winter ? 1 : 0, wet: falling && !winter ? 1 : 0, rain: falling && !winter ? 1 : 0, snowfall: falling && winter ? 1 : 0, wind: falling ? 0.65 : s.weather === 'cloud' ? 0.45 : 0.28, night: s.hour === 'night' ? 1 : s.hour === 'dusk' ? 0.6 : 0, lamps: s.lamps === 'on' ? 1 : s.lamps === 'off' ? 0 : Math.max(LAMPS[s.hour], dark), fire: s.fire === 'on' ? 1 : s.fire === 'off' ? 0 : winter || s.hour === 'dusk' || s.hour === 'night' || falling ? 1 : 0, az, el, sun, sky: sum, ...airOf(s) };
    this.keep(sky); const first = !this.started; if (first || snap) { this.from = this.now = aim; this.skies = [sky, sky]; this.rots = [rot, rot]; } else { this.from = this.now; this.skies = [this.skies![1], sky]; this.rots = [turnTo(this.skies[0], az), rot]; [this.ends[0], this.ends[1]] = [this.ends[1], this.ends[0]]; }
    this.to = aim; this.conditions.light.auto = s.lamps === 'auto'; outside.now = this.conditions; const a = fromBearing(az, el); this.ends[1] = this.env.make(sky, rot, a, tint, sum[5], this.ends[1] ?? null); if (!this.ends[0]) this.ends[0] = this.env.make(sky, rot, a, tint, sum[5], null); if (!this.live) { this.live = this.env.make(sky, rot, a, tint, sum[5], null); this.ctx.scene.environment = this.live.texture; }
    this.dome.put('a', this.skies[0]); this.dome.put('b', sky); this.started = true; this.rate = 1 / FADE; this.t = first || snap ? 1 : 0; this.blend(this.t); this.dirty = true;
  }
  /** Dim or raise the light outside. It takes a moment, unless `snap`; the next update() does the rest. */
  ambient(stops: number, snap = false) { this.asked = stops; if (snap) this.stops = stops; if (snap && this.started) { this.blend(this.k); this.dirty = true; } }
  private get k() { const x = this.t; return x * x * x * (x * (6 * x - 15) + 10); }
  private coming = new Map<Sky, Promise<void>>();
  /** A sky picture is 37 MB, about 90 ms in one piece: put it into graphics memory in strips, one a frame, before the change begins. `now` when nobody is watching. */
  private bring(s: Sky, now: boolean): Promise<void> {
    if (this.used.includes(s)) return Promise.resolve(); let p = this.coming.get(s); if (p) return p;
    p = (async () => {
      const r = this.ctx.renderer, bg = s.bg, bmp = bg.image as unknown as ImageBitmap; bg.source.dataReady = now; bg.needsUpdate = true; r.initTexture(bg); r.initTexture(s.env); if (now) return;
      for (let y = 0, at = new THREE.Vector2(); y < bmp.height; y += STRIP) { const strip = await createImageBitmap(bmp, 0, y, bmp.width, Math.min(STRIP, bmp.height - y)); await nextFrame(); const t = new THREE.Texture(strip as unknown as HTMLImageElement); r.copyTextureToTexture(t, bg, null, at.set(0, y)); strip.close(); }
      bg.source.dataReady = true;
    })().finally(() => this.coming.delete(s)); this.coming.set(s, p); return p;
  }
  /** Big sky pictures leave the graphics memory when four newer ones have been used. */
  private keep(s: Sky) { this.used = [s, ...this.used.filter(x => x !== s)]; for (const x of this.used.splice(4)) { x.bg.dispose(); x.env.dispose(); } }
  /** Everything between the two ends, at k from 0 to 1. */
  private blend(k: number) {
    const a = this.from, b = this.to, c = this.conditions, L = c.light; const swap = (a.night === 1) !== (b.night === 1); // sun and moon do not turn into each other: one goes out, then the other comes up
    const at = swap ? (k < 0.5 ? 0 : 1) : k, az = mixN(a.az, b.az, at), el = mixN(a.el, b.el, at); let sun = swap ? (k < 0.5 ? a.sun.clone().multiplyScalar(1 - 2 * k) : b.sun.clone().multiplyScalar(2 * k - 1)) : a.sun.clone().lerp(b.sun, k); const n: Aim = { ...b, az, el, sun, sky: a.sky.map((q, i) => q.clone().lerp(b.sky[i], k)), clear: a.clear.map((q, i) => mixN(q, b.clear[i], k)) }; for (const f of ['snow', 'wet', 'rain', 'snowfall', 'wind', 'night', 'lamps', 'fire', 'mist', 'depth', 'share', 'glow'] as const) n[f] = mixN(a[f], b[f], k); this.now = n; /* as it is without the visitor's wish: the next change begins there */
    const level = 2 ** this.stops, sky = n.sky.map(q => q.clone().multiplyScalar(level)); sun = sun.clone().multiplyScalar(level); L.ambient = this.stops;
    c.snow = n.snow; c.wet = n.wet; c.rain = n.rain; c.snowfall = n.snowfall; c.wind = n.wind; c.night = n.night; fromBearing(az, el, c.sunDir); c.sun.copy(sun); L.sky.forEach((q, i) => q.copy(sky[i])); L.sunDir.copy(c.sunDir); L.sun.copy(sun); L.lamps = L.auto ? Math.max(n.lamps, THREE.MathUtils.smoothstep(-this.stops, 0.8, 2.8)) : n.lamps; /* who makes the day dark wants light in the windows */ L.fire = n.fire; c.haze.setRGB(0, 0, 0); for (let i = 1; i < 5; i++) c.haze.add(sky[i]); c.haze.multiplyScalar(0.25); c.hazeDensity = n.clear[1] + n.mist;
    // the dome: both skies turn so that their own sun stands where the light comes from
    const [A, B] = this.skies!, d = this.dome, turn = swap ? [turnTo(A, a.az), turnTo(B, b.az)] : [turnTo(A, az), turnTo(B, az)]; d.a.p.x = turn[0]; d.b.p.x = turn[1]; for (const [S, sl, r] of [[A, d.a, turn[0]], [B, d.b, turn[1]]] as const) sl.sun.set(...S.meta.sun.dir).applyAxisAngle(THREE.Object3D.DEFAULT_UP, r); d.u.k.value = A === B ? 1 : k; d.u.discDir.value.copy(c.sunDir); d.u.disc.value.copy(sun).multiplyScalar(60); d.u.level.value = level;
    // small sky for the haze
    const la = lowSky(A), lb = lowSky(B), q = skyLow.image.data as unknown as Uint16Array, u = [0, 0, 0], v = [0, 0, 0], half = THREE.DataUtils.toHalfFloat; for (let y = 0; y < LOW_H; y++) for (let x = 0; x < LOW_W; x++) { lowAt(la, turn[0], x, y, u); lowAt(lb, turn[1], x, y, v); const o = (y * LOW_W + x) * 4; for (let i = 0; i < 3; i++) q[o + i] = half(level * mixN(u[i], v[i], k)); q[o + 3] = 0x3c00; } skyLow.needsUpdate = true;
    const g = c.haze, z = sky[0]; air.set([...n.clear, 1 / 1500, n.mist, 1 / n.depth, 0, n.share, c.sunDir.x, c.sunDir.y, c.sunDir.z, 0.72, sun.r * n.glow, sun.g * n.glow, sun.b * n.glow, 0]); air.set([mixN(g.r, z.r, 0.35), mixN(g.g, z.g, 0.35), mixN(g.b, z.b, 0.35), 0], 24);
    const fog = this.ctx.scene.fog as THREE.FogExp2; fog.color.copy(c.haze); fog.density = 1.2 * c.hazeDensity; // for whatever reads three's own fog values
    if (this.live) this.env.blend(this.ends[0].texture, this.ends[1].texture, k, this.live, level);
  }
  /** Bring the wish of ambient() nearer. False when it is reached already. */
  private step(dt: number) { const d = this.asked - this.stops; if (!d) return false; this.stops = Math.abs(d) < 0.02 ? this.asked : this.stops + d * (1 - Math.exp(-dt / 0.12)); return true; }
  /** Call once per frame before drawing. True while the light is still moving. */
  update(dt: number) {
    const { ctx, sun, dome, conditions: c } = this; let moving = this.dirty; this.dirty = false; if (!this.started) return moving; const level = ctx.quality(); if (level !== this.level) { this.level = level; const q = LOOK[level]; this.shadow.resize(q.shadowMap, q.shadowLand); setSunTaps(q.shadowSearch, q.shadowFilter); }
    if (this.t < 1) { this.t = Math.min(1, this.t + dt * this.rate); this.step(dt); this.blend(this.k); moving = true; if (this.t >= 1) { this.done?.(); this.done = undefined; } } else if (this.step(dt)) { this.blend(this.k); moving = true; } dome.u.time.value += dt; dome.visible = !ctx.state.wire;
    const h = ctx.home(); if (h) { const { lo, hi } = h.info; this.box.min.set(lo[0] - 1.2, Math.min(-0.3, lo[1]), lo[2] - 1.2); this.box.max.set(hi[0] + 1.2, hi[1] + 0.6, hi[2] + 1.2); air.set([lo[0], lo[1], lo[2], 1, hi[0], hi[1], hi[2], 0], 16); const p = ctx.scene.getObjectByName('parking')?.userData.box as THREE.Box3 | undefined; if (p) this.box.union(p); /* the cars' place gets shadows as fine as the home's */ } else { this.box.min.set(-6, 0, -4); this.box.max.set(6, 4, 4); air[19] = 0; }
    sun.color.copy(c.sun); const m = this.box.getCenter(sun.target.position); sun.position.copy(m).addScaledVector(c.sunDir, 80); this.shadow.aim(c.sunDir, this.box, ctx.camera.position, c.sun.r + c.sun.g + c.sun.b > 1e-4, moving || !dt);
    if (!dt) { const r = ctx.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.speck); r.render(ctx.scene, this.blind); r.setRenderTarget(old); } // settling: the room probes are taken before the first frame is drawn and need shadows
    return moving;
  }
}
