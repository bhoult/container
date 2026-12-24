// Turn a raw .glb/.gltf into the shipped form: cleaned, texture-resized, KTX2 textures, meshopt geometry, plus a GI/collision proxy and measured size.
//   node tools/pack-glb.mjs in.glb public/assets/models/name.glb [--tex 1024] [--ratio 0.5] [--error 0.002] [--proxy 500] [--no-proxy] [--uastc]
// Writes name.glb, name.prx and merges {size,min,tris} into name.json (create that sidecar yourself first; see BRIEF.md).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, resample, join as joinPrims, flatten, textureCompress, meshopt, getBounds, unweld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir, homedir, cpus } from 'node:os'; import { join, dirname, basename } from 'node:path';
const [inp, out, ...rest] = process.argv.slice(2);
if (!inp || !out) { console.error('usage: pack-glb.mjs in.glb out.glb [--tex 1024] [--ratio r] [--proxy n]'); process.exit(2); }
const opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(inp);
const tex = Number(opt.tex || 1024);
await doc.transform(dedup({ keepUniqueNames: true }), prune({ keepAttributes: true }), weld());
if (opt.ratio) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: Number(opt.ratio), error: Number(opt.error || 0.002) }));
await doc.transform(prune({ keepAttributes: true }));
// --- proxy (before compression): coarse triangles with average colour, for light baking and collision
const root = doc.getRoot(); const scene = root.getDefaultScene() || root.listScenes()[0];
const b = getBounds(scene); let tris = 0;
const avg = new Map();
async function avgColor(mat) {
  if (!mat) return [0.6, 0.6, 0.6, 0]; if (avg.has(mat)) return avg.get(mat);
  const f = mat.getBaseColorFactor(); let c = [f[0], f[1], f[2]];
  const t = mat.getBaseColorTexture();
  if (t) { const { data } = await sharp(Buffer.from(t.getImage())).resize(32, 32, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); let s = [0, 0, 0], n = 1e-6; for (let i = 0; i < data.length; i += 4) { const al = data[i + 3] / 255; for (let k = 0; k < 3; k++) s[k] += al * Math.pow(data[i + k] / 255, 2.2); n += al; } c = c.map((v, k) => v * s[k] / n); }
  const name = mat.getName() || ''; const kind = /^(glass|water)/i.test(name) ? 1 : /^(emit|fire|screen)/i.test(name) ? 2 : 0;
  const r = [...c, kind]; avg.set(mat, r); return r;
}
function mulPoint(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
const parts = [];
for (const node of root.listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue; const m = node.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    if (p.getMode() !== 4) continue; const pos = p.getAttribute('POSITION'); const idx = p.getIndices(); const n = pos.getCount();
    const P = new Float32Array(n * 3); const v = []; for (let i = 0; i < n; i++) { pos.getElement(i, v); P.set(mulPoint(m, ...v), i * 3); }
    const I = idx ? Uint32Array.from(idx.getArray()) : Uint32Array.from({ length: n }, (_, i) => i); tris += I.length / 3;
    const col = await avgColor(p.getMaterial()); if (col[3] === 1) continue; parts.push({ P, I, col });
  }
}
if (!opt['no-proxy']) {
  const budget = Number(opt.proxy || 500); const total = parts.reduce((s, p) => s + p.I.length / 3, 0) || 1; const V = [], T = [], C = [];
  for (const { P, I, col } of parts) {
    const want = Math.max(12, Math.round(budget * (I.length / 3) / total)) * 3; let J = I;
    if (I.length > want) J = MeshoptSimplifier.simplifySloppy(I, P, 3, null, want, 0.08)[0];
    if (!J.length) J = I.length > want ? MeshoptSimplifier.simplify(I, P, 3, want, 0.2, ['Permissive'])[0] : I;
    const base = V.length / 3; const map = new Map();
    for (const i of J) { let k = map.get(i); if (k === undefined) { k = base + map.size; map.set(i, k); V.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } T.push(k); }
    for (let i = 0; i < J.length; i += 3) C.push(...col.slice(0, 3).map(c => Math.round(255 * Math.min(1, Math.pow(c, 1 / 2.2)))), col[3]);
  }
  const nv = V.length / 3, nt = T.length / 3; const buf = new ArrayBuffer(12 + nv * 12 + nt * 12 + nt * 4);
  new Uint32Array(buf, 0, 3).set([0x31585250, nv, nt]); new Float32Array(buf, 12, nv * 3).set(V); new Uint32Array(buf, 12 + nv * 12, nt * 3).set(T); new Uint8Array(buf, 12 + nv * 12 + nt * 12, nt * 4).set(C);
  mkdirSync(dirname(out), { recursive: true }); writeFileSync(out.replace(/\.glb$/, '.prx'), Buffer.from(buf)); console.log(`proxy ${nt} tris`);
}
// --- textures: resize as PNG, then KTX2 through toktx (ETC1S colour, UASTC normals and masks)
const tmp = mkdtempSync(join(tmpdir(), 'packglb-')); const toktx = join(homedir(), '.local/opt/ktx-4.4.2/bin/toktx'); let saved = 0;
const basisu = doc.createExtension(KHRTextureBasisu).setRequired(true); const usage = new Map();
for (const mat of root.listMaterials()) { for (const [t, k] of [[mat.getBaseColorTexture(), 'color'], [mat.getEmissiveTexture(), 'color'], [mat.getNormalTexture(), 'normal'], [mat.getMetallicRoughnessTexture(), 'data'], [mat.getOcclusionTexture(), 'data']]) if (t && !usage.has(t)) usage.set(t, k); }
let i = 0;
for (const t of root.listTextures()) {
  const kind = usage.get(t) || 'color'; const src = join(tmp, `${i}.png`), dst = join(tmp, `${i++}.ktx2`);
  const im = sharp(Buffer.from(t.getImage())); const md = await im.metadata(); const p2 = v => Math.max(4, Math.min(tex, 2 ** Math.round(Math.log2(v))));
  let pipe = im.resize(p2(md.width), p2(md.height), { fit: 'fill' }).toColourspace('srgb'); if (md.depth === 'ushort') pipe = pipe.toColourspace('srgb'); await pipe.png().toFile(src);
  const args = ['--t2', '--genmipmap', '--threads', '4', '--assign_oetf', kind === 'color' ? 'srgb' : 'linear', '--assign_primaries', kind === 'color' ? 'bt709' : 'none'];
  if (kind === 'normal') args.push('--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '1.5', '--zcmp', '15', '--normalize'); else if (opt.uastc && kind === 'color') args.push('--encode', 'uastc', '--uastc_quality', '1', '--uastc_rdo_l', '1', '--zcmp', '15'); else args.push('--encode', 'etc1s', '--clevel', '2', '--qlevel', kind === 'color' ? '190' : '160');
  execFileSync(toktx, [...args, dst, src], { stdio: ['ignore', 'ignore', 'inherit'] }); t.setImage(new Uint8Array(readFileSync(dst))).setMimeType('image/ktx2').setURI(''); 
}
rmSync(tmp, { recursive: true, force: true }); if (!root.listTextures().length) basisu.dispose();
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
mkdirSync(dirname(out), { recursive: true }); await io.write(out, doc);
const side = out.replace(/\.glb$/, '.json'); const meta = existsSync(side) ? JSON.parse(readFileSync(side, 'utf8')) : { name: basename(out, '.glb') };
const r3 = v => v.map(x => +x.toFixed(4)); meta.min = r3(b.min); meta.max = r3(b.max); meta.size = r3(b.max.map((v, k) => v - b.min[k])); meta.tris = tris; meta.materials = root.listMaterials().map(m => m.getName()); writeFileSync(side, JSON.stringify(meta, null, 1) + '\n');
console.log(`${out}: ${(readFileSync(out).length / 1024).toFixed(0)} KB, ${tris} tris, size ${meta.size.join(' x ')} m`);
