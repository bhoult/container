// Writes docs/CREDITS.md from the notes in docs/credits (one file for every download).   node tools/credits.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const kinds = { model: 'Models', texture: 'Surfaces', atlas: 'Leaves and flowers', hdri: 'Skies' }, by = {}, other = [];
for (const f of readdirSync('docs/credits').sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))) {
  const line = readFileSync(`docs/credits/${f}`, 'utf8').trim().split('\n')[0], p = line.split('|').map(s => s.trim());
  if (p.length >= 5) (by[kinds[p[1]] || p[1]] ??= []).push(`- [${p[0]}](${p[3]}), ${p[2]}, ${p[4]}`); else other.push(`- ${line}`);
}
const n = Object.values(by).flat().length;
writeFileSync('docs/CREDITS.md', `# Credits\n\n${n} models, surfaces and skies come from Poly Haven and ambientCG. All of them are CC0: free to use, no credit required. Thank you to the people who made them.\n\nEverything else (the homes, most of the furniture, trees, grass, rocks, landscapes) was made for this program.\n\n${Object.entries(by).sort().map(([k, v]) => `## ${k}\n\n${v.join('\n')}\n`).join('\n')}\n## Other\n\n${other.join('\n')}\n\n## Libraries\n\n- three.js, MIT\n- postprocessing, Zlib\n- N8AO, CC0\n- wasm-bindgen, glam, serde, rayon, flate2, MIT or Apache 2.0\n- Basis Universal transcoder (public/lib/basis, as it comes with three.js), Copyright Binomial LLC, Apache 2.0\n`);
console.log(n, 'downloads credited');
