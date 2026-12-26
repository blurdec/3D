import { icon, say } from './dom';

interface Pip { requestWindow(o: { width: number; height: number }): Promise<Window>; readonly window: Window | null }
const pip = (globalThis as { documentPictureInPicture?: Pip }).documentPictureInPicture;
export const canFloat = !!pip;
export interface Float { tick(): void; open(): Promise<boolean>; close(): void }

/** The clock in a small window that stays above other programs. It is drawn by this page and closes with it. */
export function setupFloat(on: { time(): string; words(): string; running(): boolean; press(): void }): Float {
  let clock: HTMLElement | undefined, words: HTMLElement | undefined, button: HTMLButtonElement | undefined, was: boolean | undefined;
  function tick(): void {
    if (!pip?.window || !clock) return;
    say(clock, on.time()); say(words!, on.words());
    const now = on.running(); if (now !== was) { was = now; button!.innerHTML = icon(now ? 'pause' : 'play'); button!.ariaLabel = now ? 'พักก่อน' : 'เริ่ม'; }
  }
  return {
    tick,
    async open() {
      if (!pip) return false;
      try {
        const w = await pip.requestWindow({ width: 280, height: 150 }), d = w.document;
        d.documentElement.lang = document.documentElement.lang; d.title = 'Focus Island'; d.body.className = 'floating'; d.body.dataset.sky = document.body.dataset.sky;
        // The rules themselves, so nothing has to be fetched and the window is never bare.
        const look = d.createElement('style'); look.textContent = [...document.styleSheets].flatMap((x) => { try { return [...x.cssRules].map((r) => r.cssText); } catch { return []; } }).join('\n'); d.head.append(look);
        // The icons are drawn from the shapes at the top of the page.
        const shapes = document.querySelector('body > svg')!.cloneNode(true);
        clock = d.createElement('b'); words = d.createElement('span'); button = d.createElement('button'); button.type = 'button'; button.onclick = () => { on.press(); tick(); };
        const side = d.createElement('div'); side.append(clock, words); d.body.append(shapes, side, button); was = undefined; tick();
        return true;
      } catch (e) { console.error(e); return false; }
    },
    close() { pip?.window?.close(); },
  };
}
