import type { Settings } from '../save';
import { BEATS, LAYERS, type Beat, type Layer, type Sound } from '../sound';
import { $, icon } from './dom';

const NAME: Record<Layer, readonly [name: string, about: string]> = {
  beat: ['คลื่นสมาธิ', 'ต้องใส่หูฟังสองข้าง'],
  waves: ['คลื่นทะเล', 'ซัดเข้าฝั่งช้าๆ'],
  rain: ['ฝนตก', 'เม็ดฝนบนหลังคา'],
  forest: ['ป่าบนเกาะ', 'นกกลางวัน จิ้งหรีดกลางคืน'],
  fire: ['เตาผิง', 'ไฟปะทุเบาๆ'],
  music: ['ดนตรีเบาๆ', 'คอร์ดยาวกับคีย์นุ่มๆ'],
};
const BEAT: Record<Beat, string> = { alpha: 'สบายๆ', beta: 'ตั้งใจ', gamma: 'จดจ่อ' };

/** The sound window: a switch for each sound, with its own loudness once it is on. */
export function setupSounds(current: () => Settings, change: (next: Partial<Settings>) => void): () => void {
  const list = $('sound-list'), set = (next: Partial<Sound>): void => change({ sound: { ...current().sound, ...next } });
  const row = (id: string, [name, about]: readonly [string, string], flip: () => void): { li: HTMLLIElement; button: HTMLButtonElement } => {
    const li = document.createElement('li'), button = document.createElement('button');
    button.type = 'button'; button.className = 'switch'; button.setAttribute('role', 'switch');
    button.innerHTML = `<i class="dot">${icon(id)}</i><span>${name}<small>${about}</small></span><i class="flip"></i>`;
    button.onclick = flip; li.append(button); list.append(li);
    return { li, button };
  };
  const rows = LAYERS.map((layer) => {
    const { li, button } = row(layer, NAME[layer], () => { const { on } = current().sound; set({ on: on.includes(layer) ? on.filter((l) => l !== layer) : [...on, layer] }); });
    const more = document.createElement('div'), slide = document.createElement('input');
    more.className = 'more';
    Object.assign(slide, { type: 'range', min: '5', max: '100', ariaLabel: `ความดัง${NAME[layer][0]}` });
    slide.oninput = () => set({ loud: { ...current().sound.loud, [layer]: Number(slide.value) / 100 } });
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
    for (const r of rows) {
      const on = sound.on.includes(r.layer), loud = Math.round(sound.loud[r.layer] * 100);
      r.button.ariaChecked = String(on); r.more.hidden = !on;
      if (r.slide.value !== String(loud)) r.slide.value = String(loud);
      r.slide.style.setProperty('--at', `${((loud - 5) / 95) * 100}%`);
      for (const { beat, b } of r.beats) b.ariaPressed = String(beat === sound.beat);
    }
    bell.ariaChecked = String(!muted);
    $('sound-icon').setAttribute('href', muted && !sound.on.length ? '#i-mute' : '#i-sound');
  };
}
