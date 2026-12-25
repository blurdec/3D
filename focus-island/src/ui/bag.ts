import { $, icon } from './dom';

export interface Tile { picture: string; name: string; /** Opens this window, or does something else. */ go: string | (() => void); /** Left out when it cannot work here. */ here?: () => boolean; /** How many new things are inside. */ news?: () => number }

/** The bag: everything that is not needed every minute, as small toys, sorted into pockets. */
export function setupBag(pockets: readonly (readonly [name: string, tiles: readonly Tile[]])[], kept: () => readonly [icon: string, words: string, fine: boolean]): () => void {
  const box = $('bag'), badge = $('bag-count');
  const all = pockets.flatMap(([title, tiles], i) => {
    const head = document.createElement('h3'), list = document.createElement('ul');
    head.className = 'part'; head.id = `bag-${i}`; head.textContent = title; list.className = 'shelf'; list.setAttribute('aria-labelledby', head.id); $('bag-list').append(head, list);
    return tiles.map((t) => {
      const li = document.createElement('li'), b = document.createElement('button'), img = new Image(192, 192), name = document.createElement('span'), dot = document.createElement('i');
      img.src = t.picture; img.alt = ''; name.textContent = t.name; dot.className = 'count'; dot.ariaHidden = 'true';
      b.type = 'button'; b.append(img, name, dot); li.append(b); list.append(li);
      b.onclick = () => { box.hidePopover(); if (typeof t.go === 'string') $(t.go).showPopover(); else t.go(); };
      return { t, li, b, dot };
    });
  });
  const paint = (): void => {
    let sum = 0;
    for (const { t, li, b, dot } of all) { const n = t.news?.() ?? 0; sum += n; li.hidden = t.here ? !t.here() : false; dot.hidden = !n; dot.textContent = String(n); b.ariaLabel = n ? `${t.name} ใหม่ ${n}` : t.name; }
    const [sign, words, fine] = kept(), line = $('kept'); if (line.dataset.of !== words) { line.dataset.of = words; line.classList.toggle('not', !fine); line.innerHTML = `${icon(sign)}<span>${words}</span>`; }
    badge.hidden = !sum; badge.textContent = String(sum);
  };
  box.addEventListener('beforetoggle', paint);
  return paint;
}
