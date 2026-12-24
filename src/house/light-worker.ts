// Runs the wasm light solver off the main thread: bounced sunlight and the mix of baked layers for the current sky.
import init, { Home } from '../wasm/core.js';
import wasmUrl from '../wasm/core_bg.wasm?url';
let home: Home | undefined; let ready = init({ module_or_path: wasmUrl });
// Once a home is loaded, the solver's table of links grows to four times its size in slices of about 15 ms; questions about the light are answered in between.
const turn = new MessageChannel(); turn.port1.onmessage = () => { try { if (!home) return; if (home.refine(12000)) self.postMessage({ type: 'finer' }); else turn.port2.postMessage(0); } catch (err) { self.postMessage({ type: 'finer', message: String((err as Error).message ?? err) }); } };
self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  try {
    await ready;
    if (m.type === 'load') {
      home?.free(); home = new Home(m.design, m.sets, m.models); for (const [n, b] of m.proxies) home.add_proxy(n, new Uint8Array(b));
      let bytes: Uint8Array = new Uint8Array(m.baked); if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = new Uint8Array(await new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      home.load_light(bytes); self.postMessage({ type: 'loaded', id: m.id }); turn.port2.postMessage(0);
    } else if (m.type === 'light') {
      const t = performance.now(); if (!home?.relight(m.sky)) return; const map = home.map(), fire = home.fire_map(), vol = home.volumes(), rooms = home.rooms();
      (self as any).postMessage({ type: 'light', id: m.id, map, fire, vol, rooms, ms: performance.now() - t }, [map.buffer, fire.buffer, vol.buffer]);
    }
  } catch (err) { self.postMessage({ type: 'error', id: m.id, message: String((err as Error).message ?? err) }); }
};
