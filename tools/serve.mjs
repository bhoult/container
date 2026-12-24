// A small static server for the built program (dist/): right types for wasm, ktx2 and glb, compression, caching. Used by tools/serve.sh and tools/perf.mjs.
//   node tools/serve.mjs [--dir dist] [--port 4180] [--lan] [--base /some/folder/]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { networkInterfaces } from 'node:os';
import { promisify } from 'node:util';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', wasm: 'application/wasm', glb: 'model/gltf-binary', ktx2: 'image/ktx2', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', ico: 'image/x-icon', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', map: 'application/json' };
const SQUEEZE = new Set(['html', 'js', 'css', 'json', 'svg', 'wasm', 'prx', 'txt', 'map', 'glb']); // ktx2, gz and pictures are compressed already
const br = promisify(brotliCompress), gz = promisify(gzip);
export function serve({ dir = 'dist', port = 4180, host = '127.0.0.1', base = '/' } = {}) {
  const root = resolve(dir), packed = new Map(); // compressed bodies, by path, time and encoding
  const server = createServer(async (q, r) => {
    try {
      if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405).end(); return; } let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (!p.startsWith(base)) { r.writeHead(p + '/' === base ? 301 : 404, p + '/' === base ? { location: base } : {}).end(); return; } p = p.slice(base.length); if (p === '' || p.endsWith('/')) p += 'index.html';
      const f = normalize(join(root, p)); if (f !== root && !f.startsWith(root + sep)) { r.writeHead(403).end(); return; } const s = await stat(f).catch(() => null); if (!s?.isFile()) { r.writeHead(404, { 'content-type': 'text/plain' }).end('not found'); return; }
      const ext = extname(f).slice(1).toLowerCase(), tag = `"${s.size.toString(36)}-${Math.round(s.mtimeMs).toString(36)}"`; const h = { 'content-type': TYPES[ext] ?? 'application/octet-stream', etag: tag, 'cache-control': /-[\w-]{8}\.(js|css|wasm)$/.test(f) ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff' };
      if (q.headers['if-none-match'] === tag) { r.writeHead(304, h).end(); return; } const ae = String(q.headers['accept-encoding'] ?? ''), enc = SQUEEZE.has(ext) && s.size > 900 ? (/\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : null) : null;
      if (enc) { const k = `${f}|${tag}|${enc}`; let b = packed.get(k); if (!b) { b = readFile(f).then(d => enc === 'br' ? br(d, { params: { [constants.BROTLI_PARAM_QUALITY]: ext === 'glb' ? 4 : 6, [constants.BROTLI_PARAM_SIZE_HINT]: d.length } }) : gz(d, { level: 6 })); packed.set(k, b); } const d = await b; h['content-encoding'] = enc; h.vary = 'accept-encoding'; h['content-length'] = d.length; r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : d); return; }
      h['accept-ranges'] = 'bytes'; let a = 0, z = s.size - 1; const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''); // a piece of a file: textures load their small sizes first
      if (m) { a = Number(m[1]); if (m[2]) z = Math.min(z, Number(m[2])); if (a > z) { r.writeHead(416, { 'content-range': `bytes */${s.size}` }).end(); return; } h['content-range'] = `bytes ${a}-${z}/${s.size}`; }
      h['content-length'] = s.size ? z - a + 1 : 0; r.writeHead(m ? 206 : 200, h); if (q.method === 'HEAD' || !s.size) r.end(); else createReadStream(f, { start: a, end: z }).on('error', () => r.destroy()).pipe(r);
    } catch { if (!r.headersSent) r.writeHead(500); r.end(); }
  }); return new Promise((ok, no) => { server.once('error', no); server.listen(port, host, () => ok(server)); });
}
if (import.meta.filename === process.argv[1]) {
  const a = {}, v = process.argv.slice(2); for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) a[v[i].slice(2)] = v[i + 1] && !v[i + 1].startsWith('--') ? v[++i] : true; let port = Number(a.port ?? 4180), s;
  for (let i = 0; !s; i++) try { s = await serve({ dir: a.dir ?? 'dist', port, host: a.lan ? '0.0.0.0' : '127.0.0.1', base: a.base ?? '/' }); } catch (e) { if (e.code !== 'EADDRINUSE' || a.port || i > 20) { console.error(e.message); process.exit(1); } port++; }
  console.log(`container: http://localhost:${port}${a.base ?? '/'}`); if (a.lan) for (const [name, list] of Object.entries(networkInterfaces())) for (const l of list) if (l.family === 'IPv4' && !l.internal && !/^(docker|br-|veth|virbr)/.test(name)) console.log(`on the home network: http://${l.address}:${port}${a.base ?? '/'}`); console.log('Ctrl+C stops it.');
}
