/* A card in the companion's paws, for going over lessons together. It is lifted into view, turned over where it is held, and put down
 * before the next one comes up. The two sides are drawn on canvases, so any writing and any picture can be on them. */
import * as THREE from 'three';
import type { Pal } from './pals';

export interface Study { front: string; back: string; picture?: CanvasImageSource & { width: number; height: number } }
export interface Hand {
  /** Hold this card, question side first. Without one, put down what is held. */
  show(card: Study | undefined): void;
  /** Turn it to the other side. */
  flip(back: boolean): void;
  /** Glad of a right answer, or kind about a wrong one. */
  answer(good: boolean): void;
  /** There is, or still is, a card in the paws. */
  readonly on: boolean;
  /** For the browser checks: how far up and how far round it is. */
  readonly at: { up: number; turned: number };
  move(dt: number, pal: Pal, still: boolean): void;
  leave(): void;
}

const W = .76, H = .5, Y = .28, Z = .4, PX = 1024, PY = Math.round(PX * H / W);

/** Words broken to fit, the largest size that takes them all. Thai has no spaces, so the browser says where a word ends. */
export function wrap(text: string, width: number, height: number, measure: (s: string, size: number) => number): { size: number; lines: string[] } {
  const words = [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].map((s) => s.segment);
  for (let size = 160; ; size -= 4) {
    const lines: string[] = [''];
    for (const w of words) {
      const last = lines[lines.length - 1]!;
      if (w === '\n') lines.push('');
      else if (!last || measure(last + w, size) <= width) lines[lines.length - 1] = last + w;
      else lines.push(w.trimStart());
    }
    if ((lines.length * size * 1.3 <= height && lines.every((l) => measure(l, size) <= width)) || size <= 32) return { size, lines };
  }
}

function draw(g: CanvasRenderingContext2D, text: string, edge: string, picture?: Study['picture']): void {
  g.clearRect(0, 0, PX, PY);
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(0, 0, PX, PY, 72); g.fill();
  g.lineWidth = 20; g.strokeStyle = edge; g.beginPath(); g.roundRect(28, 28, PX - 56, PY - 56, 50); g.stroke();
  // The paws rest over the top edge: the writing begins below them.
  let top = 150, high = PY - 200;
  if (picture) {
    const most = high * .55, k = Math.min((PX - 160) / picture.width, most / picture.height), w = picture.width * k, h = picture.height * k;
    g.drawImage(picture, (PX - w) / 2, top, w, h); top += h + 16; high -= h + 16;
  }
  const font = (size: number): string => `600 ${size}px Mitr, sans-serif`;
  const { size, lines } = wrap(text, PX - 150, high, (s, n) => { g.font = font(n); return g.measureText(s).width; });
  g.font = font(size); g.fillStyle = '#253f45'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const from = top + high / 2 - (lines.length - 1) * size * .65;
  lines.forEach((l, i) => g.fillText(l.trim(), PX / 2, from + i * size * 1.3, PX - 130));
}

export function buildHand(group: THREE.Group, changed: () => void): Hand {
  const card = new THREE.Group(); card.visible = false; group.add(card);
  const side = (): { g: CanvasRenderingContext2D; map: THREE.CanvasTexture; mesh: THREE.Mesh } => {
    const c = document.createElement('canvas'); c.width = PX; c.height = PY;
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    // Not lit and not toned: the writing stays as dark on as light at any time of day.
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, alphaTest: .5, toneMapped: false, fog: false }));
    card.add(mesh); return { g: c.getContext('2d')!, map, mesh };
  };
  const front = side(), back = side();
  front.mesh.position.z = .006; back.mesh.position.z = -.006; back.mesh.rotation.y = Math.PI;
  let now: Study | undefined, next: Study | undefined, up = 0, turned = 0, want = 0, mood = 0, good = true, clock = 0;
  const to = new THREE.Vector3(), rest = new THREE.Vector3();
  function paint(c: Study): void {
    draw(front.g, c.front, '#f3b9c6', c.picture); draw(back.g, c.back, '#9fd3bd');
    front.map.needsUpdate = back.map.needsUpdate = true;
  }
  const near = (dt: number, rate: number): number => 1 - Math.exp(-dt * rate);
  return {
    show(c) {
      next = c; want = 0;
      if (c && !now) { now = c; paint(c); turned = 0; card.visible = true; }
      changed();
    },
    flip(over) { if (now && next === now) { want = over ? Math.PI : 0; changed(); } },
    answer(right) { good = right; mood = 1.2; changed(); },
    get on() { return !!now; },
    get at() { return { up, turned }; },
    move(dt, pal, still) {
      if (!now) return;
      clock += dt; mood = Math.max(0, mood - dt);
      // Down first, then the next one comes up with its question towards the reader.
      const leaving = next !== now;
      up = still ? (next ? 1 : 0) : up + ((leaving ? 0 : 1) - up) * near(dt, 8);
      if (leaving && (still || up < .06)) {
        now = next;
        if (!now) { up = 0; card.visible = false; changed(); return; }
        paint(now); turned = want = 0;
      }
      turned = still ? want : turned + (want - turned) * near(dt, 9);
      // It comes away from the chest while it turns, so that no edge goes through the companion.
      const out = Math.sin(turned) * W * .55, y = Y - (1 - up) * .26;
      card.position.set(0, y + (good && mood ? Math.abs(Math.sin(clock * 9)) * .03 * mood : 0), Z + out);
      card.rotation.set(-.2, turned, 0);
      card.scale.setScalar(.35 + .65 * up);
      group.updateMatrixWorld(true);
      // Two small paws resting over the top edge: short arms, nothing stretched. Its own right paw is on the left of the screen.
      const half = W / 2 * card.scale.x - .02;
      for (const [paw, s] of [['R', -1], ['L', 1]] as const) {
        const at = pal.paw(paw, rest);
        to.set(s * (half - .17) * Math.max(.6, Math.abs(Math.cos(turned))), y + H * .47, card.position.z + .06).applyMatrix4(group.matrixWorld);
        if (at) to.lerpVectors(at, to, up);
        pal.reach(paw, to, .2);
      }
      if (mood) { if (good) pal.face('joy', .1); pal.lean(good ? 0 : Math.abs(Math.sin(clock * 7)) * .12 * mood, good ? Math.sin(clock * 8) * .1 * mood : .08); }
      else pal.lean(.05, Math.sin(clock * .9) * .02);
      if (still || Math.abs(want - turned) > .002 || up < .998 || mood) changed();
    },
    leave() { now = next = undefined; up = turned = want = mood = 0; card.visible = false; },
  };
}
