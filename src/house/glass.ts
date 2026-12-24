// Glass, mirrors and the filter in every outside opening that lets a camera show the room and the view at once.
import * as THREE from 'three';
import type { PaneInfo } from './types';

/** Clear or frosted glass and mirror glass by name; undefined for other names. Light lost and reflections are worked out per angle in lighting.ts (PANE) or here for loose glass. */
export function glassMaterial(name: string, window: boolean): THREE.MeshPhysicalMaterial | undefined {
  if (name.startsWith('mirror')) { const m = new THREE.MeshPhysicalMaterial({ name, color: 0xeef1f0, roughness: 0.02, metalness: 1 }); m.userData.mirror = true; return m; }
  if (!name.startsWith('glass')) return undefined; const frost = name.startsWith('glassfrost'), amber = name === 'glass_amber';
  const m = new THREE.MeshPhysicalMaterial({ name, color: frost ? 0xcfd6d4 : amber ? 0x2a1204 : 0x050706, roughness: frost ? 0.5 : 0.02, metalness: 0, ior: window ? 1.8 : 1.5, opacity: frost ? 0.6 : amber ? 0.6 : name === 'glass_door' ? 0.12 : 0.05, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.defines = { ...m.defines, AIR_PREMULTIPLIED: '' }; m.userData = { glass: true, pane: window, through: frost ? 0.9 : undefined, noWeather: true }; return m; // ior 1.8 stands for the two panes of double glazing
}

/** What is seen through the openings from inside is dimmed, like the second exposure in an architectural photograph. `keep` is the share let through. It fades out as the camera leaves the house. */
export class Veil {
  mesh: THREE.Mesh; keep = { value: 1 };
  constructor(panes: PaneInfo[], indoor: { value: number }) {
    const pos: number[] = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const p of panes) { n.set(...p.n); a.set(...p.a).addScaledVector(n, 0.085); b.set(...p.b).addScaledVector(n, 0.085); const q = [a.clone(), new THREE.Vector3(b.x, a.y, b.z), b.clone(), new THREE.Vector3(a.x, b.y, a.z)]; const into = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).dot(n) < 0; for (const i of into ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...q[i].toArray()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ name: 'veil', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uKeep: this.keep, uIn: indoor }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uKeep, uIn; void main() { gl_FragColor = vec4( vec3( mix( 1.0, uKeep, uIn ) ), 1.0 ); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'veil'; this.mesh.renderOrder = 4; this.mesh.userData.cat = 'veil'; this.mesh.visible = false;
  }
  /** `inside` and `outside`: mean radiance of the room and of the view. The view may stay `ratio` times brighter than the room, but is never dimmed by more than about 1.3 stops. */
  update(inside: number, outside: number, indoor: number, ratio = 5) { this.keep.value += (Math.min(1, Math.max(0.4, ratio * inside / Math.max(outside, 1e-5))) - this.keep.value) * 0.2; this.mesh.visible = indoor > 0.01 && this.keep.value < 0.99; }
  dispose() { this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
