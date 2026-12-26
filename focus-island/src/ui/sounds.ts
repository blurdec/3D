import { began, ctx } from '../chime';
import type { Settings } from '../save';
import { BEATS, BLENDS, blend, flip, isOn, KEPT, keepBlend, LAYERS, onLoad, SLIDES, stateOf, type Beat, type BlendId, type Layer, type Slide, type Sound } from '../sound';
import { $, esc, icon, swap } from './dom';
import { toast } from './toast';

export const NAME: Record<Layer, readonly [name: string, about: string, icon: string]> = {
  waves: ['คลื่นทะเล', 'ซัดเข้าฝั่งช้าๆ', 'waves'],
  rain: ['ฝนโปรย', 'เบาและนุ่ม', 'rain'],
  window: ['ฝนริมหน้าต่าง', 'กระทบกระจกข้างโต๊ะ', 'window'],
  garden: ['ฝนในสวน', 'หยดลงบนใบไม้', 'garden'],
  far: ['ฝนไกลๆ', 'ตกอยู่อีกฟากเกาะ', 'far'],
  river: ['ลำธาร', 'น้ำไหลเอื่อยๆ', 'river'],
  aqua: ['ใต้น้ำ', 'ทุ้มๆ เหมือนตู้ปลา', 'aqua'],
  forest: ['ป่าบนเกาะ', 'ลมผ่านใบไม้กับนก', 'forest'],
  birds: ['นกยามเช้า', 'ร้องรับแดดแรก', 'birds'],
  night: ['คืนฤดูร้อน', 'จิ้งหรีดเบาๆ', 'moon'],
  wind: ['สายลม', 'พัดเป็นระลอก', 'wind'],
  snow: ['เดินบนหิมะ', 'ย่ำช้าๆ', 'snow'],
  fire: ['เตาผิง', 'ไฟปะทุเบาๆ', 'fire'],
  cafe: ['ร้านกาแฟ', 'คนคุยกันอยู่ไกลๆ', 'cafe'],
  library: ['ห้องสมุด', 'เงียบแต่ไม่เหงา', 'book'],
  beat: ['คลื่นสมาธิ', 'ต้องใส่หูฟังสองข้าง', 'beat'],
  white: ['เสียงขาว', 'ซ่าๆ กลบเสียงแหลม', 'noise'],
  pink: ['เสียงชมพู', 'นุ่มกว่าเสียงขาว', 'noise'],
  brown: ['เสียงน้ำตาล', 'ทุ้มลึก', 'noise'],
  music: ['ดนตรีเบาๆ', 'คอร์ดยาวๆ เล่นแทนเพลงประจำเกาะ', 'keys'],
};
export const SHELVES: readonly (readonly [name: string, layers: readonly Layer[]])[] = [
  ['ฝน', ['rain', 'window', 'garden', 'far']], ['ทะเลกับสายน้ำ', ['waves', 'river', 'aqua']], ['ป่ากับท้องฟ้า', ['forest', 'birds', 'night', 'wind', 'snow']],
  ['ในบ้านในเมือง', ['fire', 'cafe', 'library']], ['เสียงนิ่งกับดนตรี', ['beat', 'white', 'pink', 'brown', 'music']],
];
const BEAT: Record<Beat, string> = { alpha: 'สบายๆ', beta: 'ตั้งใจ', gamma: 'จดจ่อ' };
const BLEND: Record<BlendId, string> = { rainy: 'อ่านหนังสือวันฝนตก', seaside: 'ริมทะเล', cafe: 'คาเฟ่อุ่นๆ', morning: 'เช้าในป่า', midnight: 'อ่านดึก', silent: 'เงียบสนิท' };
const SLIDE: Record<Slide, readonly [name: string, icon: string]> = { all: ['ทั้งหมด', 'sound'], music: ['ดนตรีกับเพลง', 'music'], nature: ['เสียงบรรยากาศ', 'waves'], game: ['เสียงในเกม', 'gift'], pet: ['เสียงน้อง', 'paw'], bell: ['เสียงเตือน', 'bell'] };
/** How long a sound plays when it is only tried. */
const TASTE = 10_000;

/** The sound window: whole mixes to pick, the sounds in the mix with a slider each, and every sound there is. And the song's button, always in sight. */
export function setupSounds(current: () => Settings, change: (next: Partial<Settings>) => void, again: () => void): { paint: () => void; /** The one sound that is heard by itself now. */ alone: () => Layer | undefined } {
  const box = $('sounds'), note = $<HTMLButtonElement>('song'), sound = (): Sound => current().sound, set = (next: Partial<Sound>): void => change({ sound: { ...sound(), ...next } });
  let one: { layer: Layer; solo: boolean } | undefined, timer = 0;
  const only = (next: typeof one): void => { clearTimeout(timer); one = next; if (next && !next.solo) timer = window.setTimeout(() => only(undefined), TASTE); paint(); again(); };
  const row = (id: string, [name, about]: readonly [string, string], flipped: () => void, into: Element): { li: HTMLLIElement; button: HTMLButtonElement } => {
    const li = document.createElement('li'), button = document.createElement('button');
    button.type = 'button'; button.className = 'switch'; button.setAttribute('role', 'switch');
    button.innerHTML = `<i class="dot">${icon(id)}</i><span>${name}<small>${about}</small></span><i class="flip"></i>`;
    button.onclick = flipped; li.append(button); into.append(li);
    return { li, button };
  };
  /** A slider for how loud, up to 100. */
  const slider = (name: string, slid: (loud: number) => void, min = 5): HTMLInputElement => {
    const slide = document.createElement('input');
    Object.assign(slide, { type: 'range', min: String(min), max: '100', ariaLabel: `ความดัง${name}` });
    slide.oninput = () => slid(Number(slide.value) / 100);
    return slide;
  };
  const show = (slide: HTMLInputElement, loud: number): void => {
    const v = Math.round(loud * 100), min = Number(slide.min);
    if (slide.value !== String(v)) slide.value = String(v);
    slide.style.setProperty('--at', `${((v - min) / (100 - min)) * 100}%`);
  };

  const singing = (): boolean => sound().song.on && !sound().hush;
  const flipSong = (): void => set(sound().hush ? { hush: false, song: { ...sound().song, on: true } } : { song: { ...sound().song, on: !sound().song.on } });
  // The tap that first lets the page make a sound starts the song. It must not turn it off again.
  note.onclick = () => { if (!singing() || performance.now() - began > 700) flipSong(); };
  const hush = row('mute', ['ปิดเสียงทั้งหมด', 'เงียบทั้งเกาะ รวมเสียงเตือน'], () => set({ hush: !sound().hush }), $('song-row')).button;
  const song = row('music', ['เพลงประจำเกาะ', 'กล่องดนตรีเบาๆ เล่นตั้งแต่เข้าเว็บ'], flipSong, $('song-row')), quiet = document.createElement('div'), songLoud = slider('เพลงประจำเกาะ', (loud) => set({ song: { ...sound().song, loud } }));
  quiet.className = 'more'; quiet.append(songLoud); song.li.append(quiet);

  /* The mix: one line for every sound, shown while it is in. */
  const lines = LAYERS.map((layer) => {
    const [name] = NAME[layer], li = document.createElement('li'), slide = slider(name, (loud) => set({ loud: { ...sound().loud, [layer]: loud } }));
    li.innerHTML = `<div class="line"><i class="dot">${icon(NAME[layer][2])}</i><b>${name}</b><button type="button" class="solo" aria-pressed="false">เดี่ยว</button><button type="button" class="off" aria-label="เอา${name}ออก">${icon('close')}</button></div>`;
    const solo = li.querySelector<HTMLButtonElement>('.solo')!, more = document.createElement('div');
    solo.setAttribute('aria-label', `ฟัง${name}อย่างเดียว`); solo.onclick = () => only(one?.solo && one.layer === layer ? undefined : { layer, solo: true });
    li.querySelector<HTMLButtonElement>('.off')!.onclick = () => { if (one?.layer === layer) only(undefined); change({ sound: flip(sound(), layer) }); };
    more.className = 'more';
    const beats = layer !== 'beat' ? [] : (Object.keys(BEATS) as Beat[]).map((beat) => {
      const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${BEAT[beat]}<small>${BEATS[beat]} Hz</small>`;
      b.onclick = () => set({ beat });
      return { beat, b };
    });
    if (beats.length) { const pick = document.createElement('div'); pick.className = 'pick'; pick.append(...beats.map((x) => x.b)); more.append(pick); }
    more.append(slide); li.append(more); $('mix-list').append(li);
    return { layer, li, solo, slide, beats };
  });
  const form = $<HTMLFormElement>('mix-keep'), field = form.querySelector('input')!;
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = field.value.trim().slice(0, 24), had = sound().kept;
    if (!name) { field.focus(); return; }
    if (had.length >= KEPT && !had.some((k) => k.name === name)) { toast(`เก็บได้ ${KEPT} ชุด ลบชุดเก่าก่อนนะ`); return; }
    change({ sound: keepBlend(sound(), name) }); field.value = ''; field.blur(); toast(`เก็บชุด “${name}” แล้ว`);
  };

  /* Every sound there is. */
  const cards: { layer: Layer; el: HTMLElement; main: HTMLButtonElement; small: HTMLElement; taste: HTMLButtonElement; mark: HTMLButtonElement }[] = [];
  const card = (layer: Layer): HTMLElement => {
    const [name, about, id] = NAME[layer], el = document.createElement('div');
    el.className = 'reel';
    el.innerHTML = `<button type="button" class="main"><i class="dot">${icon(id)}</i><span>${name}<small>${about}</small></span></button><button type="button" class="taste" aria-label="ลองฟัง${name}">${icon('play')}</button><button type="button" class="mark" aria-label="ปักดาว${name}">${icon('star')}</button>`;
    const [main, taste, mark] = el.querySelectorAll('button') as unknown as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
    main.onclick = () => { if (one) only(undefined); change({ sound: { ...flip(sound(), layer), hush: false } }); };
    taste.onclick = () => { if (sound().hush) set({ hush: false }); only(one?.layer === layer && !one.solo ? undefined : { layer, solo: false }); };
    mark.onclick = () => { const { fond } = sound(); set({ fond: fond.includes(layer) ? fond.filter((l) => l !== layer) : [...fond, layer] }); };
    cards.push({ layer, el, main, small: el.querySelector('small')!, taste, mark });
    return el;
  };
  const shelf = (name: string, layers: readonly Layer[]): { el: HTMLElement; fill: (l: readonly Layer[]) => void } => {
    const el = document.createElement('section'), grid = document.createElement('div'); let had = '';
    el.innerHTML = `<h4>${name}</h4>`; grid.className = 'tapes'; el.append(grid); $('sound-list').append(el);
    const fill = (l: readonly Layer[]): void => { if (had === String(l)) return; for (const c of [...grid.children]) cards.splice(cards.findIndex((x) => x.el === c), 1); grid.replaceChildren(...l.map(card)); had = String(l); el.hidden = !l.length; };
    fill(layers); el.hidden = !layers.length;
    return { el, fill };
  };
  const fond = shelf('ปักดาวไว้', []), last = shelf('เพิ่งฟัง', []);
  for (const [name, layers] of SHELVES) shelf(name, layers);

  const slides = SLIDES.map((k) => {
    const li = document.createElement('li'), [name, id] = SLIDE[k], slide = slider(name, (v) => set({ slides: { ...sound().slides, [k]: v } }), 0);
    li.innerHTML = `${icon(id)}<span>${name}</span>`; li.className = 'more'; li.append(slide); $('slides').append(li);
    return { k, slide };
  });
  const bell = row('bell', ['เสียงเตือน', 'ดังเบาๆ เมื่อครบรอบ'], () => change({ muted: !current().muted }), $('bell-row')).button;

  $('blends').onclick = (e) => {
    const d = (e.target as Element).closest<HTMLElement>('button')?.dataset; if (!d) return;
    if (one) only(undefined);
    if (d.drop) { const gone = sound().kept.find((k) => k.name === d.drop); set({ kept: sound().kept.filter((k) => k !== gone) }); if (gone) toast(`ลบชุด “${gone.name}” แล้ว`, { label: 'เอากลับ', run: () => set({ kept: [...sound().kept, gone].slice(-KEPT) }) }); return; }
    if (d.blend) change({ sound: blend(sound(), BLENDS[d.blend as BlendId], d.blend === 'silent') });
    const mine = d.mine && sound().kept.find((k) => k.name === d.mine); if (mine) change({ sound: blend(sound(), mine) });
  };
  box.addEventListener('toggle', () => { if (one && !box.matches(':popover-open')) only(undefined); });

  let blends = '';
  function paint(): void {
    const s = sound(), { muted } = current();
    note.ariaPressed = song.button.ariaChecked = String(singing()); quiet.hidden = !singing(); show(songLoud, s.song.loud); hush.ariaChecked = String(s.hush);
    fond.fill(s.fond); last.fill(s.last.filter((l) => !s.fond.includes(l) && !s.on.includes(l)));
    for (const { layer, li, solo, slide, beats } of lines) {
      li.hidden = !s.on.includes(layer); show(slide, s.loud[layer]);
      solo.ariaPressed = String(!!one?.solo && one.layer === layer);
      for (const { beat, b } of beats) b.ariaPressed = String(beat === s.beat);
    }
    $('mix-none').hidden = s.on.length > 0; form.hidden = !s.on.length;
    for (const { layer, main, small, taste, mark } of cards) {
      const state = stateOf(layer), tasting = !!one && !one.solo && one.layer === layer, words = state === 'loading' ? 'กำลังโหลด' : state === 'failed' ? 'โหลดไม่ได้ ลองใหม่เมื่อมีเน็ต' : NAME[layer][1];
      main.ariaPressed = String(s.on.includes(layer)); mark.ariaPressed = String(s.fond.includes(layer)); taste.ariaPressed = String(tasting);
      if (small.textContent !== words) small.textContent = words;
      const use = taste.querySelector('use')!, to = tasting ? '#i-pause' : '#i-play'; if (use.getAttribute('href') !== to) use.setAttribute('href', to);
    }
    for (const { k, slide } of slides) show(slide, s.slides[k]);
    bell.ariaChecked = String(!muted);
    const html = (Object.keys(BLENDS) as BlendId[]).map((k) => `<button type="button" data-k="${k}" data-blend="${k}" aria-pressed="${k === 'silent' ? !s.on.length && !s.song.on : isOn(s, BLENDS[k])}">${BLEND[k]}</button>`).join('')
      + s.kept.map((k) => `<span class="mine"><button type="button" data-k="m:${esc(k.name)}" data-mine="${esc(k.name)}" aria-pressed="${isOn(s, k)}">${esc(k.name)}</button><button type="button" class="off" data-drop="${esc(k.name)}" aria-label="ลบชุด ${esc(k.name)}">${icon('close')}</button></span>`).join('');
    if (html !== blends) { blends = html; swap($('blends'), html); }
  }
  onLoad(() => paint());
  return { paint, alone: () => one?.layer };
}

/** Where the browser holds the song back until the first tap, the page says so until it plays. Where it may play at once, nobody sees this. */
export function hintSong(on: () => boolean): void {
  const hint = $('song-hint'), see = (): void => { hint.hidden = !ctx || ctx.state === 'running' || !on(); };
  // Starting takes a moment, also where it is allowed.
  setTimeout(see, 1000); ctx?.addEventListener('statechange', see);
}
