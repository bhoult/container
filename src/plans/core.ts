// The cut list, piers and flues straight from the numbers that the model is made of (crates/core/src/plan.rs).
import { wasmReady } from '../house/home';
import type { Models } from '../ui/plan.ts';
import type { Design } from '../ui/summary.ts';
import { plan } from '../wasm/core.js';
import { asFile } from './struct.ts';
import type { Core } from './types.ts';
export async function loadCore(d: Design, models: Models): Promise<Core> { await wasmReady(); return JSON.parse(plan(asFile(d), JSON.stringify(models))); }
