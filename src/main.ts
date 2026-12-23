import '@fontsource/line-seed-sans-th/400.css';
import '@fontsource/line-seed-sans-th/700.css';
import '@fontsource/line-seed-sans-th/800.css';
import './styles.css';
import detailUrl from 'world-atlas/countries-10m.json?url';
import worldUrl from 'world-atlas/countries-50m.json?url';
import { arrange, filterQuakes, lastHour, PERIOD_DAYS, type Filter, type View } from './data/filter';
import type { Feed, Quake } from './data/quake';
import { FeedError, QuakeSource, REFRESH_MS } from './data/source';
import type { Globe } from './globe/globe';
import { insideFrame } from './globe/view';
import { lang, setLang, t, type Lang, type Messages } from './i18n';
import { readLink, writeLink } from './link';
import countries from './map/countries.json';
import { NEAR_KM, nearestProvince } from './near';
import { opening } from './opening';
import { PAST, PAST_FROM, quakeName } from './past';
import { formatClock, formatCount, formatDate, formatKm, formatMag, formatShortDay } from './text/format';
import { feedStatus, summary, type FeedState } from './text/messages';
import { countryName } from './text/place';
import { showCard } from './ui/card';
import { byId, el, rich } from './ui/dom';
import { mountFilters } from './ui/filters';
import { icon, type IconName } from './ui/icons';
import { mountLegend } from './ui/legend';
import { EventList } from './ui/list';
import { mountLanguages } from './ui/menu';
import { mountViews } from './ui/nav';
import { showStats } from './ui/stats';
import { mountTimeline } from './ui/timeline';

const RETRY_MS = 60_000;
/** The opening replay is short. Pressing play gives the slower one. */
const OPENING_SECONDS = 4.6;
/** From this many kilometres per pixel the names and borders of provinces are worth loading. */
const PROVINCES_FROM = 20;
const LANGUAGE_KEY = 'quake-globe.language';
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const narrow = window.matchMedia('(max-width: 899px)');

const link = readLink(location.search);
const source = new QuakeSource();
const stage = byId('stage');
const card = byId('card');
const stats = byId('stats');
const tooltip = byId('tooltip');

let filter: Filter = { period: link.period, minMag: link.minMag };
let view: View = link.view;
/** The event an opened link asks for, until it is on the page. */
let awaited = link.event;
/** A language in the address counts for this visit. Choosing another one in the menu replaces it. */
let linkedLang = link.lang;
let feed: Feed | null = null;
let shown: Quake[] = [];
/** An event from a link that the current list does not hold, for example an old one. */
let extra: Quake | null = null;
/** Past events cover each other on the map, so it shows one at a time: the last one chosen. */
let pastShown: Quake = PAST[0]!;
let plates = link.plates;
let selected: Quake | null = null;
let hovered: Quake | null = null;
let globe: Globe | null = null;
let state: FeedState = { kind: 'loading' };
let note: keyof Messages | null = 'globeLoading';
let timer = 0;
let opened = false;

setLang(link.lang ?? savedLanguage() ?? 'th');

const list = new EventList(
  byId('list'),
  (quake) => select(quake, { move: true, zoom: true }),
  (quake) => globe?.point(quake),
);
const timeline = mountTimeline({
  move: (at, length) => globe?.setPlay(at, length),
  play: (seconds) => {
    select(null, {});
    globe?.goRound(seconds);
  },
});
const fillLanguages = mountLanguages((next) => {
  linkedLang = null;
  setLang(next);
  try {
    localStorage.setItem(LANGUAGE_KEY, next);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
  paint();
});

function savedLanguage(): Lang | null {
  try {
    return readLink(`?lang=${localStorage.getItem(LANGUAGE_KEY)}`).lang;
  } catch {
    return null;
  }
}

// --- Texts --------------------------------------------------------------------------

for (const node of document.querySelectorAll<HTMLElement>('[data-icon]')) node.prepend(icon(node.dataset.icon as IconName));

/** Writes everything on the page in the chosen language. */
function paint(): void {
  const text = (key: string | undefined) => String(t()[key as keyof Messages]);
  document.documentElement.lang = lang() === 'zh' ? 'zh-Hans' : lang();
  document.title = t().title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', t().description);
  for (const node of document.querySelectorAll<HTMLElement>('[data-t]')) node.textContent = text(node.dataset.t);
  for (const node of document.querySelectorAll<HTMLElement>('[data-label]')) {
    node.setAttribute('aria-label', text(node.dataset.label));
    if (node instanceof HTMLButtonElement) node.title = text(node.dataset.label);
  }
  byId('about-text').replaceChildren(...t().aboutText.map((paragraph) => el('p', {}, ...rich(paragraph))));
  fillLanguages();
  mountViews(byId('views'), view, changeView);
  mountFilters(byId<HTMLFormElement>('filters'), filter, (next) => {
    filter = next;
    void refresh(true);
    remember();
  });
  mountLegend(byId('legend'));
  byId('plate-note').hidden = !plates;
  showNote();
  setStatus(state);
  if (view === 'past' || feed || state.kind === 'failed') showView(false);
  if (selected) openCard(selected);
  nameCountries();
  if (askedForProvinces) void nameProvinces();
  remember();
  setInset();
}

function changeView(next: View): void {
  view = next;
  opened = true;
  timeline.rest();
  extra = null;
  select(null, {});
  showView(true);
  paintStatus();
  if (next === 'past') select(PAST[0]!, { move: true, zoom: true });
  else if (next === 'near') globe?.goThailand(true);
  else globe?.goWorld();
  remember();
}

/** Keeps the address in step with the page, so it can be copied, reloaded and shared. */
function remember(): void {
  const address = writeLink({ ...filter, view, event: selected?.id ?? awaited, lang: linkedLang, plates });
  history.replaceState(null, '', location.pathname + address);
}

// --- Data ---------------------------------------------------------------------------

function setStatus(next: FeedState): void {
  state = next;
  paintStatus();
}

function paintStatus(): void {
  const root = byId('status');
  // The past events are saved with the page, so the state of the live feed says nothing about them.
  if (view === 'past') {
    root.dataset.kind = 'ready';
    document.body.removeAttribute('data-loading');
    root.replaceChildren(el('p', {}, t().pastFrom(formatDate(PAST_FROM))));
    return;
  }
  root.dataset.kind = state.kind;
  document.body.toggleAttribute('data-loading', state.kind === 'loading');
  const parts: Node[] = [el('p', {}, feedStatus(state))];
  if (state.kind === 'stale' || state.kind === 'failed') {
    const retry = el('button', { type: 'button' }, t().retry);
    retry.addEventListener('click', () => {
      retry.disabled = true;
      retry.textContent = t().retrying;
      void refresh(false);
    });
    parts.push(retry);
  }
  root.replaceChildren(...parts);
}

function show(next: Feed, startOver: boolean, again = false): void {
  if (next === feed && !startOver && !again) return;
  feed = next;
  if (view === 'past') return;
  fill(arrange(filterQuakes(next.quakes, filter, next.generated), view), next.generated, startOver, again);
}

/** Shows what the chosen view holds now. */
function showView(startOver: boolean): void {
  if (view === 'past') fill(PAST, PAST_FROM, startOver, true);
  else if (feed) show(feed, startOver, true);
  else clear();
}

/** The title of the view, its note, and which parts of the page it needs. */
function paintView(): void {
  byId('view-title').replaceChildren(el('span', {}, t()[view]));
  const note = view === 'near' ? t().nearNote : view === 'past' ? t().pastNote : '';
  byId('view-note').hidden = !note;
  byId('view-note').replaceChildren(...rich(note));
  stage.parentElement!.classList.toggle('past', view === 'past');
}

function fill(quakes: Quake[], until: number, startOver: boolean, again: boolean): void {
  shown = quakes;
  paintView();
  byId('summary').textContent = view === 'past' ? `${countedText()} ${t().quakes(formatCount(shown.length))}` : summary(filter, shown.length);
  if (view === 'past') stats.replaceChildren();
  else showStats(stats, shown, (quake) => select(quake, { move: true, zoom: true, scroll: true }));
  if (shown.length === 0) list.showMessage(t().empty, t().emptyHint);
  else list.setQuakes(shown, view, Date.now(), startOver);
  timeline.setQuakes(shown, filter.period, until, countedText());
  showOnGlobe();

  // USGS revises numbers, so refresh the open card. Close it when the event left the filter.
  if (selected && selected !== extra) {
    const same = shown.find((q) => q.id === selected!.id) ?? null;
    if (same && !again && JSON.stringify(same) === JSON.stringify(selected)) list.select(same.id, false);
    else select(same, {});
  }
  if (awaited) void openAwaited(awaited);
}

function countedText(): string {
  if (view === 'past') return t().pastCounted;
  return view === 'near' ? `${t().counted(filter.period)} ${t().nearRange(formatKm(NEAR_KM))}` : t().counted(filter.period);
}

/** Opens the event that the address asks for, from the list or else from USGS. */
async function openAwaited(id: string): Promise<void> {
  awaited = null;
  let quake = shown.find((q) => q.id === id) ?? null;
  if (!quake) {
    try {
      quake = extra = await source.event(id);
      showOnGlobe();
    } catch {
      toast(t().linkFailed);
      remember();
      // Open the page as if the link had named no event, unless the person has already moved on.
      link.event = null;
      opened = view !== link.view || selected !== null;
      if (view === 'past' && !selected) select(PAST[0]!, { move: true, zoom: true });
      openGlobe();
      return;
    }
  }
  select(quake, { move: true, zoom: true, scroll: true });
}

function showOnGlobe(): void {
  if (!globe) return;
  if (view === 'past') {
    byId('ripple-note').hidden = true;
    setInset();
    globe.setQuakes([pastShown], { from: pastShown.time, to: PAST_FROM });
    return openGlobe();
  }
  if (!feed) return openGlobe();
  const to = feed.generated;
  // The key explains the ripple only while something ripples.
  byId('ripple-note').hidden = lastHour(shown, to).length === 0;
  setInset();
  const all = extra && !shown.some((q) => q.id === extra!.id) ? [...shown, extra] : shown;
  globe.setQuakes(all, { from: to - PERIOD_DAYS[filter.period] * 86_400_000, to });
  openGlobe();
}

/** Once per visit: to Thailand, or a replay of real events in the order they happened. */
function openGlobe(): void {
  if (!globe || opened) return;
  const move = opening({ view, event: link.event, count: shown.length, calm: calm.matches });
  if (move === 'wait') return;
  opened = true;
  if (move === 'thailand') globe.goThailand(true);
  if (move === 'replay') {
    globe.enter(OPENING_SECONDS);
    timeline.play(OPENING_SECONDS);
  }
}

function clear(): void {
  feed = null;
  if (view === 'past') return;
  shown = [];
  select(null, {});
  paintView();
  byId('summary').textContent = '';
  stats.replaceChildren();
  list.showMessage(t().noData, '');
  timeline.setQuakes([], filter.period, Date.now(), countedText());
  byId('count').textContent = '–';
  globe?.setQuakes([], { from: 0, to: 1 });
}

/** Loads the current filter. `changed` is true when the person picked a different filter. */
async function refresh(changed: boolean): Promise<void> {
  window.clearTimeout(timer);
  const wanted = filter;
  const saved = source.saved(wanted);
  if (changed) {
    if (saved) show(saved, true);
    setStatus({ kind: 'loading' });
  }
  let wait = REFRESH_MS[wanted.period];
  try {
    const next = await source.load(wanted);
    if (wanted !== filter) return;
    show(next, changed && !saved);
    setStatus({ kind: 'ready', generated: next.generated });
  } catch (error) {
    if (wanted !== filter) return;
    const reason = error instanceof FeedError ? error.reason : 'format';
    if (!(error instanceof FeedError)) console.error(error);
    if (saved) setStatus({ kind: 'stale', generated: saved.generated, reason });
    else {
      clear();
      setStatus({ kind: 'failed', reason });
    }
    wait = RETRY_MS;
  }
  timer = window.setTimeout(() => void (document.hidden ? undefined : refresh(false)), wait);
}

// A hidden page does not ask USGS for anything. It catches up when it is seen again.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) void refresh(false);
});
window.addEventListener('online', () => void refresh(false));

// --- Selection ----------------------------------------------------------------------

function select(quake: Quake | null, how: { move?: boolean; zoom?: boolean; scroll?: boolean }): void {
  // Chosen from the list: leave the replay, or the event might not be on the globe yet.
  if (how.zoom) timeline.rest();
  selected = quake;
  const passed = extra !== null && quake !== extra;
  if (passed) extra = null;
  if (view === 'past' && quake) {
    pastShown = quake;
    showOnGlobe();
  } else if (passed) showOnGlobe();
  list.select(quake?.id ?? null, how.scroll === true && !narrow.matches);
  if (quake) openCard(quake);
  else card.hidden = true;
  setInset();
  globe?.select(quake, how);
  remember();
}

const openCard = (quake: Quake) => showCard(card, quake, { close: closeCard, share: () => void share() });

function closeCard(): void {
  const row = selected && document.querySelector<HTMLElement>(`button[data-id="${CSS.escape(selected.id)}"]`);
  select(null, {});
  row?.focus({ preventScroll: true });
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selected && !byId<HTMLDialogElement>('about').open) closeCard();
});

// --- Share, about -------------------------------------------------------------------

let toastTimer = 0;
function toast(text: string): void {
  const root = byId('toast');
  root.textContent = text;
  root.classList.add('on');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => root.classList.remove('on'), 2600);
}

async function share(): Promise<void> {
  remember();
  const url = location.href;
  // Phones have a share sheet of their own. On a computer a copied link is what people expect.
  if (window.matchMedia('(pointer: coarse)').matches && 'share' in navigator) {
    await navigator.share({ title: document.title, url }).catch(() => undefined);
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(t().copied);
  } catch {
    toast(url);
  }
}
byId('share').addEventListener('click', () => void share());

const about = byId<HTMLDialogElement>('about');
byId('about-open').addEventListener('click', () => about.showModal());
byId('about-close').addEventListener('click', () => about.close());
about.addEventListener('click', (e) => {
  if (e.target === about) about.close();
});

// --- Layout -------------------------------------------------------------------------

/** The panels over the globe, in its own coordinates. */
function panels() {
  const frame = stage.getBoundingClientRect();
  const parts = document.querySelectorAll<HTMLElement>('#view-title span, #filters, .tools, .stats button, #dock, #card, #controls');
  return [...parts].map((part) => part.getBoundingClientRect()).filter((box) => box.width > 0).map((box) => ({
    x: box.x + box.width / 2 - frame.x, y: box.y + box.height / 2 - frame.y, width: box.width, height: box.height,
  }));
}

/** Tells the globe which parts of it lie under panels, so it stays in the open area. */
function setInset(): void {
  // A long title gets smaller and takes two lines, so the filters keep their place.
  const title = byId('view-title');
  title.classList.remove('tight');
  title.classList.toggle('tight', (title.firstElementChild?.getClientRects().length ?? 0) > 1);
  globe?.setPanels(panels());
  const dock = byId('dock').offsetHeight;
  stage.parentElement!.style.setProperty('--dock', `${dock}px`);
  const open = !card.hidden;
  if (narrow.matches) {
    globe?.setInset({ top: 4, right: 0, bottom: dock + 12, left: 0 }, { bottom: open ? Math.max(0, card.offsetHeight - dock) : 0 });
    return;
  }
  const bar = document.querySelector<HTMLElement>('.bar')!.offsetHeight;
  const side = Math.max(180, stats.offsetWidth) + 24;
  globe?.setInset({ top: bar, right: side, bottom: dock + 28, left: 0 }, { right: open ? Math.max(0, card.offsetWidth + 24 - side) : 0 });
}
narrow.addEventListener('change', setInset);
window.addEventListener('resize', setInset);

// --- Globe --------------------------------------------------------------------------

function putTooltip(): void {
  const at = hovered && globe?.locate(hovered.lon, hovered.lat);
  tooltip.hidden = !at;
  if (!at) return;
  // Measured once it is visible, then kept inside the globe area.
  const x = insideFrame(at.x, tooltip.offsetWidth, stage.clientWidth);
  tooltip.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(60, at.y).toFixed(1)}px)`;
}

function showNote(): void {
  const root = byId('globe-note');
  root.hidden = note === null;
  root.textContent = note ? String(t()[note]) : '';
}

function setNote(next: typeof note): void {
  note = next;
  showNote();
}

function hasWebGL(): boolean {
  const context = document.createElement('canvas').getContext('webgl2');
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
}

function withoutGlobe(reason: 'noWebGL' | 'globeFailed'): void {
  byId('stage').closest('.app')!.classList.add('no-globe');
  byId('controls').hidden = true;
  setNote(reason);
}

function nameCountries(): void {
  globe?.setCountries(countries.map(([code, lon, lat, size]) => ({
    name: countryName(code as string), lon: lon as number, lat: lat as number, size: size as number, first: code === 'TH',
  })));
}

const mapFile = async <T>(name: string): Promise<T> => {
  const response = await fetch(`${import.meta.env.BASE_URL}map/${name}`);
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  return (await response.json()) as T;
};
let askedForProvinces = false;
let provinces: Promise<[lon: number, lat: number, size: number][]> | null = null;

async function nameProvinces(): Promise<void> {
  const wanted = lang();
  try {
    provinces ??= mapFile('provinces.json');
    const [places, names] = await Promise.all([provinces, mapFile<string[]>(`names.${wanted}.json`)]);
    // Thai provinces are small, so they count as larger and get their names sooner than those around them.
    const home = (lon: number, lat: number) => lon > 97 && lon < 106 && lat > 5 && lat < 21 && nearestProvince(lon, lat).km === 0;
    if (wanted === lang()) globe?.setProvinces(places.map(([lon, lat, size], i) => ({ name: names[i]!, lon, lat, size: home(lon, lat) ? size * 2 : size })));
  } catch (error) {
    console.error(error);
    provinces = null;
    askedForProvinces = false;
  }
}

async function startGlobe(): Promise<void> {
  if (!hasWebGL()) return withoutGlobe('noWebGL');
  try {
    const [{ Globe: GlobeClass }, { loadWorld }] = await Promise.all([import('./globe/globe'), import('./globe/world')]);
    const world = await loadWorld(worldUrl);
    globe = new GlobeClass(byId<HTMLCanvasElement>('globe'), byId<HTMLCanvasElement>('names'), world, {
      pick: (id) => {
        const quake = shown.find((q) => q.id === id) ?? null;
        select(quake, { move: true, scroll: true });
      },
      hover: (id) => {
        hovered = shown.find((q) => q.id === id) ?? null;
        if (hovered) {
          tooltip.replaceChildren(
            el('strong', {}, formatMag(hovered.mag)),
            el('span', {}, quakeName(hovered).name),
            el('span', {}, view === 'past' ? formatDate(hovered.time) : `${formatShortDay(hovered.time)} ${formatClock(hovered.time)}`),
          );
        }
        putTooltip();
      },
      lost: (lost) => setNote(lost ? 'globeLost' : null),
      frame: () => {
        if (hovered) putTooltip();
        if (globe && !askedForProvinces && globe.kmPerPixel < PROVINCES_FROM) {
          askedForProvinces = true;
          void nameProvinces();
          globe.loadDetail(new URL(detailUrl, location.href).href, new URL(`${import.meta.env.BASE_URL}map/provinces.bin`, location.href).href);
        }
      },
    }, calm.matches);
  } catch (error) {
    console.error(error);
    return withoutGlobe('globeFailed');
  }

  setNote(null);
  byId('controls').hidden = false;
  byId('controls').addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('button[data-do]');
    if (!button || !globe) return;
    if (button.dataset.do === 'in') globe.zoomBy(-0.6);
    if (button.dataset.do === 'out') globe.zoomBy(0.6);
    if (button.dataset.do === 'home') globe.goThailand();
    if (button.dataset.do === 'plates') void showPlates(!plates);
  });
  calm.addEventListener('change', () => globe?.setCalm(calm.matches));
  nameCountries();
  setInset();
  stage.classList.add('ready');
  showOnGlobe();
  if (selected) globe.select(selected, { move: true, zoom: true });
  if (plates) void showPlates(true);
}

/** Draws the boundaries between tectonic plates, or takes them away. */
async function showPlates(on: boolean): Promise<void> {
  const mark = (state: boolean) => {
    plates = state;
    byId('plates').setAttribute('aria-pressed', String(state));
    byId('plate-note').hidden = !state;
    setInset();
    remember();
  };
  mark(on);
  if (!on) return globe?.showPlates(false);
  try {
    await globe?.loadPlates(new URL(`${import.meta.env.BASE_URL}map/plates.bin`, location.href).href);
    globe?.showPlates(plates);
  } catch (error) {
    console.error(error);
    mark(false);
    toast(t().platesFailed);
  }
}

// The past view always has an event open. Without one in the link, that is the newest.
if (view === 'past') awaited = link.event ??= PAST[0]!.id;
paint();
// Show the page once the font is in, so the text does not change shape while someone reads it.
const font = Promise.all(['400', '700', '800'].map((weight) => document.fonts.load(`${weight} 1rem 'LINE Seed Sans TH'`, 'กA')));
void Promise.race([font, new Promise((done) => setTimeout(done, 1500))]).finally(() => {
  document.body.classList.add('ready');
  setInset();
});
void refresh(true);
void startGlobe();
