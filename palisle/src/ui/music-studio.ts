import { good$ } from '../goods';
import { priceOf } from '../economy';
import { owned, uid } from '../purse';
import type { Save } from '../save';
import { INSTRUMENTS, STUDIO_LIMIT, packTake, unpackTake, type Instrument, type RoomNote, type Strike, type Take } from '../studio';
import { studioRoom } from '../studio-room';
import { studioVoice } from '../studio-voice';
import { PADS, padOf, type Pad } from '../studio-sound';
import { get, put, under, type Things } from '../things';
import { $, say } from './dom';
import { shot } from './shots';

const KEYS = ['KeyA','KeyW','KeyS','KeyE','KeyD','KeyF','KeyT','KeyG','KeyY','KeyH','KeyU','KeyJ','KeyK'] as const;
const LABELS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'] as const;
const BLACK = new Set([1, 3, 6, 8, 10]);
const PRACTICE = [0, 2, 4, 5, 7, 9, 11, 12];
/** Little tunes the companion knows: how long a beat is, and each note with its beats. Made up for this island. */
type Tune = readonly [pace: number, notes: readonly (readonly [note: number, beats: number])[]];
const TUNES: readonly Tune[] = [
  [330, [[0, 1], [4, 1], [7, 1], [12, 2], [7, 1], [4, 1], [2, 1], [0, 2]]],
  [300, [[7, 1], [9, 1], [7, 1], [4, 2], [5, 1], [7, 1], [5, 1], [2, 2], [0, 2]]],
  [360, [[4, 1], [4, .5], [5, .5], [7, 1], [4, 1], [9, 1.5], [7, .5], [4, 2]]],
  [280, [[12, 1], [11, 1], [9, 1], [7, 1], [9, .5], [7, .5], [5, 1], [4, 2]]],
  [340, [[0, 1], [2, .5], [4, .5], [0, 1], [7, 1], [5, 1], [4, .5], [2, .5], [0, 2]]],
];
/* Pads: 0 kick, 1 snare, 2 hi-hat, 3 tom, 4 clap, 5 cymbal. */
const BEATS: readonly Tune[] = [
  [260, [[0, 1], [2, 1], [1, 1], [2, 1], [0, .5], [0, .5], [2, 1], [1, 1], [5, 2]]],
  [240, [[0, 1], [0, 1], [1, 1], [2, .5], [2, .5], [0, 1], [3, .5], [3, .5], [1, 1], [5, 2]]],
  [300, [[0, 1], [4, 1], [0, .5], [0, .5], [4, 1], [3, .5], [3, .5], [1, 1], [5, 2]]],
];
/** What each instrument is played on. */
const KIND: Record<Instrument, 'piano' | 'strings' | 'bars' | 'tines' | 'pads'> = { piano: 'piano', guitar: 'strings', ukulele: 'strings', drums: 'pads', kalimba: 'tines', xylophone: 'bars' };
const PAD_NAMES: Record<Pad, string> = { kick: 'กลองใหญ่', snare: 'สแนร์', hat: 'ไฮแฮต', tom: 'ทอม', clap: 'ตบมือ', cymbal: 'ฉาบ' };
const PAD_KEYS = ['KeyA','KeyS','KeyD','KeyF','KeyG','KeyH'] as const;

interface Hooks {
  save(): Save;
  commit(things: Things): void;
  allowed(): boolean;
  mixer(): number;
  hasWorld(): boolean;
  shop(instrument: Instrument): void;
  place(instrument: Instrument): void;
  radio(): void;
  groups(): readonly { id: string; name: string }[];
  refreshGroups(): void;
  group(): void;
  /** What the companion holds, and each note as it sounds, with the key that was touched when there was one. */
  hold(instrument: Instrument | undefined): void;
  note(instrument: Instrument, note: number, key?: number): void;
  stage(active: boolean): void;
  /** The part of the screen left for the island while the studio is open. Without one, the studio is shut. */
  room(box?: { x: number; y: number; width: number; height: number }): void;
}

export function setupMusicStudio(h: Hooks) {
  const box = $('music-studio'), picker = $('studio-picks'), pads = $('studio-pads'), octave = $<HTMLSelectElement>('studio-octave'), chord = $<HTMLSelectElement>('studio-chord');
  const volume = $<HTMLInputElement>('studio-volume'), bpm = $<HTMLInputElement>('studio-tempo'), form = $<HTMLFormElement>('studio-save'), picks = $<HTMLSelectElement>('studio-takes'), rooms = $<HTMLSelectElement>('studio-rooms');
  const keybed = $('studio-keys'), status = $('studio-status'), voice = studioVoice();
  let instrument: Instrument = 'ukulele', selected: string | undefined, roomState = '', roomChoices = '';
  let recorded: Strike[] = [], recordingAt: number | undefined, recordTimeout = 0, playing = 0, metronome = 0, flashes: number[] = [], practice = -1, lastPhrase = -1;
  const shown = () => box.matches(':popover-open');
  const permissions = () => {
    say(status, h.allowed() ? '' : 'สตูดิโอจะเงียบระหว่างโฟกัสหรือเมื่อปิดเสียงทั้งหมด');
    voice.level(h.allowed() && shown() ? Number(volume.value) / 100 * h.mixer() : 0);
  };
  /** A finger on a key or pad sounds it, and sliding on to the next one sounds that too, as a strum does. */
  function playable(surface: HTMLElement, hit: (i: number) => void): void {
    const under = new Map<number, string>();
    const at = (e: PointerEvent): string | undefined => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-note], [data-pad]'); return b && surface.contains(b) ? b.dataset.note ?? b.dataset.pad : undefined; };
    surface.addEventListener('pointerdown', (e) => { const i = e.button === 0 ? at(e) : undefined; if (i === undefined) return; e.preventDefault(); under.set(e.pointerId, i); hit(Number(i)); });
    surface.addEventListener('pointermove', (e) => { if (!under.has(e.pointerId) || surface.dataset.kind === 'pads') return; const i = at(e); if (i !== undefined && i !== under.get(e.pointerId)) { under.set(e.pointerId, i); hit(Number(i)); } });
    for (const k of ['pointerup', 'pointercancel'] as const) addEventListener(k, (e) => under.delete(e.pointerId));
    // Enter and Space on a focused key.
    surface.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-note], [data-pad]'); if (e.detail === 0 && b) hit(Number(b.dataset.note ?? b.dataset.pad)); });
  }
  const drumKeys: HTMLButtonElement[] = PADS.map(([pad], i) => {
    const b = document.createElement('button'), name = document.createElement('b'), key = document.createElement('small');
    b.type = 'button'; b.className = 'studio-pad'; b.dataset.pad = String(i); b.dataset.drum = pad;
    name.textContent = PAD_NAMES[pad]; key.textContent = PAD_KEYS[i]!.slice(3); b.append(name, key); pads.append(b);
    return b;
  });
  const keys: HTMLButtonElement[] = KEYS.map((code, i) => {
    const b = document.createElement('button'), note = document.createElement('b'), key = document.createElement('small');
    b.type = 'button'; b.className = BLACK.has(i) ? 'studio-key sharp' : 'studio-key'; b.dataset.note = String(i);
    note.textContent = LABELS[i]!; key.textContent = code.slice(3); b.append(note, key); keybed.append(b);
    return b;
  });
  playable(keybed, (i) => strike(i)); playable(pads, (i) => tap(i));
  pads.dataset.kind = 'pads';
  function light(note: number, from = 0): void {
    const i = (note - ((Number(octave.value) + 1) * 12) + 120) % 12, key = instrument === 'drums' ? drumKeys[PADS.findIndex(([p]) => p === padOf(note))] : keys[note - ((Number(octave.value) + 1) * 12)] ?? keys[i];
    if (!key) return;
    key.classList.add('hit');
    clearTimeout(flashes[from]); flashes[from] = window.setTimeout(() => key.classList.remove('hit'), 190);
  }
  function own(): boolean { return !!owned(h.save().things).get(instrument); }
  function play(note: RoomNote, relay = false, key?: number): void {
    if (!shown() || !h.allowed()) return;
    voice.play(note.instrument, note.notes);
    note.notes.forEach(n => light(n, n));
    if (relay) jam.send(note);
    // Every note, so that the companion strikes what was struck. A chord on strings is one strum.
    const each = KIND[note.instrument] === 'strings' ? note.notes.slice(0, 1) : note.notes;
    for (const n of each) h.note(note.instrument, n, key);
  }
  const jam = studioRoom((state) => {
    roomState = state;
    const joined = state === 'joining' || state === 'live' || state === 'offline';
    rooms.disabled = joined;
    $('studio-jam').ariaPressed = String(joined);
    say($('studio-jam'), state === 'closed' || state === 'denied' ? 'เข้าวงดนตรี' : 'ออกจากวงดนตรี');
    say($('studio-connection'), state === 'live' ? 'อยู่ในวงดนตรีแล้ว' : state === 'joining' ? 'กำลังเชื่อมต่อวงดนตรี' : state === 'offline' ? 'การเชื่อมต่อขาด กำลังรอเชื่อมใหม่' : state === 'denied' ? 'เข้าวงไม่ได้ ตรวจสมาชิกกลุ่มแล้วลองอีกครั้ง' : '');
  }, (note) => play(note));
  function stopPerformance(): void {
    clearTimeout(playing); playing = 0; voice.stop(); $('studio-stop').hidden = true;
    if (box.classList.contains('concert')) { box.classList.remove('concert'); h.stage(false); }
  }
  function stopMeter(): void { clearTimeout(metronome); metronome = 0; $('studio-meter').ariaPressed = 'false'; }
  function finishRecord(): void {
    recordingAt = undefined; clearTimeout(recordTimeout);
    $('studio-record').ariaPressed = 'false';
    say($('studio-record'), 'อัดโน้ต');
    form.hidden = !recorded.length;
  }
  function awake(): boolean {
    if (!shown()) return false;
    permissions(); if (!h.allowed()) return false;
    voice.wake(); permissions(); return true;
  }
  function tap(i: number): void { if (awake()) sound({ instrument, notes: [PADS[i]![1]] }); }
  function strike(i: number): void {
    if (instrument === 'drums' || !awake()) return;
    const root = (Number(octave.value) + 1) * 12 + i;
    const intervals = !chord.value ? [0] : chord.value === 'major' ? [0, 4, 7] : [0, 3, 7];
    sound({ instrument, notes: intervals.map(step => root + step) }, i);
  }
  function sound(note: RoomNote, i?: number): void {
    play(note, own(), note.notes.length === 1 ? i : undefined);
    if (practice >= 0 && i === PRACTICE[practice]) {
      practice++;
      if (practice >= PRACTICE.length) {
        practice = -1; nextPractice(); $('studio-practice').ariaPressed = 'false'; say($('studio-exercise'), 'เล่นครบสเกลแล้ว');
      } else nextPractice();
    }
    if (recordingAt === undefined || !own()) return;
    const ms = Math.round(performance.now() - recordingAt);
    if (ms <= STUDIO_LIMIT.ms && recorded.length < STUDIO_LIMIT.strikes) recorded.push({ ms, ...note });
    if (recorded.length >= STUDIO_LIMIT.strikes || ms > STUDIO_LIMIT.ms) finishRecord();
  }
  function nextPractice(): void {
    for (const [i, b] of keys.entries()) b.classList.toggle('target', i === PRACTICE[practice]);
    if (practice >= 0) say($('studio-exercise'), `เล่นโน้ต ${LABELS[PRACTICE[practice]!]}`);
  }
  function list(): [string, Take][] {
    return under(h.save().things, 'studio:take:').flatMap(([id, value]) => { const take = unpackTake(value); return take ? [[id, take]] : []; });
  }
  function options(out: HTMLSelectElement, rows: readonly (readonly [string, string])[], keep: string): void {
    out.replaceChildren(...rows.map(([id, name]) => new Option(name, id)));
    if (rows.some(([id]) => id === keep)) out.value = keep;
  }
  function paint(): void {
    if (!shown()) return;
    const has = own(), can = h.allowed(), kind = KIND[instrument];
    for (const b of picker.children as HTMLCollectionOf<HTMLButtonElement>) b.ariaPressed = String(b.dataset.instrument === instrument);
    keybed.hidden = kind === 'pads'; pads.hidden = kind !== 'pads'; $('studio-tune').hidden = kind === 'pads'; keybed.dataset.kind = kind; keybed.dataset.instrument = instrument;
    const price = priceOf(instrument);
    say($('studio-ownership'), has ? (instrument === 'ukulele' ? 'อูคูเลเล่ประจำเกาะ' : 'มีในกระเป๋าแล้ว') : price === undefined ? 'ทดลองเสียงได้' : `ทดลองเสียง · ${price} เปลือกหอย`);
    $('studio-shop').hidden = price === undefined;
    $('studio-place').hidden = !has || !h.hasWorld();
    const takes = list();
    if (picks.dataset.list !== JSON.stringify(takes.map(([id,t])=>[id,t.name]))) {
      const rows = takes.map(([id,t]) => [id,t.name] as const);
      picks.dataset.list = JSON.stringify(rows);
      options(picks, rows.length ? rows : [['', 'ยังไม่มีเพลงที่บันทึก']], selected ?? picks.value);
    }
    selected = picks.value;
    const groups = h.groups(), newChoices = JSON.stringify(groups);
    if (roomChoices !== newChoices || !rooms.length) {
      roomChoices = newChoices;
      options(rooms, groups.length ? groups.map(g => [g.id,g.name]) : [['','ยังไม่มีกลุ่มอ่าน']], jam.room || rooms.value);
    }
    if (jam.room && !groups.some(g => g.id === jam.room)) jam.stop();
    $<HTMLButtonElement>('studio-jam').disabled = !rooms.value && !jam.room;
    rooms.disabled = !!jam.room;
    for (const id of ['studio-record', 'studio-pet']) { const b = $<HTMLButtonElement>(id); b.disabled = !can || !has; b.hidden = !has; }
    $<HTMLButtonElement>('studio-practice').disabled = instrument === 'drums';
    // Nothing to choose from until something has been saved.
    $('studio-songs').hidden = !takes.length;
    $<HTMLButtonElement>('studio-meter').disabled = !can;
    for (const id of ['studio-load', 'studio-concert', 'studio-delete']) $<HTMLButtonElement>(id).disabled = !picks.value || (id !== 'studio-delete' && !can);
    if (!can) { stopPerformance(); stopMeter(); if (recordingAt !== undefined) finishRecord(); }
    h.hold(can ? instrument : undefined);
    permissions(); fit();
  }
  function start(events: readonly Strike[], concert: boolean, relay = false): void {
    if (!events.length || !h.allowed()) return;
    stopPerformance(); voice.wake(); permissions();
    $('studio-stop').hidden = false;
    box.classList.toggle('concert', concert);
    if (concert) h.stage(true);
    let index = 0;
    const began = performance.now();
    function next(): void {
      const e = events[index++];
      if (!e || !shown() || !h.allowed()) { stopPerformance(); return; }
      // Whoever plays it back picks that instrument up.
      if (e.instrument !== instrument) { instrument = e.instrument; paint(); }
      play(e, relay && !!owned(h.save().things).get(e.instrument));
      const following = events[index];
      if (following) playing = window.setTimeout(next, Math.max(0, following.ms - (performance.now() - began)));
      else playing = window.setTimeout(stopPerformance, 2100);
    }
    playing = window.setTimeout(next, events[0]!.ms);
  }
  picker.append(...INSTRUMENTS.map((id) => {
    const b = document.createElement('button'), name = document.createElement('span');
    b.type = 'button'; b.dataset.instrument = id; b.innerHTML = shot(id); name.textContent = good$(id).name; b.append(name);
    b.onclick = () => { if (id === instrument) return; if (recordingAt !== undefined) finishRecord(); stopPerformance(); practice = -1; nextPractice(); $('studio-practice').ariaPressed = 'false'; instrument = id; paint(); };
    return b;
  }));
  $('studio-more-open').onclick = () => { const more = $('studio-more'); more.hidden = !more.hidden; $('studio-more-open').ariaExpanded = String(!more.hidden); if (!more.hidden) more.scrollIntoView({ block: 'nearest' }); };
  /** The island is framed in what the sheet leaves free: above it, or beside it on a phone held sideways. */
  function fit(): void {
    if (!shown()) return;
    const beside = box.offsetLeft > innerWidth * .4 && box.offsetHeight > innerHeight * .8;
    h.room({ x: 0, y: 0, width: beside ? box.offsetLeft : innerWidth, height: beside ? innerHeight : box.offsetTop });
  }
  new ResizeObserver(fit).observe(box); addEventListener('resize', fit);
  picks.onchange = () => { selected = picks.value; paint(); };
  volume.oninput = permissions;
  volume.value = String(Math.max(0, Math.min(100, Number(get(h.save().things, 'studio:volume') ?? 65) || 0)));
  volume.onchange = () => h.commit(put(h.save().things, 'studio:volume', Number(volume.value), Date.now()));
  $('studio-shop').onclick = () => { box.hidePopover(); h.shop(instrument); };
  $('studio-place').onclick = () => { if (own() && h.hasWorld()) { box.hidePopover(); h.place(instrument); } };
  $('studio-radio').onclick = () => { box.hidePopover(); h.radio(); };
  $('studio-group').onclick = () => { box.hidePopover(); h.group(); };
  $('studio-jam-panel').addEventListener('toggle', () => { if (($('studio-jam-panel') as HTMLDetailsElement).open) h.refreshGroups(); });
  $('studio-jam').onclick = () => {
    if (jam.room) jam.stop(); else if (rooms.value && roomState !== 'joining') { voice.wake(); permissions(); jam.open(rooms.value); }
    paint();
  };
  $('studio-practice').onclick = () => {
    practice = practice < 0 ? 0 : -1;
    $('studio-practice').ariaPressed = String(practice >= 0); say($('studio-exercise'), ''); nextPractice();
  };
  $('studio-meter').onclick = () => {
    if (metronome) { stopMeter(); return; }
    const clock = voice.wake();
    if (!clock || !h.allowed()) return;
    permissions(); $('studio-meter').ariaPressed = 'true';
    let next = clock.currentTime + .07, beat = 0;
    const tick = (): void => {
      if (!shown() || !h.allowed()) { stopMeter(); return; }
      next = Math.max(next, clock.currentTime + .01);
      if (clock.state === 'running' && next <= clock.currentTime + .11) {
        voice.click(next, beat++ % 4 === 0);
        next += 60 / Math.max(40, Math.min(200, Number(bpm.value) || 92));
      }
      metronome = window.setTimeout(tick, 28);
    };
    tick();
  };
  $('studio-record').onclick = () => {
    if (recordingAt !== undefined) { finishRecord(); return; }
    if (!own() || !h.allowed()) return;
    if (recorded.length && !confirm('แทนที่เสียงที่ยังไม่ได้บันทึกไหม')) return;
    stopPerformance(); recorded = []; recordingAt = performance.now();
    recordTimeout = window.setTimeout(finishRecord, STUDIO_LIMIT.ms);
    form.hidden = true; $('studio-record').ariaPressed = 'true'; say($('studio-record'), 'หยุดอัด');
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = String(new FormData(form).get('title') ?? '').trim();
    if (!name || !recorded.length) return;
    if (list().length >= STUDIO_LIMIT.takes) { say(status, 'บันทึกได้ 8 เพลง ลบเพลงเก่าก่อน'); return; }
    const first = recorded[0]!.ms, strikes = recorded.map(event => ({ ...event, ms: event.ms - first }));
    selected = uid();
    h.commit(put(h.save().things, 'studio:take:' + selected, packTake({ name, strikes }), Date.now()));
    recorded = []; form.reset(); finishRecord(); paint();
  };
  $('studio-delete').onclick = () => {
    if (!picks.value || !confirm('ลบเพลงที่เลือกไหม')) return;
    h.commit(put(h.save().things, 'studio:take:' + picks.value, null, Date.now())); paint();
  };
  function saved(concert: boolean): void {
    const take = list().find(([id]) => id === picks.value)?.[1];
    if (take) start(take.strikes, concert, concert);
  }
  $('studio-load').onclick = () => saved(false);
  $('studio-concert').onclick = () => saved(true);
  $('studio-stop').onclick = () => { stopPerformance(); stopMeter(); };
  $('studio-pet').onclick = () => {
    if (!own()) return;
    const root = (Number(octave.value) + 1) * 12;
    // A tune of its own: never the one it has just played.
    const tunes = instrument === 'drums' ? BEATS : TUNES;
    let pick = Math.floor(Math.random() * (tunes.length - 1));
    if (pick >= lastPhrase) pick++;
    lastPhrase = pick % tunes.length;
    const [pace, notes] = tunes[lastPhrase]!;
    let ms = 0;
    start(notes.map(([n, beats]) => { const at = ms; ms += beats * pace; return { ms: at, instrument, notes: [instrument === 'drums' ? PADS[n]![1] : root + n] }; }), false);
  };
  document.addEventListener('keydown', e => {
    if (!shown() || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.closest('input, select, textarea, [contenteditable]')) return;
    const drums = instrument === 'drums', i = (drums ? PAD_KEYS : KEYS as readonly string[]).indexOf(e.code as never);
    if (i >= 0) { e.preventDefault(); (drums ? tap : strike)(i); }
  });
  function quiet(): void {
    stopPerformance(); stopMeter();
    if (recordingAt !== undefined) finishRecord();
  }
  box.addEventListener('toggle', () => { if (shown()) { paint(); fit(); } else { quiet(); if (jam.room) jam.stop(); h.hold(undefined); h.room(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
  return {
    open(id?: Instrument) { if (id) instrument = id; if (!shown()) box.showPopover(); paint(); },
    paint,
  };
}
