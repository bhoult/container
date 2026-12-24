// The sky, the sun and the light they give. First version: one sky at a time, sun shadows round the house.
import * as THREE from 'three';
import type { AtmosphereLike, Conditions, Ctx, Hour, State, WorldLike } from '../state';
import { dressSky, loadSky } from './sky';
const LAMPS: Record<Hour, number> = { morning: 0, noon: 0, golden: 0.6, dusk: 1, night: 1 };
export function skyName(s: State) { if (s.weather !== 'sun') return s.hour === 'night' ? 'overcast_night' : s.hour === 'dusk' ? 'overcast_dusk' : 'overcast_day'; return s.season === 'winter' && s.hour === 'noon' ? 'winter_noon' : `clear_${s.hour}`; }
export class Atmosphere implements AtmosphereLike {
  sun = new THREE.DirectionalLight(0xffffff, 1); private pm: THREE.PMREMGenerator; private dirty = false;
  conditions: Conditions = { snow: 0, wet: 0, rain: 0, snowfall: 0, wind: 0.3, night: 0, sunDir: new THREE.Vector3(0, 1, 0), sun: new THREE.Color(), light: { sky: Array.from({ length: 6 }, () => new THREE.Color(0.3, 0.3, 0.3)), sunDir: new THREE.Vector3(0, 1, 0), sun: new THREE.Color(), lamps: 0, fire: 0 }, haze: new THREE.Color(0.5, 0.55, 0.6), hazeDensity: 0.0012 };
  constructor(private ctx: Ctx) { this.pm = new THREE.PMREMGenerator(ctx.renderer); this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.0003; this.sun.shadow.normalBias = 0.02; ctx.scene.add(this.sun, this.sun.target); }
  async target(s: State, world: WorldLike | null, _snap: boolean) {
    const name = skyName(s); const data = await loadSky(name).catch(() => { console.warn(`no sky "${name}" yet`); return loadSky('_slice'); }); const d = dressSky(data, world?.sunAzimuth(s.hour) ?? 150, world?.ground(s.season) ?? new THREE.Color(0.2, 0.2, 0.15), world?.horizon(s.season)); const { scene } = this.ctx; (scene.background as THREE.Texture)?.dispose?.(); scene.background = d.tex; scene.environment?.dispose(); scene.environment = this.pm.fromEquirectangular(d.tex).texture;
    const c = this.conditions, winter = s.season === 'winter', rain = s.weather === 'rain'; Object.assign(c, { snow: winter ? 1 : 0, wet: rain && !winter ? 1 : 0, rain: rain && !winter ? 1 : 0, snowfall: rain && winter ? 1 : 0, night: s.hour === 'night' ? 1 : s.hour === 'dusk' ? 0.6 : 0 }); c.sunDir.copy(d.sunDir); c.sun.copy(d.sun); c.haze.copy(d.sky[1]).add(d.sky[2]).add(d.sky[3]).add(d.sky[4]).multiplyScalar(0.25); const dark = s.weather !== 'sun' ? 0.7 : 0;
    c.light = { sky: d.sky, sunDir: d.sunDir, sun: d.sun, lamps: s.lamps === 'on' ? 1 : s.lamps === 'off' ? 0 : Math.max(LAMPS[s.hour], dark), fire: s.fire === 'on' ? 1 : s.fire === 'off' ? 0 : winter || s.hour === 'dusk' || s.hour === 'night' || rain ? 1 : 0 }; this.dirty = true;
  }
  update(_dt: number) { const c = this.conditions, h = this.ctx.home(); if (h) { const lo = new THREE.Vector3(...h.info.lo), hi = new THREE.Vector3(...h.info.hi), m = lo.clone().add(hi).multiplyScalar(0.5), R = hi.distanceTo(lo) / 2 + 4; const k = this.sun.shadow.camera; if (k.right !== R) { k.left = k.bottom = -R; k.right = k.top = R; k.near = 1; k.far = 160; k.updateProjectionMatrix(); } this.sun.target.position.copy(m); this.sun.position.copy(m).addScaledVector(c.sunDir, 80); } this.sun.color.copy(c.sun); const was = this.dirty; this.dirty = false; return was; }
}
