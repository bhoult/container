import { buildSnow } from './snow-build';
onmessage = e => { try { const m = buildSnow(e.data.scan, e.data.opts); postMessage(m, { transfer: [m.pos, m.base, m.nor, m.lm, m.ao, m.idx, m.eaves].map(a => a.buffer) }); } catch (x) { postMessage({ error: String(x) }); } };
