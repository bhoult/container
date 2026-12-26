// Builds the published site, https://container.hoult.co, into dist-web/. Publish it afterwards with: npx wrangler deploy
//   node tools/web.mjs        (brings wasm, light and gallery data up to date first; NOPREP=1 leaves that out)
// It differs from dist/ (npm start) in four things. Cloudflare's static hosting sends whole files only, so every texture is also there cut into its sizes
// (src/engine/stream.ts asks for them when VITE_PIECES is 1). The page has a description and a picture for links to it.
// It also carries the version of every file (src/engine-assets.ts), and _headers lets browsers keep those files for long: a changed file has a new address. build.txt tells pages that stand open that there is something newer (src/ui/ui.ts, renew).
import { execFileSync } from 'node:child_process'; import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'; import { join, relative } from 'node:path'; import { createHash } from 'node:crypto';
import sharp from 'sharp';
const OUT = 'dist-web', SITE = 'https://container.hoult.co/', HEAD = 88 * 1024, HEAD_SMALL = 56 * 1024; // as in stream.ts
if (!process.env.NOPREP) execFileSync('tools/prep.sh', { stdio: 'inherit' });
execFileSync('npx', ['vite', 'build', '--logLevel', 'warn', '--outDir', OUT, '--emptyOutDir'], { stdio: 'inherit', env: { ...process.env, VITE_PIECES: '1' } });
const files = d => readdirSync(d, { withFileTypes: true, recursive: true }).filter(e => e.isFile()).map(e => join(e.parentPath, e.name));
const hash = (b, n) => createHash('sha1').update(b).digest('base64url').slice(0, n), sum = f => hash(readFileSync(f), 7);
const versions = {}; for (const f of files(join(OUT, 'assets'))) { const k = relative(join(OUT, 'assets'), f); if (/^(textures|veg|models|world|sky|bake)\//.test(k) && !k.endsWith('.stamp')) versions[k] = sum(f); } // the pictures of the gallery have their version in designs/index.json

let cut = 0, whole = 0;
for (const f of files(join(OUT, 'assets')).filter(f => f.endsWith('.ktx2'))) {
  const b = readFileSync(f), n = b.readUInt32LE(40), lev = Array.from({ length: n }, (_, i) => [Number(b.readBigUInt64LE(80 + i * 24)), Number(b.readBigUInt64LE(88 + i * 24))]); // [start, length], largest size first, smallest first in the file
  const falling = lev.every(([o], i) => !i || o < lev[i - 1][0]), room = /color/.test(f) ? HEAD : HEAD_SMALL; let h = lev.findIndex(([o, l]) => o + l <= room); // the largest size that fits into the first piece
  if (!falling || n < 3 || h < 0) { writeFileSync(`${f}.head`, b); whole++; continue; }
  writeFileSync(`${f}.head`, b.subarray(0, lev[h][0] + lev[h][1])); cut++;
  for (let l = 0; l < Math.min(n, h + 2); l++) writeFileSync(`${f}.${l}`, b.subarray(lev[l][0], lev[l][0] + lev[l][1])); // two sizes of the first piece as well: layers of one ground texture may start at different sizes
}

await sharp('public/assets/thumbs/c4-40-family-l.webp').resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 84 }).toFile(join(OUT, 'share.jpg'));
const count = files(join(OUT, 'designs')).filter(f => /\/c\d[^/]*\.json$/.test(f)).length;
const title = 'container: homes built from shipping containers', text = `Walk through ${count} homes built from shipping containers, from a single one to a Christmas tree of forty, in real time, in ten landscapes, in summer and winter. With floor plans, a cost estimate and draft building plans.`;
const page = join(OUT, 'index.html'), html = readFileSync(page, 'utf8'), tags = [`<meta name="description" content="${text}">`, `<link rel="canonical" href="${SITE}">`, ...Object.entries({ type: 'website', url: SITE, title, description: text, image: `${SITE}share.jpg`, 'image:width': 1200, 'image:height': 630 }).map(([k, v]) => `<meta property="og:${k}" content="${v}">`), '<meta name="twitter:card" content="summary_large_image">'].join('');
if (!html.includes('</head>')) throw new Error('no </head> in index.html'); versions.build = hash(html + tags + JSON.stringify(versions) + files(join(OUT, 'designs')).sort().map(sum), 12);
writeFileSync(page, html.replace('</head>', () => `${tags}<script type="application/json" id="versions">${JSON.stringify(versions)}</script></head>`)); writeFileSync(join(OUT, 'build.txt'), versions.build + '\n');

// The page, the plans and the texture decoder are asked for anew each time (a "not changed" is a small answer); everything else has its version in its address.
writeFileSync(join(OUT, '_headers'), ['/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin', '  Permissions-Policy: camera=(), microphone=(), geolocation=()', ...['textures', 'veg', 'models', 'world', 'sky', 'bake', 'thumbs'].flatMap(d => [`/assets/${d}/*`, '  Cache-Control: public, max-age=2592000']), ''].join('\n'));

const all = files(OUT).map(f => [statSync(f).size, f]).sort((a, b) => b[0] - a[0]); const MB = all.reduce((n, [s]) => n + s, 0) / 1e6;
console.log(`${OUT}, build ${versions.build}: ${all.length} files, ${MB.toFixed(0)} MB, largest ${(all[0][0] / 1e6).toFixed(1)} MB (${all[0][1]}); textures cut: ${cut}, left whole: ${whole}`);
if (all.length > 20000 || all[0][0] > 25 * 1024 * 1024) { console.error("over the limits of Cloudflare's free static hosting: 20,000 files, 25 MiB for one file"); process.exit(1); }
