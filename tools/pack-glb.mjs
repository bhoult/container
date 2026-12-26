// Turn a raw .glb/.gltf into the shipped form: cleaned, texture-resized, KTX2 textures, meshopt geometry, plus a GI/collision proxy and measured size.
//   node tools/pack-glb.mjs in.glb public/assets/models/name.glb [--tex 1024] [--ratio 0.5] [--error 0.002] [--soft clothes,palette: thin only these materials] [--proxy 500] [--no-proxy] [--uastc]
// Writes name.glb, name.prx and merges {size,min,tris} into name.json (create that sidecar yourself first; see BRIEF.md).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, simplifyPrimitive, resample, join as joinPrims, flatten, textureCompress, meshopt, getBounds, unweld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { buildProxy, writeProxy } from './proxy.mjs';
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
const thin = { simplifier: MeshoptSimplifier, ratio: Number(opt.ratio), error: Number(opt.error || 0.002) }, soft = opt.soft && opt.soft.split(',');
if (opt.ratio && soft) { for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) if (soft.some(s => p.getMaterial()?.getName().startsWith(s))) simplifyPrimitive(p, { ...thin, lockBorder: true }); } // boards keep their corners: a bevel that is thinned away takes the shading of the whole face with it
else if (opt.ratio) await doc.transform(simplify(thin));
await doc.transform(prune({ keepAttributes: true }));
// --- proxy (before compression): coarse triangles with average colour, for light baking and collision
const root = doc.getRoot(); const scene = root.getDefaultScene() || root.listScenes()[0];
const b = getBounds(scene); const px = await buildProxy(root, Number(opt.proxy || 500)); const tris = px.tris;
if (!opt['no-proxy']) { mkdirSync(dirname(out), { recursive: true }); writeProxy(out.replace(/\.glb$/, '.prx'), px.buf); console.log(`proxy ${px.proxyTris} tris`); }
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
// Quantising writes its offset and scale into the node that carries the mesh, which would move the pivot of a part that turns: give such a node its mesh as a child.
for (const n of root.listNodes()) if (/^hinge_/.test(n.getName()) && n.getMesh()) { n.addChild(doc.createNode(`${n.getName().slice(6)}_mesh`).setMesh(n.getMesh())); n.setMesh(null); }
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
mkdirSync(dirname(out), { recursive: true }); await io.write(out, doc);
const side = out.replace(/\.glb$/, '.json'); const meta = existsSync(side) ? JSON.parse(readFileSync(side, 'utf8')) : { name: basename(out, '.glb') };
const r3 = v => v.map(x => +x.toFixed(4)); meta.min = r3(b.min); meta.max = r3(b.max); meta.size = r3(b.max.map((v, k) => v - b.min[k])); meta.tris = tris; meta.materials = root.listMaterials().map(m => m.getName()); writeFileSync(side, JSON.stringify(meta, null, 1) + '\n');
console.log(`${out}: ${(readFileSync(out).length / 1024).toFixed(0)} KB, ${tris} tris, size ${meta.size.join(' x ')} m`);
