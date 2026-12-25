import { began, ctx } from '../chime';
import type { Settings } from '../save';
import { BEATS, LAYERS, type Beat, type Layer, type Sound } from '../sound';
import { $, icon } from './dom';

const NAME: Record<Layer, readonly [name: string, about: string]> = {
  beat: ['คลื่นสมาธิ', 'ต้องใส่หูฟังสองข้าง'],
  waves: ['คลื่นทะเล', 'ซัดเข้าฝั่งช้าๆ'],
  rain: ['ฝนตก', 'เม็ดฝนบนหลังคา'],
  forest: ['ป่าบนเกาะ', 'นกกลางวัน จิ้งหรีดกลางคืน'],
  fire: ['เตาผิง', 'ไฟปะทุเบาๆ'],
  music: ['ดนตรีเบาๆ', 'คอร์ดยาวๆ เล่นแทนเพลงประจำเกาะ'],
};
const BEAT: Record<Beat, string> = { alpha: 'สบายๆ', beta: 'ตั้งใจ', gamma: 'จดจ่อ' };

/** The sound window: a switch for each sound, with its own loudness once it is on. And the song's button, always in sight. */
export function setupSounds(current: () => Settings, change: (next: Partial<Settings>) => void): () => void {
  const list = $('sound-list'), note = $<HTMLButtonElement>('song'), set = (next: Partial<Sound>): void => change({ sound: { ...current().sound, ...next } });
  const row = (id: string, [name, about]: readonly [string, string], flip: () => void, into = list): { li: HTMLLIElement; button: HTMLButtonElement } => {
    const li = document.createElement('li'), button = document.createElement('button');
    button.type = 'button'; button.className = 'switch'; button.setAttribute('role', 'switch');
    button.innerHTML = `<i class="dot">${icon(id)}</i><span>${name}<small>${about}</small></span><i class="flip"></i>`;
    button.onclick = flip; li.append(button); into.append(li);
    return { li, button };
  };
  /** A slider for how loud, from 5 to 100. */
  const slider = (name: string, slid: (loud: number) => void): HTMLInputElement => {
    const slide = document.createElement('input');
    Object.assign(slide, { type: 'range', min: '5', max: '100', ariaLabel: `ความดัง${name}` });
    slide.oninput = () => slid(Number(slide.value) / 100);
    return slide;
  };
  const show = (slide: HTMLInputElement, loud: number): void => {
    const v = Math.round(loud * 100);
    if (slide.value !== String(v)) slide.value = String(v);
    slide.style.setProperty('--at', `${((v - 5) / 95) * 100}%`);
  };
  const flipSong = (): void => { const { song } = current().sound; set({ song: { ...song, on: !song.on } }); };
  // The tap that first lets the page make a sound starts the song. It must not turn it off again.
  note.onclick = () => { if (!current().sound.song.on || performance.now() - began > 700) flipSong(); };
  const song = row('music', ['เพลงประจำเกาะ', 'กล่องดนตรีเบาๆ เล่นตั้งแต่เข้าเว็บ'], flipSong, $('song-row')), quiet = document.createElement('div'), songLoud = slider('เพลงประจำเกาะ', (loud) => set({ song: { ...current().sound.song, loud } }));
  quiet.className = 'more'; quiet.append(songLoud); song.li.append(quiet);
  const rows = LAYERS.map((layer) => {
    const { li, button } = row(layer === 'music' ? 'keys' : layer, NAME[layer], () => { const { on } = current().sound; set({ on: on.includes(layer) ? on.filter((l) => l !== layer) : [...on, layer] }); });
    const more = document.createElement('div'), slide = slider(NAME[layer][0], (loud) => set({ loud: { ...current().sound.loud, [layer]: loud } }));
    more.className = 'more';
    const beats = layer !== 'beat' ? [] : (Object.keys(BEATS) as Beat[]).map((beat) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${BEAT[beat]}<small>${BEATS[beat]} Hz</small>`;
      b.onclick = () => set({ beat });
      return { beat, b };
    });
    if (beats.length) { const pick = document.createElement('div'); pick.className = 'pick'; pick.append(...beats.map((x) => x.b)); more.append(pick); }
    more.append(slide); li.append(more);
    return { layer, button, more, slide, beats };
  });
  const bell = row('bell', ['เสียงเตือน', 'ดังเบาๆ เมื่อครบรอบ'], () => change({ muted: !current().muted })).button;
  return () => {
    const { sound, muted } = current();
    note.ariaPressed = song.button.ariaChecked = String(sound.song.on); quiet.hidden = !sound.song.on; show(songLoud, sound.song.loud);
    for (const r of rows) {
      const on = sound.on.includes(r.layer);
      r.button.ariaChecked = String(on); r.more.hidden = !on;
      show(r.slide, sound.loud[r.layer]);
      for (const { beat, b } of r.beats) b.ariaPressed = String(beat === sound.beat);
    }
    bell.ariaChecked = String(!muted);
  };
}

/** Where the browser holds the song back until the first tap, the page says so until it plays. Where it may play at once, nobody sees this. */
export function hintSong(on: () => boolean): void {
  const hint = $('song-hint'), see = (): void => { hint.hidden = !ctx || ctx.state === 'running' || !on(); };
  // Starting takes a moment, also where it is allowed.
  setTimeout(see, 1000); ctx?.addEventListener('statechange', see);
}
