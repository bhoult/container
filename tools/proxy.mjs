// Coarse coloured proxy of a model (.prx) for light baking and collision. Used by pack-glb.mjs; on its own it gives older proxies their material table, without touching their shape:
//   node tools/proxy.mjs [name...]             (--rebuild name... makes the whole proxy again from the packed model)
// Layout: u32 "PRX1", u32 nv, u32 nt, nv x 3 f32, nt x 3 u32, nt x [r, g, b (sRGB of the untinted model), kind 0 solid | 2 light, fire, screen]
//   then the material table: u32 "MATS", u32 n, n bytes JSON (material names, padded with spaces to 4), nt bytes: index of each triangle's material (padded to 4).
// The names (lib_<set>[@slot]) let the baker use the real colour of the set and the tint of the placed item.
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync, renameSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os'; import { join } from 'node:path';
const KTX = join(homedir(), '.local/opt/ktx-4.4.2/bin/ktx');
/** 1 clear (glass, water: left out), 2 gives light itself, 0 solid. By prefix with its underscore: "firebox" and "watering_can" are solid. */
export const kindOf = name => /^(glass|glassfrost|water)_/i.test(name) ? 1 : /^(emit|fire|screen)_/i.test(name) ? 2 : 0;
async function pixels(tex) {
  let img = Buffer.from(tex.getImage()); if (tex.getMimeType() === 'image/ktx2') { const d = mkdtempSync(join(tmpdir(), 'prx-')); try { writeFileSync(join(d, 'a.ktx2'), img); execFileSync(KTX, ['extract', '--transcode', 'rgba8', '--level', '0', join(d, 'a.ktx2'), join(d, 'a.png')], { stdio: ['ignore', 'ignore', 'pipe'] }); img = readFileSync(join(d, 'a.png')); } finally { rmSync(d, { recursive: true, force: true }); } }
  return sharp(img).resize(32, 32, { fit: 'fill' }).toColourspace('srgb').ensureAlpha().raw().toBuffer();
}
/** Average linear colour of a material, by alpha. */
async function average(mat) {
  if (!mat) return [0.6, 0.6, 0.6]; const c = mat.getBaseColorFactor().slice(0, 3), t = mat.getBaseColorTexture(); if (!t) return c;
  const data = await pixels(t); const s = [0, 0, 0]; let n = 1e-6; for (let i = 0; i < data.length; i += 4) { const al = data[i + 3] / 255; for (let k = 0; k < 3; k++) s[k] += al * Math.pow(data[i + k] / 255, 2.2); n += al; } return c.map((v, k) => v * s[k] / n);
}
const at = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
/** @returns {{ tris: number, proxyTris: number, buf: Buffer }} triangles of the model, and its proxy file */
export async function buildProxy(root, budget = 500) {
  const parts = [], names = [], avg = new Map(); let tris = 0;
  for (const node of root.listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix(); for (const p of mesh.listPrimitives()) {
    if (p.getMode() !== 4) continue; const pos = p.getAttribute('POSITION'), idx = p.getIndices(), n = pos.getCount(), P = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { pos.getElement(i, v); P.set(at(m, ...v), i * 3); }
    const I = idx ? Uint32Array.from(idx.getArray()) : Uint32Array.from({ length: n }, (_, i) => i); tris += I.length / 3; const mat = p.getMaterial(), name = mat?.getName() || '', kind = kindOf(name); if (kind === 1) continue;
    if (!avg.has(mat)) avg.set(mat, await average(mat)); let k = names.indexOf(name); if (k < 0) k = names.push(name) - 1; parts.push({ P, I, col: avg.get(mat), kind, k });
  } }
  const total = parts.reduce((s, p) => s + p.I.length / 3, 0) || 1, V = [], T = [], C = [], M = [];
  for (const { P, I, col, kind, k: mi } of parts) {
    const want = Math.max(12, Math.round(budget * (I.length / 3) / total)) * 3; let J = I; if (I.length > want) J = MeshoptSimplifier.simplifySloppy(I, P, 3, null, want, 0.08)[0]; if (!J.length) J = I.length > want ? MeshoptSimplifier.simplify(I, P, 3, want, 0.2, ['Permissive'])[0] : I;
    const base = V.length / 3, map = new Map(); for (const i of J) { let k = map.get(i); if (k === undefined) { k = base + map.size; map.set(i, k); V.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } T.push(k); }
    for (let i = 0; i < J.length; i += 3) { C.push(...col.map(c => Math.round(255 * Math.min(1, Math.pow(Math.max(0, c), 1 / 2.2)))), kind); M.push(mi); }
  }
  const nt = T.length / 3, head = Buffer.alloc(12); head.writeUInt32LE(0x31585250, 0); head.writeUInt32LE(V.length / 3, 4); head.writeUInt32LE(nt, 8);
  return { tris, proxyTris: nt, buf: Buffer.concat([head, Buffer.from(Float32Array.from(V).buffer), Buffer.from(Uint32Array.from(T).buffer), Buffer.from(C), table(names, M)]) };
}
function table(names, M) { if (names.length > 255) throw new Error('more than 255 materials'); const pad = n => (4 - n % 4) % 4; let js = Buffer.from(JSON.stringify(names)); js = Buffer.concat([js, Buffer.alloc(pad(js.length), 32)]); const h = Buffer.alloc(8); h.writeUInt32LE(0x5354414d, 0); h.writeUInt32LE(js.length, 4); return Buffer.concat([h, js, Buffer.from(M), Buffer.alloc(pad(M.length))]); }
/** Add the material table to a proxy without one. Its corners are corners of the model, so each triangle belongs to the part that has all three (colour decides between several). */
function addTable(old, root) {
  const nv = old.readUInt32LE(4), nt = old.readUInt32LE(8), ti = 12 + nv * 12, ci = ti + nt * 12, Q = 1000, cells = new Map(), names = [], cols = []; const key = (x, y, z) => `${x},${y},${z}`;
  for (const node of root.listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix(); for (const p of mesh.listPrimitives()) { if (p.getMode() !== 4) continue; const mat = p.getMaterial(), name = mat?.getName() || ''; let k = names.indexOf(name); if (k < 0) { k = names.push(name) - 1; cols.push(mat ? mat.getBaseColorFactor() : [1, 1, 1]); } const pos = p.getAttribute('POSITION'), v = []; for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); const q = at(m, ...v).map(c => Math.round(c * Q)); const s = key(...q); let c = cells.get(s); if (!c) cells.set(s, c = new Set()); c.add(k); } } }
  const near = i => { const q = [0, 1, 2].map(k => Math.round(old.readFloatLE(12 + i * 12 + k * 4) * Q)); for (const r of [0, 1, 2]) { const out = new Set(); for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) { const c = cells.get(key(q[0] + x, q[1] + y, q[2] + z)); if (c) for (const k of c) out.add(k); } if (out.size) return out; } return new Set(); };
  const memo = new Map(), of = i => { let r = memo.get(i); if (!r) memo.set(i, r = near(i)); return r; }; const M = [], out = Buffer.from(old.subarray(0, ci + nt * 4)); let lost = 0;
  for (let t = 0; t < nt; t++) { const votes = new Map(); for (let j = 0; j < 3; j++) for (const k of of(old.readUInt32LE(ti + t * 12 + j * 4))) votes.set(k, (votes.get(k) || 0) + 1); const best = Math.max(0, ...votes.values()); if (best < 3) lost++; const kind = old[ci + t * 4 + 3], c = [0, 1, 2].map(k => (old[ci + t * 4 + k] / 255) ** 2.2); const score = k => (kindOf(names[k]) === kind ? 0 : 1) + Math.hypot(...c.map((v, j) => v - cols[k][j])); const cand = [...votes].filter(([k, n]) => n === best && kindOf(names[k]) !== 1).map(([k]) => k); const k = cand.length ? cand.reduce((a, b) => score(b) < score(a) ? b : a) : M.at(-1) ?? 0; M.push(k); out[ci + t * 4 + 3] = kindOf(names[k]) === 2 ? 2 : 0; }
  return { buf: Buffer.concat([out, table(names, M)]), lost, nt };
}
export function writeProxy(path, buf) { const t = `${path}.${process.pid}`; writeFileSync(t, buf); renameSync(t, path); }
/** Read back: { nt, names, mats, colours } ; names is null for files without the table. */
export function readProxy(b) { const nv = b.readUInt32LE(4), nt = b.readUInt32LE(8), ci = 12 + nv * 12 + nt * 12, e = ci + nt * 4; if (b.length < e + 8 || b.readUInt32LE(e) !== 0x5354414d) return { nt, names: null }; const n = b.readUInt32LE(e + 4); return { nt, colours: b.subarray(ci, e), names: JSON.parse(b.subarray(e + 8, e + 8 + n).toString()), mats: b.subarray(e + 8 + n, e + 8 + n + nt) }; }

if (import.meta.url === `file://${process.argv[1]}`) {
  const { NodeIO } = await import('@gltf-transform/core'), { ALL_EXTENSIONS } = await import('@gltf-transform/extensions'); await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), dir = 'public/assets/models', args = process.argv.slice(2), again = args.includes('--rebuild'), pick = args.filter(a => !a.startsWith('--')); let done = 0, kept = 0, bad = 0; if (again && !pick.length) { console.error('--rebuild needs names'); process.exit(2); }
  for (const f of readdirSync(dir).filter(f => f.endsWith('.glb')).sort()) {
    const n = f.slice(0, -4); if (pick.length && !pick.includes(n)) continue; const px = join(dir, `${n}.prx`); if (!existsSync(px)) continue;
    try { const b = readFileSync(px), old = readProxy(b); if (!old.nt || (old.names && !again)) { kept++; continue; } /* an empty proxy is empty on purpose */ const root = (await io.read(join(dir, f))).getRoot(); if (again) writeProxy(px, (await buildProxy(root, Math.max(200, old.nt))).buf); else { const r = addTable(b, root); if (r.lost > r.nt * 0.02) console.log(`${n}: ${r.lost} of ${r.nt} triangles matched only in part`); writeProxy(px, r.buf); } done++; } catch (e) { bad++; console.log(`${n}: ${String(e.message || e).slice(0, 160)}`); }
  }
  console.log(`${done} proxies done, ${kept} left as they are, ${bad} failed`); process.exit(bad ? 1 : 0);
}
