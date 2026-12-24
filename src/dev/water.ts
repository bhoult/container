// Test page for water: the real app and its real frame, without the interface. __app as in main.ts.
//   water.html?pools=1     three small basins beside the house (bath, tub, puddle) for poolMaterial()
import * as THREE from 'three';
import { App } from '../app';
import { libMaterial, libraryReady } from '../engine/library';
import { lit } from '../engine/lighting';
import { poolMaterial, setWaterWeather } from '../world/water';
const q = new URLSearchParams(location.search); const canvas = document.createElement('canvas'); canvas.id = 'view'; document.body.prepend(canvas); const app = new App(canvas); await app.start(); const w = window as any;
w.__app = { app, scene: app.scene, cam: app.camera, r: app.renderer, home: () => app.home, set: async (st: any) => { await app.set(st, true); app.renderer.info.reset(); } }; w.__THREE = THREE;
if (q.has('pools')) {
  const tile = lit(libMaterial('tile_zellige', '#bfe0dc'), 3), wood = lit(libMaterial('cedar_clad'), 3); await libraryReady();
  (['bath', 'tub', 'puddle'] as const).forEach((k, i) => { const g = new THREE.Group(); g.position.set(-3 + i * 2.6, 0, 6); if (k !== 'puddle') { const b = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .75, 64, 1, true), wood); b.position.y = .375; const inn = new THREE.Mesh(new THREE.CylinderGeometry(.93, .93, .7, 64, 1, true), tile.clone()); (inn.material as THREE.Material).side = THREE.BackSide; inn.position.y = .4; const fl = new THREE.Mesh(new THREE.CircleGeometry(.93, 64).rotateX(-Math.PI / 2), tile); fl.position.y = .06; const rim = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 64).rotateX(-Math.PI / 2), wood); rim.position.y = .75; g.add(b, inn, fl, rim); for (const m of g.children as THREE.Mesh[]) m.castShadow = m.receiveShadow = true; }
    const s = new THREE.Mesh(new THREE.CircleGeometry(k === 'puddle' ? 1 : .93, 64).rotateX(-Math.PI / 2), poolMaterial({ kind: k, outdoor: true })); s.position.y = k === 'puddle' ? .012 : .62; s.renderOrder = 4; s.receiveShadow = true; g.add(s); app.scene.add(g); });
}
const f = () => { requestAnimationFrame(f); const c = app.air.conditions; setWaterWeather(c.rain, .3, .12); }; f(); w.__ready = true;
