/* Pictures of the animals, taken of the same models that live on the island (art/blender/portraits.py). Their backgrounds are clear. */
import type { Pose, Species } from '../card';
import bear from './animals/bear.webp';
import cat from './animals/cat.webp';
import dog from './animals/dog.webp';
import fox from './animals/fox.webp';
import panda from './animals/panda.webp';
import rabbit from './animals/rabbit.webp';

export const PHOTOS: Record<Species, string> = { cat, dog, rabbit, bear, fox, panda };
/** Each one's own colours, light in the middle. */
export const SHADES: Record<Species, readonly [light: string, deep: string]> = {
  cat: ['#fff3d9', '#ffd3a8'], dog: ['#eaf6ff', '#b4dbf5'], rabbit: ['#fff0f4', '#fbc5d3'], bear: ['#fff6d8', '#f8dc8e'], fox: ['#ecfaee', '#b5e2c4'], panda: ['#f5f0ff', '#d3c6f5'],
};
export const BACKS = Object.fromEntries(Object.entries(SHADES).map(([k, [a, b]]) => [k, `radial-gradient(circle at 50% 38%, ${a}, ${b})`])) as Record<Species, string>;

/* The same animals doing something (art/blender/portraits.py, mode poses), cut to what is there. */
const DOING = import.meta.glob<string>('./poses/*.webp', { eager: true, query: '?url', import: 'default' });
export const photoOf = (who: Species, pose: Pose): string => (pose === 'smile' ? PHOTOS[who] : DOING[`./poses/${who}-${pose}.webp`] ?? PHOTOS[who]);
