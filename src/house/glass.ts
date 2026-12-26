// Glass, mirrors and the filter in every outside opening that lets a camera show the room and the view at once.
import * as THREE from 'three';
import type { PaneInfo } from './types';

/** What coloured glass lets through, red, green, blue. */ const DYE: Record<string, [number, number, number]> = { red: [0.72, 0.05, 0.04], blue: [0.06, 0.16, 0.68], green: [0.08, 0.46, 0.14], violet: [0.34, 0.07, 0.52], teal: [0.05, 0.42, 0.44], gold: [0.85, 0.52, 0.10] };
/** Clear or frosted glass and mirror glass by name; undefined for other names. Light lost and reflections are worked out per angle in lighting.ts (PANE) or here for loose glass. */
export function glassMaterial(name: string, window: boolean): THREE.MeshPhysicalMaterial | undefined {
  if (name.startsWith('mirror')) { const m = new THREE.MeshPhysicalMaterial({ name, color: 0xeef1f0, roughness: 0.02, metalness: 1 }); m.userData.mirror = true; return m; }
  if (!name.startsWith('glass')) return undefined; const dye = DYE[name.slice(6)];
  if (dye && window) { const m = new THREE.MeshBasicMaterial({ name, color: new THREE.Color(...dye), transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); m.userData = { glass: true, noWeather: true }; return m as unknown as THREE.MeshPhysicalMaterial; } /* stained glass lies on the clear pane and only takes colours away from what is behind it */
  const frost = name.startsWith('glassfrost'), amber = name === 'glass_amber';
  const m = new THREE.MeshPhysicalMaterial({ name, color: dye ? new THREE.Color(...dye).multiplyScalar(0.16) : frost ? 0xcfd6d4 : amber ? 0x2a1204 : 0x050706, roughness: frost ? 0.5 : 0.02, metalness: 0, ior: window ? 1.8 : 1.5, opacity: dye ? 0.72 : frost ? 0.6 : amber ? 0.6 : name === 'glass_door' ? 0.12 : 0.05, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.defines = { ...m.defines, AIR_PREMULTIPLIED: '' }; m.userData = { glass: true, pane: window, through: frost ? 0.9 : undefined, noWeather: true }; return m; // ior 1.8 stands for the two panes of double glazing
}

/** Drops left on a shower screen; they melt into the glass with distance. */
export const drops = (s: THREE.WebGLProgramParametersWithUniforms) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
  { vec2 q = vec2( vWp.x + vWp.z, vWp.y ), dn = vec2( 0.0 ); float far = length( fwidth( q ) );
    for ( int k = 0; k < 2; k ++ ) { float f = k == 0 ? 62.0 : 118.0; vec2 g = q * f, id = floor( g ), h = fract( sin( vec2( dot( id, vec2( 127.1, 311.7 ) ), dot( id, vec2( 269.5, 183.3 ) ) ) ) * 43758.5453 ); float clump = 0.5 + 0.5 * sin( id.x * 0.11 * float( 2 - k ) + sin( id.y * 0.07 ) * 3.0 );
      if ( h.x > 0.62 + 0.3 * clump ) { vec2 c = fract( g ) - 0.5 - ( h.yx - 0.5 ) * 0.4; c.y *= 0.8; float r = 0.10 + 0.2 * h.y, d = length( c ) / r; if ( d < 1.0 ) dn += c / r * smoothstep( 1.0, 0.75, d ) * smoothstep( 0.7, 0.25, far * f ); } }
    vec3 up = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; normal = normalize( normal + normalize( cross( up, normal ) + 1e-4 ) * dn.x * 1.1 + up * dn.y * 1.1 ); diffuseColor.a = min( diffuseColor.a + dot( dn, dn ) * 0.10, 1.0 ); }`); };

/** What is seen through the openings from inside is dimmed, like the second exposure in an architectural photograph. `keep` is the share let through. It fades out as the camera leaves the house. */
export class Veil {
  mesh: THREE.Mesh; keep = { value: 1 }; /** the other way round, seen from outside only: lit rooms gain at dusk, so that windows glow */ glow: THREE.Mesh; gain = { value: new THREE.Color(1, 1, 1) };
  constructor(panes: PaneInfo[], indoor: { value: number }) {
    const pos: number[] = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (const p of panes) { n.set(...p.n); a.set(...p.a).addScaledVector(n, 0.085); b.set(...p.b).addScaledVector(n, 0.085); const q = [a.clone(), new THREE.Vector3(b.x, a.y, b.z), new THREE.Vector3(b.x, p.top?.[1] ?? b.y, b.z), new THREE.Vector3(a.x, p.top?.[0] ?? b.y, a.z)]; const into = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])).dot(n) < 0; for (const i of into ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pos.push(...q[i].toArray()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.ShaderMaterial({ name: 'veil', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { uKeep: this.keep, uIn: indoor }, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uKeep, uIn; void main() { gl_FragColor = vec4( vec3( mix( 1.0, uKeep, uIn ) ), 1.0 ); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.name = 'veil'; this.mesh.renderOrder = 4; this.mesh.userData.cat = 'veil'; this.mesh.visible = false;
    const back: number[] = []; for (let i = 0; i < pos.length; i += 9) back.push(...pos.slice(i, i + 3), ...pos.slice(i + 6, i + 9), ...pos.slice(i + 3, i + 6)); const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(back, 3)); const gm = m.clone(); gm.name = 'glow'; gm.uniforms = { uGain: this.gain, uIn: indoor }; gm.fragmentShader = 'uniform vec3 uGain; uniform float uIn; void main() { gl_FragColor = vec4( mix( uGain, vec3( 1.0 ), uIn ), 1.0 ); }'; this.glow = new THREE.Mesh(h, gm); this.glow.name = 'glow'; this.glow.renderOrder = 4; this.glow.userData.cat = 'veil'; this.glow.visible = false; this.mesh.add(this.glow);
  }
  /** `evening` 0 by day, 1 when lamps carry the rooms; `room` and `view` mean radiance of the lit rooms and of the land. */
  shine(room: number, view: number, evening: number, indoor: number) { const k = 1 + (Math.min(2.6, Math.max(1, 1.5 * view / Math.max(room, 1e-6))) - 1) * evening; this.gain.value.setRGB(1 + (k - 1) * 1.12, k, 1 + (k - 1) * 0.72); this.mesh.visible ||= indoor < 0.99 && k > 1.01; this.glow.visible = indoor < 0.99 && k > 1.01; }
  /** `inside` and `outside`: mean radiance of the room and of the view. The view may stay `ratio` times brighter than the room, but is never dimmed by more than about 1.3 stops. `k`: share of the way to go in this frame; slowly, or the windows flicker when the camera goes through a door from a dark room to a bright one. */
  update(inside: number, outside: number, indoor: number, k: number, ratio = 5) { this.keep.value += (Math.min(1, Math.max(0.4, ratio * inside / Math.max(outside, 1e-5))) - this.keep.value) * k; this.mesh.visible = indoor > 0.01 && this.keep.value < 0.99; }
  dispose() { for (const m of [this.mesh, this.glow]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}
