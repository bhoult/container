import type { Biome } from '../../state';
import type { BiomeDef } from './types';
/** Each place in its own chunk, loaded when it is chosen. Creek and lake exist turned east to west as well (side.ts). */
export const sided: Biome[] = ['creek', 'lake'];
export const biomes: Record<Biome, (mirrored: boolean) => Promise<BiomeDef>> = {
  forest: () => import('./forest').then(m => m.forest), meadow: () => import('./meadow').then(m => m.meadow), desert: () => import('./desert').then(m => m.desert),
  creek: f => import('./creek').then(m => m.creek(f)), lake: f => import('./lake').then(m => m.lake(f)),
};
