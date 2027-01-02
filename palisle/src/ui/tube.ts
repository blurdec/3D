/*
 * YouTube's own player, bare and as small as it may be, on the island, so it plays on when the radio is shut. YouTube asks that it
 * stays in sight and is at least 200 by 200. Nothing of YouTube is asked for before someone plays a link, and none of
 * its scripts run in this page: it is spoken to with the messages its own script sends.
 */
import { ID } from '../ident';
import { fromKey, keyOf, PLAYER, playerUrl, type Tube } from '../youtube';
import { $ } from './dom';
import { toast } from './toast';

interface Saved { key: string; title: string }
const KEY = `${ID}-radio:youtube`, KEPT = 8;
/** Places that fill the screen with something else. The player may not go on out of sight, so it waits. */
const COVERED = '.photo, .bygone, .build, .away, .touring, :has(:is(#review, #music-studio, #recap):popover-open)';

export function setupTube(h: { changed(): void; /** It has just begun to play, so the rest has to be quiet. */ began(): void; fault(why: string): void; loop(): boolean; within(box: { x: number; y: number; width: number; height: number } | undefined): void }) {
  const card = $('tube');
  let frame: HTMLIFrameElement | undefined, now: Tube | undefined, title = '', playing = false, wanted = false, held = false, heard = false, hello = 0, slow = 0, level = 1, ducked = false, sent = -1;
  let saved: Saved[] = [];
  try { const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); if (Array.isArray(kept)) saved = kept.filter((x): x is Saved => typeof x?.title === 'string' && typeof x.key === 'string' && !!fromKey(x.key)).slice(0, KEPT); } catch { /* starts empty */ }
  const keep = (): void => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* still plays */ } };
  const post = (message: object): void => frame?.contentWindow?.postMessage(JSON.stringify({ id: 'tube', channel: 'widget', ...message }), PLAYER);
  const tell = (func: string, ...args: unknown[]): void => post({ event: 'command', func, args });
  const loud = (): void => {
    const to = Math.round(100 * level * (ducked ? 0.22 : 1));
    if (!heard || to === sent) return;
    // An iPad ignores how loud, but not whether.
    if (!to) tell('mute'); else { if (sent === 0) tell('unMute'); tell('setVolume', to); }
    sent = to;
  };
  const called = (t: string): void => {
    if (!t || t === title || !now) return;
    title = t.slice(0, 120);
    const key = keyOf(now), at = saved.find((s) => s.key === key);
    // A list keeps the name of the first video it was seen with.
    if (at && !at.title) { at.title = title; keep(); }
    h.changed();
  };
  const close = (): void => {
    if (!now) return;
    clearInterval(hello); frame = undefined; now = undefined; title = ''; playing = wanted = held = false; card.replaceChildren(); card.hidden = true; covered(); h.changed();
  };
  const looping = (): void => { if (now?.list || now?.rest) tell('setLoop', h.loop()); };
  const play = (): void => { held = false; wanted = true; tell('playVideo'); };
  const pause = (forFocus = false): void => { held = forFocus && (playing || held); wanted = false; tell('pauseVideo'); };
  const open = (t: Tube, called = ''): void => {
    clearInterval(hello);
    now = t; playing = heard = held = ducked = false; wanted = true; sent = -1;
    const key = keyOf(t), old = saved.find((s) => s.key === key);
    // A list that only its owner can open needs their leave again, so it is not kept.
    if (!t.rest) { saved = [{ key, title: called || old?.title || '' }, ...saved.filter((s) => s !== old)].slice(0, KEPT); keep(); }
    title = called || old?.title || '';
    frame = document.createElement('iframe');
    frame.title = 'YouTube'; frame.allow = 'autoplay; encrypted-media; fullscreen'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = playerUrl(t, location.origin);
    card.replaceChildren(frame); card.hidden = false;
    // It answers only once its own script is there.
    let tries = 0;
    hello = window.setInterval(() => { post({ event: 'listening' }); if (++tries > 120) clearInterval(hello); }, 250);
    clearTimeout(slow); slow = window.setTimeout(() => { if (now === t && wanted && !playing) toast('ถ้าเพลงยังไม่ดัง แตะปุ่มเล่นในวิดีโอหนึ่งครั้ง'); }, 5000);
    covered(); h.changed();
  };
  addEventListener('message', (e) => {
    if (e.origin !== PLAYER || !frame || e.source !== frame.contentWindow || typeof e.data !== 'string') return;
    let m: { event?: string; info?: unknown };
    try { m = JSON.parse(e.data) as typeof m; } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!heard) { heard = true; clearInterval(hello); tell('addEventListener', 'onError'); loud(); looping(); /* Safari passes over autoplay in the address, but not this. */ if (wanted) tell('playVideo'); }
    if (m.event === 'onError') {
      const code = Number(m.info);
      toast(code === 101 || code === 150 ? 'เจ้าของวิดีโอไม่ให้เล่นนอก YouTube ลองลิงก์อื่น' : code === 100 ? 'ไม่พบวิดีโอนี้ อาจถูกลบหรือตั้งเป็นส่วนตัว' : `YouTube เล่นลิงก์นี้ไม่ได้ (${code || '?'})`);
      if (code !== 101 && code !== 150 && code !== 100) h.fault(`YouTube: ${code}`);
      // A list goes on to its next one. A single video has nothing more to show.
      playing = false; if (now?.list || now?.rest) h.changed(); else close(); return;
    }
    const info = m.info as { playerState?: number; videoData?: { title?: unknown } } | null | undefined;
    if (!info || typeof info !== 'object') return;
    if (typeof info.videoData?.title === 'string') called(info.videoData.title);
    if (info.playerState === undefined) return;
    // A single video starts over. A list is told to go round by itself (looping).
    if (info.playerState === 0 && h.loop() && !now?.list && !now?.rest) { tell('seekTo', 0, true); tell('playVideo'); return; }
    // Waiting for the line is still playing.
    const on = info.playerState === 1 || (info.playerState === 3 && playing);
    if (on === playing) return;
    playing = on;
    if (on) { held = false; wanted = true; h.began(); covered(); }
    h.changed();
  });
  let away = false;
  const covered = (): void => {
    const is = !!now && document.body.matches(COVERED);
    if (is && playing) { away = true; tell('pauseVideo'); }
    else if (!is && away) { away = false; if (now && wanted) tell('playVideo'); }
    cancelAnimationFrame(soon); soon = requestAnimationFrame(aside);
  };
  let soon = 0, moved = false;
  /** The companion steps aside, so that the video does not stand in front of it. */
  const aside = (): void => {
    // These have a view of their own, and take it away when they end.
    if (document.body.matches(`${COVERED}, .inside, .at-door`)) { moved = false; return; }
    const tall = innerHeight > innerWidth, c = card.getBoundingClientRect(), hud = $('hud').getBoundingClientRect(), dock = $('dock').getBoundingClientRect();
    if (now && (tall || innerHeight <= 520)) {
      h.within(tall ? { x: 0, y: hud.bottom, width: c.left, height: dock.top - hud.bottom } : { x: hud.right, y: 0, width: c.left - hud.right, height: innerHeight }); moved = true;
    } else if (moved) { moved = false; h.within(undefined); }
  };
  new MutationObserver(covered).observe(document.body, { attributeFilter: ['class'] });
  document.addEventListener('toggle', covered, true);
  addEventListener('resize', covered);

  return {
    open, close, play, pause, looping,
    toggle: () => { if (playing) pause(); else play(); },
    step: (by: number) => tell(by < 0 ? 'previousVideo' : 'nextVideo'),
    forget(key: string) { saved = saved.filter((s) => s.key !== key); keep(); },
    /** From 0 to 1, everything counted in. */
    loud(to: number) { level = to; loud(); },
    duck(on: boolean) { ducked = on; loud(); },
    get up() { return !!now; }, get playing() { return playing; }, get held() { return held; },
    get title() { return title; }, get saved(): readonly Saved[] { return saved; },
  };
}
