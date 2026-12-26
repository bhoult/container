// Buck-and-rail fence of the high country: pairs of crossed poles that stand on top of the stony ground, rails laid in the forks and along one side. Grey, peeled lodgepole.
import * as THREE from 'three';
import { libMaterial } from '../engine/library';
import { hash2, noise } from './noise';
import { Way } from './plot';
import type { Terrain } from './terrain';
/** A line of bucks through these points (x, z), one every 3.1 m or so. */
export const fenceLine = (p: [number, number][]) => new Way(p.map(([x, z]) => [x, z, 0]), 3.1);
export function buckFence(line: Way, terrain: Terrain) {
  const wood = libMaterial('wood_deck', '#b7afa2').clone(); wood.name = 'fence'; const pole = new THREE.CylinderGeometry(0.045, 0.058, 1, 7, 6).rotateZ(Math.PI / 2); // lies along x, a metre long
  { const p = pole.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x, y + 0.02 * noise(x * 3 + 3, 1) + 0.007 * noise(x * 9, z * 30), z + 0.02 * noise(x * 3, 7) + 0.007 * noise(x * 8 + 1, y * 30)); } pole.computeVertexNormals(); }
  const n = line.n, s = line.s, m = new THREE.InstancedMesh(pole, wood, n * 9); m.castShadow = m.receiveShadow = true; m.userData = { cat: 'plant' };
  const q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), M = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), k = new THREE.Vector3(); let c = 0;
  const put = (over = 0.12, thick = 1) => { d.subVectors(b, a); const L = d.length() + over * 2; q.setFromUnitVectors(X, d.normalize()); m.setMatrixAt(c++, M.compose(a.add(b).multiplyScalar(0.5), q, k.set(L, thick, thick))); };
  const place = () => {
    c = 0; const at = (i: number) => { const x = s[i * 3], z = s[i * 3 + 1]; return terrain.way.dist(x, z, 6) > 1.7 && terrain.plot.dist(x, z) > 9 ? { x, z, h: terrain.heightAt(x, z) } : null; };
    for (let i = 0; i < n; i++) {
      const p = at(i); if (!p) continue; const j = Math.min(n - 1, i + 1), g = Math.max(0, i - 1); let tx = s[j * 3] - s[g * 3], tz = s[j * 3 + 1] - s[g * 3 + 1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l; const nx = -tz, nz = tx, r = (e: number) => hash2(i, e, 77) - 0.5;
      const leg = (side: number, e: number, off: number) => { const w = 0.62 + 0.08 * r(e), over = 0.30 + 0.12 * r(e + 1); const fx = p.x + nx * w * side + tx * off, fz = p.z + nz * w * side + tz * off; a.set(fx, terrain.heightAt(fx, fz) - 0.03, fz); b.set(p.x - nx * w * side * over + tx * (off + 0.1 * r(e + 2)), p.h + 1.02 * (1 + over) + 0.05 * r(e + 3), p.z - nz * w * side * over + tz * (off + 0.1 * r(e + 2))); put(0, 1.15 + 0.2 * r(e + 4)); };
      leg(1, 1, 0.06); leg(-1, 11, -0.06); const o = i < n - 1 ? at(i + 1) : null; if (!o) continue;
      // top rail in the fork, three down the front, one behind that holds the feet together
      const rail = (y: number, out: number, e: number) => { if (hash2(i, e, 81) < 0.03) return; a.set(p.x + nx * out, p.h + y + 0.04 * r(e), p.z + nz * out); b.set(o.x + nx * out, o.h + y + 0.04 * r(e + 1), o.z + nz * out); put(0.16 + 0.12 * r(e + 2), 0.9 + 0.3 * r(e + 3)); };
      rail(1.13, 0, 21); rail(0.86, 0.17, 31); rail(0.56, 0.35, 41); rail(0.27, 0.52, 51); rail(0.40, -0.34, 61);
    } m.count = c; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
  };
  return { meshes: [m], place, dispose() { pole.dispose(); wood.dispose(); m.dispose(); } };
}
