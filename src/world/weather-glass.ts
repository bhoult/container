// Water on the windows: a small simulation of drops that land, sit, grow, let go, run down, swallow what lies in their way and leave a trail of beads.
// It covers one tile of about 1 x 2 m that all panes share at different offsets. The simulation writes the thickness of the water (mm) into a texture; the pane
// layer turns that into lenses and bends the finished picture behind the glass through them. In winter the same layer draws frost in the corners and mist at the edge.
import * as THREE from 'three';
import type { Home } from '../house/home';
import { around, shelter, SHELTER_GLSL, WX_NOISE } from '../engine/surface-weather';
import { air, sky } from './weather-fall';

const TW = 0.8, TH = 1.6, PX = 1200; // tile in metres, texels per metre
const MAXD = 7000, CELL = 0.008, GX = Math.round(TW / CELL), GY = Math.round(TH / CELL);

class Drops {
  n = 0; x = new Float32Array(MAXD); y = new Float32Array(MAXD); r = new Float32Array(MAXD); v = new Float32Array(MAXD); vx = new Float32Array(MAXD); rest = new Float32Array(MAXD); trail = new Float32Array(MAXD); /** may touch a neighbour: new, grown or moving */ act = new Float32Array(MAXD); private head = new Int32Array(GX * GY); private next = new Int32Array(MAXD); private due = 0; private s = 7;
  private rnd() { this.s = (Math.imul(this.s, 1664525) + 1013904223) >>> 0; return this.s / 4294967296; }
  private add(x: number, y: number, r: number) { if (this.n >= MAXD) return; const i = this.n++; this.x[i] = (x % TW + TW) % TW; this.y[i] = y; this.r[i] = r; this.v[i] = this.vx[i] = 0; this.rest[i] = this.rnd(); this.trail[i] = 0.006; this.act[i] = 1; }
  private kill(i: number) { const l = --this.n; if (i === l) return; for (const a of [this.x, this.y, this.r, this.v, this.vx, this.rest, this.trail, this.act]) a[i] = a[l]; }
  /** One step; `rain` 0..1 is how much arrives, `dry` how fast lying drops shrink. */
  step(dt: number, rain: number, dry: number) {
    this.due += dt * 260 * rain; while (this.due > 1) { this.due--; const q = this.rnd(); this.add(this.rnd() * TW, this.rnd() * TH, 0.0008 + 0.0026 * q * q * q + 0.0004 * this.rnd()); }
    const { x, y, r, v, vx, rest, trail, act, head, next } = this; head.fill(-1); for (let i = 0; i < this.n; i++) { const c = Math.min(GX - 1, x[i] / CELL | 0) + GX * Math.max(0, Math.min(GY - 1, y[i] / CELL | 0)); next[i] = head[c]; head[c] = i; } const n0 = this.n;
    for (let i = 0; i < n0; i++) {
      if (r[i] <= 0) continue; if (dry > 0) r[i] -= dry * dt * 0.00012; const crit = 0.0029 + 0.0011 * rest[i];
      if (r[i] > crit || v[i] > 0.004) { // running: it speeds up with its weight, sticks now and then, and wanders
        let want = r[i] > crit * 0.86 ? 0.03 + 95 * (r[i] - crit * 0.86) : 0; if (Math.sin(y[i] * 90 + rest[i] * 40) + Math.sin(y[i] * 37 + rest[i] * 9) > 1.35) want *= 0.12; v[i] += (Math.min(want, 0.42) - v[i]) * Math.min(1, dt * (want > v[i] ? 5 : 11)); vx[i] += (this.rnd() - 0.5) * dt * 1.6 - vx[i] * dt * 6; vx[i] = Math.max(-0.05, Math.min(0.05, vx[i])); const d = v[i] * dt; y[i] -= d; x[i] = (x[i] + vx[i] * Math.min(1, v[i] * 12) * dt * 3 + TW) % TW; trail[i] -= d;
        if (trail[i] < 0 && v[i] > 0.02) { trail[i] = 0.004 + 0.012 * this.rnd(); const q = Math.min(0.0013, r[i] * (0.14 + 0.24 * this.rnd())); if (q > 0.0004) { this.add(x[i] + (this.rnd() - 0.5) * 0.001, y[i] + r[i] * 1.5 + v[i] * 0.012, q); r[i] = Math.cbrt(Math.max(0, r[i] ** 3 - q ** 3)); } } if (y[i] < -0.02) { r[i] = 0; continue; }
      } else { v[i] = 0; if (!act[i]) continue; act[i] = 0; }
      const cx = x[i] / CELL | 0, cy = y[i] / CELL | 0; // swallow neighbours that touch
      for (let gy = Math.max(0, cy - 1); gy <= Math.min(GY - 1, cy + 1); gy++) for (let gx = cx - 1; gx <= cx + 1; gx++) for (let j = head[((gx + GX) % GX) + GX * gy]; j >= 0; j = next[j]) {
        if (j === i || r[j] <= 0 || r[j] > r[i] || (r[j] === r[i] && j > i)) continue; let dx = x[j] - x[i]; if (dx > TW / 2) dx -= TW; else if (dx < -TW / 2) dx += TW; const dy = y[j] - y[i]; const reach = (r[i] + r[j]) * 0.92; if (dx * dx + dy * dy * 0.7 > reach * reach || (v[i] > 0 && dy > r[i])) continue; const a = r[j] ** 3, b = r[i] ** 3; r[i] = Math.cbrt(a + b); const k = a / (a + b) * (v[i] > 0 ? 0.35 : 0.8); x[i] = (x[i] + dx * k + TW) % TW; y[i] += dy * k; r[j] = 0; act[i] = 1; }
    }
    for (let i = this.n - 1; i >= 0; i--) if (r[i] < 0.0003) this.kill(i);
  }
}
const Q = 'varying vec2 vQ; varying vec3 vD;';
const DROP_VS = /* glsl */`attribute vec4 seed; uniform float uGrow; ${Q} void main() { vQ = position.xy; float r = seed.z, st = 1.0 + min( seed.w * 2.6, 0.75 ); vD = vec3( r * 1000.0, seed.w, st ); vec2 p = vQ * uGrow * r * vec2( 1.0 / sqrt( st ), st ); p.y += r * ( st - 1.0 ) * 0.7; vec2 t = ( seed.xy + p ) / vec2( ${TW}, ${TH} ); gl_Position = vec4( t * 2.0 - 1.0, 0.0, 1.0 ); }`;
const DROP_FS = /* glsl */`${Q} void main() { float n = sin( atan( vQ.y, vQ.x ) * 3.0 + vD.x * 40.0 ) * 0.06 * step( vD.y, 0.004 ); float s = vQ.y > 0.0 && vD.y > 0.01 ? 1.0 + 0.55 * vQ.y : 1.0; float d = length( vec2( vQ.x * s, vQ.y ) ) * ( 1.03 + n ); if ( d > 1.0 ) discard; gl_FragColor = vec4( vD.x * 0.62 * pow( 1.0 - d * d, 0.62 ), 0.0, 0.0, 1.0 ); }`;
const WIPE_FS = /* glsl */`${Q} void main() { gl_FragColor = vec4( 0.0, 0.0, 0.0, smoothstep( 1.0, 0.6, length( vQ ) ) * step( 0.012, vD.y ) ); }`;

const PANE_VS = /* glsl */`attribute vec4 pane; attribute vec3 side; varying vec2 vU; varying vec2 vS; varying vec3 vP, vN, vA; void main() { vU = pane.xy; vS = pane.zw; vec4 p = modelMatrix * vec4( position, 1.0 ); vP = p.xyz; vN = normalize( mat3( modelMatrix ) * normal ); vA = normalize( mat3( modelMatrix ) * side ); gl_Position = projectionMatrix * viewMatrix * p; }`;
const PANE_FS = /* glsl */`
varying vec2 vU, vS; varying vec3 vP, vN, vA; uniform sampler2D uDrops, uFilm, uScene; uniform vec4 uView; uniform float uHasScene, uWater, uCold, uMist, uTime; uniform vec3 uSky[6]; uniform vec2 uAround; uniform mat4 projectionMatrix;
${SHELTER_GLSL}${WX_NOISE}
vec3 fallback( vec3 d ) { vec2 h = d.xz * d.xz / max( dot( d.xz, d.xz ), 1e-6 ); vec3 s = ( d.x > 0.0 ? uSky[ 2 ] : uSky[ 4 ] ) * h.x + ( d.z > 0.0 ? uSky[ 3 ] : uSky[ 1 ] ) * h.y; s *= mix( uAround.y, 1.0, smoothstep( uAround.x - 0.25, uAround.x + 0.15, d.y ) ); /* trees and hills stand before the low sky */ return d.y > 0.0 ? mix( s, uSky[ 0 ], d.y ) : mix( s * 0.6, uSky[ 5 ] * 0.45, min( 1.0, - d.y * 3.0 ) ); }
/** What is seen from here in direction d, from the picture already drawn (blurred by lod), else from the sky. */
vec3 behind( vec3 d, float lod ) { vec4 c = projectionMatrix * viewMatrix * vec4( vP + d * 7.0, 1.0 ); vec2 t = c.xy / max( c.w, 0.01 ) * 0.5 + 0.5; if ( uHasScene < 0.5 || c.w < 0.05 ) return fallback( d ); vec2 m = abs( t - 0.5 ); t = clamp( 1.0 - abs( 1.0 - abs( t ) ), 0.002, 0.998 ); vec3 a = min( textureLod( uScene, uView.xy + t * uView.zw, lod ).rgb, vec3( 40.0 ) ); return mix( a, fallback( d ), smoothstep( 0.55, 0.95, max( m.x, m.y ) ) ); }
void main() {
  vec3 N = vN, v = normalize( vP - cameraPosition ); float inside = dot( v, N ) > 0.0 ? 1.0 : 0.0; vec3 up = vec3( 0.0, 1.0, 0.0 ); vec2 e2 = min( vU, vS - vU ); float edge = min( e2.x, e2.y );
  vec3 q = vP + N * 0.10; float reach = max( rainReach( q ), 0.8 * openAbove( q ) ) * uWater; vec2 t = ( vU + vP.xz * 0.0 ) / vec2( ${TW}, ${TH} ) + fract( vS.yx * 7.31 + floor( ( vP.xz - vA.xz * vU.x ) * 2.0 + 0.5 ) * 0.381 ); vec4 col = vec4( 0.0 ); float lodD = log2( max( length( fwidth( vU ) ) * ${PX}.0, 1.0 ) );
  float mistN = vU.y < 0.24 || edge < 0.10 ? wxNoise( vU * 9.0 ) * 0.6 + wxNoise( vU * 31.0 ) * 0.4 : 0.5; float mist = uMist * ( smoothstep( 0.17, 0.0, vU.y + ( mistN - 0.5 ) * 0.10 ) * 0.9 + smoothstep( 0.07, 0.0, edge + ( mistN - 0.5 ) * 0.05 ) * 0.6 + 0.05 );
  float film = reach > 0.02 ? texture2D( uFilm, t ).r * reach : 0.0; float soft = uHasScene > 0.5 ? clamp( film * 0.35 + mist, 0.0, 0.92 ) : clamp( film * 0.06 + mist * 0.7, 0.0, 0.7 );
  if ( soft > 0.01 ) { vec3 b = uHasScene > 0.5 ? behind( v, 1.2 + 3.6 * smoothstep( 0.0, 0.6, mist ) ) : fallback( v ); vec3 glow = 0.30 * uSky[ 0 ] + 0.2 * fallback( vec3( v.x, 0.02, v.z ) ); b = mix( b, inside > 0.5 ? glow : b, mist * 0.35 ); col = vec4( b, 1.0 ) * soft; }
  vec2 corner = vec2( min( vU.x, vS.x - vU.x ), min( vU.y, ( vS.y - vU.y ) * 1.8 ) ); if ( uCold > 0.01 && ( length( corner ) + min( corner.x, corner.y ) * 0.9 < 0.33 || min( corner.x, corner.y ) < 0.03 ) ) { // frost: feathers that grow out of the corners
    vec2 c = corner; float r = length( c ), an = atan( c.y, c.x ); vec2 w = vec2( wxNoise( vU * 23.0 ), wxNoise( vU * 23.0 + 40.0 ) ) - 0.5; float rib = abs( sin( an * 13.0 + w.x * 5.0 + r * 9.0 ) ), barb = abs( sin( r * 240.0 + rib * 5.0 + w.y * 9.0 ) ); float grow = 0.17 + 0.10 * wxNoise( vU * 6.0 + 3.0 ) + 0.05 * rib; float lim = smoothstep( grow, 0.0, r + min( c.x, c.y ) * 0.9 ) + smoothstep( 0.016, 0.0, min( c.x, c.y ) + 0.02 * w.x ) * 0.45 * smoothstep( 0.7, 0.1, vU.y / vS.y ); float f = clamp( lim * ( 0.45 + 0.75 * barb * ( 0.4 + 0.6 * rib ) + 0.5 * wxNoise( vU * 190.0 ) ), 0.0, 1.0 ) * uCold * smoothstep( 0.25, 0.8, openAbove( q ) + 0.3 );
    vec3 g = 0.34 * uSky[ 0 ] + 0.34 * fallback( vec3( v.x, 0.05, v.z ) ) + 0.18 * uSky[ 5 ]; f *= 0.8; col = vec4( g, 1.0 ) * f + col * ( 1.0 - f ); }
  if ( reach > 0.03 ) {
    float st = 1.0 / ( ${TW} * ${PX}.0 ), sv = 1.0 / ( ${TH} * ${PX}.0 ), k = exp2( max( lodD - 0.5, 0.0 ) ), cut = 0.7 * max( 0.0, 0.75 - reach ), h = texture2D( uDrops, t ).r - cut;
    vec2 mb = vec2( 0.0 ); float mbm = 0.0; if ( h <= 0.02 && lodD < 2.0 ) { for ( int i = 0; i < 2; i ++ ) { float cs = i == 0 ? 0.0021 : 0.0034; vec2 gq = vU / cs + float( i ) * 31.0, b = floor( gq ), hh = wxHash2( b ); vec2 d = gq - b - 0.3 - 0.4 * hh; float r = 0.12 + 0.17 * hh.x, z = length( d ) / r; if ( z < 1.0 && hh.y < 0.62 * film + 0.02 ) { mb = - d / r * 0.9; mbm = smoothstep( 1.0, 0.7, z ); } } mbm *= smoothstep( 2.0, 0.8, lodD ) * ( 0.45 + 0.55 * uHasScene ); }
    if ( h > 0.02 || mbm > 0.0 ) {
      vec2 g = mbm > 0.0 ? mb : vec2( texture2D( uDrops, t + vec2( st * k, 0.0 ) ).r - texture2D( uDrops, t - vec2( st * k, 0.0 ) ).r, texture2D( uDrops, t + vec2( 0.0, sv * k ) ).r - texture2D( uDrops, t - vec2( 0.0, sv * k ) ).r ) / ( 2.0 * k ); vec3 S = normalize( N - vA * g.x - up * g.y ), o; float F;
      if ( inside > 0.5 ) { vec3 w = refract( v, - N, 0.75 ); o = refract( w, - S, 1.333 ); F = dot( o, o ) < 0.5 ? 1.0 : 0.02 + 0.98 * pow( 1.0 - max( dot( o, S ), 0.0 ), 5.0 ); if ( F > 0.99 ) o = reflect( w, - S ); }
      else { vec3 w = refract( v, S, 0.75 ); o = refract( w, N, 1.333 ); F = 0.02 + 0.98 * pow( 1.0 - max( dot( - v, S ), 0.0 ), 5.0 ); if ( dot( o, o ) < 0.5 ) o = w; }
      vec3 c = behind( o, 0.6 ) * ( 1.0 - F * 0.85 ); vec3 r = reflect( v, inside > 0.5 ? - S : S ); c += fallback( r ) * F * ( inside > 0.5 ? 0.12 : 0.8 ); float m = mbm > 0.0 ? mbm : smoothstep( 0.02, 0.22, h ) * smoothstep( 3.6, 2.2, lodD ); col = vec4( c, 1.0 ) * m + col * ( 1.0 - m );
    }
  }
  if ( col.a < 0.004 ) discard; gl_FragColor = col;
}`;

export class GlassWeather {
  private drops = new Drops(); private tile: THREE.WebGLRenderTarget; private film: THREE.WebGLRenderTarget; private geo: THREE.InstancedBufferGeometry; private seed: THREE.InstancedBufferAttribute; private fill: THREE.ShaderMaterial; private sc = new THREE.Scene(); private fc = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private refill = 0; private acc = 0;
  private uni = { ...shelter, ...around, uTime: air.uTime, uSky: air.uSky, uDrops: { value: null as THREE.Texture | null }, uFilm: { value: null as THREE.Texture | null }, uScene: { value: null as THREE.Texture | null }, uView: { value: new THREE.Vector4(0, 0, 1, 1) }, uHasScene: { value: 0 }, uWater: { value: 0 }, uCold: { value: 0 }, uMist: { value: 0 } };
  private mat = new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: PANE_VS, fragmentShader: PANE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false }); meshes: THREE.Mesh[] = []; private centers: THREE.Vector3[] = [];
  private fresh = false; private copy: { fb: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number } | null = null; /** bend the picture behind the glass (needs a copy of it), or only the sky's colours */ extras = true; private close = true;
  constructor(private r: THREE.WebGLRenderer) {
    const wrap = { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, format: THREE.RedFormat, magFilter: THREE.LinearFilter } as const; this.tile = new THREE.WebGLRenderTarget(TW * PX, TH * PX, { ...wrap, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.film = new THREE.WebGLRenderTarget(TW * PX / 2, TH * PX / 2, { ...wrap, minFilter: THREE.LinearFilter }); this.uni.uDrops.value = this.tile.texture; this.uni.uFilm.value = this.film.texture;
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.seed = new THREE.InstancedBufferAttribute(new Float32Array(MAXD * 4), 4); this.seed.setUsage(THREE.DynamicDrawUsage); g.setAttribute('seed', this.seed); g.instanceCount = 0;
    const flat = (o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, ...o }); const dm = flat({ uniforms: { uGrow: { value: 1 } }, vertexShader: DROP_VS, fragmentShader: DROP_FS, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), wm = flat({ uniforms: { uGrow: { value: 1.25 } }, vertexShader: DROP_VS, fragmentShader: WIPE_FS, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.fill = flat({ uniforms: { k: { value: 0 } }, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: 'uniform float k; void main() { gl_FragColor = vec4( k ); }', blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }); const q = new THREE.Mesh(g, dm), w = new THREE.Mesh(g, wm), fq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.fill); w.renderOrder = 2; fq.renderOrder = 1; for (const m of [q, w, fq]) m.frustumCulled = false; this.sc.add(q); this.fc.add(fq, w);
  }
  /** A layer just outside every pane in an outside wall; it moves with sliding and hinged doors. */
  setHome(h: Home | null) {
    for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); } this.meshes = []; this.centers = []; if (!h) return; const found: THREE.Mesh[] = []; h.group.updateMatrixWorld(true); h.group.traverse(o => { if (o instanceof THREE.Mesh && o.name.startsWith('glass:')) found.push(o); });
    for (const m of found) {
      const pos: number[] = [], nor: number[] = [], pane: number[] = [], side: number[] = [], idx: number[] = []; const wc = new THREE.Vector3(); let count = 0;
      for (const b of pieces(m.geometry)) { const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), w = c.clone().applyMatrix4(m.matrixWorld), thinX = s.x < s.z; const p = h.info.panes.find(p => { const lo = [0, 1, 2].map(i => Math.min(p.a[i], p.b[i]) - 0.12), hi = [0, 1, 2].map(i => Math.max(p.a[i], p.b[i]) + 0.12); return (Math.abs(p.n[0]) > 0.5) === thinX && w.x > lo[0] && w.x < hi[0] && w.y > lo[1] && w.y < hi[1] && w.z > lo[2] && w.z < hi[2]; }); if (!p || Math.max(s.x, s.z) < 0.05) continue;
        const n = new THREE.Vector3(...p.n), a = new THREE.Vector3(0, 1, 0).cross(n), W = Math.max(s.x, s.z), H = s.y, o = c.clone().addScaledVector(n, Math.min(s.x, s.z) / 2 + 0.0015), base = pos.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = o.clone().addScaledVector(a, (u - 0.5) * W); q.y += (v - 0.5) * H; pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); side.push(a.x, a.y, a.z); pane.push(u * W, v * H, W, H); } idx.push(base, base + 1, base + 2, base, base + 2, base + 3); wc.add(w); count++; }
      if (!count) continue; const g = new THREE.BufferGeometry(); for (const [k, v, z] of [['position', pos, 3], ['normal', nor, 3], ['pane', pane, 4], ['side', side, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, z)); g.setIndex(idx); g.computeBoundingSphere(); const o = sky(new THREE.Mesh(g, this.mat), 7); o.frustumCulled = true; o.name = 'water on glass'; o.position.copy(m.position); o.onBeforeRender = () => this.grab(); m.parent!.add(o); this.meshes.push(o); this.centers.push(wc.divideScalar(count));
    }
  }
  /** Let the drops of a long shower gather at once. */
  warm() { for (let i = 0; i < 700; i++) this.drops.step(0.04, 1, 0); this.refill = 255; }
  get empty() { return this.drops.n < 50; }
  /** Before the frame. rain, wet, cold and mist are 0..1. */
  update(dt: number, cam: THREE.Camera, rain: number, wet: number, cold: number, mist: number, on: boolean) {
    const water = Math.min(1, Math.max(rain, wet) * 1.4), need = on && (water > 0.01 || cold > 0.01 || mist > 0.01); let near = 1e9, reach = 1e9; this.meshes.forEach((m, i) => { m.visible = need; const d = this.centers[i].distanceTo(cam.position); near = Math.min(near, d); reach = Math.min(reach, d - (m.geometry.boundingSphere?.radius ?? 0)); }); this.close = water > 0.02 || reach < 3; /* dry frosted panes far away do without the copy */ this.fresh = false; this.uni.uWater.value = water; this.uni.uCold.value = cold; this.uni.uMist.value = mist; if (!need || (water < 0.01 && !this.drops.n) || near > 14) return;
    this.acc = Math.min(this.acc + dt, 0.05); while (this.acc > 1 / 90) { const s = Math.min(this.acc, 1 / 45); this.drops.step(s, rain, rain > 0.3 ? 0 : 1 - rain); this.acc -= s; }
    const d = this.drops, a = this.seed.array as Float32Array; let k = 0; const put = (i: number, x: number) => { if (k >= MAXD) return; a[k * 4] = x; a[k * 4 + 1] = d.y[i]; a[k * 4 + 2] = d.r[i]; a[k * 4 + 3] = d.v[i]; k++; }; for (let i = 0; i < d.n; i++) { put(i, d.x[i]); if (d.x[i] < 0.008) put(i, d.x[i] + TW); else if (d.x[i] > TW - 0.008) put(i, d.x[i] - TW); } this.geo.instanceCount = k; this.seed.clearUpdateRanges(); this.seed.addUpdateRange(0, k * 4); this.seed.needsUpdate = true;
    this.refill += dt * 45 * Math.min(1, rain + 0.1); const steps = Math.floor(this.refill); this.refill -= steps; this.fill.uniforms.k.value = steps / 255; const r = this.r, old = r.getRenderTarget(), au = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = false; r.setClearColor(0, 0); r.setRenderTarget(this.tile); r.clear(true, false, false); r.render(this.sc, this.cam); r.setRenderTarget(this.film); r.render(this.fc, this.cam); r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = au; r.shadowMap.autoUpdate = sh;
  }
  /** Called while the picture is being drawn, before the first wet pane: keep a copy of what is there so far, with blurred levels. */
  private grab() {
    if (this.fresh) return; this.fresh = true; const r = this.r, rt = r.getRenderTarget(); this.uni.uHasScene.value = 0; if (!this.extras || !this.close || !rt || rt.texture.type !== THREE.HalfFloatType) return; const gl = r.getContext() as WebGL2RenderingContext, q = (r as unknown as { properties: { get(o: unknown): any } }).properties.get(rt), src = (q.__webglMultisampledFramebuffer ?? q.__webglFramebuffer) as WebGLFramebuffer | undefined; if (!src || Array.isArray(src)) return; const w = rt.width, h = rt.height, st = r.state;
    if (!this.copy || this.copy.w !== w || this.copy.h !== h) {
      if (this.copy) { gl.deleteFramebuffer(this.copy.fb); gl.deleteTexture(this.copy.tex); this.uni.uScene.value?.dispose(); } const tex = gl.createTexture()!, fb = gl.createFramebuffer()!; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA16F, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, src); this.copy = { fb, tex, w, h }; this.uni.uScene.value = new THREE.ExternalTexture(tex);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, src); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.copy.fb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, src); st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, this.copy.tex); gl.generateMipmap(gl.TEXTURE_2D); const v = r.getCurrentViewport(new THREE.Vector4()); this.uni.uView.value.set(v.x / w, v.y / h, v.z / w, v.w / h); this.uni.uHasScene.value = 1;
  }
}
/** The separate boxes in a merged geometry: triangles that share corners belong together. */
function pieces(g: THREE.BufferGeometry): THREE.Box3[] {
  const ix = g.index!, p = g.attributes.position, id = new Map<string, number>(), up: number[] = [], pts: THREE.Vector3[] = []; const find = (a: number): number => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; const node = (i: number) => { const k = `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`; let n = id.get(k); if (n === undefined) { n = up.length; up.push(n); pts.push(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))); id.set(k, n); } return n; };
  for (let t = 0; t < ix.count; t += 3) { const a = find(node(ix.getX(t))), b = find(node(ix.getX(t + 1))); up[b] = a; const c = find(node(ix.getX(t + 2))); up[c] = find(a); } const m = new Map<number, THREE.Box3>(); pts.forEach((v, i) => { const r = find(i); let b = m.get(r); if (!b) m.set(r, b = new THREE.Box3()); b.expandByPoint(v); }); return [...m.values()];
}
