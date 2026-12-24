import sheet from './goods.webp';

/* Pictures of everything that can stand on the island, eight to a row (art/blender/shopshots.py, same order). */
const SHEET = 'heartseat swing hammock teaset lounger campfire piano starlamp moonlamp garland jars toro glowcaps bloomarch bloomcart topcat birdbath tub hedge picket sunflowers studydesk bookcase globe easel telescope mailbox signpost pinwheels balloons sandcastle rowboat tent frogpool cake donut tilestone tilebrick tilewood planter raintree trumpet pine palm bougain daisy lavender boulder stack theme_spring theme_sakura theme_autumn theme_sea'.split(' ');
document.documentElement.style.setProperty('--goods', `url("${sheet}")`);
export const shot = (name: string): string => { const i = SHEET.indexOf(name); return `<i class="shot" style="--x:${i % 8};--y:${Math.floor(i / 8)}"></i>`; };
