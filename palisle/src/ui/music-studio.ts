import { good$ } from '../goods';
import { priceOf } from '../economy';
import { owned, uid } from '../purse';
import type { Save } from '../save';
import { INSTRUMENTS, STUDIO_LIMIT, isInstrument, packTake, unpackTake, type Instrument, type RoomNote, type Strike, type Take } from '../studio';
import { studioRoom } from '../studio-room';
import { studioVoice } from '../studio-voice';
import { get, put, under, type Things } from '../things';
import { $, say } from './dom';
import { shot } from './shots';

const KEYS = ['KeyA','KeyW','KeyS','KeyE','KeyD','KeyF','KeyT','KeyG','KeyY','KeyH','KeyU','KeyJ','KeyK'] as const;
const LABELS = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'] as const;
const BLACK = new Set([1, 3, 6, 8, 10]);
const PRACTICE = [0, 2, 4, 5, 7, 9, 11, 12];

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
  perform(accent: boolean): void;
  stage(active: boolean): void;
}

export function setupMusicStudio(h: Hooks) {
  const box = $('music-studio'), select = $<HTMLSelectElement>('studio-instrument'), octave = $<HTMLSelectElement>('studio-octave'), chord = $<HTMLSelectElement>('studio-chord');
  const volume = $<HTMLInputElement>('studio-volume'), bpm = $<HTMLInputElement>('studio-tempo'), form = $<HTMLFormElement>('studio-save'), picks = $<HTMLSelectElement>('studio-takes'), rooms = $<HTMLSelectElement>('studio-rooms');
  const keybed = $('studio-keys'), status = $('studio-status'), voice = studioVoice();
  let instrument: Instrument = 'ukulele', selected: string | undefined, roomState = '', roomChoices = '';
  let recorded: Strike[] = [], recordingAt: number | undefined, recordTimeout = 0, playing = 0, metronome = 0, flashes: number[] = [], practice = -1, lastAnimation = 0;
  const shown = () => box.matches(':popover-open');
  const permissions = () => {
    say(status, h.allowed() ? '' : 'สตูดิโอจะเงียบระหว่างโฟกัสหรือเมื่อปิดเสียงทั้งหมด');
    voice.level(h.allowed() && shown() ? Number(volume.value) / 100 * h.mixer() : 0);
  };
  const keys: HTMLButtonElement[] = KEYS.map((code, i) => {
    const b = document.createElement('button'), note = document.createElement('b'), key = document.createElement('small');
    b.type = 'button'; b.className = BLACK.has(i) ? 'studio-key sharp' : 'studio-key'; b.dataset.note = String(i);
    note.textContent = LABELS[i]!; key.textContent = code.slice(3); b.append(note, key); keybed.append(b);
    b.addEventListener('pointerdown', (e) => { if (e.button === 0) { e.preventDefault(); strike(i); } });
    b.addEventListener('click', (e) => { if (e.detail === 0) strike(i); });
    return b;
  });
  function light(note: number, from = 0): void {
    const i = (note - ((Number(octave.value) + 1) * 12) + 120) % 12, key = keys[note - ((Number(octave.value) + 1) * 12)] ?? keys[i];
    if (!key) return;
    key.classList.add('hit');
    clearTimeout(flashes[from]); flashes[from] = window.setTimeout(() => key.classList.remove('hit'), 190);
  }
  function own(): boolean { return !!owned(h.save().things).get(instrument); }
  function play(note: RoomNote, animate = false, relay = false): void {
    if (!shown() || !h.allowed()) return;
    voice.play(note.instrument, note.notes);
    note.notes.forEach(n => light(n, n));
    if (relay) jam.send(note);
    if (animate) {
      const now = performance.now();
      if (now - lastAnimation >= 290) { h.perform(now - lastAnimation > 850); lastAnimation = now; }
    }
  }
  const jam = studioRoom((state) => {
    roomState = state;
    const joined = state === 'joining' || state === 'live' || state === 'offline';
    rooms.disabled = joined;
    $('studio-jam').ariaPressed = String(joined);
    say($('studio-jam'), state === 'closed' || state === 'denied' ? 'เข้าวงดนตรี' : 'ออกจากวงดนตรี');
    say($('studio-connection'), state === 'live' ? 'อยู่ในวงดนตรีแล้ว' : state === 'joining' ? 'กำลังเชื่อมต่อวงดนตรี' : state === 'offline' ? 'การเชื่อมต่อขาด กำลังรอเชื่อมใหม่' : state === 'denied' ? 'เข้าวงไม่ได้ ตรวจสมาชิกกลุ่มแล้วลองอีกครั้ง' : '');
  }, (note) => play(note, true));
  function stopPerformance(): void {
    clearTimeout(playing); playing = 0; voice.stop();
    if (box.classList.contains('concert')) { box.classList.remove('concert'); h.stage(false); }
  }
  function stopMeter(): void { clearTimeout(metronome); metronome = 0; $('studio-meter').ariaPressed = 'false'; }
  function finishRecord(): void {
    recordingAt = undefined; clearTimeout(recordTimeout);
    $('studio-record').ariaPressed = 'false';
    say($('studio-record'), 'อัดโน้ต');
    form.hidden = !recorded.length;
  }
  function strike(i: number): void {
    if (!shown()) return;
    permissions(); if (!h.allowed()) return;
    voice.wake(); permissions();
    const root = (Number(octave.value) + 1) * 12 + i;
    const intervals = instrument === 'drums' || !chord.value ? [0] : chord.value === 'major' ? [0, 4, 7] : [0, 3, 7];
    const notes = intervals.map(step => root + step), note = { instrument, notes };
    play(note, false, own());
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
    const has = own(), can = h.allowed();
    if ($('studio-art').dataset.instrument !== instrument) {
      $('studio-art').dataset.instrument = instrument; $('studio-art').innerHTML = shot(instrument);
    }
    select.value = instrument;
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
    $<HTMLButtonElement>('studio-record').disabled = !can || !has;
    $<HTMLButtonElement>('studio-pet').disabled = !can || !has;
    $<HTMLButtonElement>('studio-meter').disabled = !can;
    for (const id of ['studio-load', 'studio-concert', 'studio-delete']) $<HTMLButtonElement>(id).disabled = !picks.value || (id !== 'studio-delete' && !can);
    chord.disabled = instrument === 'drums';
    if (!can) { stopPerformance(); stopMeter(); if (recordingAt !== undefined) finishRecord(); }
    permissions();
  }
  function start(events: readonly Strike[], concert: boolean, relay = false): void {
    if (!events.length || !h.allowed()) return;
    stopPerformance(); voice.wake(); permissions(); lastAnimation = 0;
    box.classList.toggle('concert', concert);
    if (concert) h.stage(true);
    let index = 0;
    const began = performance.now();
    function next(): void {
      const e = events[index++];
      if (!e || !shown() || !h.allowed()) { stopPerformance(); return; }
      play(e, true, relay && !!owned(h.save().things).get(e.instrument));
      const following = events[index];
      if (following) playing = window.setTimeout(next, Math.max(0, following.ms - (performance.now() - began)));
      else playing = window.setTimeout(stopPerformance, 2100);
    }
    playing = window.setTimeout(next, events[0]!.ms);
  }
  select.append(...INSTRUMENTS.map(id => new Option(good$(id).name, id)));
  select.onchange = () => { if (isInstrument(select.value)) { if (recordingAt !== undefined) finishRecord(); stopPerformance(); instrument = select.value; paint(); } };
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
    const phrase = instrument === 'drums' ? [0, 2, 1, 2, 0, 2, 1, 3] : [0, 4, 7, 12, 7, 4, 2, 0];
    start(phrase.map((n,i) => ({ ms: i * 380, instrument, notes: [root + n] })), false);
  };
  document.addEventListener('keydown', e => {
    if (!shown() || e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement)?.closest('input, select, textarea, [contenteditable]')) return;
    const i = KEYS.findIndex(key => key === e.code);
    if (i >= 0) { e.preventDefault(); strike(i); }
  });
  function quiet(): void {
    stopPerformance(); stopMeter();
    if (recordingAt !== undefined) finishRecord();
  }
  box.addEventListener('toggle', () => { if (shown()) paint(); else { quiet(); if (jam.room) jam.stop(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
  return {
    open(id?: Instrument) { if (id) instrument = id; if (!shown()) box.showPopover(); paint(); },
    paint,
  };
}
