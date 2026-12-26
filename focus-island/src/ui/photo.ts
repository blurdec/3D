import type { Species } from '../card';
import { once } from '../count';
import type { Clip } from '../world/pals';
import type { World } from '../world/world';
import { $ } from './dom';
import { keep } from './keep';
import { SHADES } from './portraits';
import { toast } from './toast';

const POSES: readonly (readonly [Clip, string])[] = [['Idle', 'ยืนยิ้ม'], ['Waving', 'โบกมือ'], ['Celebrating', 'ดีใจ'], ['Sitting', 'นั่งเล่น'], ['Reading', 'อ่านหนังสือ'], ['Drinking', 'จิบโกโก้'], ['Sleeping', 'หลับปุ๋ย'], ['Special', 'ท่าประจำตัว']];
const TRIMS = { none: 'ไม่มีกรอบ', card: 'โพลารอยด์', stamp: 'แสตมป์' } as const;
type Trim = keyof typeof TRIMS;
/** Width, height and name of each size. */
const SIZES = { post: [1080, 1350, '4:5'], story: [1080, 1920, '9:16'], square: [1080, 1080, '1:1'] } as const;
type Size = keyof typeof SIZES;
interface Subject { who: Species; name: string; /** The name of the island. */ town: string; near: boolean; /** What the other view shows. */ whole: string }

/** Where the picture itself goes, inside its frame. */
function hole(trim: Trim, w: number, h: number): { x: number; y: number; width: number; height: number } {
  if (trim === 'none') return { x: 0, y: 0, width: w, height: h };
  const m = w * (trim === 'card' ? 0.055 : 0.115), foot = w * (trim === 'card' ? 0.2 : 0.215);
  return { x: m, y: m, width: w - m * 2, height: h - m - foot };
}
/** The frame alone, with a hole where the picture shows. The screen and the saved file both use this. */
function frame(g: CanvasRenderingContext2D, trim: Trim, w: number, h: number, name: string, who: Species): void {
  g.clearRect(0, 0, w, h);
  if (trim === 'none') return;
  const box = hole(trim, w, h);
  if (trim === 'stamp') {
    g.fillStyle = SHADES[who][1]; g.fillRect(0, 0, w, h);
    // Paper with a row of bites out of each side, the same size all round.
    const m = w * 0.055, W = w - m * 2, H = h - m * 2, bites = (long: number): number => Math.round(long / (w * 0.052));
    g.fillStyle = '#fffdf7'; g.fillRect(m, m, W, H); g.fillStyle = SHADES[who][1];
    for (const [long, at] of [[W, (t: number) => [[m + t, m], [m + t, m + H]]], [H, (t: number) => [[m, m + t], [m + W, m + t]]]] as const) { const n = bites(long); for (let i = 0; i <= n; i++) for (const [x, y] of at((long * i) / n)) { g.beginPath(); g.arc(x!, y!, w * 0.0145, 0, 7); g.fill(); } }
  } else { g.fillStyle = '#fffdf7'; g.fillRect(0, 0, w, h); }
  g.clearRect(box.x, box.y, box.width, box.height);
  const mid = box.y + box.height + (h - (trim === 'stamp' ? w * 0.055 : 0) - box.y - box.height) / 2;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#4a3f3a';
  g.font = `500 ${w * 0.052}px Digits, Mitr, sans-serif`; g.fillText(name, w / 2, mid - w * 0.026, box.width);
  g.font = `400 ${w * 0.03}px Digits, Mitr, sans-serif`; g.fillStyle = '#746f74';
  g.fillText(new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()), w / 2, mid + w * 0.026, box.width);
}

/** Taking a photo: everything else steps aside, and what is inside the frame becomes a picture. */
export function setupPhoto(world: () => World | undefined, about: () => Subject, see: (near: boolean) => void, done: () => void, album: (picture: HTMLCanvasElement, words: string) => Promise<boolean>): () => void {
  const page = $('photo'), box = $('photo-box'), trimmed = $<HTMLCanvasElement>('photo-trim'), take = $<HTMLButtonElement>('photo-take');
  let pose: Clip = 'Waving', trim: Trim = 'card', size: Size = 'post', on = false;
  const chips = <T extends string>(id: string, all: readonly (readonly [T, string])[], now: () => T, pick: (v: T) => void): (() => void) => {
    const row = $(id), made = all.map(([v, name]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.onclick = () => { pick(v); paint(); }; row.append(b); return { v, b }; });
    return () => { for (const { v, b } of made) b.ariaPressed = String(v === now()); };
  };
  const rows = [
    chips('photo-poses', POSES, () => pose, (v) => { pose = v; world()?.pose(v); }),
    chips('photo-trims', Object.entries(TRIMS) as [Trim, string][], () => trim, (v) => { trim = v; }),
    chips('photo-sizes', (Object.keys(SIZES) as Size[]).map((k) => [k, SIZES[k][2]] as const), () => size, (v) => { size = v; }),
  ];
  const views = [...$('photo-views').querySelectorAll('button')];
  for (const b of views) b.onclick = () => { see(b.value === 'near'); paint(); };

  /** As large as fits in the space the controls leave. */
  function paint(): void {
    if (!on) return;
    const { who, name, town, near } = about(), [w, h] = SIZES[size], panel = $('photo-panel').getBoundingClientRect(), aside = panel.left > innerWidth * 0.4;
    const W = aside ? panel.left : innerWidth, H = aside ? innerHeight : panel.top, k = Math.min((W - 32) / w, (H - 32) / h);
    const width = Math.round(w * k), height = Math.round(h * k), left = Math.round((W - width) / 2), top = Math.round((H - height) / 2);
    Object.assign(box.style, { left: `${left}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    trimmed.width = w; trimmed.height = h; frame(trimmed.getContext('2d')!, trim, w, h, near ? name : town, who);
    const inner = hole(trim, width, height); world()?.within({ ...inner, x: inner.x + left, y: inner.y + top });
    for (const r of rows) r();
    $('photo-poses').hidden = !near;
    views[0]!.textContent = name; views[1]!.textContent = about().whole; for (const b of views) b.ariaPressed = String((b.value === 'near') === near);
  }
  function shut(): void {
    if (!on) return;
    on = false; page.hidden = true; document.body.classList.remove('photo'); world()?.pose(undefined); world()?.within(undefined); done();
    document.querySelector<HTMLElement>('.tool[popovertarget=bag]')?.focus();
  }
  $('photo-close').onclick = shut;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
  addEventListener('resize', () => requestAnimationFrame(paint));
  take.onclick = async () => {
    const { who, name, town, near } = about(), [w, h] = SIZES[size], at = hole(trim, w, h), seen = box.getBoundingClientRect(), k = seen.width / w;
    take.disabled = true;
    try {
      const shot = world()!.snap({ x: seen.left + at.x * k, y: seen.top + at.y * k, width: at.width * k, height: at.height * k }, Math.round(at.width));
      const out = document.createElement('canvas'), over = document.createElement('canvas'); out.width = over.width = w; out.height = over.height = h;
      frame(over.getContext('2d')!, trim, w, h, near ? name : town, who);
      const g = out.getContext('2d')!; g.drawImage(shot, at.x, at.y, at.width, at.height); g.drawImage(over, 0, 0);
      const blob = await new Promise<Blob>((done, fail) => out.toBlob((b) => (b ? done(b) : fail(new Error('photo'))), 'image/png'));
      // The album is an extra: the picture itself is handed over whatever happens to it.
      const kept = await album(out, near ? name : town).catch((e: unknown) => { console.error(e); return false; });
      if (await keep(blob, `focus-island-${Date.now()}.png`) || kept) toast(kept ? 'ถ่ายรูปแล้ว เก็บไว้ในอัลบั้มด้วย' : 'ถ่ายรูปแล้ว');
    } catch (e) { console.error(e); toast('ถ่ายรูปไม่สำเร็จ ลองอีกครั้ง'); } finally { take.disabled = false; }
  };
  return () => { once('use:photo'); on = true; page.hidden = false; document.body.classList.add('photo'); if (!about().near) see(true); world()?.pose(pose); void document.fonts.ready.then(paint); paint(); take.focus(); };
}
