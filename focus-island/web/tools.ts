import { academic } from './academic';
/* The free tools at work. The sounds are those of the game (src/sound.ts), and come only when someone taps them. */
import { chime, unlock } from '../src/chime';
import { hear, onLoad, stateOf, type Layer } from '../src/sound';

const $ = <T extends Element = HTMLElement>(q: string, from: ParentNode): T => from.querySelector<T>(q)!;
const all = <T extends Element = HTMLElement>(q: string, from: ParentNode): T[] => [...from.querySelectorAll<T>(q)];
const store = {
  get<T>(name: string): T | undefined { try { return JSON.parse(localStorage.getItem(`focus-island-free:${name}`) ?? 'null') as T ?? undefined; } catch { return undefined; } },
  set(name: string, v: unknown): void { try { if (v === undefined) localStorage.removeItem(`focus-island-free:${name}`); else localStorage.setItem(`focus-island-free:${name}`, JSON.stringify(v)); } catch { /* a private window keeps nothing */ } },
};
const two = (n: number): string => String(n).padStart(2, '0');
export const clock = (ms: number): string => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600); return `${h ? `${h}:` : ''}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
export const today = (now = new Date()): string => `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;

function mixer(box: HTMLElement): void {
  const rows = all('[data-layer]', box), on = new Set<Layer>(), layer = (li: HTMLElement): Layer => li.dataset.layer as Layer, pull = (li: HTMLElement): HTMLInputElement => $<HTMLInputElement>('input', li), say = $('[data-say]', box), stop = $<HTMLButtonElement>('[data-stop]', box), off = $<HTMLSelectElement>('[data-off]', box);
  let ends = 0;
  const play = (): void => hear(Object.fromEntries(rows.filter((li) => on.has(layer(li))).map((li) => [layer(li), Number(pull(li).value) / 100])));
  const paint = (): void => {
    for (const li of rows) { const l = layer(li), is = on.has(l), state = is ? stateOf(l) : ''; li.classList.toggle('on', is); li.classList.toggle('busy', state === 'loading'); $('button', li).setAttribute('aria-pressed', String(is)); pull(li).style.setProperty('--at', `${pull(li).value}%`); }
    const states = [...on].map(stateOf); say.textContent = states.includes('failed') ? box.dataset.failed! : states.includes('loading') ? box.dataset.loading! : ''; stop.disabled = !on.size;
  };
  const go = (): void => { unlock(play); play(); paint(); };
  const time = (): void => { clearTimeout(ends); if (on.size && Number(off.value)) ends = window.setTimeout(() => { on.clear(); go(); }, Number(off.value) * 60_000); };
  onLoad(paint);
  for (const li of rows) {
    $('button', li).addEventListener('click', () => { const l = layer(li); if (on.has(l) && stateOf(l) !== 'failed') on.delete(l); else on.add(l); go(); time(); });
    pull(li).addEventListener('input', () => { if (on.has(layer(li))) play(); paint(); });
  }
  for (const b of all('[data-blend]', box)) b.addEventListener('click', () => { on.clear(); for (const part of b.dataset.blend!.split(' ')) { const [l, loud] = part.split(':') as [Layer, string], li = rows.find((x) => layer(x) === l); if (li) { on.add(l); pull(li).value = loud; } } go(); time(); });
  stop.addEventListener('click', () => { on.clear(); go(); time(); });
  off.addEventListener('change', time);
  paint();
}

/** What is kept while a round runs. `ends` is the moment it is over, `held` what was left when it was paused. */
interface Round { len: string; phase: 'focus' | 'rest'; n: number; ends?: number; held?: number; from?: number; past?: number; what?: string }
function timer(box: HTMLElement): void {
  const kind = box.dataset.kind!, words = JSON.parse(box.dataset.words!) as Record<string, string>, digits = $('[data-digits]', box), phase = $('[data-phase]', box), go = $<HTMLButtonElement>('[data-go]', box), end = $('[data-end]', box), after = $('[data-after]', box), picks = all<HTMLButtonElement>('[data-len]', box), title = document.title;
  const MOST = 6 * 3_600_000, first = picks.find((p) => p.getAttribute('aria-pressed') === 'true')!.dataset.len!;
  const key = box.closest('#practice') ? 'practice' : kind;
  const kept = store.get<Round>(key);
  let r: Round = kept && picks.some((p) => p.dataset.len === kept.len) ? kept : { len: first, phase: 'focus', n: 0 }, tick = 0, spoke = 0;
  const [f, b] = [0, 1].map((i) => () => Number(r.len.split('/')[i])) as [() => number, () => number], up = (): boolean => f() === 0, long = (): boolean => kind === 'pomodoro' && r.n > 0 && r.n % 4 === 0;
  const whole = (): number => (r.phase === 'focus' ? f() : long() ? 15 : b()) * 60_000, running = (): boolean => r.ends !== undefined || r.from !== undefined, begun = (): boolean => running() || r.held !== undefined || !!r.past;
  const past = (): number => Math.min(MOST, (r.past ?? 0) + (r.from === undefined ? 0 : Date.now() - r.from)), left = (): number => (r.ends !== undefined ? r.ends - Date.now() : r.held ?? whole());
  const keep = (): void => store.set(key, r);
  const mate = $<HTMLImageElement>('[data-pal]', box) as HTMLImageElement | null, talk = $('[data-talk]', box) as HTMLElement | null, lines = (n: string): string[] => JSON.parse($(`[data-lines=${n}]`, box).textContent!) as string[], who = (): string => $<HTMLInputElement>('[name=mate]:checked', box).value;
  let gesture = '';
  const pose = (): void => { if (!mate) return; const want = `/i/${who()}-${running() ? (r.phase === 'focus' ? 'read' : 'snack') : gesture || (r.phase === 'rest' ? 'cheer' : 'wave')}.webp`; if (!mate.src.endsWith(want)) mate.src = want; };
  if (mate && talk) {
    const thai = document.documentElement.lang.startsWith('th');
    const phrases: Record<string, string[]> = {
      wave: thai ? ['วันนี้อ่านอะไรด้วยกันดี', 'ดีใจที่ได้เจอนะ'] : ['What shall we read?', 'Happy to see you!'],
      snack: thai ? ['อร่อยจัง ขอบคุณนะ', 'พักดื่มน้ำบ้างนะ'] : ['Yum, thank you!', 'How about a sip of water?'],
      sleep: thai ? ['งีบสักนิดนะ'] : ['Time for a nap.'],
      read: lines('read'),
    };
    const greet = (action: string): void => {
      if (running()) return;
      gesture = action;
      const options = phrases[action]!;
      talk.textContent = options[Math.floor(Math.random() * options.length)]!;
      pose();
    };
    $('[data-greet]', box).onclick = () => greet('wave');
    for (const button of all('[data-pose]', box)) button.onclick = () => greet(button.dataset.pose!);
    for (const friend of document.querySelectorAll<HTMLElement>('[data-friend]')) {
      friend.addEventListener('click', () => {
        if (!running()) $<HTMLInputElement>(`[name=mate][value="${friend.dataset.friend}"]`, box).click();
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !begun() && r.phase === 'focus' && box.getBoundingClientRect().top < innerHeight) greet('wave');
    });
  }
  const paint = (): void => {
    if (mate) for (const button of all<HTMLButtonElement>('[data-pose], [data-greet]', box)) button.disabled = running();
    digits.textContent = clock(up() ? past() : left()); phase.textContent = r.phase === 'focus' ? words.focus! : long() ? words.long! : words.rest!; box.classList.toggle('rest', r.phase === 'rest'); box.classList.toggle('run', running());
    $('span', go).textContent = running() ? words.hold! : begun() ? words.on! : words.go!; $('use', go).setAttribute('href', `/i/icons.svg#i-${running() ? 'pause' : 'play'}`);
    end.hidden = !begun(); for (const p of picks) { p.setAttribute('aria-pressed', String(p.dataset.len === r.len)); p.disabled = begun(); }
    all('.dots i', box).forEach((d, i) => d.classList.toggle('on', i < (r.phase === 'rest' && r.n % 4 === 0 ? 4 : r.n % 4)));
    document.title = running() ? `${digits.textContent} · ${phase.textContent}` : title; pose();
  };
  const tell = (text: string): void => { after.textContent = text; after.hidden = !text; };
  const done = (): void => {
    const was = r.phase; chime(was === 'focus' ? 'focus' : 'rest');
    if (was === 'focus') { note(f()); r = { len: r.len, phase: b() ? 'rest' : 'focus', n: r.n + 1, ...(r.what && { what: r.what }) }; tell(words.round!); if (talk) talk.textContent = lines('done')[r.n % 2]!; } else { r = { len: r.len, phase: 'focus', n: r.n, ...(r.what && { what: r.what }) }; tell(words.over!); }
    keep();
  };
  const beat = (): void => {
    if (r.ends !== undefined && r.ends <= Date.now()) done();
    if (up() && past() >= MOST) stop();
    if (talk && running() && r.phase === 'focus' && Date.now() - spoke > 90_000) { const say = lines('read'); talk.textContent = say[Math.floor(Date.now() / 90_000) % say.length]!; spoke = Date.now(); }
    paint(); clearInterval(tick); if (running()) tick = window.setInterval(beat, 500);
  };
  const stop = (): void => { if (up() && past() >= 60_000) note(Math.round(past() / 60_000)); r = { len: r.len, phase: 'focus', n: 0, ...(r.what && { what: r.what }) }; keep(); };
  // The list of today, for the study timer.
  interface Done { day: string; all: [what: string, min: number][] }
  const book = $('[data-book]', box) as HTMLElement | null, subject = $<HTMLInputElement>('[name=subject]', box) as HTMLInputElement | null, day = (): Done => { const d = store.get<Done>('today'); return d?.day === today() && Array.isArray(d.all) ? d : { day: today(), all: [] }; };
  const span = (m: number): string => (m >= 60 ? `${Math.floor(m / 60)} ${words.hour} ${m % 60 ? `${m % 60} ${words.min}` : ''}`.trim() : `${m} ${words.min}`);
  function note(min: number): void { if (!book) return; const d = day(), what = r.what || words.none!, had = d.all.find(([w]) => w === what); if (had) had[1] += min; else d.all.push([what, min]); store.set('today', d); list(); }
  function list(): void { if (!book) return; const d = day(); book.hidden = !d.all.length; $('[data-total]', book).textContent = `${words.total} ${span(d.all.reduce((n, [, m]) => n + m, 0))}`; $('ul', book).replaceChildren(...d.all.map(([what, m]) => { const li = document.createElement('li'), t = document.createElement('b'); t.textContent = what; li.append(t, ` ${span(m)}`); return li; })); }
  if (subject) { subject.value = r.what ?? ''; subject.addEventListener('input', () => { r.what = subject.value.trim(); keep(); }); }
  go.addEventListener('click', () => {
    gesture = '';
    unlock(); tell('');
    if (r.ends !== undefined) { r.held = left(); delete r.ends; } else if (r.from !== undefined) { r.past = past(); delete r.from; } else if (up()) r.from = Date.now(); else { r.ends = Date.now() + left(); delete r.held; }
    spoke = 0; keep(); beat();
  });
  end.addEventListener('click', () => { stop(); tell(''); beat(); });
  for (const p of picks) p.addEventListener('click', () => { r = { len: p.dataset.len!, phase: 'focus', n: 0, ...(r.what && { what: r.what }) }; keep(); tell(''); paint(); });
  if (book) $('[data-clear]', book).addEventListener('click', () => { store.set('today', undefined); list(); });
  if (mate) { const had = store.get<string>('mate'), input = all<HTMLInputElement>('[name=mate]', box); for (const i of input) { if (i.value === had) i.checked = true; i.addEventListener('change', () => { store.set('mate', i.value); pose(); mate.classList.remove('hop'); void mate.offsetWidth; mate.classList.add('hop'); }); } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) beat(); });
  list(); beat();
}

export interface Course { name: string; parts: number; exam: string }
export type Slot = readonly [name: string, part: number | 'review' | 'exam'];
/** Spreads the chapters over the days someone can study, the nearest exam first, with about a fifth of the days before each exam left for going over it again. */
export function spread(courses: readonly Course[], days: ReadonlySet<number>, start: string): Map<string, Slot[]> {
  const plan = new Map<string, Slot[]>(), put = (day: string, s: Slot): void => { plan.set(day, [...(plan.get(day) ?? []), s]); }, step = (day: string, n: number): string => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const load = (day: string): number => (plan.get(day) ?? []).filter(([, p]) => typeof p === 'number').length;
  for (const { name, parts, exam } of [...courses].sort((a, b) => a.exam.localeCompare(b.exam))) {
    let free: string[] = []; const before: string[] = [];
    for (let d = start; d < exam && before.length < 400; d = step(d, 1)) { before.push(d); if (days.has(new Date(`${d}T00:00:00Z`).getUTCDay())) free.push(d); }
    // With no day of the chosen ones before the exam, any day has to do.
    if (!free.length) free = before.length ? before : [start];
    const back = free.length < 3 ? 0 : Math.max(1, Math.round(free.length / 5)), learn = free.slice(0, free.length - back);
    // Each chapter goes to its place in the row of days, moved to a quieter day beside it if there is one. The order stays.
    let from = 0;
    for (let i = 0; i < parts; i++) {
      const goal = Math.max(from, Math.floor((i * learn.length) / parts)), end = Math.max(goal, Math.ceil(((i + 1) * learn.length) / parts) - 1); let at = goal;
      for (let j = goal; j <= end; j++) if (load(learn[j]!) < load(learn[at]!)) at = j;
      put(learn[at]!, [name, i + 1]); from = at;
    }
    for (const d of free.slice(free.length - back)) put(d, [name, 'review']);
    put(exam, [name, 'exam']);
  }
  return new Map([...plan].sort(([a], [b]) => a.localeCompare(b)));
}

function planner(box: HTMLElement): void {
  const words = JSON.parse(box.dataset.words!) as Record<string, string>, rows = $<HTMLOListElement>('[data-rows]', box), form = $<HTMLFormElement>('form', box), wrong = $('[data-wrong]', box), out = $('[data-plan]', box), more = $<HTMLButtonElement>('[data-more]', box), lang = document.documentElement.lang === 'en' ? 'en-GB' : 'th-TH';
  interface Kept { courses: Course[]; days: number[] }
  const add = (c?: Partial<Course>): HTMLInputElement => {
    const li = document.createElement('li'), field = (label: string, name: string, set: Record<string, string | number>): HTMLInputElement => { const l = document.createElement('label'), i = document.createElement('input'); Object.assign(i as object, { name, ...set }); l.append(label, i); li.append(l); return i; };
    const name = field(words.subject!, 'name', { maxLength: 30, value: c?.name ?? '', autocomplete: 'off' }); field(words.parts!, 'parts', { type: 'number', min: '1', max: '60', value: String(c?.parts ?? 8), inputMode: 'numeric' }); field(words.exam!, 'exam', { type: 'date', min: today(new Date(Date.now() + 86_400_000)), value: c?.exam ?? '' });
    const x = Object.assign(document.createElement('button'), { type: 'button', className: 'drop', innerHTML: '<svg class="ic" aria-hidden="true"><use href="/i/icons.svg#i-close"/></svg>' }); x.setAttribute('aria-label', words.drop!); x.addEventListener('click', () => { li.remove(); if (!rows.children.length) add(); more.disabled = rows.children.length >= 10; }); li.append(x); rows.append(li); more.disabled = rows.children.length >= 10; return name;
  };
  const said = (day: string): string => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`)), part = ([name, p]: Slot): string => (p === 'review' ? `${words.review} ${name}` : p === 'exam' ? `${words.day} ${name}` : `${name} ${words.part} ${p}`);
  let text = '';
  const show = (k: Kept): void => {
    const plan = spread(k.courses, new Set(k.days), today()), busiest = Math.max(...[...plan.values()].map((s) => s.filter(([, p]) => typeof p === 'number').length));
    $('[data-table]', box).replaceChildren(...[...plan].map(([day, slots]) => { const li = document.createElement('li'), t = Object.assign(document.createElement('time'), { dateTime: day, textContent: said(day) }), ul = document.createElement('ul'); ul.append(...slots.map((s) => { const i = Object.assign(document.createElement('li'), { textContent: part(s), className: s[1] === 'exam' ? 'exam' : s[1] === 'review' ? 'review' : '' }); i.style.setProperty('--n', String(k.courses.findIndex((c) => c.name === s[0]) % 5)); return i; })); li.append(t, ul); return li; }));
    $('[data-note]', box).textContent = busiest > 3 ? words.full! : ''; text = [...plan].map(([day, slots]) => `${said(day)}: ${slots.map(part).join(', ')}`).join('\n'); out.hidden = false;
  };
  more.addEventListener('click', () => add().focus());
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const courses = [...rows.children].map((li): Course => ({ name: $<HTMLInputElement>('[name=name]', li).value.trim(), parts: Math.min(60, Math.max(0, Math.round(Number($<HTMLInputElement>('[name=parts]', li).value)))), exam: $<HTMLInputElement>('[name=exam]', li).value })).filter((c) => c.name || c.exam), days = all<HTMLInputElement>('[name=day]:checked', form).map((i) => Number(i.value));
    const why = !courses.length || courses.some((c) => !c.name || !c.exam || !c.parts) ? words.none! : courses.some((c) => c.exam <= today()) ? words.past! : ''; wrong.textContent = why; if (why) return;
    const k: Kept = { courses, days }; store.set('plan', k); show(k); out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
  $('[data-copy]', box).addEventListener('click', (e) => { const b = e.currentTarget as HTMLButtonElement, was = b.textContent; void navigator.clipboard.writeText(text).then(() => { b.textContent = words.copied!; setTimeout(() => { b.textContent = was; }, 1800); }, () => {}); });
  $('[data-print]', box).addEventListener('click', () => print());
  const had = store.get<Kept>('plan'), courses = (had?.courses ?? []).filter((c) => c.exam > today());
  if (courses.length) { for (const c of courses) add(c); for (const i of all<HTMLInputElement>('[name=day]', form)) i.checked = had!.days.includes(Number(i.value)); show({ courses, days: had!.days }); } else add();
}

const TOOLS: Record<string, (box: HTMLElement) => void> = { mixer, timer, planner, join: academic, exam: academic, grades: academic };
export function wake(): void { for (const box of all('[data-tool]', document)) TOOLS[box.dataset.tool!]?.(box); }
