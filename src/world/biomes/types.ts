// What makes one place different from another. Everything else (mesh, blending, snow, wetness, shade, scattering) is shared: terrain.ts, ground.ts, scatter.ts.
import type { Home } from '../../house/home';
import type * as THREE from 'three';
import type { Biome, Conditions, Ctx, Hour, Season } from '../../state';
import type { Plot, Way } from '../plot';
import type { Relief } from '../relief';
import type { Rule, Scatter } from '../scatter';
import type { Terrain } from '../terrain';
import type { Distant } from '../treeline';

export interface BiomeDef {
  id: Biome;
  /** Offline heightfields to load from assets/world/, handed to `height` in this order. */
  reliefs?: string[];
  /** The first relief is the land from 768 m outwards (a separate, error-driven mesh, shaded with <name>_shade.ktx2 when `shade` is set). `height` must have become relief[0].at(x, z) by then. */ far?: boolean; shade?: string;
  /** The natural land, metres; any scale from centimetres to mountains. Must be near 0 around the origin: it is pulled down to exactly 0 on the pad, over `blend` metres outside it. */
  height(x: number, z: number, relief: Relief[]): number;
  blend?: number;
  /** Level ground round the footprint, metres, where it is not 15 m all round: a house on a slope. +z is the front. The land is then moved along z so that the slope begins at every home's front. */ pad?: { side: number; back: number; front: number };
  /** Earthworks instead of `blend`: the pad's edge falls or rises as a bank this steep (rise per metre) until it meets the hill. */ bank?: number;
  /** Last word on the height, after the pad has been flattened: channels, lake beds, banks. */
  carve?(x: number, z: number, h: number): number;
  /** True for cells of the shared mesh to leave out, because the biome brings its own finer mesh there (use terrain.material on it: everything is mapped by world position). Called with the cell's rectangle. */
  hole?(x0: number, z0: number, x1: number, z1: number): boolean;
  /** Where the shared mesh ends, metres from the house (default and most: 5700). Bring your own backdrop beyond it. */
  radius?: number;

  /** Ground texture sets, at most 8, by index in `splat`. */
  layers: string[];
  /** Per layer: tint (linear RGB factor), size factor of the pattern, roughness factor. */
  look?: { tint?: [number, number, number]; size?: number; rough?: number }[];
  /** GLSL body of `void splat(Site s, inout float w[NL])`: how much of each layer lies here (any positive numbers). See ground.ts for Site. */
  splat: string;
  /** More GLSL: declarations placed before main, and code run after blending that may change `g` (Ground: albedo, n, rough, ao, snow, wet, puddle) with the Site `s` at hand. */
  pars?: string; tweak?: string;
  /** Extra uniforms for pars, splat and tweak. */
  uniforms?: Record<string, THREE.IUniform>;
  /** Free channels for the shader (0..1 unless your splat knows better), painted when a home is set.
   *  near: +-64 m at 0.25 m; channel 0 is the distance from the way's edge (metres, negative on it, set by the terrain), 1..3 are yours (3 = how readily puddles stand).
   *  wide: +-512 m at 2 m; channel 3 is the open share of the sky under the trees (set by the scatter), 0..2 are yours. */
  /** The part of paintNear that is the same for every home: painted once, when the place is built. paintNear finds it in `out`. */ paintStill?(x: number, z: number, out: Float32Array): void;
  paintNear?(x: number, z: number, out: Float32Array, at: Spot): void; paintWide?(x: number, z: number, out: Float32Array, t: Terrain): void;
  /** Depth of a full winter's snow (m) on open flat ground, and share of ground left bare (0 = closed cover, 1 = a dusting in the hollows). */
  snowDepth: number; snowPatchy?: number;
  /** GLSL: `float snowCut(vec2 xz)`, factor on the snow's depth (no snow on open water), with the uniforms it needs. Used in the vertex shader too. */
  snowCut?: string;

  /** The way from afar to the house: x, z, half width, ending some metres before the front door; the footpath to the door is added for each home. */
  way(plot: Plot): [number, number, number][];
  /** half width of the footpath between the way's end and the door */ footpath?: number;

  scatter: Rule[] | ((plot: Plot) => Rule[]);
  /** Woods beyond the reach of real plants. */ distant?: Distant[];
  /** How closed the trees' roof is, 0..1, and its height: darkens sky light under it. */
  canopy?: [number, number]; /** where crowns begin, as a share of the tree's height (for shade) */ crownFrom?: number;

  ground(season: Season): THREE.Color; horizon(season: Season): THREE.Color; sunAzimuth(hour: Hour): number;

  /** Things of the biome's own (water, backdrops, fences). Add them to `group`; `setHome` runs after the land and the plants have been fitted to the home. */
  build?(b: BuildEnv): Promise<BiomeParts | void>;
}
/** What the land knows about a point near the house. */
export interface Spot { h: number; plot: Plot; way: Way; /** metres from house and decks */ house: number; /** metres from the way's edge, negative on it */ path: number }
export interface BuildEnv { ctx: Ctx; terrain: Terrain; scatter: Scatter; group: THREE.Group; reliefs: Relief[] }
export interface BiomeParts { /** this place's own hero view of a home; asked for before the plants are set */ hero?(home: Home): { eye: [number, number, number]; look: [number, number, number]; fov: number } | null; /** x, z, radius, height of things that the scatter does not know */ obstacles?(): number[]; setHome?(plot: Plot): void; update?(dt: number, c: Conditions): void; dispose?(): void; /** height of the water's surface, -Infinity where dry */ waterAt?(x: number, z: number): number }
