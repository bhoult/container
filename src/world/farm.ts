// What stands along a country track: a field fence of four wires on steel and cedar posts with a tube gate in it, and a power line on wooden poles that ends at the house's last pole.
import * as THREE from 'three';
import { libMaterial } from '../engine/library';
import { hash2, noise } from './noise';
import { Way } from './plot';
import type { Terrain } from './terrain';
type P2 = [number, number];
/** Wires are thinner than a pixel from a few metres on: lines a pixel wide that grow paler with distance, as a real wire does. */
function wireMaterial(mm: number, tint: number) {
  const m = new THREE.LineBasicMaterial({ color: tint, transparent: true, depthWrite: false }); m.name = 'wires';
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vAway;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvAway = -mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vAway;\nvoid main() {').replace('#include <opaque_fragment>', `diffuseColor.a *= clamp(${(mm * 1.15).toFixed(2)} / max(vAway, .1), 0., 1.);\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => `wires${mm}`; return m;
}
export interface Farm { meshes: THREE.Object3D[]; place(): void; /** x, z, radius, height */ obstacles(): number[]; dispose(): void }
export function farm(terrain: Terrain, o: { /** the fence's course */ fence: P2[]; /** the post after which the gate hangs */ gate?: number; /** power poles in order; the last one carries the transformer */ poles: P2[] }): Farm {
  const cedar = libMaterial('wood_deck', '#8a8074').clone(), tar = libMaterial('wood_deck', '#6d5a49').clone(); const steel = new THREE.MeshStandardMaterial({ color: '#3f5a45', metalness: 0.3, roughness: 0.6 }), zinc = new THREE.MeshStandardMaterial({ color: '#a5abb0', metalness: 0.55, roughness: 0.45 }), pot = new THREE.MeshStandardMaterial({ color: '#8c9296', metalness: 0.2, roughness: 0.55 });
  const wood = new THREE.CylinderGeometry(0.058, 0.07, 1, 9, 5).translate(0, 0.5, 0); { const p = wood.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) + 0.022 * noise(y * 2.7, 2) + 0.006 * noise(y * 9, p.getZ(i) * 40), y, p.getZ(i) + 0.022 * noise(y * 2.7, 9)); } wood.computeVertexNormals(); }
  const tee = new THREE.BoxGeometry(0.036, 1, 0.012).translate(0, 0.5, 0), mast = new THREE.CylinderGeometry(0.105, 0.155, 1, 14).translate(0, 0.5, 0), bar = new THREE.CylinderGeometry(0.021, 0.021, 1, 8).rotateZ(Math.PI / 2), can = new THREE.CylinderGeometry(0.21, 0.21, 0.72, 18), knob = new THREE.CylinderGeometry(0.035, 0.05, 0.16, 10).translate(0, 0.08, 0);
  const line = new Way(o.fence.map(([x, z]) => [x, z, 0]), 3.6), n = line.n, s = line.s; const inst = (g: THREE.BufferGeometry, m: THREE.Material, k: number) => { const q = new THREE.InstancedMesh(g, m, k); q.castShadow = q.receiveShadow = true; q.count = 0; q.userData = { cat: 'plant' }; return q; };
  const M = { wood: inst(wood, cedar, n + 4), tee: inst(tee, steel, n), mast: inst(mast, tar, o.poles.length), bar: inst(bar, zinc, 12), can: inst(can, pot, 2), knob: inst(knob, pot, o.poles.length * 2) };
  const lines = (m: THREE.Material) => { const l = new THREE.LineSegments(new THREE.BufferGeometry(), m); l.frustumCulled = false; l.userData = { cat: 'plant', wire: false }; return l; }; const barbs = lines(wireMaterial(5, 0x4a4845)), cable = lines(wireMaterial(22, 0x1d1e20));
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), k = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), d = new THREE.Vector3(); let solid: number[] = [];
  const put = (m: THREE.InstancedMesh, x: number, y: number, z: number, h: number, yaw = 0, lean = 0, dir = 0) => { m.setMatrixAt(m.count++, mat.compose(p.set(x, y, z), q.setFromEuler(e.set(lean * Math.cos(dir), yaw, lean * Math.sin(dir), 'YXZ')), k.set(1, h, 1))); };
  const rod = (a: THREE.Vector3, b: THREE.Vector3) => { d.subVectors(b, a); const L = d.length(); M.bar.setMatrixAt(M.bar.count++, mat.compose(p.addVectors(a, b).multiplyScalar(0.5), q.setFromUnitVectors(X, d.normalize()), k.set(L, 1, 1))); };
  const fill = (l: THREE.LineSegments, v: number[]) => { l.geometry.dispose(); l.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); };
  const place = () => {
    for (const m of Object.values(M)) m.count = 0; solid = []; const w: number[] = [], g: number[] = [];
    const free = (x: number, z: number) => terrain.way.dist(x, z, 6) > 1.1 && terrain.plot.dist(x, z) > 7; const post: ({ x: number; z: number; h: number } | null)[] = [];
    for (let i = 0; i < n; i++) { const x = s[i * 3], z = s[i * 3 + 1]; post.push(free(x, z) ? { x, z, h: terrain.heightAt(x, z) } : null); }
    for (let i = 0; i < n; i++) {
      const a = post[i]; if (!a) continue; const b = post[i + 1], c = post[i - 1], yaw = Math.atan2(-(s[Math.min(n - 1, i + 1) * 3 + 1] - s[Math.max(0, i - 1) * 3 + 1]), s[Math.min(n - 1, i + 1) * 3] - s[Math.max(0, i - 1) * 3]); const big = !b || !c || i % 6 === 0 || i === o.gate || i === (o.gate ?? -9) + 1;
      if (big) put(M.wood, a.x, a.h - 0.1, a.z, 1.46 + 0.12 * hash2(i, 3, 5), hash2(i, 1, 5) * 6, 0.05 * hash2(i, 2, 5), hash2(i, 4, 5) * 6); else put(M.tee, a.x, a.h - 0.1, a.z, 1.40, yaw, 0.035 * hash2(i, 2, 5), hash2(i, 4, 5) * 6);
      if (!b) continue;
      if (i === o.gate) { // five tubes, two uprights and a brace, hung a hand above the ground
        const A = (t: number, y: number) => new THREE.Vector3(a.x + (b.x - a.x) * t, a.h + (b.h - a.h) * t + y, a.z + (b.z - a.z) * t); for (const y of [0.2, 0.42, 0.66, 0.92, 1.2]) rod(A(0.05, y), A(0.95, y)); rod(A(0.05, 0.2), A(0.05, 1.2)); rod(A(0.95, 0.2), A(0.95, 1.2)); rod(A(0.5, 0.2), A(0.5, 1.2)); continue;
      }
      for (const y of [0.34, 0.62, 0.90, 1.18]) w.push(a.x, a.h + y, a.z, b.x, b.h + y, b.z);
    }
    const top = o.poles.map(([x, z], i) => { const h = terrain.heightAt(x, z), H = 9.2; put(M.mast, x, h - 0.4, z, H + 0.4, hash2(i, 7, 5) * 6, 0.02 * hash2(i, 8, 5), hash2(i, 9, 5) * 6); put(M.knob, x, h + H, z, 1); solid.push(x, z, 0.2, H); return { x, z, h: h + H }; });
    for (let i = 0; i + 1 < top.length; i++) for (const [y, sag] of [[0.14, 0.7], [-1.3, 0.95]]) { const a = top[i], b = top[i + 1]; let r = [a.x, a.h + y, a.z]; for (let j = 1; j <= 14; j++) { const t = j / 14, u = [a.x + (b.x - a.x) * t, a.h + (b.h - a.h) * t + y - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t]; g.push(...r, ...u); r = u; } }
    const l = top[top.length - 1], v = top[top.length - 2]; if (l && v) { const u = Math.hypot(v.x - l.x, v.z - l.z), dx = (v.z - l.z) / u, dz = -(v.x - l.x) / u; put(M.can, l.x + dx * 0.36, l.h - 0.95, l.z + dz * 0.36, 1); put(M.knob, l.x + dx * 0.36, l.h - 0.6, l.z + dz * 0.36, 1); g.push(l.x, l.h + 0.14, l.z, l.x + dx * 0.36, l.h - 0.45, l.z + dz * 0.36); }
    fill(barbs, w); fill(cable, g); for (const m of Object.values(M)) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
  };
  return { meshes: [...Object.values(M), barbs, cable], place, obstacles: () => solid, dispose() { for (const m of Object.values(M)) { m.geometry.dispose(); m.dispose(); } for (const m of [cedar, tar, steel, zinc, pot, barbs.material as THREE.Material, cable.material as THREE.Material]) m.dispose(); barbs.geometry.dispose(); cable.geometry.dispose(); } };
}
