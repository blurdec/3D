import { change, discard, MOST_PICTURES, pictures, shrink, store, WORDS, type Picture } from '../album';
import { ID } from '../ident';
import { $, esc, icon } from './dom';
import albumIcon from './icons/album.webp';
import { hand } from './keep';
import { toast } from './toast';

const DATE = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }), MONTH = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric' });
const NEW = `${ID}-album-new`;

/** Photos and the moments the island grew, on this device. */
export function setupAlbum(photo: () => void, again: () => void): { add(from: HTMLCanvasElement, words: string, mark?: string): Promise<boolean>; news(): number } {
  const box = $('album'), body = $('album-body'), urls = new Map<string, string>();
  let all: Picture[] = [], one: string | undefined, broken = false;
  const news = (): number => Number(localStorage.getItem(NEW)) || 0, count = (n: number): void => { if (n) localStorage.setItem(NEW, String(n)); else localStorage.removeItem(NEW); again(); };
  const url = (p: Picture): string => { let u = urls.get(p.id); if (!u) urls.set(p.id, (u = URL.createObjectURL(p.blob))); return u; };
  const image = (p: Picture, lazy = true): string => `<img src="${url(p)}" alt="${esc(p.words)}" width="${p.width}" height="${p.height}"${lazy ? ' loading="lazy"' : ''}>`;

  function pages(): string {
    if (broken) return `<div class="none"><img src="${albumIcon}" alt="" width="192" height="192"><p><b>เปิดอัลบั้มไม่ได้</b>เบราว์เซอร์นี้ไม่ให้เก็บรูปไว้ในเครื่อง อาจเป็นเพราะเปิดแบบส่วนตัวอยู่</p><button type="button" class="btn main" data-do="again">ลองอีกครั้ง</button></div>`;
    if (!all.length) return `<div class="none"><img src="${albumIcon}" alt="" width="192" height="192"><p><b>หน้าแรกยังว่าง</b>รูปที่ถ่ายจะมาอยู่ที่นี่ และทุกครั้งที่เกาะได้ของชิ้นใหญ่ กล้องจะเก็บภาพให้เอง</p><button type="button" class="btn main" data-do="photo">ถ่ายรูปแรก</button></div>`;
    const months = new Map<string, Picture[]>(); for (const p of all) { const m = MONTH.format(p.at); months.set(m, [...(months.get(m) ?? []), p]); }
    return `${[...months].map(([m, some]) => `<section><h3>${m}</h3><ul>${some.map((p) => `<li><button type="button" data-picture="${p.id}">${image(p)}<b>${esc(p.words)}</b></button></li>`).join('')}</ul></section>`).join('')}
<div class="row"><button type="button" class="btn main" data-do="photo">ถ่ายรูปเพิ่ม</button></div><p class="hint">รูปอยู่ในเครื่องนี้เท่านั้น ไม่ติดไปกับบัญชีหรือไฟล์สำรอง มี ${all.length} จาก ${MOST_PICTURES} รูป</p>`;
  }
  const single = (p: Picture): string => `<button type="button" class="text back" data-do="pages">${icon('paw')}ทั้งอัลบั้ม</button>
<figure class="enlarged">${image(p, false)}<figcaption><time datetime="${new Date(p.at).toISOString()}">${DATE.format(p.at)}</time></figcaption></figure>
<label class="field"><span>คำบรรยาย</span><input id="album-words" type="text" maxlength="${WORDS}" value="${esc(p.words)}" autocomplete="off" enterkeyhint="done"></label>
<div class="row"><button type="button" class="btn" data-do="drop">ลบรูป</button><button type="button" class="btn main" data-do="save">บันทึกลงเครื่อง</button></div>`;
  function paint(): void { if (!box.matches(':popover-open')) return; const p = all.find((x) => x.id === one); if (!p) one = undefined; body.innerHTML = p ? single(p) : pages(); body.scrollTop = 0; }
  async function read(): Promise<void> {
    try { all = await pictures(); broken = false; } catch (e) { console.error(e); all = []; broken = true; }
    for (const [id, u] of urls) if (!all.some((p) => p.id === id)) { URL.revokeObjectURL(u); urls.delete(id); }
  }
  async function name(): Promise<void> {
    const f = document.getElementById('album-words') as HTMLInputElement | null, p = all.find((x) => x.id === one), words = f?.value.trim() ?? '';
    if (!f || !p || words === p.words) return;
    p.words = words; await change(p).catch((e: unknown) => { console.error(e); toast('บันทึกคำบรรยายไม่ได้ ลองอีกครั้ง'); });
  }
  body.addEventListener('change', () => void name());
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as Element).id === 'album-words') (e.target as HTMLElement).blur(); });
  body.onclick = async (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset, p = all.find((x) => x.id === one);
    if (!d) return;
    if (d.picture) { one = d.picture; paint(); body.querySelector<HTMLElement>('.back')?.focus({ preventScroll: true }); }
    else if (d.do === 'photo') { box.hidePopover(); photo(); }
    else if (d.do === 'again') { await read(); paint(); }
    else if (d.do === 'pages') { await name(); const was = one; one = undefined; paint(); const b = body.querySelector<HTMLElement>(`[data-picture="${was}"]`); b?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'center' }); }
    else if (d.do === 'save' && p) { if (await hand(new File([p.blob], `palisle-${p.at}.jpg`, { type: p.blob.type }))) toast('บันทึกรูปแล้ว'); }
    else if (d.do === 'drop' && p) {
      try { await discard(p.id); } catch (x) { console.error(x); toast('ลบรูปไม่ได้ ลองอีกครั้ง'); return; }
      one = undefined; await read(); paint(); body.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
      toast('ลบรูปแล้ว', { label: 'เอากลับ', run: () => { void change(p).then(read).then(paint); } });
    }
  };
  box.addEventListener('toggle', async (e) => {
    if ((e as ToggleEvent).newState !== 'open') { void name(); for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); return; }
    one = undefined; if (!all.length) body.innerHTML = '<p class="hint" role="status">กำลังเปิดอัลบั้ม</p>';
    await read(); paint(); count(0);
  });
  return {
    news,
    async add(from, words, mark) {
      const kept = await store({ id: crypto.randomUUID(), at: Date.now(), words: words.slice(0, WORDS), ...(await shrink(from)), ...(mark && { mark }) });
      if (kept && mark) count(news() + 1);
      if (kept && box.matches(':popover-open')) { await read(); paint(); }
      return kept;
    },
  };
}
