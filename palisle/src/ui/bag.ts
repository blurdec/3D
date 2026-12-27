import { $, icon } from './dom';

export interface Tile { picture: string; name: string; /** Opens this window, or does something else. */ go: string | (() => void); /** Left out when it cannot work here. */ here?: () => boolean; /** How many new things are inside. */ news?: () => number; /** Shown on its tile, but told elsewhere already. */ told?: true }

/** The bag is closed at first, so its pictures let the island go before them, and are there by the time someone opens it. */
const later = (img: HTMLImageElement): HTMLImageElement => { img.loading = 'lazy'; setTimeout(() => { img.loading = 'eager'; }, 4000); return img; };
/** The bag: everything that is not needed every minute, as small toys, sorted into pockets. */
export function setupBag(pockets: readonly (readonly [name: string, tiles: readonly Tile[]])[], bell: { picture: string; news(): number; first(): { title: string; count: number } | undefined }, kept: () => readonly [icon: string, words: string, fine: boolean]): () => void {
  const box = $('bag'), badge = $('bag-count');
  const all = pockets.flatMap(([title, tiles], i) => {
    const head = document.createElement('h3'), list = document.createElement('ul');
    head.className = 'part'; head.id = `bag-${i}`; head.textContent = title; list.className = 'shelf'; list.setAttribute('aria-labelledby', head.id); $('bag-list').append(head, list);
    return tiles.map((t) => {
      const li = document.createElement('li'), b = document.createElement('button'), img = later(new Image(192, 192)), name = document.createElement('span'), dot = document.createElement('i');
      img.src = t.picture; img.alt = ''; name.textContent = t.name; dot.className = 'count'; dot.ariaHidden = 'true';
      b.type = 'button'; b.append(img, name, dot); li.append(b); list.append(li);
      b.onclick = () => { box.hidePopover(); if (typeof t.go === 'string') $(t.go).showPopover(); else t.go(); };
      return { t, li, b, dot };
    });
  });
  // The notification box hangs above the pockets, with the newest thing written on it.
  const ring = document.createElement('button'), pic = later(new Image(192, 192)), text = document.createElement('span'), many = document.createElement('i');
  pic.src = bell.picture; pic.alt = ''; ring.type = 'button'; ring.className = 'doorbell'; many.className = 'count'; many.ariaHidden = 'true'; ring.append(pic, text, many); $('bag-list').prepend(ring);
  ring.onclick = () => { box.hidePopover(); $('bell').showPopover(); };
  const paint = (): void => {
    let sum = bell.news();
    const top = bell.first(); many.hidden = !top; many.textContent = String(top?.count ?? 0); text.replaceChildren(Object.assign(document.createElement('b'), { textContent: 'กล่องแจ้งเตือน' }), Object.assign(document.createElement('small'), { textContent: top?.title ?? 'อ่านครบทุกเรื่องแล้ว' }));
    for (const { t, li, b, dot } of all) { const n = t.news?.() ?? 0; if (!t.told) sum += n; li.hidden = t.here ? !t.here() : false; dot.hidden = !n; dot.textContent = String(n); b.ariaLabel = n ? `${t.name} ใหม่ ${n}` : t.name; }
    const [sign, words, fine] = kept(), line = $('kept'); if (line.dataset.of !== words) { line.dataset.of = words; line.classList.toggle('not', !fine); line.innerHTML = `${icon(sign)}<span>${words}</span>`; }
    badge.hidden = !sum; badge.textContent = String(sum);
  };
  box.addEventListener('beforetoggle', paint);
  return paint;
}
