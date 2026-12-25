import { bookOf, booksOf, close, dropBook, goalBooks, keepBook, MOST, newBook, pace, readIn, reopen, resize, setGoal, standOf, STANDS, start, TONES, turnTo, type Book, type Stand } from '../books';
import { spentOf } from '../jobs';
import { uid } from '../purse';
import type { Save } from '../save';
import { long } from '../stats';
import type { Things } from '../things';
import { esc, icon } from './dom';

const num = (n: number): string => n.toLocaleString('th-TH');
const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
interface Hands { save(): Save; /** Write it down and draw the page again, or leave the page as it is when it was typed there. */ things(next: Things, still?: boolean): void; paint(): void; undo(text: string, run: () => void): void }
export interface Books { readonly at: string | undefined; page(): string; open(id: string | undefined): void; reset(): void; click(d: DOMStringMap): boolean; change(field: HTMLInputElement | HTMLTextAreaElement): boolean; add(name: string): void }

/* What is stamped on a cover: a star, a heart, a leaf or a moon. */
const STAMPS = ['M12 3.500l2.600 5.300 5.900.8-4.300 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800-4.300-4.100 5.900-.8z', 'M12 20C5 15 3.500 11.500 4 8.700 4.600 5 9.600 4 12 7.700c2.400-3.700 7.400-2.700 8 1 .5 2.800-1 6.300-8 11.300z', 'M5 19C4 10 9.500 4.500 19.500 4.500 20 14 14.500 19.500 7 17zM5 19c2.500-4.500 5-7 8.500-9', 'M19.500 14.500A8 8 0 1 1 10 4.500a6.500 6.500 0 0 0 9.500 10z'];
/** A book seen from the front. Its ribbon is as far down as the page someone is on. */
export const front = (b: Book): string => `<i class="front" style="--c:${TONES[b.tone]};--far:${b.done ? 100 : b.pages ? Math.round((b.page / b.pages) * 100) : b.page ? 40 : 0}%"><svg viewBox="0 0 24 24"><path d="${STAMPS[b.tone % STAMPS.length]}"/></svg></i>`;
/** The bookshelf, as a flap of the notebook: what is being read, what waits, and what was read. */
export function setupBooks(h: Hands): Books {
  let at: string | undefined, aim = false;
  const keep = (b: Book, still = false): void => h.things(keepBook(h.save().things, b, Date.now()), still);

  /** Its back, as it stands on a board. A thick book is wider. */
  const spine = (b: Book): string => `<li><button type="button" data-k="bk-${b.id}" data-book="${b.id}" aria-label="${esc(b.name)}${b.stars ? ` ${b.stars} ดาว` : ''}" style="--c:${TONES[b.tone]};--w:${Math.round(34 + Math.min(1, (b.pages || 220) / 700) * 18)}px;--h:${118 + ((b.made % 5) * 7)}px"><span>${esc(b.name)}</span></button></li>`;
  const board = (books: readonly Book[]): string => `<ul class="ledge">${books.map(spine).join('')}</ul>`;
  function reading(b: Book): string {
    const t = spentOf(h.save().log).get(b.id), p = pace(b, Date.now());
    const facts = [b.pages ? `หน้า ${num(b.page)} จาก ${num(b.pages)}` : b.page ? `หน้า ${num(b.page)}` : 'เพิ่งเริ่ม', t ? long(t.min) : '', p?.days ? `อีกราว ${num(p.days)} วันจบ` : ''].filter(Boolean);
    return `<li><button type="button" class="held" data-k="bk-${b.id}" data-book="${b.id}">${front(b)}<span><b>${esc(b.name)}</b>${facts.map((f) => `<small>${f}</small>`).join('')}</span></button><button type="button" class="play" data-k="p-${b.id}" data-play="${b.id}" aria-label="โฟกัสกับ ${esc(b.name)}">${icon('play')}</button></li>`;
  }
  /** This year as a row of small spines, filled as they are finished. */
  function year(all: readonly Book[]): string {
    const { things } = h.save(), y = new Date().getFullYear(), read = readIn(things, y), goal = goalBooks(things), slots = Math.min(24, Math.max(goal, read.length));
    if (aim) return `<div class="stepper wide"><span>ปีนี้อยากอ่านจบ</span><button type="button" data-k="g-" data-goal="-1" aria-label="ลดเป้าหมาย"${goal ? '' : ' disabled'}>−</button><output>${goal ? `${num(goal)} เล่ม` : 'ไม่ตั้ง'}</output><button type="button" data-k="g+" data-goal="1" aria-label="เพิ่มเป้าหมาย"${goal < MOST.goal ? '' : ' disabled'}>+</button></div><button type="button" class="text wide" data-k="aim" data-aim>เสร็จ</button>`;
    if (!goal && !read.length) return all.length ? `<button type="button" class="text wide" data-k="aim" data-aim>ตั้งเป้าว่าปีนี้จะอ่านกี่เล่ม</button>` : '';
    return `<button type="button" class="year-row" data-k="aim" data-aim><b>${goal ? `ปีนี้อ่านจบ ${num(read.length)} จาก ${num(goal)} เล่ม` : `ปีนี้อ่านจบ ${num(read.length)} เล่ม`}</b><span aria-hidden="true">${Array.from({ length: slots }, (_, i) => `<i${read[i] ? ` style="--c:${TONES[read[i].tone]}" class="full"` : ''}></i>`).join('')}</span></button>`;
  }
  function shelf(): string {
    const all = booksOf(h.save().things), of = (s: Stand): Book[] => all.filter((b) => standOf(b) === s), now = of('now').sort((a, b) => (b.log.at(-1)?.[0] ?? 0) - (a.log.at(-1)?.[0] ?? 0)), wish = of('wish'), done = of('done').sort((a, b) => b.done - a.done);
    const form = `<form class="new" data-new-book><input data-k="new" type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="ชื่อหนังสือ" placeholder="เพิ่มหนังสือ"><button class="btn main" type="submit">เพิ่ม</button></form>`;
    if (!all.length) return `<div class="none empty-ledge">${`<ul class="ledge" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<li><i style="--w:${36 + (i % 3) * 6}px;--h:${112 + ((i * 3) % 4) * 9}px"></i></li>`).join('')}</ul>`}<p><b>ชั้นหนังสือยังว่าง</b>ใส่เล่มที่กำลังอ่านหรืออยากอ่าน แล้วจดว่าถึงหน้าไหนได้</p></div>${form}`;
    return `${year(all)}${now.length ? `<h3 class="part">${STANDS.now}</h3><ul class="reading">${now.map(reading).join('')}</ul>` : ''}${wish.length ? `<h3 class="part">${STANDS.wish}</h3>${board(wish)}` : ''}${done.length ? `<h3 class="part">${STANDS.done} ${num(done.length)} เล่ม</h3>${board(done)}` : ''}${form}`;
  }
  function one(b: Book): string {
    const s = h.save(), t = spentOf(s.log).get(b.id), p = pace(b, Date.now()), stand = standOf(b), facts = [t ? `อ่านมาแล้ว ${long(t.min)} ${num(t.rounds)} รอบ` : '', p ? `ช่วงนี้วันละ ${num(p.pages)} หน้า${p.days ? ` อีกราว ${num(p.days)} วันจบ` : ''}` : '', b.done ? `จบเมื่อ ${DATE.format(b.done)}` : ''].filter(Boolean);
    return `<button type="button" class="text back" data-k="back" data-shelf>${icon('left')}กลับไปที่ชั้น</button>
<div class="opened">${front(b)}<div><input data-k="b-name" data-f="name" type="text" maxlength="${MOST.name}" autocomplete="off" enterkeyhint="done" aria-label="ชื่อหนังสือ" value="${esc(b.name)}"><input data-k="b-by" data-f="by" type="text" maxlength="${MOST.by}" autocomplete="off" enterkeyhint="done" aria-label="ผู้เขียน" placeholder="ผู้เขียน" value="${esc(b.by)}"></div></div>
<div class="pick" role="group" aria-label="อยู่ชั้นไหน">${(Object.keys(STANDS) as Stand[]).map((k) => `<button type="button" data-k="at-${k}" data-stand="${k}" aria-pressed="${k === stand}">${STANDS[k]}</button>`).join('')}</div>
<div class="pages"><label>อยู่หน้า<input data-k="b-page" data-f="page" type="text" inputmode="numeric" maxlength="4" autocomplete="off" enterkeyhint="done" value="${b.page || ''}" placeholder="0"></label><label>จากทั้งหมด<input data-k="b-pages" data-f="pages" type="text" inputmode="numeric" maxlength="4" autocomplete="off" enterkeyhint="done" value="${b.pages || ''}" placeholder="–"></label><button type="button" class="btn" data-k="b+" data-on="10"${b.pages && b.page >= b.pages ? ' disabled' : ''}>+10 หน้า</button></div>
${facts.length ? `<p class="hint flat">${facts.join('<br>')}</p>` : ''}
${stand === 'done' ? `<div class="stars" role="group" aria-label="ให้ดาว">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-k="star-${n}" data-star="${n}" aria-pressed="${b.stars >= n}" aria-label="${n} ดาว"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200l2.700 5.500 6 .9-4.400 4.200 1.100 6-5.400-2.800-5.400 2.800 1.100-6L3.300 9.600l6-.9z"/></svg></button>`).join('')}</div>` : ''}
<h3 class="part">สีปก</h3><div class="dots tones" role="group" aria-label="สีปก">${TONES.map((c, i) => `<button type="button" data-k="tone-${i}" data-tone-of="${i}" aria-pressed="${i === b.tone}" aria-label="สีที่ ${i + 1}" style="--c:${c}"></button>`).join('')}</div>
<label class="field"><span class="part">จดจากเล่มนี้</span><textarea data-k="b-note" data-f="note" rows="4" maxlength="${MOST.note}" placeholder="ประโยคที่ชอบ หรือสิ่งที่อยากจำ">${esc(b.note)}</textarea></label>
<div class="row"><button type="button" class="btn main" data-k="p-${b.id}" data-play="${b.id}">${icon('play')}โฟกัสกับเล่มนี้</button></div>
<button type="button" class="text drop" data-k="drop" data-drop-book="${b.id}">เอาออกจากชั้น</button>`;
  }
  const here = (): Book | undefined => { const b = at ? bookOf(h.save().things, at) : undefined; return b && !b.gone ? b : undefined; };

  return {
    get at() { return at; },
    page() { const b = here(); if (!b) at = undefined; return b ? one(b) : shelf(); },
    open(id) { at = id; },
    reset() { at = undefined; aim = false; },
    click(d) {
      const s = h.save(), b = here(), now = Date.now();
      if (d.aim !== undefined) { aim = !aim; h.paint(); }
      else if (d.goal) h.things(setGoal(s.things, goalBooks(s.things) + +d.goal, now));
      else if (!b) return false;
      else if (d.stand) keep(d.stand === 'done' ? close(b, now) : d.stand === 'now' ? (b.done ? reopen(b) : start(b, now)) : { ...b, began: 0, done: 0, page: 0, log: [] });
      else if (d.on) keep(turnTo(b, b.page + +d.on, now));
      else if (d.star) keep({ ...b, stars: b.stars === +d.star ? 0 : +d.star });
      else if (d.toneOf) keep({ ...b, tone: +d.toneOf });
      else if (d.dropBook) { at = undefined; h.things(dropBook(s.things, b, s.log, now)); h.undo(`เอา “${b.name}” ออกจากชั้นแล้ว`, () => keep(b)); }
      else return false;
      return true;
    },
    change(field) {
      const b = here(), v = field.value.trim(), n = Math.round(Number(v.replace(/\D/g, ''))) || 0;
      switch (b && field.dataset.f) {
        case 'name': if (v) keep({ ...b!, name: v }, true); else field.value = b!.name; return true;
        case 'by': keep({ ...b!, by: v }, true); return true;
        case 'note': keep({ ...b!, note: v }, true); return true;
        // These two change what the page says, so it is drawn again. The field itself keeps the keyboard.
        case 'page': keep(n || b!.page ? turnTo(b!, n, Date.now()) : b!); return true;
        case 'pages': { const next = resize(b!, n); keep(next.began && next.pages && next.page >= next.pages ? turnTo(next, next.page, Date.now()) : next); return true; }
        default: return false;
      }
    },
    add(name) { const s = h.save(), b = newBook(uid(), name, booksOf(s.things).length * 3, Date.now()); keep(b); at = b.id; h.paint(); },
  };
}
