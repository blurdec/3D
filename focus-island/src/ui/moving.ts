/* The way from the old address to the new one: what each of them does when the page opens. */
import { howMany, pictures, store as frame, type Picture } from '../album';
import { HOME, moveIn, OLD, pack, tripOf, unpackLink, untouched } from '../move';
import { debug, KEY, type Save } from '../save';
import { setStuffed } from '../stuffed';
import { english } from '../tongue';
import { $, say } from './dom';
import { toast } from './toast';

/** At the old address: how far things have moved. At the new one: that something arrived. */
const DONE = `${KEY}:moved`, LATER = `${KEY}:moving`, NICK = `${KEY}:nick`, LANG = 'focus-island-lang', STUFF = 'focus-island:stuff';
const read = (k: string): string | undefined => { try { return localStorage.getItem(k) ?? undefined; } catch { return undefined; } };
const note = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* it asks again next time */ } };

/** As the link was: an invitation to a group is taken out of the address soon after. */
const asked = location.search;
let came = false, offered: Save | undefined;
/** At the new address: put what the link brought with what is here. Anywhere else this is only what is here. */
export async function arrive(here: Save): Promise<Save> {
  const { hash, pathname, search, origin } = location, trip = tripOf(hash);
  // The plain address would keep an island of its own.
  if (origin === HOME.replace('https:', 'http:')) { location.replace(HOME + pathname + search + hash); return new Promise(() => { /* this page is on its way out */ }); }
  if (origin !== HOME || debug || !trip) return here;
  history.replaceState(null, '', pathname + search);
  if (trip === 'again' && read(DONE)) return here;
  const parcel = await unpackLink(hash);
  if (!parcel) return here;
  // Anyone can write a link. Only the old address may add to an island that is in use without asking.
  if (here.rounds && !document.referrer.startsWith(`${OLD}/`)) { offered = parcel.save; return here; }
  if (parcel.nick && !read(NICK)) note(NICK, parcel.nick);
  if (parcel.lang && !read(LANG)) note(LANG, parcel.lang);
  if (parcel.stuff && !read(STUFF)) setStuffed(parcel.stuff === '1');
  note(DONE, 'save'); came = true;
  return moveIn(here, parcel.save);
}

/** Pictures are too large for a link. The window at the old address is still open, so it is asked for them. */
function fetchPictures(): void {
  const from = window.opener as Window | null;
  if (!from) return;
  addEventListener('message', async (e) => {
    const all = (e.data as { pictures?: Picture[] } | null)?.pictures;
    if (e.origin !== OLD || !Array.isArray(all)) return;
    try {
      let kept = 0; for (const p of all) if (await frame(p)) kept++;
      if (kept === all.length) from.postMessage('thanks', OLD);
      toast(kept === all.length ? `รูปในอัลบั้มมาครบ ${kept} รูปแล้ว` : `รูปมาได้ ${kept} จาก ${all.length} รูป เพราะอัลบั้มเต็ม`);
    } catch (x) { console.error(x); toast('ย้ายรูปมาไม่ได้ รูปยังอยู่ที่ที่อยู่เดิม'); }
  });
  from.postMessage('pictures', OLD);
}

const answers = async (): Promise<boolean> => { try { return (await fetch(`${HOME}/icon.svg`, { cache: 'no-store', signal: AbortSignal.timeout(6000) })).ok; } catch { return false; } };
/** At the old address: go along to the new one, by itself when there is nothing to ask. Without a connection the island stays usable here. True when this page is on its way out. */
async function leave(save: () => Save): Promise<boolean> {
  // An installed app on an iPhone keeps its things apart from the browser, so it stays where it is.
  if ((navigator as { standalone?: boolean }).standalone || !(await answers())) return false;
  const to = new URL(location.pathname + asked, HOME), app = matchMedia('(display-mode: standalone)').matches;
  if (english) to.searchParams.set('lang', 'en');
  if (debug) { to.hash = location.hash; if (!app) location.replace(to); return !app; }
  const moved = read(DONE), left = moved === 'all' ? 0 : await howMany().catch(() => 0);
  // Someone who is here for the first time only needs the address.
  if (!moved && !left && !app && untouched(save()) && !Object.keys(save().things).length) { location.replace(to); return true; }
  const nick = read(NICK), lang = read(LANG), stuff = read(STUFF), link = async (): Promise<string> => to.href + await pack(save(), { ...(nick && { nick }), ...(lang && { lang }), ...(stuff && { stuff }) }, moved && !app ? 'again' : 'first');
  if (!left && !app) { const url = await link(); note(DONE, 'save'); location.replace(url); return true; }

  const day = new Date().toDateString();
  if (save().timer.status !== 'idle' || read(LATER) === day) return false;
  note(LATER, day);
  // A window may only open right at the tap, so the link is ready before it.
  const box = $('moving'), go = $<HTMLButtonElement>('moving-go'), url = await link();
  say($('moving-pictures'), left ? `รวมรูปในอัลบั้ม ${left} รูปด้วย` : '');
  go.onclick = () => {
    note(DONE, 'save');
    const next = left ? window.open(url) : null;
    if (!next) { location.href = url; return; }
    go.disabled = true; say(go, 'กำลังส่งรูปไป');
    addEventListener('message', async (e) => {
      if (e.origin !== HOME || e.source !== next) return;
      if (e.data === 'pictures') next.postMessage({ pictures: await pictures() }, HOME);
      if (e.data === 'thanks') { note(DONE, 'all'); say(go, 'ย้ายครบแล้ว'); say($('moving-pictures'), 'ปิดหน้านี้ได้เลย'); }
    });
  };
  box.showPopover();
  return false;
}

/** Resolves to true when the page is about to change, so nothing heavy needs to load. A slow answer is not waited for. */
export function setupMoving(save: () => Save, join: (old: Save) => void): Promise<boolean> {
  if (location.origin === OLD) return Promise.race([leave(save).catch((e: unknown) => { console.error(e); return false; }), new Promise<boolean>((go) => { setTimeout(go, 2500, false); })]);
  if (came) { toast('ถึงบ้านใหม่แล้ว เกาะมาครบทุกอย่าง · เซฟหน้านี้ไว้ได้เลย', undefined, 9000); fetchPictures(); }
  const old = offered; offered = undefined;
  if (old) toast('ลิงก์นี้มีเกาะมาด้วย จะรวมกับเกาะที่นี่ไหม', { label: 'รวมเลย', run: () => join(moveIn(save(), old)) }, 15_000);
  return Promise.resolve(false);
}
