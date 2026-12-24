// Fewer draw calls: everything in a room that stands still and shares a material becomes one mesh. The separate meshes stay in the scene for others to read
// (wireframe, picking) on a layer that no camera draws.
import * as THREE from 'three';

/** Meshes on this layer are not drawn; they only describe the furniture. */
export const PARTS_LAYER = 30;
export interface Piece { mesh: THREE.Mesh; world: THREE.Matrix4; room: number }

/** Join pieces with equal material, room and flags. Works in slices of a few milliseconds. Only pieces that got joined move to the hidden layer. */
export async function batch(pieces: Piece[], into: THREE.Group): Promise<THREE.Mesh[]> {
  const groups = new Map<string, Piece[]>(); for (const p of pieces) { const m = p.mesh, k = `${(m.material as THREE.Material).uuid}|${p.room}|${+m.castShadow}|${+m.receiveShadow}|${m.renderOrder}`; let g = groups.get(k); if (!g) groups.set(k, g = []); g.push(p); }
  const out: THREE.Mesh[] = []; let t = performance.now(); const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const g of groups.values()) {
    if (g.length < 2) continue; let nv = 0, ni = 0; for (const { mesh } of g) { nv += mesh.geometry.attributes.position.count; ni += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count); }
    const color = g.some(p => p.mesh.geometry.attributes.color), pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Float32Array(nv * 2), col = color ? new Uint8Array(nv * 4).fill(255) : null, idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, q = 0;
    for (const { mesh, world } of g) {
      const a = mesh.geometry.attributes, n = a.position.count, flip = world.determinant() < 0; nm.getNormalMatrix(world);
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(world); pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z; }
      if (a.normal) for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); nor[(o + i) * 4] = Math.round(v.x * 127); nor[(o + i) * 4 + 1] = Math.round(v.y * 127); nor[(o + i) * 4 + 2] = Math.round(v.z * 127); }
      if (a.uv) for (let i = 0; i < n; i++) { uv[(o + i) * 2] = a.uv.getX(i); uv[(o + i) * 2 + 1] = a.uv.getY(i); }
      if (col && a.color) for (let i = 0; i < n; i++) { col[(o + i) * 4] = a.color.getX(i) * 255; col[(o + i) * 4 + 1] = a.color.getY(i) * 255; col[(o + i) * 4 + 2] = a.color.getZ(i) * 255; }
      const ix = mesh.geometry.index, c = ix ? ix.count : n; for (let i = 0; i < c; i++) { const j = flip ? i - i % 3 + 2 - i % 3 : i; idx[q + i] = o + (ix ? ix.getX(j) : j); } o += n; q += c; if (performance.now() - t > 8) { await new Promise(r => setTimeout(r)); t = performance.now(); }
    }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); if (col) b.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); b.setIndex(new THREE.BufferAttribute(idx, 1)); b.computeBoundingSphere(); b.computeBoundingBox();
    const f = g[0].mesh, m = new THREE.Mesh(b, f.material); m.name = `batch ${(f.material as THREE.Material).name}`; m.castShadow = f.castShadow; m.receiveShadow = f.receiveShadow; m.renderOrder = f.renderOrder; m.matrixAutoUpdate = false; m.userData = { cat: 'item', room: g[0].room, wire: false }; for (const { mesh } of g) mesh.layers.set(PARTS_LAYER); into.add(m); out.push(m);
  } return out;
}

/** One mesh for the shadows of everything that stands still: position only, one draw. It shows nothing in the picture (its draw range is empty except while a shadow map is drawn). Pieces with cut-out materials keep their own shadows. */
export async function shadowMesh(pieces: { mesh: THREE.Mesh; world: THREE.Matrix4 }[], drawn: THREE.Mesh[], into: THREE.Group): Promise<THREE.Mesh | null> {
  const solid = (m: THREE.Mesh) => { const a = m.material as THREE.Material; return m.castShadow && !Array.isArray(m.material) && !a.alphaTest && !a.alphaHash && !a.transparent && !(a as THREE.MeshStandardMaterial).alphaMap && !m.customDepthMaterial; };
  const g = pieces.filter(p => solid(p.mesh)); let nv = 0, ni = 0; for (const { mesh } of g) { nv += mesh.geometry.attributes.position.count; ni += mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count; } if (!nv) return null; const pos = new Float32Array(nv * 3), idx = new Uint32Array(ni), v = new THREE.Vector3(); let o = 0, q = 0, t = performance.now();
  for (const { mesh, world } of g) {
    const a = mesh.geometry.attributes.position, ix = mesh.geometry.index, c = ix ? ix.count : a.count, flip = world.determinant() < 0; const own = new Map<number, number>(); let n = 0; const shared = (a as any).isInterleavedBufferAttribute && a.count > c * 2; // the structure keeps all its parts in one buffer: take only what this part uses
    if (shared) { for (let i = 0; i < c; i++) { const j = ix!.getX(i); if (!own.has(j)) own.set(j, n++); } for (const [j, k] of own) { v.fromBufferAttribute(a, j).applyMatrix4(world); pos.set([v.x, v.y, v.z], (o + k) * 3); } } else { n = a.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, i).applyMatrix4(world); pos[(o + i) * 3] = v.x; pos[(o + i) * 3 + 1] = v.y; pos[(o + i) * 3 + 2] = v.z; } }
    for (let i = 0; i < c; i++) { const j = flip ? i - i % 3 + 2 - i % 3 : i, k = ix ? ix.getX(j) : j; idx[q + i] = o + (shared ? own.get(k)! : k); } o += n; q += c; if (performance.now() - t > 8) { await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, o * 3).slice(), 3)); b.setIndex(new THREE.BufferAttribute(idx, 1)); b.computeBoundingSphere(); b.computeBoundingBox(); b.setDrawRange(0, 0);
  const m = new THREE.Mesh(b, new THREE.MeshBasicMaterial({ name: 'shadow', colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide })); m.name = 'shadow'; m.castShadow = true; m.matrixAutoUpdate = false; m.onBeforeShadow = () => b.setDrawRange(0, ni); m.onAfterShadow = () => b.setDrawRange(0, 0); m.userData = { cat: 'item', wire: false }; for (const { mesh } of g) mesh.castShadow = false; for (const d of drawn) if (solid(d)) d.castShadow = false; into.add(m); return m;
}
