// The place a home stands in: land, plants and whatever the biome brings of its own. See biomes/types.ts for how a place is described.
import * as THREE from 'three';
import { settings } from '../engine/quality';
import type { Home } from '../house/home';
import type { Biome, Conditions, Ctx, ParkingKind, WorldLike } from '../state';
import { biomes, sided } from './biomes';
import { turned } from './side';
import type { BiomeParts } from './biomes/types';
import { loadRelief } from './relief';
import { Scatter } from './scatter';
import { TreeShade } from './shade';
import { Terrain } from './terrain';
import { treeline } from './treeline';
import { setVegAlphaToCoverage, setVegTime, veg } from './veg-material';

export interface World extends WorldLike { terrain: Terrain; scatter: Scatter; /** Only the land's shape, the way and the cars' place for a home, nothing painted or planted: for tools. */ fit(h: Home | null, parking: ParkingKind): void; /** Keeps a flying camera out of the roof over the cars. */ lid(p: { x: number; y: number; z: number }): void; /** Height of the water's surface, -Infinity where dry. */ waterAt(x: number, z: number): number; /** x, z, radius, height of trunks, boulders and big shrubs within 45 m of the house. Valid after setHome. */ obstacles(): Float32Array; /** Depth (m) of a full winter's snow on open ground, and share of it left bare (0..1): for the snow on decks and roofs. */ snowDepth: number; snowPatchy: number }
export async function loadWorld(ctx: Ctx, biome: Biome, design: string | null = null): Promise<World> {
  const side = sided.includes(biome), mirrored = side && await turned(design); const def = await biomes[biome](mirrored); const reliefs = await Promise.all((def.reliefs ?? []).map(loadRelief)); const q = () => { const s = settings(ctx); return { lod: s.vegLod, shadow: s.vegShadow, cover: s.groundCover }; };
  setVegAlphaToCoverage(settings(ctx).msaa > 0); const group = new THREE.Group(); group.name = `world:${biome}`; const terrain = await Terrain.create(def, reliefs); const scatter = new Scatter(def, terrain, q()); group.add(terrain.group); const woods: THREE.Group[] = []; for (const d of def.distant ?? []) { const w = await treeline(terrain, d, settings(ctx).msaa > 0); woods.push(w); group.add(w); }
  const parts: BiomeParts = (await def.build?.({ ctx, terrain, scatter, group, reliefs })) || {}; await scatter.prepare(terrain.plot); group.add(scatter.group); const shade = new TreeShade(); Object.assign(terrain.shared.uniforms, shade.uniforms); let level = ctx.quality(), time = 0; const wind = new THREE.Vector2(0.82, 0.57);
  const off = ctx.on('state', () => { if (ctx.quality() !== level) { level = ctx.quality(); scatter.setQuality(q()); } });
  const about = (h: Home | null, parking: ParkingKind) => ({ parking, hero: () => h && parts.hero?.(h), water: parts.waterAt, rocks: parts.obstacles && (() => parts.obstacles!()) });
  return {
    biome, group, terrain, scatter, heightAt: (x, z) => terrain.heightAt(x, z), ground: s => def.ground(s), horizon: s => def.horizon(s), sunAzimuth: h => def.sunAzimuth(h), waterAt: (x, z) => parts.waterAt?.(x, z) ?? -Infinity, lid: (p: { x: number; y: number; z: number }) => terrain.plot.park?.lid(p), obstacles: () => { const o = parts.obstacles?.() ?? []; const own: number[] = []; for (let i = 0; i < o.length; i += 4) if (terrain.plot.dist(o[i], o[i + 1]) < 45) own.push(o[i], o[i + 1], o[i + 2], o[i + 3]); if (terrain.plot.park) own.push(...terrain.plot.park.obstacles()); return own.length ? new Float32Array([...scatter.obstacles(), ...own]) : scatter.obstacles(); }, snowDepth: def.snowDepth, snowPatchy: def.snowPatchy ?? 0,
    hero: parts.hero ? h => parts.hero!(h) : undefined,
    fit: (h, parking) => terrain.fit(h, about(h, parking)),
    setHome(h: Home | null) { terrain.setHome(h, about(h, ctx.state.parking)); scatter.setHome(terrain.plot); shade.setTrees(scatter.crowns, def.crownFrom); terrain.upload(); parts.setHome?.(terrain.plot); },
    suits: side ? async d => !d || await turned(d) === mirrored : undefined,
    update(dt: number, c: Conditions) { time += dt; setVegTime(time); veg.uSnow.value = c.snow; veg.uWet.value = c.wet; veg.uWind.value.set(wind.x * c.wind, wind.y * c.wind, 0.6); veg.uCanopy.value.set(def.canopy?.[0] ?? 0, def.canopy?.[1] ?? 18, 0, 0); scatter.update(ctx.camera, c.snow); shade.update(ctx.renderer, c.sunDir); parts.update?.(dt, c); },
    dispose() { off(); shade.dispose(); parts.dispose?.(); scatter.dispose(); terrain.dispose(); for (const w of woods) for (const m of w.children as THREE.Mesh[]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } },
  };
}
