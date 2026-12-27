/* An animal for a card or a page: a photo, or a picture taken in the clothes it wears now. */
import type { Pose, Species } from '../card';
import type { Outfit } from '../wardrobe';
import { photoOf } from './portraits';

const taken = new Map<string, Promise<string>>();
/** Undressed, or where there is no 3D, it is the photo itself. */
export const bare = (wears: Outfit): boolean => !Object.keys(wears).length;
export function avatar(who: Species, pose: Pose, wears: Outfit): Promise<string> {
  if (bare(wears)) return Promise.resolve(photoOf(who, pose));
  const name = `${who} ${pose} ${JSON.stringify(wears)}`, known = taken.get(name);
  if (known) return known;
  const p = import('./poseshot').then(({ poseshot }) => poseshot(who, wears, pose)).catch((e: unknown) => { console.error(e); taken.delete(name); return photoOf(who, pose); });
  taken.set(name, p);
  return p;
}
