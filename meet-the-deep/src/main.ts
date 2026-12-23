import { heightForScroll, measure, metresAt, pressureAt, type Anchor } from './dive';
import { onLang, ui, type Notice } from './lang';
import { sound, startSound } from './sound';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const root = document.documentElement;
const params = new URLSearchParams(location.search);
/** Less motion: the water and animals still move, the camera only goes where you scroll. */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('still');
const beats = [...document.querySelectorAll<HTMLElement>('.beat')];
const copies = beats.map((b) => b.querySelector<HTMLElement>('.copy')!);
const FLOOR = 6000;
const place = (d: number) => Math.sqrt(Math.min(1, Math.max(0, d / FLOOR)));

/* ---- depth readout and ruler ---- */
const gauge = $('gauge'), depthEl = $('depth'), pressEl = $('press'), needle = $('needle'), ruler = $('ruler');
const stops: [number, string][] = [[0, 'surface'], [200, 'twilight'], [1000, 'midnight'], [4000, 'abyss'], [6000, 'floor']];
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
let anchors: Anchor[] = [];
let rulerHeight = 0, topFade = 0, rides = false;
const links = stops.map(([d, id]) => {
  const a = document.createElement('a');
  a.href = `#${id}`; a.style.top = `${place(d) * 100}%`;
  ruler.append(a); return a;
});
onLang(() => links.forEach((a, i) => {
  const t = ui(), name = t.stops[i]!, d = nf.format(stops[i]![0]);
  a.textContent = `${name} ${d} ${t.m}`; a.setAttribute('aria-label', t.goTo(name, d));
}));
let shown = -1;
let near = -1;
function readout(m: number): void {
  const at = place(m) * rulerHeight, y = `translateY(${at.toFixed(2)}px)`;
  needle.style.transform = y; if (rides) gauge.style.transform = y;
  root.classList.toggle('dived', m > 1.5);
  // The number travels down the line; a zone name steps aside while it passes.
  if (rides) { let n = 0; stops.forEach(([d], i) => { const gap = place(d) * rulerHeight - at; if (gap > -58 && gap < 84) n |= 1 << i; }); if (n !== near) { near = n; links.forEach((a, i) => a.classList.toggle('aside', !!(n >> i & 1))); } }
  const r = Math.round(m); if (r === shown) return; shown = r;
  depthEl.textContent = nf.format(r); pressEl.textContent = nf.format(pressureAt(m));
  let cur = 0; stops.forEach(([d], i) => { if (r >= d) cur = i; });
  links.forEach((a, i) => i === cur ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current'));
}

/* ---- text dissolves near the top and bottom of the screen ---- */
let boxes: { top: number; height: number }[] = [];
function dissolve(): void {
  const vh = innerHeight, y = scrollY;
  const hero = Math.max(0, 1 - y / (vh * 0.3));
  copies[0]!.style.opacity = String(hero); copies[0]!.style.visibility = hero ? '' : 'hidden';
  copies.forEach((c, i) => {
    if (i === 0) return;
    const b = boxes[i]!, top = b.top - y, near = top < vh && top + b.height > 0;
    if (!near) return;
    c.style.setProperty('--a', `${(topFade - top).toFixed(1)}px`);
    c.style.setProperty('--b', `${(vh * 0.97 - top).toFixed(1)}px`);
  });
}
function remeasure(): void {
  const phone = innerWidth <= 720;
  anchors = measure(beats, phone ? 0.6 : 0.5);
  boxes = copies.map((c) => { const r = c.getBoundingClientRect(); return { top: r.top + scrollY, height: r.height }; });
  rulerHeight = ruler.clientHeight; rides = !phone; if (phone) gauge.style.transform = '';
  topFade = phone ? gauge.getBoundingClientRect().bottom : 0;
  dissolve();
}

/** Text can change size (fonts arriving, the source list opening) without the page changing height. */
function watchLayout(fit: () => void): void {
  const ro = new ResizeObserver(fit);
  for (const c of copies) ro.observe(c);
}

/* ---- jump links glide through the water instead of cutting ---- */
let glide = 0;
const stopGlide = () => { cancelAnimationFrame(glide); glide = 0; };
for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(e, stopGlide, { passive: true });
function go(id: string): void {
  const i = beats.findIndex((b) => b.id === id); if (i < 0) return;
  const from = scrollY, to = Math.max(0, anchors[i === 0 ? 0 : i + 1]!.at), h = beats[i]!.querySelector<HTMLElement>('h1,h2,h3')!;
  const arrive = () => { h.tabIndex = -1; h.focus({ preventScroll: true }); };
  stopGlide();
  if (still || root.classList.contains('flat')) { scrollTo({ top: to, behavior: 'instant' }); arrive(); return; }
  const time = Math.min(4600, 1100 + Math.abs(to - from) * 0.24), t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - t0) / time)), s = t * t * t * (t * (t * 6 - 15) + 10);
    scrollTo({ top: from + (to - from) * s, behavior: 'instant' });
    if (t < 1) glide = requestAnimationFrame(step); else { glide = 0; arrive(); }
  };
  glide = requestAnimationFrame(step);
}
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a) return;
  e.preventDefault(); go(a.hash.slice(1));
});

/* ---- sound ---- */
const mute = $<HTMLButtonElement>('sound');
if (sound.supported) {
  const show = () => {
    const t = sound.on ? ui().mute : ui().unmute; mute.setAttribute('aria-label', t); mute.title = t;
    mute.classList.toggle('stopped', !sound.on && !sound.waiting); root.classList.toggle('waiting', sound.waiting);
  };
  onLang(show); sound.onChange(show);
  mute.addEventListener('click', () => sound.set(!sound.on));
  startSound(mute); show();
} else mute.hidden = true;

function flat(why: Notice): void {
  root.classList.remove('ready', 'loading'); root.classList.add('flat');
  const n = $('notice'); n.hidden = false; onLang(() => { n.textContent = ui()[why]; });
  const tick = () => { const m = Math.max(0, metresAt(heightForScroll(anchors, scrollY))); readout(m); dissolve(); sound.follow(m, m > 0); };
  const fit = () => { remeasure(); tick(); };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', fit); document.fonts?.ready.then(fit);
  watchLayout(fit);
  fit();
}

function hasWebGL(): boolean {
  if (params.has('nowebgl')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch { return false; }
}

async function start(): Promise<void> {
  remeasure(); readout(Math.max(0, metresAt(heightForScroll(anchors, scrollY))));
  if (!hasWebGL()) { flat('noWebgl'); return; }
  root.classList.add('loading');
  const canvas = $<HTMLCanvasElement>('sea');
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); flat('lost'); });
  let raf = 0;
  const { Ocean } = await import('./world/ocean');
  const small = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, screen.width) < 760;
  let w = canvas.clientWidth, h = canvas.clientHeight;
  const began = performance.now();
  const words = () => (h > w ? ui().tall : ui().wide);
  await Promise.race([Promise.all([document.fonts?.load('700 100px "LINE Seed Sans TH"', 'Meet ดำ')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const sea = await Ocean.create(canvas, { small, still, title: words() }, w, h);
  const built = performance.now() - began;
  if (root.classList.contains('flat')) return;

  let dirty = true, last = performance.now();
  const fit = () => {
    // Use the canvas box (large viewport) so hiding the phone's address bar doesn't resize the scene.
    const nw = canvas.clientWidth, nh = canvas.clientHeight;
    if (nw !== w || nh !== h) { const was = h > w; w = nw; h = nh; if (h > w !== was) sea.setTitle(words()); sea.resize(w, h); }
    remeasure(); dirty = true;
  };
  watchLayout(fit);
  addEventListener('resize', fit); fit();
  document.fonts?.ready.then(fit);
  addEventListener('scroll', () => { dirty = true; }, { passive: true });
  if (!still) addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { sea.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); dirty = true; } });

  const pause = $<HTMLButtonElement>('pause');
  const name = () => { const t = sea.moving ? ui().pause : ui().play; pause.setAttribute('aria-label', t); pause.title = t; pause.classList.toggle('stopped', !sea.moving); };
  onLang(name);
  onLang(() => { sea.setTitle(words()); dirty = true; });
  pause.addEventListener('click', () => {
    sea.moving = !sea.moving; name();
  });

  const times: number[] = [];
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = (now - last) / 1000; last = now;
    if (dt <= 0) return;
    times.push(dt * 1000); if (times.length > 4000) times.shift();
    if (!sea.moving && !dirty && sea.settled) return; // nothing changed: leave the last frame up
    dirty = false;
    sea.dive(heightForScroll(anchors, scrollY)); sea.frame(dt); readout(sea.metres); dissolve(); sound.follow(sea.metres, sea.under);
  };
  sea.dive(heightForScroll(anchors, scrollY), true); sea.frame(0.016);
  await Promise.race([document.fonts?.ready, new Promise((r) => setTimeout(r, 1500))]);
  root.classList.remove('loading'); root.classList.add('ready');
  last = performance.now(); raf = requestAnimationFrame(loop);

  if (import.meta.env.DEV || params.has('stats')) Object.assign(window, { ocean: { sea, times, built, go, anchors: () => anchors } });
}

start().catch((e: unknown) => { console.error(e); flat('failed'); });
