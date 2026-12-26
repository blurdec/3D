import type { Person } from '../friends';
import { good$, stands, type GoodId } from '../goods';
import { codeOf } from '../group';
import type { Befriend } from '../social';
import { esc, icon } from './dom';
import { face } from './friends';
import { ART_NAMES, artOf } from './postcard';
import { shot } from './shots';
import { SNAGS } from './snags';

const DAY = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
export interface CardHands { sync(): Promise<boolean>; write(to?: Person): void; report(ref: string, words: string): void; place(g: GoodId): void; /** Go into a reading group. */ join(code: string): void; tell(text: string, undo?: { label: string; run: () => void }): void; /** Draw the window again. */ again(): void }

/** A card can ask someone into a reading group. Its code stands in the words themselves, so any card can carry one. */
const invited = (text: string): string => codeOf(/(?:^|\s)([A-Z0-9]{4}-[A-Z0-9]{4})(?=\s|$)/.exec(text)?.[1] ?? '');
/** The cards friends sent, as they are shown in the letter box. */
export function setupCards(us: Befriend, h: CardHands) {
  let sure = '', busy = false, wrong = '';
  const isFriend = (p: Person): boolean => !!us.social?.friends.some((f) => f.id === p.id);
  return {
    reset(): void { sure = wrong = ''; },
    pile(): string {
      const all = us.mail;
      if (!all) return `<p class="none">${us.snag ? SNAGS[us.snag] : 'กำลังโหลด'}</p>`;
      const write = us.social?.friends.length ? `<button type="button" class="btn main wide" data-card-do="write">${icon('pencil')}เขียนโปสการ์ด</button>` : '';
      if (!all.length) return `<div class="none"><p><b>ยังไม่มีโปสการ์ดจากเพื่อน</b>เขียนไปหาก่อน แล้วรอคำตอบกัน</p></div>${write}`;
      return `${write}<ul class="post cards">${all.map((m) => `<li><button type="button" data-card="${m.id}"${m.opened ? '' : ' class="new-mail"'}><img src="${artOf(m.art)}" alt="" width="720" height="480" loading="lazy"><span><b>${esc(m.from.name)}</b><small>${DAY.format(m.at)}${m.good && !m.taken ? ' · มีของขวัญ' : ''}</small></span>${m.opened ? '' : '<i>ใหม่</i>'}</button></li>`).join('')}</ul>`;
    },
    one(id: string): string | undefined {
      const m = us.mail?.find((x) => x.id === id);
      if (!m) return undefined;
      const gift = m.good ? `<div class="parcel">${shot(m.good)}<div><b>${good$(m.good).name}</b><small>${m.taken ? 'รับไว้แล้ว' : 'ผูกมากับโปสการ์ด'}</small></div>${m.taken ? '' : `<button type="button" class="btn main small" data-card-do="take"${busy ? ' disabled' : ''}>รับของขวัญ</button>`}</div>` : '';
      return `<button type="button" class="text back" data-back>${icon('left')}โปสการ์ดทั้งหมด</button>
<figure class="postcard-front"><img src="${artOf(m.art)}" alt="${ART_NAMES[m.art]}" width="720" height="480"></figure>
<article class="postcard-back read"><h3 tabindex="-1">จาก ${esc(m.from.name)}</h3>${m.text ? `<p>${esc(m.text)}</p>` : '<p class="soft">ส่งของขวัญมาให้</p>'}<span class="gummed">${face(m.from.species)}</span><time datetime="${new Date(m.at).toISOString()}">${DAY.format(m.at)}</time></article>
${invited(m.text) ? `<button type="button" class="btn main wide" data-card-do="join">${icon('book')}เข้ากลุ่มอ่าน</button>` : ''}${gift}${wrong ? `<p class="wrong" role="alert">${wrong}</p>` : ''}${isFriend(m.from) ? '<button type="button" class="btn wide" data-card-do="reply">เขียนตอบ</button>' : ''}
<div class="ends"><button type="button" class="text" data-card-do="toss">${sure === m.id ? (m.good && !m.taken ? 'แน่ใจ ทิ้งพร้อมของขวัญ' : 'แน่ใจ ทิ้งเลย') : 'ทิ้งโปสการ์ด'}</button><button type="button" class="text" data-card-do="report">แจ้งปัญหา</button></div>`;
    },
    /** A button inside a card or the pile. Tells whether the card is gone now. */
    async act(what: string, id: string | undefined): Promise<boolean> {
      const m = us.mail?.find((x) => x.id === id), once = sure;
      sure = ''; wrong = '';
      if (what === 'write') { h.write(); return false; }
      if (!m || busy) return false;
      if (what === 'reply') { h.write(m.from); return false; }
      if (what === 'join') { h.join(invited(m.text)); return false; }
      if (what === 'report') { h.report(m.id, m.text || m.from.name); return false; }
      if (what === 'toss') {
        if (once !== m.id) { sure = m.id; h.again(); return false; }
        busy = true; const r = await us.ask('toss', { ref: m.id }); busy = false; wrong = r.error ? SNAGS[r.error] : ''; h.again();
        return !r.error;
      }
      if (what === 'take' && m.good) {
        busy = true; h.again();
        const r = await us.ask('take', { ref: m.id }), good = m.good;
        // It is in the account now. This device gets it from there.
        if (!r.error || r.error === 'gone') await h.sync();
        busy = false; wrong = r.error && r.error !== 'gone' ? SNAGS[r.error] : ''; h.again();
        if (!r.error) h.tell(`ได้${good$(good).name}แล้ว`, stands(good) ? { label: 'วางบนเกาะ', run: () => h.place(good) } : undefined);
      }
      return false;
    },
  };
}
export type Cards = ReturnType<typeof setupCards>;
