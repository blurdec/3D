import { CLOTH_IDS } from '../clothes';
import { PLANT_IDS } from '../plants';
import worn from './clothes.webp';
import sheet from './goods.webp';
import grown from './plants.webp';

/* Pictures of everything that can stand on the island, eight to a row (art/blender/shopshots.py, same order). */
const SHEET = 'heartseat swing hammock teaset lounger campfire piano starlamp moonlamp garland jars toro glowcaps bloomarch bloomcart topcat birdbath tub hedge picket sunflowers studydesk bookcase globe easel telescope mailbox signpost pinwheels balloons sandcastle rowboat tent frogpool cake donut tilestone tilebrick tilewood planter raintree trumpet pine palm bougain daisy lavender boulder stack theme_spring theme_sakura theme_autumn theme_sea'.split(' ');
/* Everything that grows, nine to a row (art/blender/plantshots.py): what was just sown, a sprout, three stages of each plant, then each in its pot. */
const GROWN = ['seeded', 'sprout', ...PLANT_IDS.flatMap((p) => [0, 1, 2].map((n) => `${p}_${n}`)), ...PLANT_IDS.map((p) => `pot_${p}`)];
/* Clothes, and what friendship brings, eight to a row (art/blender/clothshots.py). Every animal has a hat of its own. */
const WEAR = [...CLOTH_IDS.map((id) => `wear_${id}`), 'gift_scarf', 'gift_bag', 'gift_glasses', ...['cat', 'dog', 'rabbit', 'bear', 'fox', 'panda'].map((who) => `gift_hat_${who}`)];
/** Packets of seeds go through these colours. */
const PAPER = ['#fde3a8', '#fbd0da', '#d9d0f5', '#f9c9c9', '#cfe0f8', '#d3ecd6'];
document.documentElement.style.setProperty('--goods', `url("${sheet}")`);
document.documentElement.style.setProperty('--grown', `url("${grown}")`);
document.documentElement.style.setProperty('--worn', `url("${worn}")`);
export function shot(name: string): string {
  const seed = /^seed_(.+)$/.exec(name)?.[1];
  if (seed) return `<i class="shot packet" style="--c:${PAPER[PLANT_IDS.findIndex((p) => p === seed) % PAPER.length]}"><i>${shot(`${seed}_2`)}</i></i>`;
  const cloth = WEAR.indexOf(name);
  if (cloth >= 0) return `<i class="shot worn" style="--x:${cloth % 8};--y:${Math.floor(cloth / 8)}"></i>`;
  const plant = GROWN.indexOf(name), i = plant < 0 ? SHEET.indexOf(name) : plant, row = plant < 0 ? 8 : 9;
  return `<i class="shot${plant < 0 ? '' : ' grown'}" style="--x:${i % row};--y:${Math.floor(i / row)}"></i>`;
}
