// Stub: a flat plane of the right ground. The real land replaces this.
import * as THREE from 'three';
import { libMaterial, libraryReady } from '../engine/library';
import { groundMaterial } from '../engine/lighting';
import type { Home } from '../house/home';
import type { Biome, Conditions, Ctx, Hour, Season, WorldLike } from '../state';
const SET: Record<Biome, string> = { forest: 'ground_forest', desert: 'ground_desert', creek: 'ground_pebbles', meadow: 'ground_grass', lake: 'ground_dry_grass' };
export async function loadWorld(_ctx: Ctx, biome: Biome): Promise<WorldLike> {
  const group = new THREE.Group(), base = libMaterial(SET[biome]); await libraryReady(); const col = base.map ? new THREE.Color(0.18, 0.16, 0.1) : base.color.clone(); const g = new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2); for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, g.attributes.position.getX(i), g.attributes.position.getZ(i)); const m = groundMaterial(base); const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; group.add(mesh);
  return { biome, group, heightAt: () => 0, ground: (s: Season) => s === 'winter' ? new THREE.Color(0.8, 0.82, 0.86) : col, horizon: () => new THREE.Color(1, 1, 1), sunAzimuth: (h: Hour) => ({ morning: 110, noon: 165, golden: 235, dusk: 250, night: 150 })[h], setHome(h: Home | null) { m.setHome(h); }, update(_dt: number, _c: Conditions) {}, dispose() { g.dispose(); m.dispose(); } };
}
