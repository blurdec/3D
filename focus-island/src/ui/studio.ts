/*
 * Where someone makes a page to share: twelve pages, three sizes, and everything on them to choose. What is shown is the
 * same drawing that becomes the file. The pages are drawn in tales.ts; this file brings the pictures and the buttons.
 */
import { POSES, type Pose } from '../card';
import { KEY, type Save } from '../save';
import { dayKey } from '../stats';
import type { Outfit } from '../wardrobe';
import { avatar } from './avatar';
import { cardFonts } from './cardfonts';
import { TONE_IDS, TONES, type ToneId } from './craft';
import { $, esc, icon } from './dom';
import plants from './garden.webp';
import type { Holder } from './idcard';
import marks from './marks.webp';
import { BACKS, photoOf } from './portraits';
import { DECKS, FRAMES, PAPERS, SHOWS, SIZES, TALE_IDS, TALES, taleSvg, type Pictures, type ShowId, type SizeId, type Style, type TaleId, type Told } from './tales';
import { missing, tellAbout } from './told';
import { toast } from './toast';

export const POSE_NAMES: Record<Pose, string> = { smile: 'ยิ้ม', wave: 'โบกมือ', read: 'อ่านหนังสือ', write: 'จดงาน', sleep: 'หลับ', cheer: 'ดีใจ', snack: 'กินขนม' };
/** The longest text of their own, in letters. */
const MOST = 80, HOME = `${KEY}:studio`;
export interface StudioHands {
  save(): Save; holder(): Holder;
  /** What the animal wears. */ outfit(): Outfit;
  /** Is there 3D to take pictures with? */ solid(): boolean;
  /** A picture of the whole island. */ isle(): HTMLCanvasElement | undefined;
}
type Tab = 'page' | 'look' | 'pal' | 'show';
const TABS: Record<Tab, string> = { page: 'แบบ', look: 'สีและกรอบ', pal: 'เพื่อน##tab', show: 'ข้อมูล' };

/** What someone chose before. Only what they touched is kept; the rest follows the page. */
function kept(): Partial<Style> {
  try {
    const v = JSON.parse(localStorage.getItem(HOME) ?? '{}') as Record<string, unknown>, one = <T extends string>(x: unknown, all: Record<T, unknown>): T | undefined => (typeof x === 'string' && Object.hasOwn(all, x) ? (x as T) : undefined), size = one(v.size, SIZES), paper = one(v.paper, PAPERS), frame = one(v.frame, FRAMES), deck = one(v.deck, DECKS);
    return { ...(size && { size }), ...(paper && { paper }), ...(frame && { frame }), ...(deck && { deck }), ...(typeof v.dressed === 'boolean' && { dressed: v.dressed }), ...(Array.isArray(v.show) && { show: (Object.keys(SHOWS) as ShowId[]).filter((x) => (v.show as unknown[]).includes(x)) }) };
  } catch { return {}; }
}
const load = (src: string): Promise<HTMLImageElement> => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
/** A white edge around it, as if it was cut out of a sheet of stickers. */
async function cutout(src: string): Promise<string> {
  const img = await load(src), k = 640 / Math.max(img.naturalWidth, img.naturalHeight), w = Math.round(img.naturalWidth * k), h = Math.round(img.naturalHeight * k), e = 11, c = document.createElement('canvas'), g = c.getContext('2d')!, white = document.createElement('canvas'), q = white.getContext('2d')!;
  c.width = white.width = w + e * 2; c.height = white.height = h + e * 2;
  q.drawImage(img, e, e, w, h); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 28; i++) g.drawImage(white, Math.cos((i / 28) * 6.283) * e * 0.94, Math.sin((i / 28) * 6.283) * e * 0.94);
  g.drawImage(img, e, e, w, h);
  return c.toDataURL('image/png');
}

export function setupStudio(h: StudioHands): (tale?: TaleId, day?: Date) => void {
  const box = $('studio'), view = $('studio-page'), tools = $('studio-tools'), tabs = $('studio-tabs'), keep = $<HTMLButtonElement>('studio-keep'), send = $<HTMLButtonElement>('studio-send');
  const own: Partial<Style> = kept(), cuts = new Map<string, Promise<string>>(), minis = new Map<TaleId, string>(), touch = matchMedia('(pointer: coarse)');
  let tale: TaleId = 'isle', tab: Tab = 'page', day: Date | undefined, told: Told | undefined, isle: string | undefined, pal = '', turn = 0, ready: File | undefined, was = '';

  const style = (): Style => ({ tale, size: 'story', tone: TALES[tale][1], paper: 'motif', frame: 'none', deck: 'loves', pose: TALES[tale][2], dressed: true, show: ['time', 'level', 'name'], text: '', ...own });
  const pictures = (s: Style): Pictures => ({ pal: pal || photoOf(told!.h.card.species, s.pose), isle, marks, plants });

  /** Each page as a small picture to choose from. Its inner names get an ending of their own, or two pages would share them. */
  function small(t: TaleId): string {
    const had = minis.get(t); if (had) return had;
    const s: Style = { tale: t, size: 'post', tone: TALES[t][1], paper: 'motif', frame: 'none', deck: 'loves', pose: TALES[t][2], dressed: false, show: ['time', 'level', 'name'], text: '' };
    const html = taleSvg(told!, s, { pal: photoOf(told!.h.card.species, s.pose), isle, marks, plants }).replace(/(id="|url\(#|href="#)([\w-]+)/g, `$1$2-${t}`).replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"');
    minis.set(t, html); return html;
  }
  /** The animal as it will be on the page. A plain photo stands in until that is ready. */
  function animal(s: Style): Promise<string> {
    const who = told!.h.card.species, wears = s.dressed && h.solid() ? h.outfit() : {}, name = `${who} ${s.pose} ${JSON.stringify(wears)}`;
    if (!cuts.has(name)) cuts.set(name, avatar(who, s.pose, wears).then(cutout));
    return cuts.get(name)!;
  }
  function draw(): void {
    if (!told) return;
    const s = style(), html = taleSvg(told, s, pictures(s)); ready = undefined;
    if (html !== was) { was = html; view.innerHTML = html; view.style.setProperty('--ratio', String(1080 / SIZES[s.size][1])); }
  }
  async function paint(): Promise<void> {
    const mine = ++turn; draw(); controls();
    pal = await animal(style());
    if (mine === turn) draw();
  }
  const chips = <T extends string>(k: string, legend: string, all: readonly (readonly [T, string, string?])[], now: T): string => `<fieldset class="looks"><legend>${legend}</legend>${all.map(([v, name, off]) => `<label${off ? ` class="off"` : ''}><input type="radio" name="${k}" value="${v}"${v === now ? ' checked' : ''}><span>${esc(name)}</span></label>`).join('')}</fieldset>`;
  const pairs = <T extends string>(o: Record<T, string>): [T, string][] => Object.entries(o) as [T, string][];
  function controls(): void {
    const s = style(), who = told!.h.card.species;
    tabs.innerHTML = (Object.keys(TABS) as Tab[]).map((t) => `<button type="button" role="tab" data-tab="${t}" aria-selected="${t === tab}" aria-controls="studio-tools">${TABS[t]}</button>`).join('');
    const html = tab === 'page' ? `<fieldset class="pages"><legend>หน้า</legend>${TALE_IDS.map((t) => `<label${missing(told!, t) ? ' class="off"' : ''}><input type="radio" name="tale" value="${t}"${t === tale ? ' checked' : ''}>${small(t)}<span>${TALES[t][0]}</span></label>`).join('')}</fieldset>${chips('size', 'ขนาด', (Object.keys(SIZES) as SizeId[]).map((k) => [k, SIZES[k][0]] as const), s.size)}`
      : tab === 'look' ? `<fieldset class="tints"><legend>สี</legend>${TONE_IDS.map((t) => `<label style="--c:${t === 'night' ? TONES[t].bg : TONES[t].a}"><input type="radio" name="tone" value="${t}"${t === s.tone ? ' checked' : ''}><span class="sr">${TONES[t].name}</span></label>`).join('')}</fieldset>${chips('paper', 'กระดาษ', pairs(PAPERS), s.paper)}${chips('frame', 'กรอบ', pairs(FRAMES), s.frame)}${chips('deck', 'สติกเกอร์', pairs(DECKS), s.deck)}`
        : tab === 'pal' ? `<fieldset class="poses"><legend>ท่าทาง</legend>${POSES.map((k) => `<label><input type="radio" name="pose" value="${k}"${k === s.pose ? ' checked' : ''}><img src="${photoOf(who, k)}" alt="" width="96" height="96" style="background:${BACKS[who]}"><span>${POSE_NAMES[k]}</span></label>`).join('')}</fieldset>${h.solid() ? `<label class="showit"><input type="checkbox" name="dressed"${s.dressed ? ' checked' : ''}><i>${icon('check')}</i><span>ใส่ชุดที่ใส่อยู่ตอนนี้</span></label>` : ''}`
          : `<label class="field">ข้อความของฉัน<input name="text" maxlength="${MOST}" autocomplete="off" placeholder="เขียนอะไรสั้นๆ ก็ได้" value="${esc(s.text)}"></label><fieldset class="ticks"><legend>ให้เห็นอะไรบ้าง</legend>${(Object.keys(SHOWS) as ShowId[]).map((k) => `<label class="showit"><input type="checkbox" name="show" value="${k}"${s.show.includes(k) ? ' checked' : ''}${k === 'code' && !told!.h.code ? ' disabled' : ''}><i>${icon('check')}</i><span>${SHOWS[k]}${k === 'code' && !told!.h.code ? '<small>เปิดใช้ระบบเพื่อนก่อน</small>' : ''}</span></label>`).join('')}</fieldset>`;
    if (tools.dataset.was === html) return;
    // The form is made anew only when another part of it is shown, so nobody loses their place in it.
    const at = document.activeElement instanceof HTMLInputElement && tools.contains(document.activeElement) ? [document.activeElement.name, document.activeElement.value] : undefined, side = [...tools.querySelectorAll('fieldset')].map((f) => f.scrollLeft);
    if (at?.[0] === 'text' && tools.dataset.tab === tab) return;
    tools.innerHTML = html; tools.dataset.was = html;
    if (tools.dataset.tab === tab) [...tools.querySelectorAll('fieldset')].forEach((f, i) => { f.scrollLeft = side[i] ?? 0; }); else tools.dataset.tab = tab;
    if (at) tools.querySelector<HTMLInputElement>(`input[name="${at[0]}"][value="${CSS.escape(at[1]!)}"]`)?.focus({ preventScroll: true });
  }
  tabs.onclick = (e) => { const t = (e.target as Element).closest<HTMLElement>('[data-tab]')?.dataset.tab as Tab | undefined; if (!t) return; tab = t; controls(); tabs.querySelector<HTMLElement>(`[data-tab=${t}]`)?.focus({ preventScroll: true }); };
  tools.addEventListener('input', (e) => {
    const i = e.target as HTMLInputElement;
    if (i.name === 'tale') {
      const t = i.value as TaleId, no = missing(told!, t);
      if (no) { toast(no); tools.dataset.was = ''; controls(); return; }
      // Each page has a colour and a pose of its own to begin with.
      tale = t; delete own.tone; delete own.pose;
    } else if (i.name === 'show') own.show = [...tools.querySelectorAll<HTMLInputElement>('[name=show]:checked')].map((x) => x.value as ShowId);
    else if (i.name === 'dressed') own.dressed = i.checked;
    else if (i.name === 'text') own.text = i.value.replace(/\s+/g, ' ').trimStart();
    else if (i.name === 'tone') own.tone = i.value as ToneId;
    else if (i.name === 'pose') own.pose = i.value as Pose;
    else Object.assign(own, { [i.name]: i.value });
    const { size, paper, frame, deck, dressed, show } = own;
    try { localStorage.setItem(HOME, JSON.stringify({ size, paper, frame, deck, dressed, show })); } catch { /* it is only a habit */ }
    void paint();
  });

  async function file(): Promise<File> {
    if (ready) return ready;
    const s = style(); pal = await animal(s);
    const { talePicture } = await import('./picture'), blob = await talePicture(told!, s, pictures(s));
    return (ready = new File([blob], `focus-island-${s.tale}-${dayKey(told!.day.getTime())}.png`, { type: 'image/png' }));
  }
  const busy = async (b: HTMLButtonElement, run: () => Promise<void>): Promise<void> => {
    if (b.ariaBusy === 'true') return;
    b.ariaBusy = 'true';
    try { await run(); } catch (e) { console.error(e); toast('ทำรูปไม่สำเร็จ ลองอีกครั้ง'); } finally { b.ariaBusy = null; }
  };
  keep.onclick = () => void busy(keep, async () => {
    const f = await file(), a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    toast(touch.matches ? 'บันทึกรูปแล้ว ดูได้ในไฟล์ดาวน์โหลด' : 'บันทึกรูปแล้ว');
  });
  send.onclick = () => void busy(send, async () => {
    const made = !!ready, f = await file();
    try { await navigator.share({ files: [f] }); } catch (e) {
      if (!(e instanceof DOMException) || e.name === 'AbortError') return;
      // Making the picture took longer than a tap lasts. It is made now, so the next tap opens the sheet at once.
      if (e.name === 'NotAllowedError' && !made) toast('รูปพร้อมแล้ว แตะแชร์อีกครั้ง'); else throw e;
    }
  });
  const shares = (): boolean => { try { return !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] }); } catch { return false; } };

  return (open, on) => {
    day = on; const now = Date.now();
    told = tellAbout(h.save(), h.holder(), now, day);
    if (open && !missing(told, open)) { if (tale !== open) { delete own.tone; delete own.pose; } tale = open; }
    if (missing(told, tale)) tale = 'isle';
    tab = 'page'; was = ''; minis.clear(); tools.dataset.was = ''; pal = ''; send.hidden = !shares(); keep.classList.toggle('main', send.hidden);
    if (h.solid()) try { isle = h.isle()?.toDataURL('image/jpeg', 0.9) ?? isle; } catch (e) { console.error(e); }
    if (!box.matches(':popover-open')) box.showPopover();
    void paint(); void cardFonts().then(draw);
  };
}
