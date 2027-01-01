/* No button says more than it has room for: every window, and every tab and choice inside it, on four widths and in both languages. */
import assert from 'node:assert/strict';
import { launch, open } from './kit.ts';

const browser = await launch(), t = Date.now(), found = new Map<string, string>();
const things = { tour: { v: 'done', t }, 'lesson:lessonaaa': { v: { title: 'Biology', room: '402', day: '2026-12-28', start: '09:00', end: '10:00', repeat: 7 }, t }, 'flash:cardaaaaa': { v: { front: 'Cell', back: 'เซลล์', box: 0, due: '2026-01-01' }, t } };
const seed = { palisle: JSON.stringify({ seed: 3, things, rounds: 400, subjects: [{ id: 's1', name: 'ชีววิทยา', tone: 2 }], log: Array.from({ length: 400 }, (_, i) => ({ at: t - i * 7_200_000, min: 25 })) }) };
let looked = 0;
try {
  const jobs = [320, 390, 820, 1180].flatMap((width) => ['th-TH', 'en-US'].map((lang) => ({ width, lang })));
  const work = async (): Promise<void> => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { width, lang } = job, name = `${width} ${lang}`;
      const page = await open(browser, { flat: true, lang, seed: { ...seed, 'palisle-lang': lang.slice(0, 2) }, vp: { width, height: width === 820 ? 1180 : 760 }, name });
      const result = await page.evaluate(async () => {
        const bad: string[] = [], wait = (ms: number) => new Promise((done) => setTimeout(done, ms)); let seen = 0;
        const shown = (el: Element): boolean => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 1;
        const look = (root: Element, where: string): void => {
          const all = [...root.querySelectorAll('button, .btn, [role=tab], summary')].filter((el) => shown(el) && !el.querySelector('button, .btn'));
          const panel = root.getBoundingClientRect();
          for (const el of all) {
            seen++;
            const box = el.getBoundingClientRect(), range = document.createRange(), walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            let over = 0;
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              if (!node.textContent!.trim() || node.parentElement!.closest('.sr') || !shown(node.parentElement!)) continue;
              range.selectNodeContents(node);
              // A large digit's own box is taller than the digit: a fifth of it may reach past the edge.
              // Writing cut short on purpose, with dots at its end, stays inside.
              if (getComputedStyle(node.parentElement!).textOverflow === 'ellipsis') continue;
              // Nor does what its own box cuts off, or what is there only to be read out.
              const cut = (() => { for (let up = node.parentElement!; up !== el; up = up.parentElement!) { const style = getComputedStyle(up); if (style.clipPath !== 'none' || style.overflow === 'hidden') return true; } return false; })();
              if (cut) continue;
              for (const r of range.getClientRects()) over = Math.max(over, box.left - r.left, r.right - box.right, box.top - r.top - r.height / 5, r.bottom - box.bottom - r.height / 5);
            }
            if (over > 1) bad.push(`${where}: “${el.textContent!.trim().replace(/\s+/g, ' ').slice(0, 40)}” ${Math.round(over)}px out of its button`);
            const scrolls = (() => { for (let up = el.parentElement; up && up !== root.parentElement; up = up.parentElement) if (/auto|scroll/.test(getComputedStyle(up).overflowX) && up.scrollWidth > up.clientWidth + 1) return true; return false; })();
            if (!scrolls && root !== document.body && (box.right > panel.right + 1 || box.left < panel.left - 1) && getComputedStyle(el).position !== 'absolute') bad.push(`${where}: “${el.textContent!.trim().slice(0, 40)}” sticks out of the window`);
          }
        };
        look(document.body, 'page');
        for (const panel of document.querySelectorAll<HTMLElement>('section[popover]')) {
          try { panel.showPopover(); } catch { continue; }
          await wait(120); look(panel, panel.id);
          const ways = '[role=tab], [data-tab], .flaps button, details > summary, [data-do=tune], [aria-expanded=false]';
          const many = Math.min(16, panel.querySelectorAll(ways).length);
          for (let i = 0; i < many && panel.matches(':popover-open'); i++) {
            const way = panel.querySelectorAll<HTMLElement>(ways)[i]; if (!way || !shown(way) || way.closest('a')) continue;
            way.click(); await wait(60); if (panel.matches(':popover-open')) look(panel, `${panel.id}, after “${way.textContent!.trim().slice(0, 24) || way.getAttribute('aria-label')}”`);
          }
          for (const open of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) open.close();
          for (const open of document.querySelectorAll<HTMLElement>(':popover-open')) open.hidePopover();
          await wait(20);
        }
        return { bad, seen };
      });
      looked += result.seen;
      for (const line of result.bad) { const key = line.replace(/, after “.*?”/, ''); if (!found.has(key)) found.set(key, `${name} | ${line}`); }
      await page.context().close();
    }
  };
  await Promise.all([work(), work(), work()]);
} finally { await browser.close(); }
console.log(`Looked at ${looked} buttons`);
assert.deepEqual([...found.values()], []);
console.log('PASS every button holds its own words');
