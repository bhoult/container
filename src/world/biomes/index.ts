import type { Biome } from '../../state';
import type { BiomeDef } from './types';
/** Each place in its own chunk, loaded when it is chosen. */
export const biomes: Record<Biome, () => Promise<BiomeDef>> = {
  forest: () => import('./forest').then(m => m.forest), meadow: () => import('./meadow').then(m => m.meadow), desert: () => import('./desert').then(m => m.desert),
  creek: () => import('./creek').then(m => m.creek()), lake: () => import('./lake').then(m => m.lake()),
};
