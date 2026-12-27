import { MOST, type Isle, type Note } from '../friends';
import type { Befriend, Snag } from '../social';
import { $, esc, icon, swap } from './dom';
import { face } from './friends';
import { SNAGS } from './snags';

const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
/** The book of an island: friends write in it, its owner and whoever wrote a line may take it out again. */
export function setupGuestbook(us: Befriend, h: { tell(text: string): void; report(ref: string, words: string): void; /** The island I am on now has these lines. */ changed(notes: Note[]): void }): { open(on?: Isle): void } {
  const box = $('guestbook'), body = $('guestbook-body');
  let host: Isle | undefined, notes: readonly Note[] | undefined, was = '', busy = false, wrong: Snag | undefined, typed = '', sure = '', turn = 0;

  const row = (n: Note): string => `<li><span class="mug">${face(n.species)}</span><div><p>${esc(n.text)}</p><small>${esc(n.name)} · ${DAY.format(n.at)}</small></div><span class="acts">${n.mine || !host ? `<button type="button" class="text" data-k="e${n.id}" data-erase="${n.id}">${sure === n.id ? 'แน่ใจ ลบเลย' : 'ลบ'}</button>` : ''}${n.mine ? '' : `<button type="button" class="text" data-k="r${n.id}" data-report="${n.id}">แจ้งปัญหา</button>`}</span></li>`;
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const form = host ? `<form><label class="field">เขียนถึง ${esc(host.who.name)}<textarea name="text" data-k="text" rows="2" maxlength="${MOST.note}" placeholder="เช่น มาเที่ยวแล้วนะ ปราสาทสวยมาก"></textarea></label><button class="btn main wide" type="submit"${busy ? ' disabled' : ''}>เขียนลงสมุด</button></form>` : `<p class="hearts">${icon('heart')}<b>${(us.social?.likes ?? 0).toLocaleString('th-TH')}</b> คนถูกใจเกาะนี้</p>`;
    const html = `${form}${wrong ? `<p class="wrong" role="alert">${SNAGS[wrong]}</p>` : ''}${!notes ? '<p class="none">กำลังโหลด</p>' : notes.length ? `<ul class="lines">${notes.map(row).join('')}</ul>` : `<p class="none">${host ? 'ยังไม่มีใครเขียน มาเป็นคนแรกกัน' : 'ยังไม่มีใครเขียน เพื่อนที่มาเที่ยวจะเขียนไว้ที่นี่'}</p>`}`;
    if (html === was) return;
    was = html; swap(body, html);
    const area = body.querySelector('textarea'); if (area) area.value = typed;
  }
  function have(list: Note[] | undefined): void { if (!list) return; notes = list; if (host) h.changed(list); }
  async function run(what: 'write' | 'erase' | 'book', more: Record<string, unknown> = {}): Promise<boolean> {
    if (busy) return false;
    const mine = turn;
    busy = true; wrong = undefined; paint();
    const r = await us.ask(what, more);
    busy = false;
    if (mine !== turn) return false;
    wrong = r.error; have(r.notes); paint();
    return !r.error;
  }
  body.addEventListener('input', (e) => { if (e.target instanceof HTMLTextAreaElement) typed = e.target.value; });
  body.addEventListener('submit', (e) => { e.preventDefault(); const text = typed.trim(); if (text && host) void run('write', { id: host.who.id, text }).then((ok) => { if (ok) { typed = ''; was = ''; paint(); h.tell('เขียนลงสมุดเยี่ยมแล้ว'); } }); });
  body.addEventListener('click', (e) => {
    const { erase, report } = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset ?? {}, once = sure;
    sure = '';
    if (erase) { if (once !== erase) { sure = erase; paint(); } else void run('erase', { ref: erase }); }
    else if (report) { const n = notes?.find((x) => x.id === report); if (n) { box.hidePopover(); h.report(n.id, n.text); } }
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'closed') { turn++; busy = false; sure = ''; wrong = undefined; } });
  return {
    open(on) {
      turn++; busy = false; host = on; notes = on?.notes; typed = ''; was = ''; $('guestbook-title').textContent = on ? `สมุดเยี่ยมของ ${on.who.name}` : 'สมุดเยี่ยมของฉัน';
      box.showPopover(); paint(); body.scrollTop = 0;
      if (!on) void run('book');
    },
  };
}
