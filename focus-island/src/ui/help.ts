import { blocks, DOORS, readArticle, seek, shelve, TOPICS, wordsIn, type Article, type Door, type Topic } from '../help';
import { english } from '../tongue';
import { $, esc, icon, swap } from './dom';
import alarm from './icons/alarm.webp';
import bug from './icons/fb_bug.webp';
import animal from './icons/fb_animal.webp';
import building from './icons/fb_building.webp';
import flag from './icons/flag.webp';
import idcard from './icons/idcard.webp';
import kiosk from './icons/kiosk.webp';
import postbox from './icons/postbox.webp';
import screen from './icons/screen.webp';

const LEAFLETS: Record<Topic, readonly [picture: string, tone: string]> = { start: [flag, 'pink'], timer: [alarm, 'mint'], pal: [animal, 'lemon'], isle: [building, 'sky'], phone: [screen, 'lilac'], safe: [idcard, 'leaf'], fix: [bug, 'pink'] };
interface Hooks { go(door: Door): void; /** Write to us, about what was looked for. */ ask(): void }

/** The visitor centre: leaflets on a rack, the questions people ask most, and a way to ask us. */
export function setupHelp(on: Hooks): { open(id?: string): void } {
  const box = $('help'), body = $('help-body');
  let file: readonly Article[] | undefined, office: readonly Article[] = [], gone: ReadonlySet<string> = new Set(), failed = false, loading: Promise<void> | undefined;
  let topic: Topic | undefined, one = '', from = 0, looked = '';
  const all = (): Article[] => shelve(file ?? [], office).filter((a) => !gone.has(a.id));
  /** The articles come with the site. What the office changed is asked for each time, and missing it is no trouble. */
  function load(): void {
    loading ??= import('../../help/articles.json').then((m) => { file = (m.default as unknown[]).flatMap((a) => readArticle(a) ?? []); failed = false; }, (e: unknown) => { console.error(e); failed = true; loading = undefined; }).then(paint);
    fetch('/api/pages/help').then((r) => (r.ok ? r.json() as Promise<{ pages: unknown[]; off: string[] }> : undefined)).then((r) => {
      if (!r) return;
      office = r.pages.flatMap((a) => readArticle(a) ?? []); gone = new Set(r.off); paint();
    }).catch(() => { /* what came with the site is enough */ });
  }
  const rows = (list: readonly Article[]): string => `<ul class="leaves">${list.map((a) => `<li><button type="button" data-k="a-${a.id}" data-one="${a.id}"><span>${esc(wordsIn(a, english).title)}</span>${icon('right')}</button></li>`).join('')}</ul>`;
  const back = (text: string): string => `<button type="button" class="text back" data-k="back" data-back>${icon('left')}${text}</button>`;
  const ask = (text: string): string => `<div class="asked"><p>${text}</p><button type="button" class="btn" data-k="ask" data-ask>ถามคนทำเกาะ</button></div>`;

  function found(): string {
    const hits = seek(all(), looked, english);
    return hits.length ? rows(hits.slice(0, 12)) : `<p class="none">ยังไม่มีเรื่องนี้ ลองใช้คำที่สั้นลง</p>${ask('หรือเล่าให้เราฟังก็ได้')}`;
  }
  function home(): string {
    const list = all(), often = list.filter((a) => a.often);
    return `<ul class="rack">${(Object.keys(TOPICS) as Topic[]).filter((t) => list.some((a) => a.topic === t)).map((t) => `<li data-tone="${LEAFLETS[t][1]}"><button type="button" data-k="t-${t}" data-topic="${t}"><b>${TOPICS[t]}</b><img src="${LEAFLETS[t][0]}" alt="" width="192" height="192"></button></li>`).join('')}<li data-tone="lemon"><button type="button" data-k="t-ask" data-ask><b>ถามเรา</b><img src="${postbox}" alt="" width="192" height="192"></button></li></ul>
${often.length ? `<h3 class="part">ถามกันบ่อย</h3>${rows(often)}` : ''}${ask('หาไม่เจอ หรืออยากเล่าอะไรให้ฟัง')}`;
  }
  function article(a: Article): string {
    const w = wordsIn(a, english), near = all().filter((x) => x.topic === a.topic && x.id !== a.id).slice(0, 3);
    return `${back(looked ? 'ผลการค้นหา' : topic ? TOPICS[topic] : 'บ้านต้อนรับ')}<article class="leaflet" data-tone="${LEAFLETS[a.topic][1]}"><img src="${LEAFLETS[a.topic][0]}" alt="" width="192" height="192"><h3 tabindex="-1">${esc(w.title)}</h3>
${blocks(w.body).map((b) => (b.kind === 'p' ? `<p>${esc(b.lines[0]!)}</p>` : `<${b.kind}>${b.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</${b.kind}>`)).join('')}${a.go ? `<button type="button" class="btn main wide" data-k="go" data-go="${a.go}">${a.go === 'tour' ? 'พาเที่ยวเกาะเลย' : `ไปหน้า${DOORS[a.go]}`}</button>` : ''}</article>
${near.length ? `<h3 class="part">เรื่องใกล้กัน</h3>${rows(near)}` : ''}${ask('ยังไม่ตอบคำถามใช่ไหม')}`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const a = one ? all().find((x) => x.id === one) : undefined, shelf = topic ? all().filter((x) => x.topic === topic) : [];
    const field = `<div class="counter"><img src="${kiosk}" alt="" width="192" height="192"><p><b>มีอะไรให้ช่วยไหม</b>พิมพ์คำที่สงสัย หรือหยิบแผ่นพับด้านล่าง</p></div><label class="seek">${icon('search')}<span class="sr">ค้นหาวิธีใช้</span><input type="text" data-k="q" enterkeyhint="search" autocomplete="off" maxlength="60" placeholder="เช่น เปลี่ยนเวลา ล็อกอิน เสียง" value="${esc(looked)}"></label>`;
    swap(body, !file ? (failed ? `<p class="none">เปิดแผ่นพับไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง</p><button type="button" class="btn wide" data-again>ลองอีกครั้ง</button>` : '<p class="none" role="status">กำลังหยิบแผ่นพับ</p>')
      : a ? article(a) : topic && !looked ? `${back('บ้านต้อนรับ')}<h3 class="lead">${TOPICS[topic]}</h3>${rows(shelf)}${ask('หาไม่เจอ หรืออยากเล่าอะไรให้ฟัง')}` : `${field}<div id="help-found">${looked.trim() ? found() : home()}</div>`);
  }
  /** Turn to another page, and begin at its top. */
  function turn(to: () => void): void { if (!one && !topic) from = body.scrollTop; to(); paint(); body.scrollTop = !one && !topic ? from : 0; (body.querySelector<HTMLElement>('.leaflet h3') ?? body.querySelector<HTMLElement>('[data-back]'))?.focus({ preventScroll: true }); }
  body.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button'); if (!b) return;
    const d = b.dataset;
    if (d.one) turn(() => { one = d.one!; });
    else if (d.topic) turn(() => { topic = d.topic as Topic; });
    else if ('back' in d) turn(() => { if (one) one = ''; else topic = undefined; });
    else if ('again' in d) { failed = false; load(); paint(); }
    else if ('ask' in d) { box.hidePopover(); on.ask(); }
    else if (d.go) { box.hidePopover(); on.go(d.go as Door); }
  });
  body.addEventListener('input', (e) => { looked = (e.target as HTMLInputElement).value; topic = undefined; $('help-found').innerHTML = looked.trim() ? found() : home(); });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { load(); paint(); } else { one = ''; topic = undefined; looked = ''; from = 0; } });
  return { open(id = '') { one = id; box.showPopover(); } };
}
