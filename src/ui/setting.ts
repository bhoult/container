// Place, season, weather and hour as a small visual picker. The same one serves the gallery and the view.
import { asset } from '../engine-assets';
import { BIOMES, HOURS, PARKING, XMAS, type Biome, type Hour, type ParkingKind, type Season, type State, type Weather, type Xmas } from '../state';
import { h, icon, radios, svg } from './dom';
import type { Setting } from './summary';

export const PLACE: Record<string, string> = { forest: 'Pine forest', desert: 'Desert', creek: 'Mountain creek', meadow: 'Meadow', lake: 'Lake', ozark: 'Arkansas Ozarks', buffalo: 'Arkansas river bluff', aspen: 'Colorado aspens', redrock: 'Colorado red rocks', hillside: 'Hillside' };
export const LIGHTS: Record<Xmas, string> = { off: 'None', warm: 'Warm white', colour: 'Coloured' }, CARS: Record<ParkingKind, string> = { none: 'As designed', pad: 'Gravel place', carport: 'Carport', garage: 'Garage' };
export const HOUR: Record<string, string> = { morning: 'Morning', noon: 'Midday', golden: 'Evening', dusk: 'Dusk', night: 'Night' };
const lc = (s: string) => s.toLowerCase();
export const weatherName = (w: string, season: string) => w === 'rain' ? (season === 'winter' ? 'Snow' : 'Rain') : w === 'cloud' ? 'Cloud' : 'Clear';
/** "Pine forest, rainy summer evening" */
export const settingText = (s: Setting) => `${PLACE[s.biome] ?? s.biome}, ${s.weather === 'rain' ? (s.season === 'winter' ? 'snowy' : 'rainy') : s.weather === 'cloud' ? 'cloudy' : s.hour === 'night' || s.hour === 'dusk' ? 'clear' : 'sunny'} ${s.season} ${lc(HOUR[s.hour] ?? s.hour)}`;
/** Pages turn dark after sunset. */
export const isDark = (hour: string) => hour === 'dusk' || hour === 'night';

const SUN: Record<Hour, [number, number]> = { morning: [22, 38], noon: [78, 10], golden: [130, 36], dusk: [164, 62], night: [200, 80] };
export interface Picker { el: HTMLElement; show(s: Setting): void }
export function settingPicker(set: (c: Partial<Setting>) => void, first: Setting): Picker {
  const place = radios<Biome>('place', 'Place', BIOMES.map(b => ({ v: b, label: PLACE[b], look: h('span', { class: `pl pl-${b}` }, h('img', { alt: '', loading: 'lazy', onerror: (e: Event) => (e.target as HTMLElement).remove() })) })), first.biome as Biome, v => set({ biome: v }), 'places');
  const season = radios<Season>('season', 'Season', [{ v: 'summer', label: 'Summer', look: icon('summer') }, { v: 'winter', label: 'Winter', look: icon('winter') }], first.season as Season, v => set({ season: v }), 'row');
  const weather = radios<Weather>('weather', 'Weather', [{ v: 'sun', label: 'Clear', look: icon('sun') }, { v: 'cloud', label: 'Cloud', look: icon('cloud') }, { v: 'rain', label: 'Rain', look: h('span', { class: 'wx' }, icon('rain'), icon('snow')) }], first.weather as Weather, v => set({ weather: v }), 'row');
  // The day as the sun's path over the horizon: pick where the sun stands.
  const hour = radios<Hour>('hour', 'Time of day', HOURS.map(v => ({ v, label: HOUR[v], style: `left:${SUN[v][0] / 2.2}%;top:${SUN[v][1]}%`, look: h('i') })), first.hour as Hour, v => set({ hour: v }), 'day'); hour.querySelector('.opts')!.prepend(svg('<svg viewBox="0 0 220 100" preserveAspectRatio="none" aria-hidden="true"><path d="M4 58C22 -8 122 -8 152 50S186 80 216 80"/><path class="hz" d="M0 54H220"/></svg>'));
  const el = h('div', { class: 'picker' }, place, season, weather, hour);
  const show = (s: Setting) => { place.value = s.biome as Biome; season.value = s.season as Season; weather.value = s.weather as Weather; hour.value = s.hour as Hour; el.dataset.season = s.season; weather.querySelectorAll('label')[2].lastElementChild!.textContent = weatherName('rain', s.season); weather.querySelectorAll('label')[2].title = weatherName('rain', s.season); place.querySelectorAll('img').forEach((img, i) => { const src = asset(`thumbs/place-${BIOMES[i]}-${s.season}.webp`); if (img.src !== src) img.src = src; }); }; show(first);
  return { el, show };
}
export type Extras = Pick<State, 'xmas' | 'parking'>;
/** Christmas lights and parking: what one adds to a home while looking at it. */
export function extrasPicker(set: (c: Partial<Extras>) => void, first: Extras) {
  const xmas = radios<Xmas>('xmas', 'Christmas lights', XMAS.map(v => ({ v, label: LIGHTS[v] })), first.xmas, v => set({ xmas: v }), 'seg'), parking = radios<ParkingKind>('parking', 'Parking', PARKING.map(v => ({ v, label: CARS[v] })), first.parking, v => set({ parking: v }), 'seg');
  const note = h('p', { class: 'fine', hidden: true }); return { el: h('div', { class: 'extras' }, xmas, parking, note), note, show(s: Extras) { xmas.value = s.xmas; parking.value = s.parking; } };
}
