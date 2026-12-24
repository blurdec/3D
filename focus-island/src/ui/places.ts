import { PLACES, type Place } from '../world/places';
import { $, icon } from './dom';

/** The map window: everything the camera can fly to, and how far away the rest still is. */
export function setupPlaces(rounds: () => number, go: (place?: Place) => void, name: () => string): () => void {
  const list = $('place-list'), box = $('places');
  const row = (name: string, run: () => void): { button: HTMLButtonElement; end: HTMLElement } => {
    const li = document.createElement('li'), button = document.createElement('button'), end = document.createElement('span');
    button.type = 'button'; button.append(name, end); li.append(button); list.append(li);
    // On a phone the window lies over the scene, so step aside.
    button.onclick = () => { if (innerWidth <= 760) box.hidePopover(); run(); };
    return { button, end };
  };
  row('ดูทั้งเกาะ', () => go()).end.innerHTML = `<i>${icon('map')}</i>`;
  const rows = PLACES.map((place) => ({ place, ...row(place.name, () => go(place)) }));
  return () => { for (const { place, button, end } of rows) { const togo = place.at - rounds(); if (place.id === 'pal') button.firstChild!.textContent = name(); button.disabled = togo > 0; end.innerHTML = togo > 0 ? `อีก ${togo} รอบ` : `<i>${icon('pin')}</i>`; } };
}
