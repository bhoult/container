// Compiles everything a scene needs before anything is drawn, without blocking the page for long.
import type * as THREE from 'three';
const pause = () => new Promise<void>(f => setTimeout(f)), kept = new WeakSet<object>();
/** `target` must be of the kind that the scene is drawn into (its format is part of a shader). `step` gets 0 to 1. */
export async function compileScene(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget, step?: (done: number) => void) {
  const was = r.getRenderTarget(); r.setRenderTarget(target); scene.updateMatrixWorld(); const ready = r.compileAsync(scene, camera); r.setRenderTarget(was); await ready;
  // The driver still has to finish each program when it is used for the first time, which takes it 10 to 100 ms: one by one here, with room for the page in between, instead of all of them in the first picture.
  const list = [...(r.info.programs ?? [])]; let t = performance.now(); for (let i = 0; i < list.length; i++) { list[i].getUniforms(); if (performance.now() - t > 20) { step?.((i + 1) / list.length); await pause(); t = performance.now(); } }
  // Programs outlive the home or place that needed them, so that coming back compiles nothing. Not those of ShaderMaterials: three gives each new one another name, so they would never be found again.
  if (list.length < 400) for (const p of list) if (!kept.has(p) && !/ShaderMaterial$/.test((p as unknown as { type: string }).type)) { kept.add(p); p.usedTimes++; }
}
