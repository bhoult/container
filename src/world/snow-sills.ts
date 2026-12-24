// The little drifts that lie against the glass on the outside of a window. A map seen from above misses them, because the head of the window frame hides the ledge below it.
import * as THREE from 'three';
import type { Home } from '../house/home';
import type { Scan } from './weather-shelter';

const wave = (x: number) => { const i = Math.floor(x), f = x - i, h = (k: number) => { const s = Math.sin(k * 127.1 + 11.3) * 43758.5; return s - Math.floor(s); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
const NP = 7;
/** Position, position without snow, and triangles; none where a roof keeps the wall dry. */
export async function buildSills(h: Home, scan: Scan) {
  const pos: number[] = [], base: number[] = [], idx: number[] = []; const all: { o: THREE.Mesh; b: THREE.Box3 }[] = []; h.group.updateMatrixWorld(); h.group.traverse(o => { if (o instanceof THREE.Mesh && o.visible && !o.name.startsWith('glass') && !/glass|water/.test((o.material as THREE.Material).name ?? '')) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); all.push({ o, b: o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld) }); } });
  const above = (x: number, z: number) => { const i = Math.round((x - scan.x0) / scan.step), j = Math.round((z - scan.z0) / scan.step); return i < 0 || j < 0 || i >= scan.nx || j >= scan.nz ? 0 : scan.top[j * scan.nx + i]; };
  const dry = h.info.panes.filter(p => p.kind === 'window').filter(p => { const x = (p.a[0] + p.b[0]) / 2 + p.n[0] * 0.4, z = (p.a[2] + p.b[2]) / 2 + p.n[2] * 0.4; return above(x, z) < Math.min(p.a[1], p.b[1]) + 0.1; }); const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  for (const p of dry) {
    const y0 = Math.min(p.a[1], p.b[1]), y1 = Math.max(p.a[1], p.b[1]), n = new THREE.Vector3(...p.n), a = new THREE.Vector3(p.a[0], y0, p.a[2]), u = new THREE.Vector3(p.b[0] - p.a[0], 0, p.b[2] - p.a[2]), L = u.length(); u.divideScalar(L);
    // the ledge, found by feeling downwards in front of the glass
    const ledge: number[] = []; const from = a.clone().addScaledVector(u, L * 0.23); for (let d = 0.012; d < 0.16; d += 0.012) { const o = from.clone().addScaledVector(n, d); o.y = (y0 + y1) / 2; const near = all.filter(q => o.x > q.b.min.x - 0.01 && o.x < q.b.max.x + 0.01 && o.z > q.b.min.z - 0.01 && o.z < q.b.max.z + 0.01 && q.b.min.y < o.y).map(q => q.o); ray.set(o, down); ray.far = (y1 - y0) / 2 + 0.12; const hit = ray.intersectObjects(near, false)[0]; if (!hit || hit.point.y < y0 - 0.09) break; ledge.push(hit.point.y); } await new Promise(f => setTimeout(f)); if (ledge.length < 2) continue;
    const D = ledge.length * 0.012 + 0.004, at = (d: number) => ledge[Math.min(ledge.length - 1, Math.max(0, Math.round(d / 0.012) - 1))]; const m = Math.max(2, Math.round((L - 0.06) / 0.025)), first = pos.length / 3; const seed = a.x * 3.1 + a.z * 7.7;
    for (let i = 0; i <= m; i++) { const s = 0.03 + (L - 0.06) * i / m, c = Math.min(s, L - s) - 0.03, top = Math.max(at(0.012), at(D)) + 0.04 + 0.045 * wave(s * 2.3 + seed) + 0.012 * wave(s * 13 + seed) + 0.06 * Math.exp(-c / 0.09), low = at(D); const reach = D * (0.88 + 0.12 * wave(s * 7 + seed));
      for (let k = 0; k < NP; k++) { const t = k / (NP - 1), d = t * reach, y = k === NP - 1 ? low - 0.003 : Math.max(at(d) - 0.002, low + (top - low) * Math.pow(1 - t * 0.93, 1.25)); const q = a.clone().addScaledVector(u, s).addScaledVector(n, 0.004 + d); pos.push(q.x, y, q.z); base.push(q.x, at(d) - 0.004, q.z); } }
    const flip = new THREE.Vector3().crossVectors(u, n).y > 0; for (let i = 0; i < m; i++) for (let k = 0; k < NP - 1; k++) { const q = first + i * NP + k, r = q + NP; flip ? idx.push(q, r, q + 1, q + 1, r, r + 1) : idx.push(q, q + 1, r, q + 1, r + 1, r); }
  } return { pos, base, idx };
}
