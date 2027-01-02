import { CLOTH_IDS } from '../clothes';
import { FLY_IDS, SEA_IDS } from '../finds';
import { good$, GOODS, type GoodId } from '../goods';
import { COVER_IDS, INK_IDS, SHEET_IDS, STICKERS, type StickerId } from '../paper';
import { PLANT_IDS } from '../plants';
import { goodOf, PLOTS } from '../plots';
import worn from './clothes.webp';
import feasts from './festive.webp';
import found from './finds.webp';
import sheet from './goods.webp';
import studio from './instruments.webp';
import feastsBig from './festive-big.webp';
import sheetBig from './goods-big.webp';
import homesBig from './homes-big.webp';
import homes from './homes.webp';
import lands from './land.webp';
import landmarks from './marks.webp';
import stationery from './paper.webp';
import grown from './plants.webp';
import rooms from './rooms.webp';
import stickers from './stickers.webp';
import { ROOM_PICTURES, type RoomId } from '../rooms';

/* Pictures of everything that can stand on the island, eight to a row (art/blender/shopshots.py, same order). */
const SHEET = 'heartseat swing hammock teaset lounger campfire piano starlamp moonlamp garland jars toro glowcaps bloomarch bloomcart topcat birdbath tub hedge picket sunflowers studydesk bookcase globe easel telescope mailbox signpost pinwheels balloons sandcastle rowboat tent frogpool cake donut tilestone tilebrick tilewood planter raintree trumpet pine palm bougain daisy lavender boulder stack theme_spring theme_sakura theme_autumn theme_sea'.split(' ');
/* Everything that grows, nine to a row (art/blender/plantshots.py): what was just sown, a sprout, three stages of each plant, then each in its pot. */
const GROWN = ['seeded', 'sprout', ...PLANT_IDS.flatMap((p) => [0, 1, 2].map((n) => `${p}_${n}`)), ...PLANT_IDS.map((p) => `pot_${p}`)];
/* Clothes, and what friendship brings, eight to a row (art/blender/clothshots.py). Every animal has a hat of its own. */
const WEAR = [...CLOTH_IDS.map((id) => `wear_${id}`), 'gift_scarf', 'gift_bag', 'gift_glasses', ...['cat', 'dog', 'rabbit', 'bear', 'fox', 'panda'].map((who) => `gift_hat_${who}`)];
/* Houses, furniture and sweets, eight to a row (art/blender/shopshots.py, mode homes). */
const HOMES = 'townhall dresser joiner mailhouse camerahouse bed_wood bed_cloud bed_tent table_round table_warm table_desk rug_round rug_paw rug_flower lamp_floor lamp_moon lamp_mushroom shelf_low shelf_mirror shelf_house wall_picture wall_clock wall_lights corner_plant corner_tank corner_climb shortcake tart carrotcake jelly pumpkinpie cookies mochi macaron parfait museumhouse'.split(' ');
/* Butterflies and what the sea brings, five to a row (art/blender/shopshots.py, mode finds). */
const FOUND: readonly string[] = [...FLY_IDS.map((id) => `fly_${id}`), ...SEA_IDS.map((id) => `sea_${id}`)];
/* What the island gets at set numbers of rounds, and the shops of the village, five to a row (art/blender/shopshots.py, mode marks). */
const MARKS = 'house bridge lighthouse land1 pier clock library land2 windmill watermill land3 castle cafe bakery florist stationer bookshop parlour greenhouse'.split(' ').map((n) => `mark_${n}`);
/** Where the picture of one of them is: the sheet, its place on it, and how many stand in a row. */
export const markAt = (name: string): { url: string; i: number; cols: number } => ({ url: landmarks, i: MARKS.indexOf(`mark_${name}`), cols: 5 });
/* From the festivals, eight to a row (art/blender/shopshots.py, mode festive). */
const FEASTS = Object.keys(GOODS).filter((g) => good$(g as GoodId).shelf === 'feast');
/* Covers, inks and sheets of stickers, six to a row (art/stickers.py). */
const PAPER_GOODS: readonly string[] = [...COVER_IDS, ...INK_IDS, ...SHEET_IDS.slice(1).map((s) => `sticker_${s}`)];
/* Land from the shop, in one row (art/blender/shopshots.py, mode land). */
const LANDS: readonly string[] = PLOTS.map((p) => goodOf(p.id));
/** Packets of seeds go through these colours. */
const PAPER = ['#fde3a8', '#fbd0da', '#d9d0f5', '#f9c9c9', '#cfe0f8', '#d3ecd6'];
const INSTRUMENT_SHOTS = ['guitar', 'ukulele', 'drums', 'kalimba', 'xylophone'];
document.documentElement.style.setProperty('--instrument-shots', `url("${studio}")`);
document.documentElement.style.setProperty('--goods', `url("${sheet}")`);
document.documentElement.style.setProperty('--grown', `url("${grown}")`);
// The one thing being looked at stands large, larger than the small sheets are sharp. These load only then.
for (const [name, url] of [['--goods-big', sheetBig], ['--homes-big', homesBig], ['--feasts-big', feastsBig]] as const) document.documentElement.style.setProperty(name, `url("${url}")`);
document.documentElement.style.setProperty('--homes', `url("${homes}")`);
document.documentElement.style.setProperty('--feasts', `url("${feasts}")`);
document.documentElement.style.setProperty('--found', `url("${found}")`);
document.documentElement.style.setProperty('--marks', `url("${landmarks}")`);
document.documentElement.style.setProperty('--lands', `url("${lands}")`);
document.documentElement.style.setProperty('--rooms', `url("${rooms}")`);
/** The picture of a room, four to a row (art/blender/roomshots.py). */
export const roomShot = (id: RoomId): string => { const i = ROOM_PICTURES.indexOf(id); return `<i class="shot room" style="--x:${i % 4};--y:${Math.floor(i / 4)}"></i>`; };
document.documentElement.style.setProperty('--worn', `url("${worn}")`);
document.documentElement.style.setProperty('--stationery', `url("${stationery}")`);
document.documentElement.style.setProperty('--stickers', `url("${stickers}")`);
/** One sticker with its white edge, six to a row. */
export const sticker = (id: StickerId): string => { const i = STICKERS.indexOf(id); return `<i class="sticker" style="--x:${i % 6};--y:${Math.floor(i / 6)}"></i>`; };
export function shot(name: string): string {
  const instrument = INSTRUMENT_SHOTS.indexOf(name);
  if (instrument >= 0) return `<i class="shot instrument" style="--x:${instrument};--y:0"></i>`;
  const seed = /^seed_(.+)$/.exec(name)?.[1];
  if (seed) return `<i class="shot packet" style="--c:${PAPER[PLANT_IDS.findIndex((p) => p === seed) % PAPER.length]}"><i>${shot(`${seed}_2`)}</i></i>`;
  const paper = PAPER_GOODS.indexOf(name);
  if (paper >= 0) return `<i class="shot written" style="--x:${paper % 6};--y:${Math.floor(paper / 6)}"></i>`;
  const land = LANDS.indexOf(name);
  if (land >= 0) return `<i class="shot plot" style="--x:${land}"></i>`;
  const cloth = WEAR.indexOf(name);
  if (cloth >= 0) return `<i class="shot worn" style="--x:${cloth % 8};--y:${Math.floor(cloth / 8)}"></i>`;
  const feast = FEASTS.indexOf(name);
  if (feast >= 0) return `<i class="shot feast" style="--x:${feast % 8};--y:${Math.floor(feast / 8)}"></i>`;
  const home = HOMES.indexOf(name);
  if (home >= 0) return `<i class="shot homely" style="--x:${home % 8};--y:${Math.floor(home / 8)}"></i>`;
  for (const [list, look] of [[FOUND, 'found'], [MARKS, 'mark']] as const) { const at = list.indexOf(name); if (at >= 0) return `<i class="shot ${look}" style="--x:${at % 5};--y:${Math.floor(at / 5)}"></i>`; }
  const plant = GROWN.indexOf(name), i = plant < 0 ? SHEET.indexOf(name) : plant, row = plant < 0 ? 8 : 9;
  return `<i class="shot${plant < 0 ? '' : ' grown'}" style="--x:${i % row};--y:${Math.floor(i / row)}"></i>`;
}
