import type { Hand } from './hand';
import type { Act } from '../banter';
import { buildTreasure, type Find } from './treasure';
import { isInstrument, type Instrument } from '../studio';
import { buildMusicCorner } from './music-corner';
import type { Level } from '../gear';
import gsap from 'gsap';
import * as THREE from 'three';
import { NATURE as natureFile } from '../early';
import { feastsWait } from './shapes';
import type { Species } from '../card';
import { TURN, type Pose, type Standing, type Kept } from '../build';
import type { Decor } from '../decor';
import { good$, type Dye, type GoodId } from '../goods';
import { room$, ROOM_IDS, type Door, type RoomId, type Spot } from '../rooms';
import { KINDS, type Island } from '../island';
import { THEMES, toneOf } from '../theme';
import { FLIES, type FlyId } from '../finds';
import type { Outfit } from '../wardrobe';
import type { Temper } from '../temper';
import type { Clip } from './pals';
import type { Air } from '../weather';
import type { CameraPreset } from '../camera-preset';
import { FESTIVALS } from '../seasons';
import { buildAir } from './air';
import { buildBeds, type Growing } from './beds';
import { buildBuddy, type Buddy, type Mood, type Nest } from './buddy';
import { buildBurst } from './burst';
import { buildFeast } from './feast';
import { buildFolk } from './folk';
import { buildGhost, buildGoods, dyeOf } from './goods';
import { buildInside, type Inside, type Visit } from './inside';
import { MUSIC_CORNER, CAT, GUEST as BESIDE, castleAt, fromTown, grown as grownOf, height, inland, KEEP_Y, LOTS, OWN, plotsOf, SPECIAL } from './layout';
import type { Play } from '../play';
import { buildLife } from './life';
import { buildLighting } from './lighting';
import { EARNED, type Earned, type Mark } from './marks';
import { buildOcean } from './ocean';
import { PLACES, type Place } from './places';
import { buildPlots } from './plots';
import { buildProps } from './props';
import { makeNoise, phone, shared } from './shared';
import { buildSky } from './sky';
import { buildStage, type RenderEvents, type Shade } from './stage';
import { buildStains } from './stains';
import { BOX, buildTerrain } from './terrain';
import { fetchShapes } from './toy';
import { buildVillage } from './village';

export type { Mood } from './buddy';
/** The companion as it is now, and who else may live here. */
export interface Company { who: Species; /** What each of them wears. */ outfits: Readonly<Record<Species, Outfit>>; size: number; temper: Temper; neighbours: readonly Species[]; /** The butterflies that have visited so far. */ flies?: readonly FlyId[] }
export interface World {
  /** Who wants to know when the view is no longer the usual one. */
  onCamera(fn: (away: boolean) => void): void;
  /** Show this island. Anything it did not have before springs up. */
  update(next: Island, company: Company, decor: Decor): void;
  /** Look down at the ground and tell what was tapped or dragged there, until this is called without anyone to tell. */
  arrange(ears: Ears | undefined): void;
  /** Show this in hand, or nothing. */
  hold(what: Held | undefined): void;
  /** While arranging: over the village, or back over the green in front. */
  over(town: boolean | { x: number; z: number; r: number }): void;
  /** Mark these lots, and the one that is chosen. */
  mark(lots: readonly number[], chosen?: number): void;
  /** What the camera looks at while arranging. */
  readonly spot: { x: number; z: number };
  /** Fly to a place, or back to the view that is kept. */
  visit(place?: Place): void;
  /** Stay close to the companion, or see the whole island. */
  settle(near: boolean): void;
  framing(): CameraPreset;
  setFraming(view: CameraPreset): boolean;
  /** How much the picture may ask of the device. */
  gear(l: Level): void;
  /** Stop drawing while something covers the whole island. */
  doze(on: boolean): void;
  /** The companion jumps for joy, and then the camera shows what the round brought. */
  cheer(): void;
  /** The companion holds this pose for a photo. Without one, everything goes on. */
  pose(clip: Clip | undefined): void;
  /** Show things inside this part of the screen only, or on all of it again. */
  within(box: { x: number; y: number; width: number; height: number } | undefined): void;
  /** The shells of the day that still lie on the beach. */
  shells(finds: readonly Find[]): void;
  /** Goes to the first of them. */
  seek(): void;
  /** The companion got something nice, and says so. */
  treat(words: string): void;
  /** A picture of the part of the screen inside `box`, `wide` dots across. */
  /** Nobody has moved the view. */
  readonly home: boolean;
  /** The whole picture as it is on the screen. */
  picture(wide: number): HTMLCanvasElement;
  /** How many pictures were drawn so far. */
  frames(): number;
  snap(box: { x: number; y: number; width: number; height: number }, wide: number): HTMLCanvasElement;
  /** A picture of the whole island, whatever the camera looks at. */
  portrait(wide: number, high: number): HTMLCanvasElement;
  /** Get a room ready behind the curtain, and then show it instead of the island. */
  enter(v: Visit): Promise<void>;
  /** The same room, with something in it changed. */
  change(v: Visit): void;
  /** Back out on the island. */
  leave(): void;
  readonly inside: boolean;
  /** Look at one spot of a home while it is furnished. */
  look(spot: Spot | undefined): void;
  /** My own companion comes along to someone else's island and stands beside theirs, or goes home again. */
  chum(v: Chum | undefined): Promise<void>;
  /** The two of them do this together. */
  play(p: Play): void;
  /** The companion does this once. */
  act(clip: Clip): void;
  musicStage(active: boolean): void;
  /** The studio took part of the screen: keep the companion in what is left, seen from a little above. */
  studio(box?: { x: number; y: number; width: number; height: number }, instrument?: Instrument, touch?: (key: number) => void): void;
  /** What the companion holds in the studio, and each note that sounds there. */
  musicHold(instrument: Instrument | undefined): void;
  musicNote(instrument: Instrument, note: number, key?: number): void;
  /** Going over cards: the camera comes to the companion, in the part of the screen left for it. Without a box, back to the island. */
  study(box?: { x: number; y: number; width: number; height: number }): void;
  readonly hand: Hand;
  /** Where the companion's paws last struck, for tests. */
  struck(): unknown;
  listen(on: boolean): void;
}
export type Chum = Pick<Company, 'who' | 'size' | 'temper'> & { outfit: Outfit };
/** Something that can be moved: what was put down, what the island earned, or a building of the village by its own lot. */
export type Target = { put: string } | { item: number } | { lot: number } | { fixed: string };
export interface Ears { tap(on: Target | undefined, x: number, z: number): void; drag(x: number, z: number, over: boolean): void; startDrag(): void }
export type Held = Pose & { ok: boolean; /** What keeps the spot, when it may not stand here. */ kept?: readonly Kept[] } & ({ g: GoodId; c?: Dye; id?: string } | { item: number });
export interface Ways {
  /** Nobody has seen this island before. */
  fresh: boolean;
  /** How far the current focus round has come, 0 to 1. */
  growth(): number;
  /** The time of day, 0 to 24. */
  hour(): number;
  /** The weather now. */
  air(): Air;
  mood(): Mood;
  /** How an animal answers when someone taps it. */
  talk(who: Species, asleep: boolean): Answer;
  /** Something it does unasked, now and then. */
  muse(asleep: boolean): Answer | undefined;
  /** What my own companion says on someone else's island. */
  chat(): string;
  /** The companion was stroked. Says something once the hand lifts. */
  purr(): string;
  /** Someone tapped a place. */
  visited(place: Place): void;
  music(instrument?: Instrument): void;
  /** Someone picked up this shell of the day. */
  pick(id: number): void;
  /** What grows in the planters now. */
  beds(): readonly Growing[];
  /** Someone tapped a planter. */
  tend(id: string): void;
  /** Someone tapped a building with a door. */
  knock(door: Door): void;
  /** Someone tapped a piece of furniture. */
  spot(spot: Spot): void;
  /** Everything but the time has stepped aside. */
  calm(): boolean;
  /** The colours along the top and the bottom of the picture. */
  edges(top: Shade, foot: Shade): void;
}

/** Which building has which room behind its door. */
const DOORS: Readonly<Record<string, RoomId>> = { house: 'home', lighthouse: 'lighthouse', library: 'library' };
const SOLD_ROOMS = new Map(ROOM_IDS.flatMap((id) => { const { by } = room$(id); return 'good' in by ? [[by.good, id] as const] : []; }));
const SHOP_ROOMS = new Set(ROOM_IDS.flatMap((id) => { const { by } = room$(id); return 'shop' in by ? [by.shop as string] : []; }));

/** Points along the waterline of the land at a stage. */
function shore(stage: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [], STEP = 2.5;
  for (let x = BOX.x0; x < BOX.x1; x += STEP) for (let z = BOX.z0; z < BOX.z1; z += STEP) {
    if (inland(stage, x, z) > 0 && [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]].some(([a, b]) => inland(stage, x + a!, z + b!) <= 0)) out.push(new THREE.Vector3(x, 0, z));
  }
  return out;
}

/**
 * The scene. `opening` is the island as it was last seen, so a round that ended while the page was
 * closed still gets its moment.
 */
/** What an animal answers with. */
export type Answer = Pick<Act, 'gesture' | 'face' | 'line'>;
export async function createWorld(openCanvas: () => { canvas: HTMLCanvasElement; context: WebGL2RenderingContext; light: boolean }, events: RenderEvents, signal: AbortSignal, around: readonly [above: HTMLElement, below: HTMLElement], bubble: HTMLElement, { fresh, growth, hour, air, mood, talk, chat, purr, visited, muse, music, pick, beds, tend, knock, spot: chose, calm, edges }: Ways, opening: Island, first: Company, look: Decor, near: boolean): Promise<World> {
  const enter = feastsWait();
  const nature = await fetchShapes(natureFile).catch((cause: unknown) => { throw new Error('Could not load or decode the island model', { cause }); });
  if (signal.aborted) throw new DOMException('3D initialization canceled', 'AbortError');
  const { canvas, context, light } = openCanvas();
  shared.noise.value = makeNoise();
  const stains = buildStains(), stage = buildStage(canvas, around, context, light, events, signal), { scene, camera, renderer } = stage;
  const shadows = (): void => stage.touch(true), still = (): boolean => stage.still;
  const sky = buildSky(), ocean = buildOcean(), terrain = buildTerrain(), village = buildVillage(nature, shadows), props = buildProps(terrain.ground, nature), plots = buildPlots(terrain.ground, nature, shadows), burst = buildBurst(), life = buildLife(nature), goods = buildGoods(terrain.ground, shadows), ghost = buildGhost(terrain.ground, nature), treasure = buildTreasure(terrain.ground, shadows), garden = buildBeds(goods, shadows), feast = buildFeast(shadows), weather = buildAir(terrain.ground, () => stage.touch()), lighting = buildLighting(scene, renderer, sky, ocean);
  /** The rug lies a little above the grass. */
  const nest: Nest = { ...CAT, walks: true, floor: (x, z) => height(0, x, z) + (Math.hypot(x - CAT.x, z - CAT.z) < 0.86 ? 0.07 : 0.01) };
  lighting.fine(stage.work.fine);
  stage.qualityChanged = (work) => { lighting.fine(work.fine); rooms?.quality(work.fine); shadows(); };
  const buddy = buildBuddy(shadows, still, nest), folk = buildFolk(shadows, still);
  /** Mine, when it comes along to a friend. It takes the place where a neighbour would sit. */
  const chum = buildBuddy(shadows, still, { x: BESIDE.x, z: BESIDE.z, turn: -0.62, walks: true, floor: nest.floor });
  let along = false, turns = 0;
  const corner = buildMusicCorner(terrain.ground);
  let concert = false, atStudio = false;
  let studioTouch: ((key: number) => void) | undefined, heldInstrument: Instrument | undefined;
  let wide: typeof stage.hero | undefined, back: (() => void) | undefined;
  corner.settle();
  scene.add(corner.group, sky.mesh, ocean.mesh, terrain.mesh, props.group, plots.group, village.group, village.castleGroup, burst.mesh, life.group, buddy.group, chum.group, folk.group, goods.group, garden.group, ghost.group, treasure.group, feast.group, weather.group);
  // ?render-debug=steps puts the island together slowly, so the 3D Debug panel names the part a device cannot draw.
  if (new URLSearchParams(location.search).get('render-debug') === 'steps') {
    const parts = Object.entries({ sky: sky.mesh, sea: ocean.mesh, land: terrain.mesh, plants: props.group, plots: plots.group, houses: village.group, castle: village.castleGroup, sparks: burst.mesh, life: life.group, companion: buddy.group, others: chum.group, folk: folk.group, music: corner.group, goods: goods.group, garden: garden.group, treasure: treasure.group, feast: feast.group, weather: weather.group });
    const next = (): void => { const part = parts.shift(); if (!part || signal.aborted || context.isContextLost()) return; events.note(`Adding ${part[0]}`); scene.add(part[1]); shadows(); setTimeout(next, 2500); };
    for (const [, o] of parts) scene.remove(o);
    next();
  }
  stage.revived = () => { lighting.forget(); lit = -1; stains.again(); };
  /** The room someone is in. */
  let rooms: Inside | undefined, inside: Visit | undefined;
  const pal = (): Buddy => (inside ? rooms!.buddy : buddy);

  /* Land and lanes. */
  let land = look.land, rising: gsap.core.Timeline | undefined;
  function settle(from: number, to: number, t: number, paved: number): void { terrain.blend(from, to, t); ocean.blend(from, to, t); props.land(from, to, t); plots.land(from, to, t); corner.settle(); village.land(from, to, paved); goods.land(); shadows(); }
  let all: THREE.Vector3[] = [], low = false;
  const AROUND = Array.from({ length: 24 }, (_, i) => new THREE.Vector3(CAT.x + Math.cos(i * Math.PI / 6) * 21, i < 12 ? 0 : 7, CAT.z + Math.sin(i * Math.PI / 6) * 21));
  function frame(rounds: number, smooth: boolean): void {
    const s = grownOf(land), rim = shore(land), up = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z), tops = [up(0, 5, 0)];
    if (rounds >= 20) tops.push(up(19.4, 8.4, -9));
    if (s) for (const [u, v] of [[-14, 21], [14, 21], [-14, 8], [14, 8]] as const) { const [x, z] = fromTown(u, v); tops.push(up(x, 5, z)); }
    if (s > 1) { const [x, z] = fromTown(SPECIAL.castle.u, SPECIAL.castle.v); tops.push(up(x, KEEP_Y + 2 + castleAt(rounds) * 0.85, z)); }
    stage.frame([...rim, ...tops], smooth);
    all = [...rim, ...tops.map((p) => p.clone().setY(p.y + 2)), ...(s > 1 ? rim.map((p) => p.clone().multiplyScalar(0.9).setY(12)) : [])];
    lighting.cover(low ? AROUND : all);
  }
  /** Beside the companion the shadows cover only what is close, so they are three times as fine. */
  function closer(): void {
    const near = Math.hypot(camera.position.x - CAT.x, camera.position.y, camera.position.z - CAT.z) < (low ? 19 : 16);
    if (near !== low) { low = near; lighting.cover(low ? AROUND : all); shadows(); }
  }

  /* Large things, each fetched when it is first needed. */
  const built = new Map<Earned, { kind: string; mark?: Mark }>();
  /* Houses: how far each has risen. */
  let blocks: { b: Standing; v: number }[] = [];
  /** What the last round brought, for the camera. */
  let news: Place | undefined;

  let shown: Island | undefined, want = opening, company = first, ready = false, decor = look, dressed: Decor | undefined;
  /** Whatever someone put down, moved, painted or gave another theme. */
  /** They move over when something is put where they lie. */
  let finds: readonly Find[] = [];
  const scatter = (): void => { if (dressed) treasure.lay(finds, land, dressed.items, dressed.placed); };
  function dress(lively: boolean): void {
    const was = dressed, theme = THEMES[decor.theme];
    dressed = decor;
    if (was?.theme !== decor.theme) { theme.grass.forEach((c, i) => shared.grass.value[i]!.fromArray(c)); stage.touch(); }
    props.reset(decor.items, decor.placed, theme); plots.dress(decor.items, decor.placed, theme);
    if (was?.placed !== decor.placed) {
      goods.reset(decor.placed);
      if (was && lively) for (const o of decor.placed) if (!was.placed.some((p) => p.id === o.id)) {
        const s = { v: 0.72 };
        gsap.to(s, { v: 1, duration: 0.7, ease: 'elastic.out(1, 0.5)', onStart: () => burst.at(o.x, terrain.ground(o.x, o.z), o.z), onUpdate: () => { goods.pose(o.id, s.v); shadows(); } });
      }
    }
    village.dress(decor.placed, theme); scatter();
    if (!was || was.feast !== decor.feast) { life.season(decor.feast && FESTIVALS[decor.feast]); feast.show(decor.feast); }
  }
  /** The same, while nothing new was earned. */
  function redress(): void {
    dress(!stage.still);
    const now = new Map(decor.town.map((b) => [b.lot, b]));
    for (const x of blocks) x.b = now.get(x.b.lot) ?? x.b;
    village.buildings(blocks); stains.paint(shown!.rounds, land, decor); shadows();
  }
  /** Land that was bought comes up out of the sea, or goes back when it was only tried. */
  function spread(to: number, rounds: number, lively: boolean): void {
    const from = land, more = plotsOf(to) & ~plotsOf(from), s = { v: 0 };
    land = to; rising?.kill(); frame(rounds, false);
    if (!lively || grownOf(from) !== grownOf(to)) { settle(to, to, 1, 1); return; }
    rising = gsap.timeline({ delay: more ? 0.7 : 0, onUpdate: () => settle(from, to, s.v, 1) }).to(s, { v: 1, duration: more ? 2.8 : 1.4, ease: 'power2.inOut' });
    settle(from, to, 0, 1);
    if (more) for (const p of PLACES) if (p.land && p.land & more) gsap.delayedCall(2.9, () => { if (plotsOf(land) & p.land!) burst.at(p.x, p.y - 0.6, p.z); });
  }
  function sync(): void {
    const next = want, before = shown;
    shown = next;
    const same = before && next.items.length >= before.items.length && before.seed === next.seed && next.rounds >= before.rounds, lively = !!same && !stage.still;
    stand(next.rounds, lively, 0.7);
    const to = decor.land;
    if (before && next.rounds === before.rounds && next.items === before.items) { if (to !== land) spread(to, next.rounds, lively); if (decor !== dressed) redress(); return; }
    const was = land; let wait = 0; // new land first, then what stands on it
    if (to !== land || !before) {
      const from = land;
      if (!lively || grownOf(to) <= grownOf(from)) spread(to, next.rounds, lively); else {
        land = to; rising?.kill(); frame(next.rounds, lively);
        const s = { land: 0, paved: 0 }, show = (): void => settle(from, to, s.land, s.paved);
        rising = gsap.timeline({ delay: 0.8, onUpdate: show }).to(s, { land: 1, duration: 4.2, ease: 'power2.inOut' }).to(s, { paved: 1, duration: 2.6, ease: 'power1.inOut' }, '-=0.6');
        show(); wait = 6.4;
        gsap.delayedCall(4.4, () => { if (shown) stains.paint(shown.rounds, land, decor); });
      }
    } else if (grownOf(land) && castleAt(before.rounds) !== castleAt(next.rounds)) frame(next.rounds, lively);
    dress(false);
    if (next.items !== before?.items) {
      if (lively) decor.items.forEach((item, i) => {
        const old = before.items[i];
        if ((old && old.grown === item.grown) || !item.size) return;
        const s = { v: old ? 0.8 : 0 }, late = Math.max(0, i - before.items.length) * 0.13;
        props.pose(i, s.v);
        news = { id: 'news', name: '', at: 0, x: item.x, y: terrain.ground(item.x, item.z) + 0.8, z: item.z, away: 9, tilt: 0.42, r: 0 };
        gsap.to(s, { v: 1, duration: 1.25, delay: 0.15 + late, ease: 'elastic.out(1, 0.55)', onStart: () => burst.at(item.x, terrain.ground(item.x, item.z), item.z), onUpdate: () => { if (shown?.items[i]) props.pose(i, s.v); shadows(); } });
      });
    }
    props.stones(next.rounds >= 10 ? 17 : next.rounds >= 5 ? 9 : 0);
    stains.paint(next.rounds, wait ? was : to, decor);
    if (lively && castleAt(next.rounds) > castleAt(before.rounds)) {
      const s = { v: 0 }, show = (): void => { village.castle(next.rounds, s.v); shadows(); };
      show(); gsap.to(s, { v: 1, duration: 2.6, delay: 0.7 + wait, ease: 'power3.out', onUpdate: show });
    } else village.castle(next.rounds, 1);
    const { town } = decor;
    if (!lively) { blocks = town.map((b) => ({ b, v: 1 })); village.buildings(blocks); } else {
      const was = new Map(blocks.map((x) => [x.b.lot, x])), fresh: { b: Standing; v: number }[] = [];
      blocks = town.map((b) => { const old = was.get(b.lot); if (old && old.b.tier === b.tier) { old.b = b; return old; } const x = { b, v: 0 }; fresh.push(x); return x; });
      // A small building sinks away before the larger one takes its place. A shop or a home only grows.
      for (const x of fresh) if (OWN.has(x.b.lot) && was.has(x.b.lot)) x.v = 0.82;
      const going = fresh.flatMap((x) => { const old = was.get(x.b.lot); return old && !OWN.has(x.b.lot) ? [old] : []; }), show = (): void => { village.buildings([...blocks, ...going.filter((g) => g.v > 0)]); shadows(); };
      for (const g of going) gsap.to(g, { v: 0, duration: 0.5, delay: 0.3 + wait, ease: 'power2.in', onUpdate: show });
      fresh.forEach((x, i) => {
        const l = LOTS[x.b.at]!, [px, pz] = fromTown(l.u, l.v);
        news = { id: 'news', name: '', at: 0, x: px, y: l.y + 1.2, z: pz, away: 12, tilt: 0.42, r: 0 };
        gsap.to(x, { v: 1, duration: 1.8, delay: 0.75 + wait + i * 0.12, ease: 'back.out(1.25)', onUpdate: show, onStart: () => burst.at(px, l.y, pz) });
      });
      show();
    }
    const place = lively ? PLACES.findLast((p) => p.at > before.rounds && p.at <= next.rounds) : undefined;
    if (place) news = place;
    if (lively) stage.lively();
    ready = true; shadows();
  }
  /** Put up what this many rounds have earned. A different companion has a different house. */
  function stand(rounds: number, lively: boolean, wait: number): void {
    for (const e of EARNED) {
      const has = rounds >= e.at, kind = e.kind(company.who), old = built.get(e);
      if (old && (!has || old.kind !== kind)) { if (old.mark) scene.remove(old.mark.group); built.delete(e); }
      if (!has || built.has(e)) continue;
      const mine: { kind: string; mark?: Mark } = { kind };
      built.set(e, mine);
      e.make(company.who).then((mark) => {
        if (built.get(e) !== mine) return;
        mine.mark = mark; scene.add(mark.group); mark.move?.(shared.time.value, hour());
        if (lively && ready) { const s = mark.group.scale, full = s.x; mark.group.visible = false; s.set(full * 0.9, 0.01, full * 0.9); gsap.to(s, { x: full, y: full, z: full, duration: 1.7, delay: wait, ease: 'elastic.out(1, 0.7)', onStart: () => { mark.group.visible = true; burst.at(mark.group.position.x, mark.group.position.y, mark.group.position.z); }, onUpdate: shadows }); }
        shadows();
      }, (x: unknown) => { built.delete(e); console.error(x); });
    }
  }
  function meet(next: Company, rounds: number): Promise<void> {
    company = next; const came = buddy.invite(next.who, next.outfits[next.who], next.size, next.temper); village.neighbours(next.neighbours); folk.come(next.neighbours, rounds, next.outfits); life.flutter((next.flies ?? []).map((id) => FLIES[id].tone)); return came;
  }

  /* What can be tapped. */
  const above = new THREE.Vector3(), ball = new THREE.Sphere();
  let hush = 0, speaker: (() => THREE.Vector3) | undefined;
  function say(words: string, at: () => THREE.Vector3): void {
    speaker = at; bubble.textContent = words; bubble.classList.add('on');
    clearTimeout(hush); hush = window.setTimeout(() => bubble.classList.remove('on'), 4200);
    stage.touch();
  }
  const crown = (): THREE.Vector3 => { const v = pal().head(new THREE.Vector3()); return v.setY(v.y + 0.42); };
  const brow = (): THREE.Vector3 => { const v = chum.head(new THREE.Vector3()); return v.setY(v.y + 0.42); };
  let posing = false, hearts = 0;
  /** A small heart that floats up from its head. */
  function heart(): void {
    above.copy(crown()).project(stage.view);
    const h = document.createElement('i'), x = ((above.x + 1) / 2) * innerWidth + (Math.random() - 0.5) * 70, y = ((1 - above.y) / 2) * innerHeight + 24;
    h.className = 'love'; h.style.translate = `${x}px ${y}px`; h.style.setProperty('--drift', `${(Math.random() - 0.5) * 50}px`);
    h.onanimationend = () => h.remove(); bubble.after(h);
  }
  /* Arranging. */
  let ears: Ears | undefined, held: Held | undefined, grab: { x: number; z: number } | undefined, token = 0;
  const flat = new THREE.Plane(new THREE.Vector3(0, 1, 0)), point = new THREE.Vector3();
  /** Where the line of sight meets the ground. */
  function footing(ray: THREE.Ray): { x: number; z: number } | undefined {
    let y = 1.4;
    for (let i = 0; i < 5; i++) { flat.constant = -y; if (!ray.intersectPlane(flat, point)) return undefined; y = Math.max(terrain.ground(point.x, point.z), 0); }
    return { x: point.x, z: point.z };
  }
  /** Is this place on the island now? The companion and its tree are not places of the island. */
  const there = (p: Place): boolean => (p.land ? (plotsOf(land) & p.land) > 0 : p.at > 0 && (shown?.rounds ?? 0) >= p.at);
  /** What can be moved, closest to the eye first. */
  function aimed(ray: THREE.Ray): Target | undefined {
    const best = goods.hit(ray);
    let far = best?.far ?? Infinity, on: Target | undefined = best && { put: best.id };
    const meets = (x: number, y: number, z: number, r: number, what: Target): void => { if (!ray.intersectSphere(ball.set(above.set(x, y, z), r), point)) return; const d = point.distanceTo(ray.origin); if (d < far) { far = d; on = what; } };
    dressed?.items.forEach((it, i) => { if (!it.size) return; const { group, room } = KINDS[it.kind], tree = group === 'tree'; meets(it.x, terrain.ground(it.x, it.z) + (tree ? 1.15 : 0.25) * it.size, it.z, tree ? 0.85 : room * 0.9, { item: i }); });
    for (const { b } of blocks) { const l = LOTS[b.at]!, [x, z] = fromTown(l.u, l.v); meets(x, l.y + (l.nook ? 0.3 : 1), z, l.nook ? 0.95 : 1.35, { lot: b.lot }); }
    for (const p of PLACES) if (there(p)) meets(p.x, p.y, p.z, p.r, { fixed: p.name });
    return on;
  }
  const marks = new THREE.InstancedMesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false }), LOTS.length);
  marks.count = 0; marks.visible = false; marks.frustumCulled = false; marks.renderOrder = 2; scene.add(marks);
  /** Move, pull a face, and maybe say something. */
  function answer(b: Buddy, a: Answer, at: () => THREE.Vector3): void {
    b.react(a.gesture, a.face, stage.view.position);
    if (a.line) say(a.line, at); else { bubble.classList.remove('on'); stage.touch(); }
  }
  let musing = 30 + Math.random() * 30;
  stage.touching = (ray) => {
    if (ears) { const on = held && ghost.hit(ray) ? footing(ray) : undefined; grab = on && { x: held!.x - on.x, z: held!.z - on.z }; if (grab) ears.startDrag(); return !!on; }
    return !atStudio && !posing && ray.intersectsSphere(ball.set(pal().head(above), 0.4 * pal().group.scale.y));
  };
  stage.stroke = (far, over, ray) => {
    if (ears) { const on = footing(ray); if (on && grab) ears.drag(on.x + grab.x, on.z + grab.z, over); if (over) grab = undefined; return; }
    pal().stroke();
    const n = Math.floor(far / 90);
    if (n > hearts) { hearts = n; if (!stage.still) heart(); navigator.vibrate?.(8); }
    if (!over) return;
    if (far > 80) say(purr(), crown);
    hearts = 0;
  };
  stage.tap = (ray) => {
    if (atStudio) {
      const key = pal().band.touch(ray);
      if (key !== undefined) studioTouch?.(key);
      return key !== undefined;
    }
    if (ears) { const on = footing(ray); if (on) ears.tap(ghost.hit(ray) && held ? undefined : aimed(ray), on.x, on.z); return true; }
    if (posing) return false;
    if (inside) {
      if (ray.intersectsSphere(ball.set(rooms!.buddy.head(above).setY(above.y - 0.36), 0.52))) { answer(rooms!.buddy, talk(inside.main, rooms!.buddy.asleep), crown); return true; }
      const o = rooms!.other();
      if (o && ray.intersectsSphere(ball.set(o.at, 0.52))) { const a = talk(o.who, false); if (a.line) say(a.line, () => { const at = rooms?.other()?.at ?? o.at; return at.setY(at.y + 0.72); }); return true; }
      const s = inside.home && rooms!.spot(ray); if (s) chose(s);
      return !!s;
    }
    const found = treasure.hit(ray); if (found) { finds = finds.filter((f) => f.id !== found.id); scatter(); if (!stage.still) burst.at(found.x, found.y, found.z); pick(found.id); return true; }
    if (corner.hit(ray)) { music(); return true; }
    if (ray.intersectsSphere(ball.set(buddy.head(above).setY(above.y - 0.42), 0.62))) { answer(buddy, talk(company.who, buddy.asleep), crown); return true; }
    if (along && chum.here && ray.intersectsSphere(ball.set(chum.head(above).setY(above.y - 0.42), 0.62))) { chum.greet(); say(chat(), brow); return true; }
    for (const { who, at } of folk.heads()) if (ray.intersectsSphere(ball.set(at, 0.6))) { const a = talk(who, false); if (a.line) say(a.line, () => { const v = folk.heads().find((h) => h.who === who)?.at ?? at; return v.setY(v.y + 0.75); }); return true; }
    const on = goods.hit(ray), thing = on && dressed?.placed.find((p) => p.id === on.id), sold = thing && SOLD_ROOMS.get(thing.g);
    if (isInstrument(thing?.g)) { music(thing.g); return true; }
    if (thing?.g === 'planter') { tend(thing.id); return true; }
    if (thing && sold) { stage.visit({ x: thing.x, y: terrain.ground(thing.x, thing.z) + 1, z: thing.z, away: 7.5, tilt: 0.4 }); knock({ room: sold }); return true; }
    // A shop or a home of the village, unless something large is in front of it.
    let door: { to: Door; at: THREE.Vector3; far: number } | undefined;
    for (const { b } of blocks) {
      const own = OWN.get(b.lot), l = LOTS[b.at]!, [x, z] = fromTown(l.u, l.v), who = typeof own === 'number' ? company.neighbours[own] : undefined;
      if (!(who || (own && SHOP_ROOMS.has(String(own)))) || !ray.intersectSphere(ball.set(above.set(x, l.y + 1, z), 1.3), point)) continue;
      const far = point.distanceTo(ray.origin);
      if (!door || far < door.far) door = { to: who ? { room: 'home', who } : { room: own as RoomId }, at: new THREE.Vector3(x, l.y + 1, z), far };
    }
    const close = PLACES.filter((p) => there(p) && ray.intersectsSphere(ball.set(above.set(p.x, p.y, p.z), p.r))).sort((a, b) => ray.origin.distanceTo(above.set(a.x, a.y, a.z)) - ray.origin.distanceTo(ball.center.set(b.x, b.y, b.z)))[0];
    if (door && !(close && ray.origin.distanceTo(above.set(close.x, close.y, close.z)) < door.far)) { stage.visit({ ...door.at, away: 8, tilt: 0.42 }); knock(door.to); return true; }
    if (!close) return false;
    stage.visit(close);
    const room = DOORS[close.id]; if (room) knock({ room }); else visited(close);
    return true;
  };
  /** Keep the speech bubble over the head of whoever is speaking. */
  function follow(): void {
    if (!speaker || !bubble.classList.contains('on')) return;
    above.copy(speaker()).project(stage.view);
    // Words near the side of the screen stay on it.
    const half = bubble.offsetWidth / 2 + 8, x = ((above.x + 1) / 2) * innerWidth;
    bubble.style.transform = `translate(${Math.max(half, Math.min(innerWidth - half, x))}px, ${((1 - above.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
  }

  stage.edges = edges;
  stage.floor = (x, z) => Math.max(terrain.ground(x, z), 0) + 0.7 + (grownOf(land) ? village.roof(x, z) : 0);
  let grown = -1, shaded = -1, lit = -1, shade = 0, growing: readonly Growing[] = [], tended = 0;
  /** Look what grows a few times a second. Something picked goes with a burst. */
  function tendAll(): void {
    const now = beds();
    for (const g of growing) if (g.v >= 1 && !now.some((n) => n.id === g.id && n.v >= 1)) { const p = dressed?.placed.find((o) => o.id === g.id); if (p && !stage.still) burst.at(p.x, terrain.ground(p.x, p.z) + 0.3, p.z); }
    growing = now; garden.grow(now);
  }
  const eye = new THREE.Vector3(), ground = height(0, CAT.x, CAT.z);
  stage.hero = { x: CAT.x - 0.22, y: ground + 0.72, z: CAT.z, tilt: 0.24, turn: -0.12, high: 2.15, wide: 2.05 };
  sync(); const here = meet(first, opening.rounds);
  // The first time ever it opens on the whole island and comes down to the companion. After that, whoever comes to focus is there at once.
  if (near) { if (fresh && !stage.still) gsap.delayedCall(0.9, () => stage.settle(true, true)); else stage.settle(true, false); }
  /** Neither an animal nor anything that was built is on the open part of the picture. */
  stage.lost = () => {
    if (posing || ears) return false;
    const seen = (x: number, y: number, z: number): boolean => { above.set(x, y, z).project(camera); return above.z < 1 && Math.abs(above.x) < 0.74 && above.y < 0.62 && above.y > -0.78; }, { x, y, z } = buddy.head(above);
    return !seen(x, y - 0.4, z) && !(dressed?.placed.some((p) => !good$(p.g).flat && seen(p.x, terrain.ground(p.x, p.z) + 0.4, p.z)) || PLACES.some((p) => there(p) && seen(p.x, p.y, p.z)) || blocks.some(({ b }) => { const l = LOTS[b.at]!, [a, c] = fromTown(l.u, l.v); return seen(a, l.y + 0.7, c); }));
  };
  /** The weather as it looks now. It follows the real one, which may change at once when someone picks another. */
  const seen: Air = { cloud: 0, rain: 0, snow: 0, bow: 0 }; let looked = 0, early = true;
  function clouds(dt: number): void {
    if ((looked -= dt) > 0) return;
    const to = air(), far = Math.max(...(Object.keys(seen) as (keyof Air)[]).map((k) => Math.abs(to[k] - seen[k])));
    if (!early && far < 0.004) { looked = 1; return; }
    // Fast enough to watch, slow enough not to flash.
    const step = early || stage.still ? 1 : 0.045; looked = 0.08; early = false;
    for (const k of Object.keys(seen) as (keyof Air)[]) seen[k] += Math.max(-step, Math.min(step, to[k] - seen[k]));
    weather.set(seen); lit = -1; stage.touch();
  }
  stage.each(({ time, dt }) => {
    clouds(dt);
    if (inside) {
      // The island waits. Whatever is earned meanwhile springs up when someone comes back out.
      shared.time.value = time; stage.easy = calm();
      if (Math.abs(hour() - lit) > 0.008) { lit = hour(); lighting.set(lit); rooms!.light(); }
      rooms!.move(dt, mood()); follow();
      if (!stage.still && (shade += dt) > stage.work.shade) { shade = 0; shadows(); }
      return;
    }
    // Frames stop while the page is hidden, so whatever was earned then springs up when you come back.
    if (want !== shown || decor !== dressed) sync();
    const feel = mood(), scale = phone ? 1.4 : 1;
    shared.time.value = time;
    stage.easy = calm();
    for (const { mark } of built.values()) mark?.move?.(time, hour());
    life.move(time, shown?.rounds ?? 0, camera.position);
    // Unasked, only while nothing else is going on, and never during a round.
    if (feel === 'focus' || posing || ears || along || stage.still || bubble.classList.contains('on')) musing = Math.max(musing, 20);
    else if ((musing -= dt) <= 0) {
      musing = 35 + Math.random() * 50;
      above.copy(crown()).project(stage.view);
      const a = buddy.here && Math.abs(above.x) < 0.8 && Math.abs(above.y) < 0.75 ? muse(buddy.asleep) : undefined;
      if (a) answer(buddy, a, crown);
    }
    buddy.move(dt, feel); if (along) chum.move(dt, feel); folk.move(dt, feel === 'focus' && !along); follow();
    if ((tended -= dt) <= 0) { tended = 0.25; tendAll(); }
    if (garden.move(time, dt, stage.still)) shadows();
    if (weather.move(dt, camera, stage.still, renderer.domElement.height, renderer.getPixelRatio())) shadows();
    feast.move(time, dt, feel === 'focus', stage.still);
    treasure.move(time, stage.still);
    village.watch(camera, scale); props.watch(eye.copy(camera.position), scale); plots.watch(eye, scale); goods.watch(eye, scale);
    if (ears) { const { x, z } = held ?? spot(); shared.grid.value.set(x, z, 1); if (ghost.move(dt, stage.still)) shadows(); }
    closer();
    const head = stage.near ? buddy.head(above) : held ? above.set(held.x, terrain.ground(held.x, held.z) + 0.5, held.z) : undefined, step = stage.still ? 1 : dt, a = props.clear(eye, head, step), b = goods.clear(eye, head, step);
    if (a || b) shadows();
    // The animals carry their shadows with them. Ten times a second is enough for soft ones.
    if (!stage.still && (shade += dt) > stage.work.shade) { shade = 0; shadows(); }
    // The sun moves slowly: once every half minute is plenty.
    if (Math.abs(hour() - lit) > 0.008) { lit = hour(); lighting.set(lit); shadows(); }
    sky.mesh.position.copy(camera.position);
    const target = growth(), next = grown < 0 || stage.still ? target : grown + (target - grown) * (1 - Math.exp(-dt * 3));
    if (Math.abs(next - grown) > 0.0002) { grown = next; props.tree(grown); stage.touch(); }
    if (Math.abs(grown - shaded) > 0.006) { shaded = grown; shadows(); }
  });
  const middle = new THREE.Vector2(0, 0), caster = new THREE.Raycaster();
  /** The ground in the middle of the picture. */
  function spot(): { x: number; z: number } { caster.setFromCamera(middle, camera); return footing(caster.ray) ?? { x: 0, z: 0 }; }
  let tour: gsap.core.Tween | undefined;
  let listening = false;
  const me: World = {
    listen(on) {
      if (on === listening) return;
      listening = on; corner.light(on || concert); buddy.listen(on); rooms?.buddy?.listen(on); stage.touch();
    },
    get inside() { return !!inside; },
    async enter(v) {
      rooms ??= buildInside(shadows, still);
      rooms.quality(stage.work.fine);
      await rooms.open(v);
      rooms.buddy.listen(listening);
      // Build its shaders before it shows, so the curtain opens on a room that already moves.
      await renderer.compileAsync(rooms.scene, rooms.camera).catch(() => {});
      tour?.kill(); bubble.classList.remove('on'); inside = v; lit = -1; stage.enter(rooms);
      if (atStudio) { buddy.play(undefined); rooms.buddy.play(heldInstrument); rooms.music(true); }
    },
    change(v) { if (inside) { inside = v; rooms!.change(v); } },
    leave() { if (!inside) return; rooms!.buddy.play(undefined); rooms!.music(false); if (atStudio) buddy.play(heldInstrument); inside = undefined; bubble.classList.remove('on'); posing = false; stage.enter(undefined); rooms!.leave(); lit = -1; },
    look(spot) { rooms?.look(spot); },
    act(clip) { pal().act(clip); },
    musicStage(active) {
      if (concert === active) return;
      concert = active; corner.light(active || listening);
      if (active && !inside && !atStudio) stage.visit({ ...MUSIC_CORNER, y: terrain.ground(MUSIC_CORNER.x, MUSIC_CORNER.z) + 0.7, away: 6.4, tilt: .34 });
      stage.touch();
    },
    struck: () => pal().band.struck,
    get hand() { return pal().hand; },
    study(box) {
      const was = atStudio;
      atStudio = !!box;
      if (box) {
        if (!was) { wide = stage.hero; back = inside ? undefined : stage.keep(); }
        // From a little above, close enough to read what is held.
        const moved = !was;
        stage.hero = { ...wide!, x: CAT.x, y: ground + .6, high: 1.45, wide: 1.04, tilt: .3, near: 2 };
        stage.within(box, true);
        if (moved && !inside) stage.settle(true, true);
        pal().study(stage.view.position);
      } else if (was) {
        pal().study(undefined);
        stage.hero = wide!; wide = undefined;
        stage.within(undefined, true);
        back?.(); back = undefined;
      }
      stage.touch();
    },
    musicHold(instrument) { heldInstrument = instrument; pal().play(instrument); stage.touch(); },
    musicNote(instrument, note, key) { pal().note(instrument, note, key); stage.touch(); },
    studio(box, instrument, touch) {
      const was = atStudio;
      atStudio = !!box; studioTouch = touch;
      if (box) {
        if (!was) { wide = stage.hero; back = inside ? undefined : stage.keep(); if (inside) rooms!.music(true); }
        // Looked down on, so that the top of the animal and of the instrument are seen. A kit of drums is wider.
        const piano = instrument === 'piano', turn = piano ? .53 : -.17;
        const span = instrument === 'drums' || piano ? 2.20 : 1.88, changed = !was || stage.hero.wide !== span || stage.hero.turn !== turn;
        stage.hero = { ...wide!, x: CAT.x, y: ground + .58, high: 1.68, wide: span, tilt: .68, turn, near: 5 };
        stage.within(box, true);
        if (changed && !inside) stage.settle(true, true);
      } else if (was) {
        stage.hero = wide!; wide = undefined;
        stage.within(undefined, true);
        if (inside) rooms!.music(false); else back?.(); back = undefined;
      }
      stage.touch();
    },
    async chum(v) {
      clearTimeout(turns); along = !!v; buddy.face(v && 0.5); bubble.classList.remove('on');
      if (!v) { chum.dismiss(); return; }
      await chum.invite(v.who, v.outfit, v.size, v.temper);
    },
    play({ steps, each, words }) {
      if (!along || !chum.here || inside) return;
      clearTimeout(turns); tour?.kill();
      // Whoever walks needs more room in the picture.
      const walk = steps.some((s) => s.includes('Stroll'));
      stage.visit({ x: (CAT.x + BESIDE.x) / 2 + (walk ? 0.1 : 0), y: ground + 0.62, z: (CAT.z + BESIDE.z) / 2 + (walk ? 0.6 : 0), away: walk ? 8 : 6, tilt: 0.24 });
      const step = (i: number): void => {
        const both = steps[i];
        if (!along || !both) return;
        buddy.act(both[0]); chum.act(both[1]);
        if (i < words.length) say(words[i]!, i % 2 ? brow : crown);
        turns = window.setTimeout(step, each * 1000, i + 1);
      };
      step(0);
      if (steps.length === 1 && words[1]) turns = window.setTimeout(() => { if (along) say(words[1]!, brow); }, 4400);
      if (!stage.still) for (let i = 0; i < 3; i++) setTimeout(heart, 500 + i * 200);
    },
    get spot() { return spot(); },
    arrange(next) {
      tour?.kill(); bubble.classList.remove('on'); ears = next; grab = undefined; stage.slide(!!next); shared.grid.value.z = 0;
      if (next) me.over(false); else { me.hold(undefined); me.mark([]); stage.visit(); }
    },
    over(town) { if (typeof town === 'object') stage.visit({ x: town.x, y: terrain.ground(town.x, town.z), z: town.z, away: 7 + town.r * 1.9, tilt: 1.5 }); else if (!town) stage.visit({ x: 0.6, y: 1.4, z: 1.2, away: 13, tilt: 1.8 }); else { const [x, z] = fromTown(0, 6); stage.visit({ x, y: 2, z, away: 26, tilt: 1.5 }); } },
    hold(next) {
      const was = held, same = was && next && ('item' in was ? 'item' in next && was.item === next.item : 'g' in next && was.id === next.id && was.g === next.g && was.c === next.c);
      held = next;
      if (!next) { token++; ghost.hide(); goods.hide(undefined); props.hide(undefined); shadows(); return; }
      const item = 'item' in next ? next.item : undefined, it = item === undefined ? undefined : want.items[item]!, size = it ? it.size * (1 + Math.min(it.grown, 12) * 0.07) : 1;
      const lay = (): void => { const h = held!; if ('g' in h) { const [w, d] = good$(h.g).size; ghost.at(h.x, h.z, h.r * TURN, w * (h.s ?? 1), d * (h.s ?? 1), h.ok); ghost.fit(h.s ?? 1, h.y ?? 0); } else ghost.at(h.x, h.z, h.r * TURN, KINDS[want.items[h.item]!.kind].room * 1.44, undefined, h.ok); ghost.kept(h.ok ? [] : h.kept ?? [], h); };
      if (!same) {
        const mine = ++token;
        goods.hide('g' in next ? next.id : undefined); props.hide(item);
        if (it) ghost.show(nature.get(it.kind), toneOf(THEMES[decor.theme], it.kind, it.tone), size);
        else if ('g' in next) { const { g, c } = next; ghost.show(undefined, '#ffffff', 1); goods.shape(g).then((s) => { if (mine === token && held) { ghost.show(s, dyeOf(g, c), 1); lay(); shadows(); } }, (e: unknown) => console.error(e)); }
      }
      lay(); shadows();
      if (!same) stage.bring(next.x, terrain.ground(next.x, next.z) + 0.4, next.z);
    },
    mark(lots, chosen) {
      const all = chosen === undefined ? lots : [...lots.filter((l) => l !== chosen), chosen], m = new THREE.Matrix4(), tone = new THREE.Color();
      all.forEach((n, i) => { const l = LOTS[n]!, [x, z] = fromTown(l.u, l.v), r = l.nook ? 1.35 : 1.95; marks.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, terrain.ground(x, z) + 0.14, z)); marks.setColorAt(i, tone.set(n === chosen ? '#ffd166' : '#ffffff')); });
      marks.count = all.length; marks.visible = all.length > 0; marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
      stage.touch();
    },
    update(next, now, look) { decor = look; want = next; meet(now, next.rounds); if (shown) stand(next.rounds, false, 0); },
    onCamera(fn) { stage.moved = fn; },
    framing: () => stage.framing(),
    setFraming: (view) => stage.setFraming(view),
    visit(place) {
      tour?.kill();
      // The tree of the round may still be a seedling, so go as close as its size asks for.
      const g = place?.id === 'tree' ? 0.3 + 0.7 * growth() : 1;
      stage.visit(place && g < 1 ? { ...place, y: place.y - 1.25 * (1 - g), away: place.away * g } : place);
    },
    settle(on) { if (inside) { rooms!.near(on); return; } tour?.kill(); stage.settle(on, true); },
    pose(clip) { posing = !!clip; tour?.kill(); bubble.classList.remove('on'); pal().pose(clip, stage.view.position); },
    within: (box) => stage.within(box),
    doze: (on) => stage.doze(on),
    get home() { return stage.home; },
    picture: (wide) => stage.picture(wide), frames: () => stage.renderer.info.render.frame,
    snap: (box, wide) => stage.snap(box, wide), portrait: (wide, high) => stage.portrait(wide, high),
    shells(next) { finds = next; scatter(); },
    seek() { const at = treasure.first(); if (at) { tour?.kill(); stage.visit({ ...at, y: at.y + 0.3, away: 7, tilt: 0.5 }); } },
    treat(words) { pal().greet(); say(words, crown); if (!stage.still) for (let i = 0; i < 4; i++) setTimeout(heart, i * 160); },
    gear(l) { stage.gear(l); },
    cheer() {
      stage.lively();
      pal().cheer();
      if (inside) return;
      // The round is over, so a short look at what it brought does not disturb anyone.
      if (stage.still || stage.held) return;
      tour?.kill();
      tour = gsap.delayedCall(2.7, () => { if (!news || stage.held) return; stage.visit(news); news = undefined;
        // Whoever turns the view meanwhile may look a little longer, but the camera always comes back.
        const back = (): void => { if (stage.held && stage.idle < 4) tour = gsap.delayedCall(1, back); else stage.visit(); };
        tour = gsap.delayedCall(5, back);
      });
    },
  };
  // Close to the companion there is little to see without it, but a slow line must not hide the island.
  if (near && !fresh) await Promise.race([here, new Promise((go) => { setTimeout(go, 4000); })]);
  setTimeout(enter, 1500);
  return me;
}
