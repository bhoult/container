// Plans the tour and all trips off the main thread. Holds one home at a time. After an error the director throws the whole worker away: a panic leaves
// its wasm instance unusable.
import init, { Planner } from '../wasm/core.js';
import wasmUrl from '../wasm/core_bg.wasm?url';
let p: Planner | undefined; const ready = init({ module_or_path: wasmUrl }); const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t); let queue = Promise.resolve();
async function handle(m: any) {
  await ready; const t0 = performance.now();
  if (m.type === 'load') { p?.free(); p = undefined; const q = new Planner(m.design, m.sets, m.models); for (const [n, b] of m.proxies) q.add_proxy(n, new Uint8Array(b)); q.build(); p = q; const tris = q.solid(), kinds = q.kinds(); post({ id: m.id, tris, kinds, leaves: JSON.parse(q.leaves()), ms: performance.now() - t0 }, [tris.buffer, kinds.buffer]); return; }
  if (m.crash) p?.crash();
  if (!p) { post({ id: m.id, error: 'no home' }); return; }
  if (m.type === 'tour') { p.land(m.half, m.heights, m.things); p.hero(m.hero); const keys = p.tour(); post({ id: m.id, keys, info: JSON.parse(p.tour_info()), ms: performance.now() - t0 }, [keys.buffer]); }
  else if (m.type === 'route') { let to: Float32Array = m.to; if (m.room) to = p.room(m.room); if (m.spot) { const e = p.stand(m.spot[0], m.spot[1], m.spot[2], m.reach ?? 1.2); if (e.length) to = new Float32Array([e[0], e[1], e[2], m.yaw ?? m.from[3], m.pitch ?? -0.05, m.fov ?? 62]); } const keys = to?.length ? p.route(m.from, to, m.hurry ?? 1) : new Float32Array(0); post({ id: m.id, keys, to, ms: performance.now() - t0 }, [keys.buffer]); }
}
self.onmessage = (e: MessageEvent) => { queue = queue.then(() => handle(e.data)).catch(err => post({ id: e.data.id, error: String((err as Error).message ?? err) })); };
