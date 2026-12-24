// The ground people live on: short and worn by the house, trodden where they walk to the water, meadow in drifts beyond.
import { noise, smooth } from './noise';
/** 0: short or worn, 1: grown tall. */
export const grown = (x: number, z: number, house: number, path: number) => smooth(1.6, 5, house + 2.4 * noise(x / 4.5, z / 4.5)) * smooth(0.3, 1.6, path + 0.6 * noise(x / 2, z / 2));
/** Bare earth close to walls, steps and decks. */
export const worn = (x: number, z: number, house: number) => smooth(1.5, 0.1, house + 0.9 * noise(x / 1.7, z / 1.7) + 0.5 * noise(x / 0.6, z / 0.6));
/** Flowers and tall grass come in drifts. */
export const drift = (x: number, z: number, k: number) => smooth(0.02, 0.3, noise(x / 6 + k, z / 6 + 7) + 0.35 * noise(x / 1.9, z / 1.9 + k));
/** How close a point is to a trodden line from a to b: 1 on it, 0 beside it. */
export function trodden(x: number, z: number, a: [number, number], b: [number, number], half = 0.42) { const bx = b[0] - a[0], bz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * bx + (z - a[1]) * bz) / (bx * bx + bz * bz))); const w = Math.sin(t * Math.PI) * 0.8 * Math.sin(t * 7 + a[0]), l = 1 / Math.hypot(bx, bz); return smooth(half + 0.35, half - 0.1, Math.hypot(x - a[0] - bx * t + bz * l * w, z - a[1] - bz * t - bx * l * w) + 0.25 * noise(x / 0.8, z / 0.8)); }
