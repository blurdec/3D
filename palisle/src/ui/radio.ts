import { ID } from '../ident';
import { Radio, repeats, shuffled, type FocusMusic } from '../radio';
import { importTrack, keep, list, remove, safeCover, type Playlist, type Track } from '../radio-library';
import { BLENDS, slide, stateOf, blend, islandDuration, islandPosition, seekIsland, type Blend, type Sound } from '../sound';
import harborFile from '../sounds/quiet-harbor.mp3?url';
import type { Timer } from '../timer';
import type { Species } from '../card';
import { holdOn } from '../offline';
import { fromKey, playlistsOf, tubeOf, videosOf, YOUTUBE_SCOPE, type Mine, type Tube } from '../youtube';
import { calendarClient, googleExtras } from '../google-calendar';
import { giveBack, leave } from './google';
import { broke } from '../faults';
import { $, esc, icon, say, swap } from './dom';
import { setupTube } from './tube';
import './radio.css';

const KEY = `${ID}-radio:preferences`;
const names = ['Morning Study', 'Rainy Afternoon', 'Cozy Café', 'Exam Week', 'Peaceful Island', 'Coding Session'];
const tabs = ['Island Radio', 'My Music', 'My Playlists', 'Favorites', 'Recently Played', 'Ambient Sounds'] as const;
const libraryTabs = ['My Music', 'My Playlists', 'Favorites', 'Recently Played'] as const;
const libraryTab = (tab: typeof tabs[number]): boolean => libraryTabs.some(name => name === tab);
const sections = [tabs[0], tabs[1], tabs[5]] as const;
const harbor: Track = { id: 'palisle-quiet-harbor', title: 'Quiet Harbor', artist: 'Palisle', duration: 56, added: 0, favorite: false };
const mixes: (Blend & { volume: number })[] = [
  { name: 'Rainy Study', volume: 0.45, on: ['rain'], loud: { rain: 0.30 } },
  { name: 'Seaside Focus', volume: 0.35, on: ['waves', 'wind'], loud: { waves: 0.40, wind: 0.10 } },
  { name: 'Cozy Café', volume: 0.40, on: ['cafe'], loud: { cafe: 0.25 } },
  { name: 'Forest Morning', volume: 0.30, on: ['forest', 'birds'], loud: { forest: 0.30, birds: 0.15 } },
  { name: 'Midnight Study', volume: 0.25, on: [...BLENDS.midnight.on], loud: BLENDS.midnight.loud },
];
type Mix = typeof mixes[number];
interface Preferences {
  focus: FocusMusic;
  subjects: Record<string, { playlist: string; mix: string }>;
  mixes: Mix[];
}
const defaults = (): Preferences => ({ focus: { start: false, break: false, resume: false, duck: false, end: false }, subjects: {}, mixes: [] });
function preferences(): Preferences {
  try { return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Preferences> }; }
  catch { return defaults(); }
}
const clock = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const button = (action: string, label: string, image?: string, pressed?: boolean): string =>
  `<button type="button" data-action="${esc(action)}" data-k="${esc(action)}" aria-label="${esc(label)}" title="${esc(label)}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}>${image ? icon(image) : esc(label)}</button>`;
const option = (id: string, name: string, selected = ''): string => `<option value="${esc(id)}"${id === selected ? ' selected' : ''}>${esc(name)}</option>`;
/* Each of the six in headphones, drawn from the model that lives on the island, so the headphones sit on its head. */
const LISTENING = import.meta.glob<string>('./animals/listen-*.webp', { eager: true, query: '?url', import: 'default' });
const portrait = (who: Species): string => LISTENING[`./animals/listen-${who}.webp`]!;

interface Access {
  sound(): Sound;
  set(sound: Sound): void;
  companion(): Species;
  subjects(): readonly { id: string; name: string; gone?: unknown }[];
  changed(): void;
  /** Where the island can be seen beside the video. */
  within(box: { x: number; y: number; width: number; height: number } | undefined): void;
}

export function setupRadio(access: Access) {
  const box = $('radio'), mini = $('radio-mini'), body = $('radio-body'), prefs = preferences();
  const tracks = new Map<string, Track>(), playlists = new Map<string, Playlist>();
  const trackOf = (id: string) => id === harbor.id ? harbor : tracks.get(id);
  const player = new Radio(trackOf, (id) => id === harbor.id ? harborFile : undefined);
  let tab: typeof tabs[number] = tabs[0], openedList = '', query = '', sort = 'recent', busy = false, message = '', hidden = false, expanded = false;
  const covers = new Map<Blob, string>();
  let lastTrack: Track | undefined, builtin: 'song' | 'music' = 'song';
  let activation = false, ready = false, personalView = true, manualIsland = false, sleepIsland = 0;
  let playingMix: Mix | undefined;
  let islandLevel = 1, islandPausedByFocus = false;
  let previous: { timer: Timer; subject: string } | undefined, configurationSubject = '';
  /** One thing plays at a time: a video that begins quiets the rest, and the rest closes the video. */
  const tube = setupTube({
    // Only what it says changes: new buttons under a finger would swallow the tap.
    changed() { access.changed(); paint(); },
    began() { player.pause(); },
    fault: (why) => broke(new Error(why)), within: access.within, loop: () => player.settings.repeat !== 'off',
  });
  const watch = (t: Tube, title?: string): void => { hidden = false; player.pause(); tube.open(t, title); box.hidePopover(); };
  /** Their playlists and the leave to read them stay in this page's memory only. */
  let token = '', mine: Mine[] | undefined, mineNote = '';
  const note = (text: string): void => { mineNote = text; render(); };
  const mineFailed = (e: unknown): void => {
    const why = e instanceof Error ? e.message : 'unknown';
    if (why === 'again') { note('พร้อมแล้ว กดปุ่มอีกครั้งเพื่อเลือกบัญชี'); return; }
    if (/ 401/.test(why)) { token = ''; mine = undefined; note('หมดเวลาที่อนุญาตไว้ กดเชื่อมอีกครั้ง'); return; }
    if (why !== 'popup_closed' && why !== 'gsi') broke(new Error('YouTube playlists: ' + why));
    note(why === 'popup_failed_to_open' ? 'เบราว์เซอร์ไม่ให้เปิดหน้าต่าง Google กดปุ่มอีกครั้ง หรืออนุญาตป๊อปอัปของเว็บนี้'
      : why === 'popup_closed' ? 'หน้าต่าง Google ปิดก่อนเสร็จ ถ้า Google แจ้งว่าบล็อกการเข้าถึง แปลว่าบัญชีนี้ยังไม่ได้รับอนุญาตให้ใช้กับ Palisle'
      : why === 'access_denied' || /insufficientPermissions/.test(why) ? 'ยังไม่ได้อนุญาตให้ดูเพลย์ลิสต์ กดอีกครั้ง แล้วติ๊กช่องดูบัญชี YouTube'
      : /accessNotConfigured|SERVICE_DISABLED/.test(why) ? 'ฝั่ง Palisle ยังไม่ได้เปิดใช้ YouTube แจ้งผู้ดูแลได้เลย'
      : /youtubeSignupRequired|channelNotFound/.test(why) ? 'บัญชีนี้ยังไม่มีช่อง YouTube จึงไม่มีเพลย์ลิสต์'
      : why === 'gsi' ? 'เปิดระบบของ Google ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง' : 'เชื่อม YouTube ไม่สำเร็จ ลองอีกครั้ง');
  };
  const connect = async (): Promise<void> => {
    note('กำลังเปิด Google');
    try {
      token = await leave(calendarClient, YOUTUBE_SCOPE, () => note('เลือกบัญชีในหน้าต่าง Google'));
      note('กำลังอ่านเพลย์ลิสต์');
      mine = await playlistsOf(token);
      note(mine.length ? '' : 'บัญชีนี้ยังไม่มีเพลย์ลิสต์ที่มีวิดีโอ');
    } catch (e) { mineFailed(e); }
  };
  const pick = async (list: Mine): Promise<void> => {
    if (!list.closed) { watch({ list: list.id }, list.title); return; }
    note('กำลังอ่านเพลย์ลิสต์');
    try {
      const found = await videosOf(token, list.id);
      note(found ? '' : 'เพลย์ลิสต์นี้ไม่มีวิดีโอที่เล่นนอก YouTube ได้');
      if (found) watch(found, list.title);
    } catch (e) { mineFailed(e); }
  };
  const savePrefs = (): void => {
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); }
    catch { message = 'บันทึกการตั้งค่าวิทยุไม่ได้'; }
  };
  const load = async (): Promise<void> => {
    try {
      const [music, sets] = await Promise.all([list('tracks'), list('playlists')]);
      for (const t of music) tracks.set(t.id, t);
      for (const p of sets) playlists.set(p.id, p);
      player.restore();
    } catch { message = 'เปิดคลังในเบราว์เซอร์ไม่ได้'; }
    finally { ready = true; render(); }
  };
  const hasPersonal = (): boolean => player.active;
  const listening = (): boolean => {
    const s = access.sound();
    return !s.hush && s.slides.all > 0 && s.slides.music > 0 && (tube.up ? tube.playing && !player.settings.muted && player.settings.volume > 0 : hasPersonal() ? !player.settings.muted && player.settings.volume > 0 : islandLevel > 0 && (s.song.on || s.on.includes('music')));
  };
  const cover = (blob?: Blob): string => {
    if (!blob) return '';
    const found = covers.get(blob);
    if (found) return found;
    const url = URL.createObjectURL(blob); covers.set(blob, url); return url;
  };
  const dropCovers = (): void => {
    for (const [blob, url] of covers) if (![...box.querySelectorAll<HTMLImageElement>('img'), ...mini.querySelectorAll<HTMLImageElement>('img')].some((img) => img.getAttribute('src') === url)) {
      URL.revokeObjectURL(url); covers.delete(blob);
    }
  };
  const picture = (blob?: Blob): string => blob ? `<img src="${cover(blob)}" alt="" decoding="async">` : '<span class="radio-reel" aria-hidden="true"></span>';
  const playlistOptions = (): string => [...playlists.values()].map((p) => option(p.id, p.name)).join('');
  const allMixes = (): Mix[] => [...new Map([...mixes, ...prefs.mixes].map((m) => [m.name, m])).values()];
  const ambient = (): boolean => !!playingMix && playingMix.on.some(layer => access.sound().on.includes(layer));
  const chooseMix = (id: string, manual = false): void => {
    const mix = allMixes().find((m) => m.name === id);
    if (!mix) return;
    if (manual) playingMix = mix;
    access.set(blend(access.sound(), mix));
  };
  function stopMix(): void {
    const mix = playingMix;
    playingMix = undefined;
    if (!mix) return;
    const current = access.sound();
    access.set({ ...current, on: current.on.filter(layer => !mix.on.includes(layer)) });
  }
  const builtinOn = (): boolean => islandLevel > 0 && !access.sound().hush && (builtin === 'song' ? access.sound().song.on && !access.sound().on.includes('music') : access.sound().on.includes('music'));
  function pauseIsland(): void {
    manualIsland = false; islandPausedByFocus = false;
    const s = access.sound();
    access.set({ ...s, song: { ...s.song, on: false }, on: s.on.filter((l) => l !== 'music') });
  }
  function playIsland(which: 'song' | 'music'): void {
    tube.close(); player.pause(true); builtin = which; personalView = false; manualIsland = true; islandLevel = 1; islandPausedByFocus = false;
    const s = access.sound(), on = s.on.filter((l) => l !== 'music');
    access.set({ ...s, hush: false, song: { ...s.song, on: which === 'song' }, on: which === 'music' ? [...on, 'music'] : on });
    render();
  }

  const trackRow = (track: Track, playlist = ''): string => {
    const id = esc(track.id);
    return `<li class="radio-track"><div class="radio-track-title"><div class="radio-thumb">${picture(track.cover)}</div><div><strong>${esc(track.title)}</strong><small>${esc(track.artist || 'ไม่ระบุศิลปิน')} · ${clock(track.duration)}</small></div></div>
      <div class="radio-buttons">${button((playlist ? 'listtrack:' + playlist + ':' : 'track:') + id, 'เล่น', 'play')}${button('fav:' + id, 'เพลงโปรด', 'star', track.favorite)}
      <details><summary aria-label="ตัวเลือกเพลง">···</summary><div class="radio-buttons">${button('queue:' + id, 'เพิ่มในคิว')}
      ${playlists.size ? `<select data-add="${id}" aria-label="เพิ่มในเพลย์ลิสต์">${option('', 'เพิ่มในเพลย์ลิสต์')}${playlistOptions()}</select>` : ''}
      ${button('rename:' + id, 'แก้ชื่อเพลง')}${button('delete:' + id, 'ลบเพลง')}
      ${playlist ? button('up:' + playlist + ':' + id, 'เลื่อนขึ้น') + button('down:' + playlist + ':' + id, 'เลื่อนลง') + button('detach:' + playlist + ':' + id, 'เอาออกจากเพลย์ลิสต์') : ''}</div></details></div></li>`;
  };
  const trackList = (ids: readonly string[], playlist?: string, empty = 'ยังไม่มีเพลงในรายการนี้'): string => {
    const rows = ids.flatMap((id) => { const t = tracks.get(id); return t ? [trackRow(t, playlist)] : []; });
    return rows.length ? `<ul class="radio-list">${rows.join('')}</ul>` : `<p class="radio-note">${empty}</p>`;
  };
  const trackIds = (): string[] => [...tracks.values()].filter((t) => `${t.title} ${t.artist}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title) : sort === 'artist' ? a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title) : sort === 'duration' ? a.duration - b.duration : b.added - a.added).map((t) => t.id);
  function importControl(): string {
    return `<label class="radio-drop"><strong>${icon('plus')} นำเข้าเพลง</strong><small>เลือกไฟล์เพลงจากเครื่อง</small>
      <input type="file" id="radio-files" accept=".mp3,.wav,.m4a,.aac,.ogg,.flac,audio/*" multiple ${busy ? 'disabled' : ''}></label>`;
  }
  function library(): string {
    return `${importControl()}
      <p class="radio-note">นำเข้าเฉพาะไฟล์ที่คุณมีสิทธิ์ใช้ เพลงเก็บในเบราว์เซอร์นี้และไม่ถูกอัปโหลด พื้นที่ขึ้นอยู่กับเบราว์เซอร์ การล้างข้อมูลเว็บไซต์อาจลบเพลงทั้งหมด</p>
      <p id="radio-quota" class="radio-note"></p>
      <div class="radio-fields"><input id="radio-search" type="text" data-k="music-search" placeholder="ค้นหาเพลงหรือศิลปิน" aria-label="ค้นหาเพลงหรือศิลปิน" value="${esc(query)}">
      <select id="radio-sort" aria-label="เรียงเพลง">${[['recent', 'เพิ่มล่าสุด'], ['title', 'ชื่อเพลง'], ['artist', 'ศิลปิน'], ['duration', 'ความยาว']].map(([id, name]) => option(id!, name!, sort)).join('')}</select></div>
      <div id="radio-tracks">${trackList(trackIds())}</div>`;
  }
  function playlistCard(p: Playlist): string {
    return `<li class="radio-track"><div class="radio-track-title"><div class="radio-thumb">${picture(p.cover)}</div><div><strong>${esc(p.name)}</strong><small>${p.tracks.length} · Tracks</small></div></div>
      <div class="radio-buttons">${button('openlist:' + p.id, 'เปิดเพลย์ลิสต์')}${button('listfav:' + p.id, 'เพลย์ลิสต์โปรด', 'star', p.favorite)}</div></li>`;
  }
  function lists(): string {
    const p = playlists.get(openedList);
    if (!p) return `<form id="radio-new-list" class="radio-fields"><input name="name" required maxlength="60" list="radio-templates" placeholder="ชื่อเพลย์ลิสต์" aria-label="ชื่อเพลย์ลิสต์">
      <datalist id="radio-templates">${names.map((n) => option(n, n)).join('')}</datalist><button type="submit">สร้างเพลย์ลิสต์</button></form>
      <ul class="radio-list">${[...playlists.values()].map(playlistCard).join('')}</ul>`;
    return `<div class="radio-buttons">${button('backlists', 'เพลย์ลิสต์ทั้งหมด')}${button('playlist:' + p.id, 'เล่น', 'play')}${button('mixlist:' + p.id, 'สุ่มเพลย์ลิสต์')}
      ${button('listfav:' + p.id, 'เพลย์ลิสต์โปรด', 'star', p.favorite)}</div>
      <h3>${esc(p.name)}</h3><div class="radio-buttons">${button('listrename:' + p.id, 'เปลี่ยนชื่อ')}${button('listdelete:' + p.id, 'ลบเพลย์ลิสต์')}
      <label class="radio-cover-input">เลือกภาพปก<input data-cover="${p.id}" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif"></label></div>
      <label class="radio-fields">เพิ่มเพลง<select data-into="${p.id}">${option('', 'เลือกเพลง')}${[...tracks.values()].filter((t) => !p.tracks.includes(t.id)).map((t) => option(t.id, t.title)).join('')}</select></label>
      ${trackList(p.tracks, p.id)}`;
  }
  function settings(): string {
    const profile = prefs.subjects[configurationSubject], subjects = access.subjects().filter((s) => !s.gone);
    const flags: Record<keyof FocusMusic, string> = {
      start: 'เปิดเพลงเมื่อเริ่มโฟกัส', break: 'พักเพลงเมื่อพักหรือหยุดจับเวลา', resume: 'เล่นต่อเมื่อกลับมาโฟกัส', duck: 'ลดเสียงเพลงเมื่อหมดเวลา', end: 'ปิดเพลงเมื่อจบรอบโฟกัส',
    };
    return `<details class="radio-details" data-details="focus"><summary>เพลงระหว่างโฟกัส</summary>
      ${Object.entries(flags).map(([id, label]) => `<label class="radio-check"><input type="checkbox" data-focus="${id}" ${prefs.focus[id as keyof FocusMusic] ? 'checked' : ''}>${label}</label>`).join('')}
      <label class="radio-check"><input type="checkbox" id="radio-remember" ${player.settings.remember ? 'checked' : ''}>จำเพลงและตำแหน่งล่าสุด</label>
      ${subjects.length ? `<label class="radio-fields">วิชา<select id="radio-subject">${option('', 'เลือกวิชา')}${subjects.map((s) => option(s.id, s.name, configurationSubject)).join('')}</select></label>` : ''}
      ${configurationSubject ? `<label class="radio-fields">เพลย์ลิสต์ประจำวิชา<select id="radio-profile-list">${option('', 'ใช้เพลงล่าสุด')}${[...playlists.values()].map((p) => option(p.id, p.name, profile?.playlist)).join('')}</select></label>
      <label class="radio-fields">ชุดเสียงประจำวิชา<select id="radio-profile-mix">${option('', 'ใช้ชุดเสียงปัจจุบัน')}${allMixes().map((m) => option(m.name, m.name, profile?.mix)).join('')}</select></label>` : ''}
    </details>`;
  }
  function mixer(): string {
    return `<div class="radio-buttons">${allMixes().map((m) => button('mix:' + m.name, m.name)).join('')}</div>
      <form id="radio-new-mix" class="radio-fields"><input name="name" required maxlength="40" list="radio-mix-names" placeholder="ชื่อชุดเสียง" aria-label="ชื่อชุดเสียง"><datalist id="radio-mix-names">${allMixes().map((m) => option(m.name, m.name)).join('')}</datalist><button type="submit">บันทึกชุดที่กำลังฟัง</button></form>
      <p class="radio-note">เลือกชื่อชุดเดิมเพื่อเก็บระดับเสียงที่ปรับใหม่</p><button type="button" class="radio-pill" popovertarget="sounds">เปิดมิกเซอร์เสียงบรรยากาศ</button>`;
  }

  function content(): string {
    if (tab === 'My Music') return library();
    if (tab === 'My Playlists') return lists();
    if (tab === 'Favorites') return `<ul class="radio-list">${[...playlists.values()].filter((p) => p.favorite).map(playlistCard).join('')}</ul>${trackList([...tracks.values()].filter((t) => t.favorite).map((t) => t.id))}`;
    if (tab === 'Recently Played') return trackList(player.settings.recent);
    if (tab === 'Ambient Sounds') return mixer();
    return `<div class="radio-buttons">${button('built:song', 'เพลงประจำเกาะ', '', builtin === 'song' && builtinOn() && !player.active)}${button('built:music', 'ดนตรีเบาๆ', '', builtin === 'music' && builtinOn() && !player.active)}${button('expandmini', 'แสดง Mini Player')}</div>
      ${settings()}`;
  }
  const youtube = (): string => `<section class="radio-tube" aria-label="YouTube"><h3>ฟังจาก YouTube</h3><button type="button" class="radio-pill" data-action="tubeoff" data-k="tubeoff">ปิด YouTube</button><button type="button" class="radio-pill" data-action="tubeloop" data-k="tubeloop" aria-pressed="${player.settings.repeat !== 'off'}">เล่นวนซ้ำ</button>
      <form id="radio-tube" class="radio-fields"><input name="link" data-k="tube-link" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" placeholder="วางลิงก์วิดีโอ ไลฟ์ หรือเพลย์ลิสต์" aria-label="ลิงก์ YouTube"><button class="radio-go">เล่น</button></form>
      ${tube.saved.length ? `<ul class="radio-tubes">${tube.saved.map((s) => { const title = s.title || 'วิดีโอจาก YouTube'; return `<li><button type="button" data-action="tube:${esc(s.key)}" data-k="tube:${esc(s.key)}">${icon('music')}<span>${esc(title)}</span></button><button type="button" data-action="untube:${esc(s.key)}" aria-label="เอาออกจากรายการ ${esc(title)}">${icon('close')}</button></li>`; }).join('')}</ul>` : ''}
      ${!googleExtras ? '' : mine?.length ? `<h3>เพลย์ลิสต์ของฉัน</h3><ul class="radio-tubes radio-mine">${mine.map((m) => `<li><button type="button" data-action="ytlist:${esc(m.id)}" data-k="ytlist:${esc(m.id)}">${icon('music')}<span>${esc(m.title || 'เพลย์ลิสต์')}</span><small>${m.count} วิดีโอ</small></button></li>`).join('')}</ul><button type="button" class="radio-pill" data-action="ytleave">เลิกเชื่อม YouTube</button>`
      : `<button type="button" class="radio-pill" data-action="ytmine" data-k="ytmine">${icon('people')}<span>เลือกจากเพลย์ลิสต์ของฉัน</span></button>`}
      <p class="radio-mine-note" role="status">${esc(mineNote)}</p>
      <p class="radio-note">เปิด YouTube หาเพลง กดแชร์ แล้วคัดลอกลิงก์มาวางที่นี่ <a href="https://www.youtube.com/results?search_query=lofi+study" target="_blank" rel="noopener noreferrer">เปิด YouTube</a></p></section>`;
  const miniMarkup = (): string => `<span class="radio-eq" aria-hidden="true"><b></b><b></b><b></b><b></b></span><div class="radio-thumb" data-mini-cover></div><div class="radio-mini-info"><strong data-radio-title></strong><small data-radio-artist></small></div>
    ${button('toggle', 'เล่นหรือพัก', 'music')}
    <div class="radio-mini-expanded">${button('mute', 'ปิดหรือเปิดเสียงเพลง', 'mute')}<input data-volume type="range" min="0" max="100" aria-label="ความดังเพลง">${button('open', 'เปิดเครื่องเล่น', 'dots')}</div>
    ${button('miniexpand', 'ย่อหรือขยาย', 'music')}`;
  mini.innerHTML = miniMarkup();
  /** It floats just above whatever stands at the foot of its own column, so that it covers no button. */
  const place = (): void => {
    if (mini.hidden || mini.classList.contains('dragged')) return;
    const me = mini.getBoundingClientRect();
    const under = ['dock', 'friend'].map((id) => $(id).getBoundingClientRect()).filter((r) => r.height && r.left < me.right && r.right > me.left && r.bottom > innerHeight / 2);
    mini.style.setProperty('--mini-bottom', `${under.length ? Math.round(innerHeight - Math.min(...under.map((r) => r.top)) + 8) : 16}px`);
  };
  const beside = new ResizeObserver(() => requestAnimationFrame(place));
  for (const id of ['dock', 'friend']) beside.observe($(id));
  beside.observe(mini);
  addEventListener('resize', () => requestAnimationFrame(place));
  // A tap anywhere else folds it again, so the panel never stays in the way.
  addEventListener('pointerdown', (e) => { if (expanded && !mini.contains(e.target as Node)) { expanded = false; paint(); } }, true);
  function render(): void {
    if (!box.matches(':popover-open')) { if (body.children.length) body.replaceChildren(); paint(); dropCovers(); return; }
    const details = [...body.querySelectorAll<HTMLDetailsElement>('details[data-details][open]')].map((e) => e.dataset.details);
    const home = tab === tabs[0], recentImport = home ? tracks.get(trackIds()[0] ?? '') : undefined;
    swap(body, `<div class="radio-deck"><div class="radio-art" data-cover-main></div>
      <div class="radio-face"><div class="radio-display"><strong data-radio-title></strong><small data-radio-artist></small><span class="radio-eq" aria-hidden="true"><b></b><b></b><b></b><b></b></span></div>
      <div class="radio-buttons radio-transport">${button('prev', 'ก่อนหน้า')}${button('toggle', 'เล่นหรือพัก')}${button('next', 'ถัดไป')}</div>
      <div class="radio-seek"><span data-position>0:00</span><input id="radio-seek" type="range" min="0" max="1" step="0.1" aria-label="ตำแหน่งเพลง"><span data-duration>0:00</span></div>
      <label class="radio-volume">ความดังเพลง <input data-volume type="range" min="0" max="100" aria-label="ความดังเพลง"></label>
      </div></div>
      <nav class="radio-shortcuts" aria-label="ทางลัดวิทยุ">${([['library', 'music', 'คลังเพลง'], ['setup', 'clock', 'ตั้งค่าเพลง'], ['tab:Ambient Sounds', 'waves', 'เสียงธรรมชาติ']] as const).map(([act, pic, name]) => `<button type="button" data-action="${act === 'tab:Ambient Sounds' ? 'ambient' : act}" data-k="go-${pic}">${icon(pic)}<span>${name}</span></button>`).join('')}</nav>
      ${home ? `${youtube()}<section class="radio-quick" aria-label="เริ่มฟัง">${importControl()}
      ${recentImport ? `<button type="button" class="radio-recent-import" data-action="track:${esc(recentImport.id)}">${icon('music')} <span>${esc(recentImport.title)}</span></button>` : ''}
      <button type="button" class="radio-pill" data-action="original">${icon('music')} Quiet Harbor · Palisle</button>
      <h3>ชุดเสียงแนะนำ</h3><div class="radio-buttons">${mixes.map((m) => button('mix:' + m.name, m.name, '', ambient() && playingMix?.name === m.name)).join('')}${ambient() ? button('stopmix', 'หยุดเสียงแนะนำ') : ''}<button type="button" class="radio-own" data-k="own" popovertarget="sounds">${icon('plus')}<span>ผสมเสียงเอง</span></button></div></section>` : ''}
      <p class="radio-status" role="status" data-status></p>
      <details class="radio-details radio-more" data-details="more"><summary>คลังเพลงและการตั้งค่า</summary>
      <nav class="radio-tabs" aria-label="คลังเพลง">${sections.map((name) => button('tab:' + name, name === 'My Music' ? 'คลังของฉัน' : name, '', tab === name || name === 'My Music' && libraryTab(tab))).join('')}</nav>
      <div class="radio-buttons radio-utilities">${button('mute', 'ปิดเสียงเพลง', '', player.settings.muted)}${button('shuffle', 'สุ่มเพลง', '', player.settings.shuffle)}${button('repeat', ({ off: 'ไม่เล่นซ้ำ', one: 'ซ้ำเพลงเดียว', all: 'ซ้ำทั้งคิว' })[player.settings.repeat])}
      ${personalView && player.track && tracks.has(player.track.id) ? button('fav:' + player.track.id, 'เพลงโปรด', 'star', player.track.favorite) : ''}
      <select id="radio-sleep" aria-label="ตั้งเวลาปิดเพลง">${option('', 'ตั้งเวลาปิดเพลง')}${option('0', 'ยกเลิกเวลาปิด')}${[15, 30, 60, 90].map((n) => option(String(n), n + ' min')).join('')}</select><span data-sleep></span></div>
      <details class="radio-details" data-details="queue"><summary>คิวเพลง · ${player.queue.filter((id) => tracks.has(id)).length}</summary><ol class="radio-list">${player.queue.flatMap((id) => { const t = tracks.get(id); return t ? [`<li class="radio-buttons">${button('queued:' + id, t.title)}${button('unqueue:' + id, 'เอาออกจากคิว', 'close')}</li>`] : []; }).join('')}</ol>
      ${personalView && player.track && tracks.has(player.track.id) && playlists.size ? `<select data-add="${player.track.id}" aria-label="เพิ่มในเพลย์ลิสต์">${option('', 'เพิ่มในเพลย์ลิสต์')}${playlistOptions()}</select>` : ''}</details>
      ${libraryTab(tab) ? `<div class="radio-buttons" role="group" aria-label="ตัวกรองคลังเพลง">${libraryTabs.map(name => button('tab:' + name, name, '', tab === name)).join('')}</div>` : ''}
      <div class="radio-library">${content()}</div></details>`);
    for (const el of body.querySelectorAll<HTMLDetailsElement>('details[data-details]')) el.open = details.includes(el.dataset.details) || (el.dataset.details === 'more' && !home);
    paint(); dropCovers();
    const quota = document.getElementById('radio-quota');
    if (quota && navigator.storage?.estimate) void navigator.storage.estimate().then(({ usage, quota: limit }) => {
      if (usage !== undefined && limit !== undefined) say(quota, `${Math.round(usage / 1e6)} MB / ${Math.round(limit / 1e6)} MB`);
    }).catch(() => {});
  }

  function paint(): void {
    const t = personalView && !tube.up ? player.track : undefined, song = builtin === 'music' ? 'ดนตรีเบาๆ' : 'เพลงประจำเกาะ', playing = tube.up ? tube.playing : player.active || (!t && builtinOn());
    const title = tube.up ? tube.title || 'YouTube' : t?.title ?? song, artist = tube.up ? 'YouTube' : t ? t.artist || 'ไม่ระบุศิลปิน' : 'Palisle';
    box.classList.toggle('radio-tubed', tube.up); box.classList.toggle('radio-playing', playing); mini.classList.toggle('radio-playing', playing);
    mini.hidden = hidden;
    mini.classList.toggle('expanded', expanded);
    const fold = mini.querySelector<HTMLButtonElement>('[data-action=miniexpand]')!;
    fold.ariaExpanded = String(expanded); fold.querySelector('use')?.setAttribute('href', expanded ? '#i-close' : '#i-music');
    const image = t ? picture(t.cover) : `<img class="radio-pal" src="${portrait(access.companion())}" alt="">`;
    for (const el of [body, mini]) {
      for (const n of el.querySelectorAll('[data-radio-title]')) say(n, title);
      for (const n of el.querySelectorAll('[data-radio-artist]')) say(n, artist);
      const node = el.querySelector<HTMLElement>('[data-cover-main], [data-mini-cover]');
      const artwork = image;
      if (node && node.dataset.artwork !== artwork) { node.innerHTML = artwork; node.dataset.artwork = artwork; }
      for (const control of el.querySelectorAll<HTMLButtonElement>('[data-action="toggle"]')) {
        const label = playing ? 'พัก' : 'เล่น';
        // The word is drawn from the title: with a new text it would pass for another button, and a quick second tap be dropped (twice.ts).
        control.ariaLabel = label; control.title = label;
        if (el === mini) control.querySelector('use')?.setAttribute('href', playing ? '#i-pause' : '#i-music'); else say(control, '');
      }
      for (const slider of el.querySelectorAll<HTMLInputElement>('[data-volume]')) {
        const value = String(Math.round((t || tube.up ? player.settings.volume : builtin === 'music' ? access.sound().loud.music : access.sound().song.loud) * 100));
        if (slider.value !== value) slider.value = value;
      }
    }
    const seeker = body.querySelector<HTMLInputElement>('#radio-seek');
    if (seeker) {
      const position = t ? player.position : islandPosition(builtin);
      const duration = t ? player.duration : islandDuration[builtin];
      seeker.max = String(duration || 1);
      if (document.activeElement !== seeker || !seeker.matches(':active')) seeker.value = String(position);
      say(body.querySelector('[data-position]')!, clock(position));
      say(body.querySelector('[data-duration]')!, clock(duration));
      for (const action of ['shuffle', 'repeat']) {
        const control = body.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
        if (control) control.disabled = !t;
      }
      const deadline = t ? player.sleepAt : sleepIsland;
      say(body.querySelector('[data-sleep]')!, deadline ? clock(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))) : '');
      const layers = ambient() ? playingMix!.on.filter(layer => access.sound().on.includes(layer)) : [];
      const audioStatus = layers.some(layer => stateOf(layer) === 'failed') ? 'โหลดเสียงไม่ได้ แตะชุดเสียงเพื่อลองอีกครั้ง' :
        layers.some(layer => stateOf(layer) === 'loading') ? 'กำลังโหลดเสียง' : '';
      const status = message || audioStatus || (player.error === 'play' ? 'เล่นไม่ได้ แตะเล่นอีกครั้งหรือเลือกไฟล์อื่น' : player.error === 'missing' ? 'ไม่พบไฟล์เพลงบนอุปกรณ์นี้' : !ready ? 'กำลังเปิดคลังเพลง' : '');
      say(body.querySelector('[data-status]')!, status);
    }
  }
  const storeTrack = async (t: Track): Promise<void> => { await keep('tracks', t); tracks.set(t.id, t); player.updateTrack(t); };
  const storeList = async (p: Playlist): Promise<void> => { await keep('playlists', p); playlists.set(p.id, p); };
  const addToList = async (p: Playlist | undefined, id: string): Promise<void> => {
    if (p && tracks.has(id) && !p.tracks.includes(id)) await storeList({ ...p, tracks: [...p.tracks, id] });
  };
  async function files(input: FileList | File[]): Promise<void> {
    if (!input.length || busy) return;
    busy = true; holdOn(); message = 'กำลังนำเข้าเพลง'; render();
    let count = 0, failed = 0, quota = false;
    for (const file of Array.from(input)) {
      try { const t = await importTrack(file); tracks.set(t.id, t); count++; }
      catch (e) { failed++; quota ||= e instanceof DOMException && e.name === 'QuotaExceededError'; }
    }
    busy = false;
    message = quota ? 'พื้นที่จัดเก็บไม่พอ เพลงที่นำเข้าสำเร็จยังอยู่' : `นำเข้าสำเร็จ ${count} · เปิดไม่ได้ ${failed}`;
    render();
  }

  const show = (): void => {
    configurationSubject = previous?.subject ?? configurationSubject;
    if (!box.matches(':popover-open')) box.showPopover();
  };
  const play = (id?: string, order?: string[]): void => {
    hidden = false; personalView = true;
    void player.play(id, order);
  };
  async function action(value: string): Promise<void> {
    const [kind, id = '', item = ''] = value.split(':');
    const t = tracks.get(id), p = playlists.get(id);
    message = '';
    switch (kind) {
      case 'tab': tab = tabs.find((x) => x === id) ?? tabs[0]; break;
      case 'built': hidden = false; playIsland(id === 'music' ? 'music' : 'song'); return;
      case 'original': play(harbor.id, [harbor.id]); break;
      case 'toggle':
        if (tube.up) tube.toggle();
        else if (personalView && player.track) { hidden = false; player.toggle(); }
        else if (builtinOn()) pauseIsland();
        else playIsland(builtin);
        break;
      case 'prev': if (tube.up) tube.step(-1); else if (personalView && player.track) void player.step(-1); else playIsland(builtin === 'song' ? 'music' : 'song'); break;
      case 'next': if (tube.up) tube.step(1); else if (personalView && player.track) void player.step(1); else playIsland(builtin === 'song' ? 'music' : 'song'); break;
      case 'mute':
        if (tube.up || (personalView && player.track)) player.configure({ muted: !player.settings.muted });
        else {
          const sound = access.sound(), loud = sound.loud.music;
          if (builtin === 'music') access.set({ ...sound, loud: { ...sound.loud, music: loud ? 0 : 0.4 } });
          else access.set({ ...sound, song: { ...sound.song, loud: sound.song.loud ? 0 : 0.4 } });
        }
        break;
      case 'shuffle': player.shuffle(); break;
      case 'repeat': player.configure({ repeat: repeats[(repeats.indexOf(player.settings.repeat) + 1) % repeats.length]! }); break;
      case 'tubeloop': player.configure({ repeat: player.settings.repeat === 'off' ? 'one' : 'off' }); tube.looping(); render(); break;
      case 'track': play(id, (tab === 'My Music' || tab === tabs[0]) ? trackIds() : tab === 'Recently Played' ? player.settings.recent : [...tracks.values()].filter((r) => r.favorite).map((r) => r.id)); break;
      case 'queued': play(id); break;
      case 'listtrack': if (p) play(item, p.tracks); break;
      case 'queue': player.enqueue(id); break;
      case 'unqueue': player.dequeue(id); break;
      case 'fav': if (t) await storeTrack({ ...t, favorite: !t.favorite }); break;
      case 'rename': if (t) {
        const title = prompt('ชื่อเพลง', t.title)?.trim().slice(0, 180);
        if (title) await storeTrack({ ...t, title, artist: prompt('ศิลปิน', t.artist)?.trim().slice(0, 180) ?? t.artist });
      } break;
      case 'delete': if (t && confirm('ลบไฟล์นี้จากคลังเพลงบนอุปกรณ์นี้?')) {
        await remove('tracks', id); tracks.delete(id); player.remove(id);
        for (const l of playlists.values()) l.tracks = l.tracks.filter((x) => x !== id);
      } break;
      case 'openlist': tab = 'My Playlists'; openedList = id; break;
      case 'backlists': openedList = ''; break;
      case 'playlist':
      case 'mixlist': if (p?.tracks.length) {
        const order = kind === 'mixlist' ? shuffled(p.tracks) : p.tracks; play(order[0], order);
      } break;
      case 'listfav': if (p) await storeList({ ...p, favorite: !p.favorite }); break;
      case 'listrename': if (p) {
        const name = prompt('ชื่อเพลย์ลิสต์', p.name)?.trim().slice(0, 60);
        if (name) await storeList({ ...p, name });
      } break;
      case 'listdelete': if (p && confirm('ลบเพลย์ลิสต์นี้?')) { await remove('playlists', id); playlists.delete(id); openedList = ''; } break;
      case 'up':
      case 'down':
      case 'detach': if (p) {
        const ids = [...p.tracks], i = ids.indexOf(item), to = i + (kind === 'up' ? -1 : 1);
        if (i < 0) break;
        if (kind === 'detach') ids.splice(i, 1);
        else if (to >= 0 && to < ids.length) [ids[i], ids[to]] = [ids[to]!, ids[i]!];
        await storeList({ ...p, tracks: ids });
      } break;
      case 'ambient': tab = 'Ambient Sounds'; unfold('.radio-library'); return;
      case 'library': tab = 'My Music'; unfold('.radio-library'); return;
      case 'setup': tab = tabs[0]; unfold('[data-details="focus"]'); return;
      case 'tube': { const found = fromKey(value.slice(5)); if (found) { watch(found); return; } } break;
      case 'ytmine': await connect(); return;
      case 'ytlist': { const list = mine?.find((m) => m.id === id); if (list) { await pick(list); return; } } break;
      case 'ytleave': giveBack(token); token = ''; mine = undefined; mineNote = ''; break;
      case 'tubeoff': tube.close(); break;
      case 'untube': tube.forget(value.slice(7)); break;
      case 'mix': chooseMix(value.slice(4), true); break;
      case 'stopmix': stopMix(); break;
      case 'open': show(); break;
      case 'expandmini': hidden = false; expanded = true; box.hidePopover(); break;
      case 'miniexpand': expanded = !expanded; break;
      case 'miniclose': hidden = true; break;
    }
    render();
  }

  /** Open the part below and bring what was asked for into view. */
  function unfold(what: string): void {
    render();
    const more = body.querySelector<HTMLDetailsElement>('[data-details="more"]'), to = body.querySelector<HTMLElement>(what);
    if (more) more.open = true;
    if (to instanceof HTMLDetailsElement) to.open = true;
    to?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    to?.querySelector<HTMLElement>('summary, input, button, select')?.focus({ preventScroll: true });
  }
  const fail = (): void => { message = 'บันทึกหรือเปิดรายการนี้ไม่ได้'; render(); };
  const click = (e: MouseEvent): void => {
    const value = (e.target as Element).closest<HTMLButtonElement>('[data-action]')?.dataset.action;
    if (value) void action(value).catch(fail);
  };
  body.onclick = mini.onclick = click;
  body.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target as HTMLFormElement, data = new FormData(form);
    if (form.id === 'radio-tube') {
      const found = tubeOf(String(data.get('link') ?? ''));
      message = found ? '' : 'ลิงก์นี้เล่นไม่ได้ ใช้ลิงก์วิดีโอ ไลฟ์ หรือเพลย์ลิสต์ของ YouTube ไม่ใช่ลิงก์ช่อง';
      if (found && navigator.onLine) watch(found); else { if (found) message = 'ต้องต่ออินเทอร์เน็ตก่อนถึงจะฟัง YouTube ได้'; paint(); }
      return;
    }
    const name = String(data.get('name') ?? '').trim();
    if (!name) return;
    if (form.id === 'radio-new-list') {
      const id = crypto.randomUUID(); void storeList({ id, name, favorite: false, tracks: [] }).then(() => { openedList = id; render(); }, fail);
    }
    if (form.id === 'radio-new-mix') {
      const sound = access.sound();
      prefs.mixes = [...prefs.mixes.filter((m) => m.name !== name), { name, on: sound.on, loud: sound.loud, volume: player.settings.volume }];
      savePrefs(); render();
    }
  };
  const input = (e: Event): void => {
    const el = e.target as HTMLInputElement;
    if (el.hasAttribute('data-volume')) {
      const loud = Number(el.value) / 100;
      if (tube.up || (personalView && player.track)) { player.configure({ volume: loud }); access.changed(); }
      else {
        const s = access.sound();
        access.set(builtin === 'music' ? { ...s, loud: { ...s.loud, music: loud } } : { ...s, song: { ...s.song, loud } });
      }
    }
    if (el.id === 'radio-seek' && personalView && player.track) player.seek(Number(el.value));
    if (el.id === 'radio-search') { query = el.value; swap($('radio-tracks'), trackList(trackIds())); dropCovers(); }
  };
  body.oninput = mini.oninput = input;
  body.onchange = (e) => {
    const el = e.target as HTMLInputElement, value = el.value;
    if (el.id === 'radio-files' && el.files) void files([...el.files]);
    if (el.id === 'radio-sort') { sort = value; render(); }
    if (el.id === 'radio-seek' && (!personalView || !player.track)) seekIsland(builtin, Number(value));
    if (el.id === 'radio-sleep' && value) {
      if (personalView && player.track) player.sleep(Number(value));
      sleepIsland = Number(value) ? Date.now() + Number(value) * 60_000 : 0;
      el.value = ''; paint();
    }
    if (el.id === 'radio-remember') player.configure({ remember: el.checked });
    if (el.id === 'radio-subject') { configurationSubject = value; render(); }
    if (el.id === 'radio-profile-list' || el.id === 'radio-profile-mix') {
      const p = prefs.subjects[configurationSubject] ??= { playlist: '', mix: '' };
      if (el.id === 'radio-profile-list') p.playlist = value; else p.mix = value;
      savePrefs();
    }
    if (el.dataset.focus) { prefs.focus[el.dataset.focus as keyof FocusMusic] = el.checked; savePrefs(); }
    if (el.dataset.add && value) void addToList(playlists.get(value), el.dataset.add).then(render, fail);
    if (el.dataset.into && value) void addToList(playlists.get(el.dataset.into), value).then(render, fail);
    if (el.dataset.cover && el.files?.[0]) {
      const p = playlists.get(el.dataset.cover), image = el.files[0];
      if (p && safeCover(image)) void storeList({ ...p, cover: image }).then(render, fail);
      else { message = 'เลือกไฟล์ภาพขนาดไม่เกิน 5 MB'; paint(); }
    }
  };
  body.addEventListener('dragover', (e) => { if ((e.target as Element).closest('.radio-drop')) e.preventDefault(); });
  body.addEventListener('drop', (e) => {
    if (!(e.target as Element).closest('.radio-drop') || !e.dataTransfer) return;
    e.preventDefault(); void files([...e.dataTransfer.files]);
  });

  let drag: { x: number; y: number; left: number; top: number } | undefined;
  mini.addEventListener('pointerdown', (e) => {
    if (!matchMedia('(pointer: fine) and (min-width: 761px)').matches || (e.target as Element).closest('button, input')) return;
    const rect = mini.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top }; mini.setPointerCapture(e.pointerId);
  });
  mini.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const top = Math.max(100, Math.min(innerHeight - mini.offsetHeight - 80, drag.top + e.clientY - drag.y));
    const left = Math.max(12, Math.min(innerWidth - mini.offsetWidth - 12, drag.left + e.clientX - drag.x));
    const reserved = ['hud', 'friend', 'dock'].map((id) => $(id).getBoundingClientRect());
    if (reserved.some((r) => left < r.right && left + mini.offsetWidth > r.left && top < r.bottom && top + mini.offsetHeight > r.top)) return;
    mini.classList.add('dragged');
    mini.style.setProperty('--mini-left', left + 'px'); mini.style.setProperty('--mini-top', top + 'px');
  });
  mini.addEventListener('lostpointercapture', () => { drag = undefined; });
  addEventListener('resize', () => { mini.classList.remove('dragged'); mini.style.removeProperty('--mini-left'); mini.style.removeProperty('--mini-top'); });
  const openLibrary = (): void => { tab = 'My Music'; show(); render(); };
  $('radio-import-from-mixer').addEventListener('click', (e) => {
    // The mixer can be a child popover of the radio; toggling would close both.
    e.preventDefault();
    $('sounds').hidePopover();
    openLibrary();
    body.querySelector<HTMLInputElement>('#radio-files')?.focus();
  });
  box.addEventListener('toggle', () => { if (box.matches(':popover-open')) { configurationSubject ||= previous?.subject ?? ''; } else tab = tabs[0]; render(); });
  player.events.addEventListener('change', () => {
    if (activation !== player.active) { activation = player.active; if (activation) { personalView = true; tube.close(); } access.changed(); }
    if (lastTrack !== player.track) { lastTrack = player.track; render(); }
    else paint();
  });
  setInterval(() => {
    if (sleepIsland && sleepIsland <= Date.now()) {
      sleepIsland = 0;
      stopMix(); tube.pause();
      if (!player.active) pauseIsland();
    }
    if (box.matches(':popover-open') && (!personalView || !player.track || !!player.sleepAt || ambient())) paint();
  }, 500);
  void load();

  return {
    templateMusic: () => tube.up ? '' : personalView && player.track ? 'file:'+player.track.id : manualIsland ? builtin : '',
    useTemplateMusic(id:unknown) {
      playingMix=undefined;
      if(id==='song'||id==='music')playIsland(id);
      else if(typeof id==='string'&&id.startsWith('file:')&&trackOf(id.slice(5)))play(id.slice(5));
      else { player.pause(); access.changed(); }
    },
    open: show, openLibrary, player, tube, listening, ambient, islandLevel: () => islandLevel, islandTrack: () => manualIsland ? builtin : undefined,
    mix: (sound: Sound, solo: boolean) => {
      player.mix(sound, solo);
      tube.loud(solo || player.settings.muted ? 0 : player.settings.volume * slide(sound, 'music'));
      if (box.matches(':popover-open') || !mini.hidden) paint();
    },
    timer(timer: Timer, subject: string): void {
      const was = previous?.timer;
      previous = { timer, subject };
      if (!was || !ready || (was.status === timer.status && was.phase === timer.phase)) return;
      const focus = timer.phase === 'focus' && timer.status === 'running';
      const wasFocus = was.phase === 'focus' && was.status === 'running';
      if (focus && !wasFocus) {
        if (!islandPausedByFocus || prefs.focus.resume || prefs.focus.start) { islandLevel = 1; islandPausedByFocus = false; }
        const returning = was.status === 'paused' || was.phase !== 'focus';
        const profile = prefs.subjects[subject];
        if (profile?.mix && (prefs.focus.start || (returning && prefs.focus.resume))) chooseMix(profile.mix);
        if (tube.up) {
          tube.duck(false);
          if (returning && prefs.focus.resume ? tube.held : prefs.focus.start) tube.play();
          return;
        }
        const playlist = profile && playlists.get(profile.playlist)?.tracks;
        if (prefs.focus.start && !returning && !playlist?.length && !player.track && !player.queue.length) {
          const first = trackIds()[0];
          if (first) play(first, trackIds());
          else playIsland(builtin);
        } else player.focus(prefs.focus, playlist, returning);
      } else if (wasFocus && !focus) {
        const ended = was.phase !== timer.phase || Date.now() >= was.endsAt;
        if (prefs.focus.break || (ended && prefs.focus.end)) {
          islandLevel = 0; islandPausedByFocus = !(ended && prefs.focus.end);
        } else if (ended && prefs.focus.duck) islandLevel = 0.38;
        if (tube.up) {
          if (ended && prefs.focus.end) tube.pause(); else if (prefs.focus.break) tube.pause(true); else if (ended && prefs.focus.duck) tube.duck(true);
          return;
        }
        player.boundary(prefs.focus, ended);
      }
    },
  };
}
