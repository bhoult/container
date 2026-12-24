// Which way round the creek and the lake lie for a home.
import { designUrl } from '../house/home';
const known = new Map<string, Promise<boolean>>();
/** True for homes whose hero view looks north-east: creek and lake are then built turned east to west, so that the water and the peak lie in that view.
 *  Decided by the design's hero view alone, never by what was loaded before: a home must look the same in the gallery and live. */
export function turned(design: string | null): Promise<boolean> {
  if (!design) return Promise.resolve(false); let p = known.get(design);
  if (!p) known.set(design, p = fetch(designUrl(design)).then(r => { if (!r.ok) throw new Error(`${design}: ${r.status}`); return r.json(); }).then(d => !!d.hero && d.hero.look[0] > d.hero.eye[0]).catch(() => { known.delete(design); return false; }));
  return p;
}
