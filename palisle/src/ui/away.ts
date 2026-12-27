import type { Friend, Isle, Note, Person } from '../friends';
import type { Species } from '../card';
import { guest, type Guest } from '../guest';
import { rankAt } from '../island';
import { GAMES, isGame, PLAYS, type Game } from '../play';
import type { Befriend, Snag } from '../social';
import { $, esc, icon, say } from './dom';
import { face, stateOf } from './friends';
import { SNAGS } from './snags';

type To = { name: string; species: Species } & ({ id: string } | { code: string });
interface Hands {
  /** Is there a scene to show it in? It says so when there is none. */ ready(): boolean;
  /** Draw this island, or mine again. Done once it is on the screen. */ show(g: Guest | undefined): Promise<void>;
  /** My companion and theirs do this together. */ play(game: Game): void;
  settle(near: boolean): void; within(box: { x: number; y: number; width: number; height: number } | undefined): void;
  /** Leave whatever else is open. */ begin(): void; done(): void;
  signedIn(): boolean; book(isle: Isle): void; write(to: Person): void; add(code: string): void; report(isle: Isle): void; tell(text: string): void;
}
export interface Away { readonly guest: Guest | undefined; go(to: To): Promise<void>; home(now?: boolean): void; paint(): void; clock(text: string): void; notes(list: Note[]): void; friend(): Friend | undefined }

/** On a friend's island: it is drawn from what the server let me see, and there is nothing here that could change it. */
export function setupAway(us: Befriend, h: Hands): Away {
  const page = $('away'), panel = $('away-panel'), top = $('away-top'), curtain = $('curtain');
  let at: Guest | undefined, code = '', near = false, busy = 0, liking = false, was = '';
  const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  const friend = (): Friend | undefined => us.social?.friends.find((f) => f.id === at?.isle.who.id);

  async function cover(text: string, who?: Species): Promise<void> { curtain.innerHTML = `${who ? `<span class="mug big">${face(who)}</span>` : ''}<b>${esc(text)}</b>`; curtain.classList.add('on'); await wait(190); }
  const uncover = (): void => curtain.classList.remove('on');

  function paint(): void {
    if (!at) return;
    const { isle } = at, f = friend(), who = isle.who, st = f ? stateOf(f, Date.now()) : '', hearts = isle.likes.toLocaleString('th-TH');
    const html = `<div class="away-who"><span class="mug">${face(who.species)}</span><div><h2 tabindex="-1" id="away-name">${esc(isle.town || `เกาะของ ${who.name}`)}</h2><p>${[isle.town ? `ของ ${esc(who.name)}` : '', rankAt(isle.island.rounds), st].filter(Boolean).join(' · ')}</p></div>
${h.signedIn() ? `<button type="button" class="fond" data-do="like" aria-pressed="${isle.liked}" aria-label="ถูกใจเกาะนี้ ตอนนี้ ${hearts} คน">${icon('heart')}<b>${hearts}</b></button>` : ''}</div>
<div class="row">${isle.friend ? `<button type="button" class="btn" data-do="book">สมุดเยี่ยม${isle.notes.length ? ` ${isle.notes.length}` : ''}</button><button type="button" class="btn main" data-do="write">เขียนโปสการ์ด</button>` : code ? `<button type="button" class="btn main" data-do="add">${h.signedIn() ? 'เพิ่มเป็นเพื่อน' : 'ล็อกอินเพื่อเพิ่มเพื่อน'}</button>` : ''}</div>
<small class="plays-name" id="away-plays">เล่นด้วยกัน</small><div class="plays" role="group" aria-labelledby="away-plays">${GAMES.map((g) => `<button type="button" class="btn small" data-do="${g}">${PLAYS[g].name}</button>`).join('')}</div>`;
    if (html !== was) { was = html; const on = (document.activeElement as HTMLElement | null)?.dataset.do; panel.innerHTML = html; if (on) panel.querySelector<HTMLElement>(`[data-do="${on}"]`)?.focus({ preventScroll: true }); }
    const look = $('away-look'); look.ariaPressed = String(near); look.ariaLabel = near ? 'ดูทั้งเกาะ' : `ดู${esc(who.name)}ใกล้ๆ`; look.innerHTML = icon(near ? 'island' : 'paw');
    $('away-flag').hidden = !h.signedIn() || !isle.town;
  }
  function fit(): void {
    if (!at) return;
    const p = panel.getBoundingClientRect(), y = top.getBoundingClientRect().bottom, aside = p.left > innerWidth * 0.4;
    h.within(aside ? { x: 0, y: 0, width: p.left, height: innerHeight } : { x: 0, y, width: innerWidth, height: p.top - y });
  }
  async function go(to: To): Promise<void> {
    const mine = ++busy;
    if (!h.ready()) return;
    h.begin();
    await cover(`กำลังไปเกาะของ ${to.name}`, to.species);
    const r = await us.ask('visit', 'code' in to ? { code: to.code } : { id: to.id });
    if (mine !== busy) return;
    if (!r.isle) { uncover(); if (!at) h.done(); const why: Snag = r.error ?? 'server'; h.tell(why === 'code' ? 'ไปเกาะนี้ไม่ได้แล้ว' : SNAGS[why]); return; }
    at = guest(r.isle); code = 'code' in to ? to.code : ''; near = false; was = '';
    page.hidden = false; document.body.classList.add('away'); paint(); fit();
    await h.show(at);
    if (mine !== busy) return;
    h.settle(false); uncover(); h.play('hello'); near = true; paint(); $('away-name').focus({ preventScroll: true });
  }
  /** Back to my own island, behind the curtain unless something else needs it `now`. */
  async function home(now = false): Promise<void> {
    if (!at) { if (now) { busy++; uncover(); } return; }
    const mine = ++busy;
    if (!now) await cover('กลับเกาะของเรา');
    if (mine !== busy) return;
    at = undefined; page.hidden = true; document.body.classList.remove('away'); h.within(undefined);
    const shown = h.show(undefined);
    h.done();
    if (!now) await shown;
    if (mine === busy) uncover();
  }
  panel.addEventListener('click', (e) => {
    const act = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset.do;
    if (!at || !act) return;
    const { isle } = at;
    if (isGame(act)) { h.play(act); near = true; paint(); }
    else if (act === 'book') h.book(isle);
    else if (act === 'write') h.write(isle.who);
    else if (act === 'add') h.add(code);
    else if (act === 'like' && !liking) {
      const on = !isle.liked, set = (liked: boolean, likes: number): void => { if (at?.isle.who.id === isle.who.id) { at.isle.liked = liked; at.isle.likes = likes; paint(); } };
      // The heart answers at once, and goes back when it did not work.
      liking = true; set(on, isle.likes + (on ? 1 : -1));
      void us.ask('like', { id: isle.who.id, on }).then((r) => { liking = false; if (r.error) { set(!on, isle.likes + (on ? -1 : 1)); h.tell(SNAGS[r.error]); } else set(!!r.liked, r.likes ?? 0); });
    }
  });
  $('away-home').onclick = () => void home();
  $('away-look').onclick = () => { near = !near; h.settle(near); paint(); };
  $('away-flag').onclick = () => { if (at) h.report(at.isle); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && at && !document.querySelector(':popover-open:not(#toast)')) void home(); });
  addEventListener('resize', () => requestAnimationFrame(fit));
  return {
    get guest() { return at; }, go, home: (now) => void home(now), paint, friend,
    clock(text) { const el = $('away-clock'); el.hidden = !text; say(el, text); },
    notes(list) { if (at) { at.isle.notes = list; paint(); } },
  };
}
