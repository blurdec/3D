import { good$ } from '../goods';
import { priceOf } from '../economy';
import { owned, uid } from '../purse';
import type { Save } from '../save';
import { INSTRUMENTS, STUDIO_LIMIT, isNote, keyboardNotes, packTake, unpackTake, type Instrument, type RoomNote, type Strike, type Take } from '../studio';
import { studioRoom } from '../studio-room';
import { studioVoice } from '../studio-voice';
import { PADS, padOf, type Pad } from '../studio-sound';
import { get, put, under, type Things } from '../things';
import { $, say } from './dom';
import { shot } from './shots';

const KEYS = ['KeyA','KeyW','KeyS','KeyE','KeyD','KeyF','KeyT','KeyG','KeyY','KeyH','KeyU','KeyJ','KeyK'] as const;
const LABELS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'] as const;
const BLACK = new Set([1, 3, 6, 8, 10]);
/** Two octaves of keys. The second one shows only where a piano has room for it. */
const SPAN = 25, WIDE_PIANO = '(min-width: 700px)', SMALL = '(max-width: 699px), (max-height: 500px)';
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
/* Open chords, the lowest string first, as written at octave 4. A guitar is written an octave above where it sounds. */
const CHORDS = {
  guitar: { C: [55, 60, 64, 67, 72, 76], Dm: [57, 62, 69, 74, 77, 81], Em: [52, 59, 64, 67, 71, 76], F: [53, 60, 65, 69, 72, 77], G: [55, 59, 62, 67, 71, 79], Am: [52, 57, 64, 69, 72, 76] },
  ukulele: { C: [67, 60, 64, 72], Dm: [69, 62, 65, 69], Em: [67, 64, 67, 71], F: [69, 60, 65, 69], G: [67, 62, 67, 71], Am: [69, 60, 64, 69] },
} as const;
type Chord = keyof typeof CHORDS.guitar;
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
  /** The part of the screen left for the island while the studio is open, and what is being played. Without a box, the studio is shut. */
  room(box?: { x: number; y: number; width: number; height: number }, instrument?: Instrument, touch?: (key: number) => void): void;
}

export function setupMusicStudio(h: Hooks) {
  const box = $('music-studio'), picker = $('studio-picks'), pads = $('studio-pads'), octave = $<HTMLSelectElement>('studio-octave'), chord = $<HTMLSelectElement>('studio-chord');
  const volume = $<HTMLInputElement>('studio-volume'), bpm = $<HTMLInputElement>('studio-tempo'), form = $<HTMLFormElement>('studio-save'), picks = $<HTMLSelectElement>('studio-takes'), rooms = $<HTMLSelectElement>('studio-rooms');
  const keybed = $('studio-keys'), status = $('studio-status'), voice = studioVoice();
  const dock = $('studio-dock'), strum = $('studio-strum'), chordRow = $('studio-chords'), more = $('studio-more');
  const ownership = box.querySelector<HTMLElement>('.jam-own')!;
  const widePiano = matchMedia(WIDE_PIANO), small = matchMedia(SMALL);
  let instrument: Instrument = 'ukulele', chosen = false, strung: Chord | '' = 'C', selected: string | undefined, roomState = '', roomChoices = '';
  const stringFlashes: number[] = [];
  let recorded: Strike[] = [], recordingAt: number | undefined, recordTimeout = 0, playing = 0, metronome = 0, flashes: number[] = [], practice = -1, lastPhrase = -1;
  const shown = () => box.matches(':popover-open');
  const own = (): boolean => !!owned(h.save().things).get(instrument);
  const permissions = () => {
    say(status, h.allowed() ? '' : 'สตูดิโอจะเงียบระหว่างโฟกัสหรือเมื่อปิดเสียงทั้งหมด');
    voice.level(h.allowed() && shown() ? Number(volume.value) / 100 * h.mixer() : 0);
  };
  /** A finger on a key or pad sounds it, and sliding on to the next one sounds that too, as a strum does. */
  function playable(surface: HTMLElement, hit: (i: number) => void): void {
    const under = new Map<number, string>();
    const of = (b: HTMLElement): string | undefined => b.dataset.note ?? b.dataset.pad ?? b.dataset.string;
    const at = (e: PointerEvent): string | undefined => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-note], [data-pad], [data-string]'); return b && surface.contains(b) ? of(b) : undefined; };
    const sweep = (e: PointerEvent): void => {
      const previous = under.get(e.pointerId);
      if (previous === undefined || surface.dataset.kind === 'pads') return;
      const string = surface.dataset.kind === 'strum';
      let next = at(e);
      if (string && next === undefined) {
        const bounds = surface.getBoundingClientRect();
        if (e.clientX >= bounds.left && e.clientX < bounds.right) {
          if (e.clientY <= (surface.firstElementChild?.getBoundingClientRect().top ?? bounds.top)) next = '0';
          if (e.clientY >= (surface.lastElementChild?.getBoundingClientRect().bottom ?? bounds.bottom)) next = String(surface.childElementCount - 1);
        }
      }
      if (next === undefined || next === previous) return;
      under.set(e.pointerId, next);
      if (!string) { hit(Number(next)); return; }
      const end = Number(next), step = Math.sign(end - Number(previous));
      for (let i = Number(previous) + step; i !== end + step; i += step) hit(i);
    };
    surface.addEventListener('pointerdown', (e) => {
      const i = e.button === 0 ? at(e) : undefined;
      if (i === undefined) return;
      e.preventDefault();
      surface.setPointerCapture(e.pointerId);
      under.set(e.pointerId, i);
      hit(Number(i));
    });
    surface.addEventListener('pointermove', sweep);
    surface.addEventListener('pointerup', (e) => {
      if (surface.dataset.kind === 'strum') sweep(e);
      under.delete(e.pointerId);
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      surface.addEventListener(type, (e) => under.delete((e as PointerEvent).pointerId));
    }
    // Enter and Space on a focused key.
    surface.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-note], [data-pad], [data-string]'); if (e.detail === 0 && b) hit(Number(of(b))); });
  }
  const drumKeys: HTMLButtonElement[] = PADS.map(([pad], i) => {
    const b = document.createElement('button'), name = document.createElement('b'), key = document.createElement('small');
    b.type = 'button'; b.className = 'studio-pad'; b.dataset.pad = String(i); b.dataset.drum = pad;
    name.textContent = PAD_NAMES[pad]; key.textContent = PAD_KEYS[i]!.slice(3); b.append(name, key); pads.append(b);
    return b;
  });
  let whites = 0;
  const keys: HTMLButtonElement[] = Array.from({ length: SPAN }, (_, i) => {
    const b = document.createElement('button'), note = document.createElement('b'), key = document.createElement('small'), sharp = BLACK.has(i % 12);
    b.type = 'button'; b.className = sharp ? 'studio-key sharp' : 'studio-key'; b.dataset.note = String(i);
    // Where a black key sits: after this many white ones.
    if (sharp) b.style.setProperty('--after', String(whites)); else whites++;
    note.textContent = i === 24 ? 'C' : LABELS[i > 12 ? i - 12 : i]!; key.textContent = KEYS[i]?.slice(3) ?? ''; b.append(note, key); keybed.append(b);
    return b;
  });
  const chordButtons = (['', ...Object.keys(CHORDS.guitar)] as (Chord | '')[]).map((id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.chord = id; b.textContent = id || 'โน้ต';
    b.onclick = () => { if (id) endPractice(); strung = id; paint(); ready(); };
    chordRow.append(b);
    return b;
  });
  function strings(): void {
    const n = instrument === 'guitar' ? 6 : 4;
    if (strum.childElementCount === n) return;
    strum.replaceChildren(...Array.from({ length: n }, (_, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.string = String(i); b.setAttribute('aria-label', `สายที่ ${n - i}`);
      return b;
    }));
  }
  playable(keybed, (i) => strike(i)); playable(pads, (i) => tap(i)); playable(strum, (i) => pluck(i));
  pads.dataset.kind = 'pads'; strum.dataset.kind = 'strum';
  function light(note: number, from = 0): void {
    const up = note - (Number(octave.value) + 1) * 12, exact = keys[up];
    const key = instrument === 'drums' ? drumKeys[PADS.findIndex(([p]) => p === padOf(note))] : exact && !exact.hidden ? exact : keys[(up + 120) % 12];
    if (!key) return;
    key.classList.add('hit');
    clearTimeout(flashes[from]); flashes[from] = window.setTimeout(() => key.classList.remove('hit'), 190);
  }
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
    clearTimeout(playing); playing = 0; voice.stop(); $('studio-stop').hidden = true; $('studio-replay').hidden = false;
    if (box.classList.contains('concert')) { box.classList.remove('concert'); h.stage(false); }
  }
  function stopMeter(): void { clearTimeout(metronome); metronome = 0; $('studio-meter').ariaPressed = 'false'; }
  function finishRecord(): void {
    recordingAt = undefined; clearTimeout(recordTimeout);
    $('studio-record').ariaPressed = 'false';
    $('studio-record').setAttribute('aria-label', 'อัดโน้ต');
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
    // Strings have their chords on the strum instead.
    const harmony = practice >= 0 || KIND[instrument] === 'strings' ? '' : chord.value === 'major' ? 'major' : chord.value === 'minor' ? 'minor' : '';
    sound({ instrument, notes: keyboardNotes(root, harmony) }, i);
  }
  /** One string of the chord that is held. Recorded string by string, as it was strummed. */
  function pluck(s: number): void {
    if ((instrument !== 'guitar' && instrument !== 'ukulele') || !strung || !awake()) return;
    const set = stringNotes(), note = set[s];
    if (note === undefined) return;
    const key = strum.children[s]!;
    key.classList.add('hit');
    clearTimeout(stringFlashes[s]);
    stringFlashes[s] = window.setTimeout(() => key.classList.remove('hit'), 190);
    // shortcut: a full strum is 4 to 6 of the 120 strikes a take holds. Raise STUDIO_LIMIT if takes run out.
    sound({ instrument, notes: [note] }, undefined, Math.round(s * 12 / (set.length - 1)));
  }
  function sound(note: RoomNote, i?: number, place = i): void {
    play(note, own(), note.notes.length === 1 ? place : undefined);
    if (practice >= 0 && i === PRACTICE[practice]) {
      practice++;
      if (practice >= PRACTICE.length) {
        endPractice(); say($('studio-exercise'), 'เล่นครบสเกลแล้ว');
      } else nextPractice();
    }
    if (recordingAt === undefined || !own()) return;
    const ms = Math.round(performance.now() - recordingAt);
    if (ms <= STUDIO_LIMIT.ms && recorded.length < STUDIO_LIMIT.strikes) recorded.push({ ms, ...note });
    if (recorded.length >= STUDIO_LIMIT.strikes || ms > STUDIO_LIMIT.ms) finishRecord();
  }
  function endPractice(): void {
    practice = -1;
    nextPractice();
    $('studio-practice').ariaPressed = 'false';
    say($('studio-exercise'), '');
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
  function stringNotes(): number[] {
    if ((instrument !== 'guitar' && instrument !== 'ukulele') || !strung) return [];
    return CHORDS[instrument][strung].map((n) => n + (Number(octave.value) - 4) * 12);
  }
  /** The notes on show are worked out before they are touched, so the first touch is not late. */
  function ready(): void {
    if (!chosen || !h.allowed()) return;
    const base = (Number(octave.value) + 1) * 12, kind = KIND[instrument];
    voice.warm(instrument, kind === 'pads' ? PADS.map(([, n]) => n) : kind === 'strings' && strung ? stringNotes() : keys.flatMap((b, i) => (b.hidden ? [] : [base + i])).filter(isNote));
  }
  function choose(id: Instrument): void {
    voice.wake(); permissions();
    if (id === instrument && chosen) return;
    if (recordingAt !== undefined) finishRecord();
    stopPerformance(); endPractice();
    instrument = id; chosen = true; paint(); ready();
  }
  function paint(): void {
    if (!shown()) return;
    const has = own(), can = h.allowed(), kind = KIND[instrument], strumming = kind === 'strings' && !!strung, two = instrument === 'piano' && widePiano.matches;
    for (const b of picker.children as HTMLCollectionOf<HTMLButtonElement>) b.ariaPressed = String(chosen && b.dataset.instrument === instrument);
    box.dataset.instrument = chosen ? instrument : '';
    $('studio-choose').hidden = chosen;
    for (const id of ['studio-board', 'studio-bar']) $(id).hidden = !chosen;
    ownership.hidden = !chosen;
    chordRow.hidden = kind !== 'strings'; strum.hidden = !strumming; keybed.hidden = kind === 'pads' || strumming; pads.hidden = kind !== 'pads';
    for (const b of chordButtons) b.ariaPressed = String(b.dataset.chord === strung);
    if (kind === 'strings') strings();
    $('studio-tune').hidden = kind === 'pads'; $('studio-chord-label').hidden = kind === 'strings';
    keybed.dataset.kind = kind; keybed.dataset.instrument = instrument;
    for (const [i, b] of keys.entries()) b.hidden = i > 12 && !two;
    keybed.style.setProperty('--whites', String(two ? 15 : 8));
    $('studio-mute').ariaPressed = String(!Number(volume.value));
    $('studio-mute').querySelector('use')!.setAttribute('href', Number(volume.value) ? '#i-sound' : '#i-mute');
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
    $<HTMLButtonElement>('studio-practice').disabled = !can || instrument === 'drums';
    // Nothing to choose from until something has been saved.
    $('studio-songs').hidden = !takes.length;
    $<HTMLButtonElement>('studio-meter').disabled = !can;
    $<HTMLButtonElement>('studio-replay').disabled = !can || (!takes.length && !recorded.length);
    for (const id of ['studio-load', 'studio-concert', 'studio-delete']) $<HTMLButtonElement>(id).disabled = !picks.value || (id !== 'studio-delete' && !can);
    if (!can) { if (practice >= 0) endPractice(); stopPerformance(); stopMeter(); if (recordingAt !== undefined) finishRecord(); }
    h.hold(can && chosen ? instrument : undefined);
    permissions(); fit();
  }
  function start(events: readonly Strike[], concert: boolean, relay = false): void {
    if (!events.length || !h.allowed()) return;
    stopPerformance(); voice.wake(); permissions();
    $('studio-stop').hidden = false; $('studio-replay').hidden = true; chosen = true;
    box.classList.toggle('concert', concert);
    if (concert) h.stage(true);
    let index = 0;
    const began = performance.now();
    function next(): void {
      const e = events[index++];
      if (!e || !shown() || !h.allowed()) { stopPerformance(); return; }
      // Whoever plays it back picks that instrument up.
      if (e.instrument !== instrument) { instrument = e.instrument; paint(); ready(); }
      play(e, relay && !!owned(h.save().things).get(e.instrument));
      const following = events[index];
      if (following) playing = window.setTimeout(next, Math.max(0, following.ms - (performance.now() - began)));
      else playing = window.setTimeout(stopPerformance, 2100);
    }
    paint();
    playing = window.setTimeout(next, events[0]!.ms);
  }
  picker.append(...INSTRUMENTS.map((id) => {
    const b = document.createElement('button'), name = document.createElement('span');
    b.type = 'button'; b.dataset.instrument = id; b.innerHTML = shot(id); name.textContent = good$(id).name; b.append(name);
    b.onclick = () => choose(id);
    return b;
  }));
  function showMore(on: boolean): void { more.hidden = !on; $('studio-more-open').ariaExpanded = String(on); }
  $('studio-more-open').onclick = () => showMore(!!more.hidden);
  /** The island is framed in what is left between the buttons at the top and the instrument at the bottom. */
  function fit(): void {
    if (!shown()) return;
    const y = Math.max(...['studio-top', 'studio-status', 'studio-exercise'].map((id) => $(id).getBoundingClientRect().bottom));
    h.room({ x: 0, y, width: innerWidth, height: Math.max(60, dock.offsetTop - y) }, chosen ? instrument : undefined, (key) => {
      if (instrument === 'drums') tap(key);
      else if (KIND[instrument] === 'strings' && strung) {
        pluck(Math.round(key * (stringNotes().length - 1) / 12));
      } else strike(key);
    });
  }
  /** On a small screen the tempo and the loudness wait behind the dots, so the instrument has the room. */
  function arrange(): void {
    const into = small.matches ? $('studio-extra') : $('studio-bar');
    into.append(box.querySelector('.jam-tempo')!, box.querySelector('.jam-volume')!);
    if (small.matches) more.prepend(ownership); else $('studio-top').after(ownership);
    paint();
  }
  small.addEventListener('change', arrange); widePiano.addEventListener('change', paint); arrange();
  const framing = new ResizeObserver(fit);
  for (const part of [dock, $('studio-status'), $('studio-exercise')]) framing.observe(part);
  addEventListener('resize', fit);
  $('studio-full').hidden = !document.fullscreenEnabled;
  $('studio-full').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => say(status, 'เปิดเต็มจอไม่ได้ในเบราว์เซอร์นี้')); };
  let loud = 65;
  $('studio-mute').onclick = () => {
    const now = Number(volume.value);
    if (now) loud = now;
    volume.value = String(now ? 0 : loud);
    h.commit(put(h.save().things, 'studio:volume', Number(volume.value), Date.now())); paint();
  };
  octave.onchange = ready;
  picks.onchange = () => { selected = picks.value; paint(); };
  volume.oninput = () => paint();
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
    showMore(false);
    if (practice >= 0) { endPractice(); return; }
    if (KIND[instrument] === 'strings') strung = '';
    practice = 0;
    $('studio-practice').ariaPressed = 'true';
    paint(); ready(); nextPractice();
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
    form.hidden = true; $('studio-record').ariaPressed = 'true'; $('studio-record').setAttribute('aria-label', 'หยุดอัด');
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
    if (take) { showMore(false); start(take.strikes, concert, concert); }
  }
  $('studio-load').onclick = () => saved(false);
  $('studio-concert').onclick = () => saved(true);
  $('studio-stop').onclick = () => { stopPerformance(); stopMeter(); };
  // What has just been recorded, or else the song that was saved.
  $('studio-replay').onclick = () => {
    if (recordingAt !== undefined) finishRecord();
    if (recorded.length) start(recorded.map((e) => ({ ...e, ms: e.ms - recorded[0]!.ms })), false); else saved(false);
  };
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
    // Nothing else is open over it: Escape leaves the studio.
    if (e.key === 'Escape' && shown() && !document.querySelector('[popover="auto"]:popover-open, [popover=""]:popover-open, dialog[open]')) { if (more.hidden) box.hidePopover(); else showMore(false); return; }
    if (!shown() || !chosen || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.closest('input, select, textarea, [contenteditable]')) return;
    const drums = instrument === 'drums', i = (drums ? PAD_KEYS : KEYS as readonly string[]).indexOf(e.code as never);
    if (i >= 0) { e.preventDefault(); (drums ? tap : strike)(i); }
  });
  function quiet(): void {
    stopPerformance(); stopMeter();
    if (recordingAt !== undefined) finishRecord();
  }
  box.addEventListener('toggle', () => { if (shown()) { paint(); fit(); ready(); } else { quiet(); if (jam.room) jam.stop(); chosen = false; endPractice(); showMore(false); h.hold(undefined); h.room(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
  return {
    /** With an instrument it is in the companion's paws at once, without one the player chooses first. */
    open(id?: Instrument) { if (!shown()) box.showPopover(); if (id) choose(id); else paint(); },
    paint,
  };
}
