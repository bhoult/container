// The natural land under a home, for a place that has measured heights. None of the places here has: all stand on level ground, and the sheets of a slope (footings.ts, septic.ts) wait for a survey.
import type { Design } from '../ui/summary.ts';
export async function landOf(_d: Design, _place: string): Promise<{ /** height of the land against the level of the house, metres */ ground?: (x: number, z: number) => number; /** the last power pole */ pole?: [number, number] }> { return {}; }
