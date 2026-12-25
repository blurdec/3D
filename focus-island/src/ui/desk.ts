import { coverOf, coversOf, inkOf, inksOf, wrapIn, write } from '../desk';
import { priceOf } from '../economy';
import type { GoodId } from '../goods';
import { BOOKS, COVER_IDS, cover$, INK_IDS, INKS, type CoverId, type InkId, type Which } from '../paper';
import type { Save } from '../save';
import { $, icon } from './dom';
import diary from './icons/diary.webp';
import notebook from './icons/notebook.webp';
import { shells } from './shop';
import { shot } from './shots';

const PLAIN: Record<Which, string> = { plan: notebook, diary };
/** One tile of a cover's pattern, as a picture for the browser. */
const pattern = (c: CoverId): string => { const { tile, art } = cover$(c); return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${tile}" height="${tile}">${art}</svg>`)}")`; };

/** Covers and ink. Both books show them on a page of their own, and what is not there yet leads to the shop. */
export function setupDesk(save: () => Save, commit: (next: Partial<Save>) => void, shop: (g: GoodId) => void) {
  const worn: Partial<Record<Which, string>> = {};
  return {
    /** Put the chosen cover on each window. */
    paint(): void {
      for (const book of Object.keys(BOOKS) as Which[]) {
        const c = coverOf(save().things, book), el = $(book);
        if (worn[book] === (c ?? '')) continue;
        worn[book] = c ?? ''; el.classList.toggle('covered', !!c);
        const v = c && cover$(c);
        for (const [k, x] of [['--board', v?.board], ['--art', c && pattern(c)], ...[0, 1, 2, 3].map((i) => [`--flap${i}`, v?.flaps[i]] as const)] as const) if (x) el.style.setProperty(k, x); else el.style.removeProperty(k);
      }
    },
    page(book: Which): string {
      const { things } = save(), have = coversOf(things), on = coverOf(things, book), inks = inksOf(things), ink = inkOf(things);
      const tile = (data: string, picture: string, name: string, pressed: boolean, price?: number): string => `<li><button type="button" ${data}${price === undefined ? ` aria-pressed="${pressed}"` : ' class="shut"'}>${picture}<span>${name}</span>${price === undefined ? '' : `<small>${shells(price)}</small>`}</button></li>`;
      const plain = (data: string, src: string, name: string, pressed: boolean): string => tile(data, `<img src="${src}" alt="" width="192" height="192">`, name, pressed);
      return `<button type="button" class="text back" data-k="undress" data-undress>${icon('left')}กลับ</button><h3 class="part">ปก${BOOKS[book]}</h3>
<ul class="covers">${plain('data-k="cv-" data-cover=""', PLAIN[book], 'ปกเดิม', !on)}${COVER_IDS.map((c) => tile(`data-k="cv-${c}" data-cover="${c}"`, shot(c), cover$(c).name.replace('ปก', ''), c === on, have.includes(c) ? undefined : priceOf(c))).join('')}</ul>
${book === 'diary' ? `<h3 class="part">หมึก</h3><ul class="covers">${tile('data-k="ik-" data-ink=""', '<i class="well"></i>', 'ดำนุ่ม', !ink)}${INK_IDS.map((c) => tile(`data-k="ik-${c}" data-ink="${c}"`, shot(c), INKS[c][0].replace('หมึก', ''), c === ink, inks.includes(c) ? undefined : priceOf(c))).join('')}</ul>` : ''}`;
    },
    /** Something on that page was tapped. */
    pick(book: Which, d: DOMStringMap): boolean {
      const { things } = save(), g = (d.cover || d.ink) as GoodId | '' | undefined;
      if (d.cover === undefined && d.ink === undefined) return false;
      if (g && !(coversOf(things) as string[]).includes(g) && !(inksOf(things) as string[]).includes(g)) shop(g);
      else commit({ things: d.cover === undefined ? write(things, (d.ink || undefined) as InkId | undefined, Date.now()) : wrapIn(things, book, (d.cover || undefined) as CoverId | undefined, Date.now()) });
      return true;
    },
  };
}
export type Desk = ReturnType<typeof setupDesk>;
