// The app's state, and the contracts between its modules. Every module is owned by one person (see BRIEF.md); this file is the agreement.
import type * as THREE from 'three';
import type { Home } from './house/home';
import type { SkyLight } from './world/sky';

export type Biome = 'forest' | 'desert' | 'creek' | 'meadow' | 'lake' | 'ozark' | 'buffalo' | 'aspen' | 'redrock' | 'hillside';
export type Season = 'summer' | 'winter';
export type Weather = 'sun' | 'cloud' | 'rain'; // rain falls as snow in winter
export type Hour = 'morning' | 'noon' | 'golden' | 'dusk' | 'night';
export type Mode = 'gallery' | 'tour' | 'walk' | 'orbit' | 'fly';
export type Quality = 'low' | 'medium' | 'high' | 'ultra';
/** Strings of lights outside: none, warm white, or coloured. */ export type Xmas = 'off' | 'warm' | 'colour'; /** How many: along the front; all round with icicles and lit posts; or the yard as well. */ export type XmasLevel = 'low' | 'medium' | 'high';
/** Where the cars stand: as the design has it, a gravel place, under a roof on posts, or in a closed bay between two 20 ft containers. */ export type ParkingKind = 'none' | 'pad' | 'carport' | 'garage';
export const XMAS: Xmas[] = ['off', 'warm', 'colour'], XMAS_LEVELS: XmasLevel[] = ['low', 'medium', 'high'], PARKING: ParkingKind[] = ['none', 'pad', 'carport', 'garage'];
/** The light of sky and sun can be made brighter or darker by so many stops. */ export const AMBIENT = 3;
/** The same list for the tools: tools/places.mjs. */ export const BIOMES: Biome[] = ['forest', 'desert', 'creek', 'meadow', 'lake', 'ozark', 'buffalo', 'aspen', 'redrock', 'hillside'];
export const HOURS: Hour[] = ['morning', 'noon', 'golden', 'dusk', 'night'];
/** What an address may say. It can come from anywhere, so nothing else is taken from it. */
const KNOWN: Record<string, readonly string[]> = { biome: BIOMES, season: ['summer', 'winter'], weather: ['sun', 'cloud', 'rain'], hour: HOURS, mode: ['tour', 'walk', 'orbit', 'fly'], lamps: ['auto', 'on', 'off'], fire: ['auto', 'on', 'off'], quality: ['auto', 'low', 'medium', 'high', 'ultra'], xmas: XMAS, xmasLevel: XMAS_LEVELS, parking: PARKING };
export const known = (k: string, v: string | null): v is string => v !== null && (KNOWN[k]?.includes(v) ?? true);

export interface State {
  design: string | null; biome: Biome; season: Season; weather: Weather; hour: Hour;
  lamps: 'auto' | 'on' | 'off'; fire: 'auto' | 'on' | 'off'; wire: boolean; quality: Quality | 'auto'; mode: Mode;
  /** Colours and materials other than the design's, like "steel-rust,floor-walnut" (house/finishes.ts); '' is as designed. It belongs to the home: another design starts with '' unless it is given along with it. */ finish: string;
  /** Extras that a visitor adds to any home. They are no part of the design and change nothing in its baked light. */ xmas: Xmas; xmasLevel: XmasLevel; parking: ParkingKind;
  /** Light of the sky and the sun, in stops above or below what the hour and the weather give (0). Lamps, fires and Christmas lights keep theirs. */ ambient: number;
}
/** Only for tests and thumbnails: pin the camera. Coordinates are world metres. */
export interface Pin { eye?: [number, number, number]; look?: [number, number, number]; fov?: number }
export const DEFAULTS: State = { design: null, biome: 'forest', season: 'summer', weather: 'sun', hour: 'morning', lamps: 'auto', fire: 'auto', wire: false, quality: 'auto', mode: 'gallery', finish: '', xmas: 'off', xmasLevel: 'low', parking: 'none', ambient: 0 };

/** What every module gets to work with. */
export interface Ctx {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; canvas: HTMLCanvasElement; state: State;
  home: () => Home | null; world: () => WorldLike | null; quality: () => Quality;
  /** Listen to changes of the state. Returns a function that stops listening. */
  on(what: 'state' | 'home' | 'loading' | 'stop' | 'mode' | 'missing', f: (v?: any) => void): () => void;
  emit(what: 'state' | 'home' | 'loading' | 'stop' | 'mode' | 'missing', v?: any): void;
}
/** How the outside looks right now; moves smoothly from one setting to the next. */
export interface Conditions { snow: number; wet: number; rain: number; snowfall: number; wind: number; night: number; sunDir: THREE.Vector3; sun: THREE.Color; light: SkyLight; haze: THREE.Color; hazeDensity: number }

/** The land around the house. src/world/world.ts exports `loadWorld(ctx, biome, design): Promise<WorldLike>`. */
export interface WorldLike {
  biome: Biome; group: THREE.Group;
  /** Ground height at a point. Exactly 0 on the pad: everywhere within 15 m of the house footprint's edge, except where water is. */
  heightAt(x: number, z: number): number;
  /** Albedo (linear) of the ground near the house and tint of the horizon seen from it, for the light in the sky's lower half. */
  ground(season: Season): THREE.Color; horizon(season: Season): THREE.Color;
  /** Best compass bearing of the sun for this place at an hour, degrees clockwise from north. */
  sunAzimuth(hour: Hour): number;
  /** False when this design needs the place built differently (creek and lake exist turned east to west too): the app then loads it again. Absent: the place suits every home. */
  suits?(design: string | null): Promise<boolean>;
  /** Metres of snow lying on open ground in deep winter, and how patchy it is (0 even .. 1 mostly bare), so that decks and roofs carry as much as the land round them. */
  snowDepth?: number; snowPatchy?: number;
  /** This place's own hero view of a home, in the form of `design.hero`. Absent or null: the design's. Always the same for the same home. */
  hero?(home: Home): { eye: [number, number, number]; look: [number, number, number]; fov: number } | null;
  /** Fit clearings, plants and the ground's contact shadow to a home. */
  setHome(home: Home | null): void;
  /** Called every frame. */
  update(dt: number, c: Conditions): void;
  /** Objects to skip or simplify in wireframe are the wireframe module's concern; it finds meshes by walking `group`. */
  dispose(): void;
}
/** The sky, sun, haze and image-based light. src/world/atmosphere.ts exports class Atmosphere implements this. */
export interface AtmosphereLike { conditions: Conditions; /** Brighter or darker by so many stops than the hour gives; without `snap` in a moment. */ ambient(stops: number, snap?: boolean): void; /** Aim for the current state; `snap` skips the crossfade. */ target(state: State, world: WorldLike | null, snap: boolean): Promise<void>; /** True while light is still moving. */ update(dt: number): boolean }
/** Falling rain and snow, drops on glass, puddles. src/world/weather.ts exports class Precipitation. */
export interface PrecipitationLike { setHome(home: Home | null): void; update(dt: number, c: Conditions): void; prepare?(): Promise<void> }
export interface TourStop { label: string; t: number; room?: string }
/** Who holds the camera. src/camera/director.ts exports class Director. */
export interface DirectorLike {
  /** Plan the tour for a home. The camera starts at the design's hero view. */
  setHome(home: Home | null, world: WorldLike | null): void; heroPose(home: Home): { eye: THREE.Vector3; look: THREE.Vector3; fov: number };
  stops: TourStop[]; progress: number; duration: number; playing: boolean; speed: number;
  play(): void; pause(): void; seek(t: number): void; goRoom(id: string): void; setMode(m: Mode): void; update(dt: number): void;
}
/** Something added to a home at the visitor's wish (src/extras). `group` is in the scene all the time; `setHome` runs after the land has been fitted to the home, `show` after every change of the state (snap: at once, without a transition; it resolves when all is loaded). */
export interface ExtraLike { group: THREE.Group; setHome(home: Home | null, world: WorldLike | null): void; show(state: State, snap: boolean): Promise<void>; update(dt: number, c: Conditions): void }
/** Wireframe. src/engine/wireframe.ts exports class Wire. */
export interface WireLike { set(on: boolean, snap: boolean): void; refresh(): void; update(dt: number): void; /** Resolves when the lines of everything loaded exist. */ ready?(): Promise<unknown>; /** Draws the frame instead of the normal post chain when it returns true. */ render(dt: number): boolean }
