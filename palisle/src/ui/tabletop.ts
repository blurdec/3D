import type { FindShape } from '../finds';
import type { Dye, GoodId } from '../goods';
import { shot } from './shots';
import type { Turntable } from './turntable';

/** A window's page, written as HTML. When it has a canvas, a model turns on it, and it is kept while only the words around it change. */
export interface Tabletop { fill(html: string, g?: GoodId | FindShape, c?: Dye): void; clear(): void }
export function tabletop(body: HTMLElement): Tabletop {
  let table: Turntable | undefined, wanted = 0, was = '', good: GoodId | FindShape | undefined, dye: Dye | undefined;
  const stop = (): void => { table?.stop(); table = undefined; wanted++; };
  async function turn(canvas: HTMLCanvasElement): Promise<void> {
    stop();
    const mine = wanted;
    /** Without the model there is still its picture. */
    const plain = (e: unknown): void => { console.error(e); const c = table?.canvas ?? canvas; if (c.isConnected && good) c.parentElement!.innerHTML = shot(good); };
    try {
      const { turntable } = await import('./turntable'); if (mine !== wanted || !canvas.isConnected) return;
      const made = turntable(plain); made.canvas.ariaLabel = canvas.ariaLabel; made.canvas.role = canvas.role; made.canvas.id = canvas.id; canvas.replaceWith(made.canvas);
      table = made; if (good) table.show(good, dye);
    } catch (e) { plain(e); }
  }
  return {
    fill(html, g, c) {
      if (html === was) return;
      const old = body.querySelector('canvas');
      good = g; dye = c; was = html; body.innerHTML = html;
      const now = body.querySelector('canvas');
      if (now && old && table) { old.ariaLabel = now.ariaLabel; now.replaceWith(old); } else if (now) void turn(now); else stop();
      if (good && table) table.show(good, dye);
    },
    clear() { stop(); body.replaceChildren(); was = ''; },
  };
}
