import { priceOf } from '../economy';
import type { GoodId } from '../goods';
import { bitOf, goodOf, PLOTS, plotsIn } from '../plots';
import { nameOfRoom, room$, ROOM_PICTURES, shut, type Door } from '../rooms';
import type { Save } from '../save';
import { PLACES, type Place } from '../world/places';
import { $, esc, icon } from './dom';
import { shells } from './shop';
import { roomShot } from './shots';

/** The map window: everything the camera can fly to, every room with a door, and how far away the rest still is. */
export function setupPlaces(current: () => Save, go: (place?: Place) => void, name: () => string, enter: (d: Door) => void, sold: (d: Door) => void, sell: (g: GoodId) => void, canBuild: () => boolean, tryPlot: (id: (typeof PLOTS)[number]['id']) => void): () => void {
  const list = $('place-list'), box = $('places'), rooms = $('room-list'), sides = [...$('place-sides').querySelectorAll('button')], rounds = (): number => current().rounds;
  let inside = false;
  const expansion = document.createElement('details');
  const heading = document.createElement('summary'), plots = document.createElement('ul');
  expansion.className = 'expansion-map';
  expansion.append(heading, plots); list.before(expansion);
  for (const plot of PLOTS) {
    const li = document.createElement('li'), button = document.createElement('button');
    button.type = 'button'; button.className = 'btn'; button.dataset.plot = plot.id;
    button.onclick = () => {
      const g = goodOf(plot.id), place = PLACES.find((p) => p.land === bitOf(plot.id));
      box.hidePopover();
      if (place && lacks(place)) sell(g);
      else if (place) go(place);
    };
    const preview = document.createElement('button');
    preview.type = 'button'; preview.className = 'text'; preview.dataset.plotPreview = plot.id;
    preview.textContent = 'ลองในเกาะฝัน';
    preview.setAttribute('aria-label', `ลอง${plot.name}ในเกาะฝัน`);
    preview.onclick = () => { box.hidePopover(); tryPlot(plot.id); };
    li.append(button, preview); plots.append(li);
  }
  const side = (): void => { for (const b of sides) b.ariaPressed = String((b.value === 'in') === inside); list.hidden = expansion.hidden = inside; rooms.hidden = !inside; };
  for (const b of sides) b.onclick = () => { inside = b.value === 'in'; side(); };
  /** What is missing, in a few words. */
  function doors(): void {
    rooms.innerHTML = ROOM_PICTURES.map((room) => { const no = shut(current(), { room }); return `<li><button type="button" data-room="${room}"${no && !('good' in no) ? ' disabled' : ''}${no ? ` class="shut${'hours' in no ? ' misty' : ''}"` : ''}>${roomShot(room)}<b>${no && 'hours' in no ? 'มีอะไรอยู่ในหมอก' : esc(nameOfRoom(current(), { room }))}</b><small>${!no ? room$(room).say : 'togo' in no ? `อีก ${no.togo} รอบ` : 'hours' in no ? `โฟกัสรวมอีก ${no.hours} ชั่วโมง` : 'มีขายในร้านค้า'}</small></button></li>`; }).join('');
  }
  rooms.onclick = (e) => { const room = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.room as Door['room'] | undefined; if (!room) return; box.hidePopover(); if (shut(current(), { room })) sold({ room }); else enter({ room }); };
  const row = (name: string, run: () => void): { button: HTMLButtonElement; end: HTMLElement } => {
    const li = document.createElement('li'), button = document.createElement('button'), end = document.createElement('span');
    button.type = 'button'; button.append(name, end); li.append(button); list.append(li);
    // On a phone the window lies over the scene, so step aside.
    button.onclick = () => { if (innerWidth <= 760) box.hidePopover(); run(); };
    return { button, end };
  };
  /** Land that is still for sale. */
  const lacks = ({ land }: Place): GoodId | undefined => (land && !(plotsIn(current().things) & land) ? goodOf(PLOTS[Math.log2(land)]!.id) : undefined);
  row('ดูทั้งเกาะ', () => go()).end.innerHTML = `<i>${icon('map')}</i>`;
  const rows = PLACES.map((place) => ({ place, ...row(place.name, () => { const g = lacks(place); if (g) { box.hidePopover(); sell(g); } else go(place); }) }));
  return () => {
    side(); doors();
    const have = plotsIn(current().things), found = PLOTS.filter((p) => have & bitOf(p.id)).length;
    heading.textContent = `ขยายเกาะ · เปิดแล้ว ${found} จาก ${PLOTS.length} พื้นที่`;
    for (const b of plots.querySelectorAll<HTMLButtonElement>('[data-plot-preview]')) b.hidden = !canBuild();
    for (const b of plots.querySelectorAll<HTMLButtonElement>('[data-plot]')) {
      const plot = PLOTS.find((p) => p.id === b.dataset.plot)!;
      const place = PLACES.find((p) => p.land === bitOf(plot.id));
      const price = priceOf(goodOf(plot.id));
      b.disabled = !place || (!(have & bitOf(plot.id)) && price === undefined);
      b.innerHTML = `<span>${plot.name}</span>${have & bitOf(plot.id) ? `<i>${icon('pin')}</i>` : price !== undefined ? shells(price) : ''}`;
    } for (const { place, button, end } of rows) { const togo = place.at - rounds(), g = lacks(place); if (place.id === 'pal') button.firstChild!.textContent = name(); button.disabled = togo > 0; end.innerHTML = g ? shells(priceOf(g) ?? 0) : togo > 0 ? `อีก ${togo} รอบ` : `<i>${icon('pin')}</i>`; } };
}
