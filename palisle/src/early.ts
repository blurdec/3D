/* The models that the view begins with. They are asked for together with the code that draws them, not after it, so they do
 * not wait for that to arrive first. No 3D code here, so the page can use it from the start. */
import type { Species } from './card';
import bear from './assets/3d/pals/bear.glb?url';
import cat from './assets/3d/pals/cat.glb?url';
import dog from './assets/3d/pals/dog.glb?url';
import fox from './assets/3d/pals/fox.glb?url';
import nature from './assets/3d/nature.glb?url';
import panda from './assets/3d/pals/panda.glb?url';
import rabbit from './assets/3d/pals/rabbit.glb?url';

export const NATURE = nature, PALS: Readonly<Record<Species, string>> = { bear, cat, dog, fox, panda, rabbit };
const asked = new Map<string, Promise<ArrayBuffer | undefined>>();
const ask = (url: string): void => { asked.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : undefined)).catch(() => undefined)); };
/** With a companion when the view begins beside it. */
export function hurry(who?: Species): void { ask(NATURE); if (who) ask(PALS[who]); }
/** What was asked for already, once. Without it the usual way is still there. */
export function early(url: string): Promise<ArrayBuffer | undefined> | undefined { const p = asked.get(url); asked.delete(url); return p; }
