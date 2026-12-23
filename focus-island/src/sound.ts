/* What plays while a round runs: any mix of the island's sounds, and a tone made of two close pitches, one for each ear. */
import { ctx } from './chime';
import type { Part } from './daylight';
import { RATE, type Loop, type Stereo } from './noise';

export const LAYERS = ['beat', 'waves', 'rain', 'forest', 'fire', 'music'] as const;
export type Layer = (typeof LAYERS)[number];
/** How many times a second the two ears drift apart and together. */
export const BEATS = { alpha: 10, beta: 15, gamma: 40 } as const;
export type Beat = keyof typeof BEATS;
export interface Sound { on: Layer[]; /** 0–1 for each. */ loud: Record<Layer, number>; beat: Beat }

type Source = Loop | Beat;
/** What should be heard right now, and how loud. The tone is for focus only, and the forest changes with the hour. */
export function sources(s: Sound, focus: boolean, part: Part): Partial<Record<Source, number>> {
  const out: Partial<Record<Source, number>> = {};
  for (const l of s.on) if (l !== 'beat') out[l === 'forest' ? (part === 'night' ? 'night' : 'birds') : l] = s.loud[l]; else if (focus) out[s.beat] = s.loud.beat;
  return out;
}

const CARRIER = 200;
let worker: Worker | undefined, out: AudioNode | undefined;
let want: Partial<Record<Source, number>> = {};
const ready = new Map<Loop, AudioBuffer>(), asked = new Set<Loop>();
const live = new Map<Source, { gain: GainNode; stop: () => void; ending: number }>();

function ask(loop: Loop): void {
  if (asked.has(loop)) return;
  asked.add(loop);
  worker ??= Object.assign(new Worker(new URL('./noise.worker.ts', import.meta.url), { type: 'module' }), {
    onmessage: ({ data: [name, sides] }: MessageEvent<[Loop, Stereo]>) => {
      const buffer = ctx!.createBuffer(2, sides[0].length, RATE);
      sides.forEach((side, i) => buffer.copyToChannel(side, i));
      ready.set(name, buffer);
      hear(want);
    },
  });
  worker.postMessage(loop);
}

function start(c: AudioContext, name: Source): (() => void) | undefined {
  const gain = c.createGain();
  gain.gain.value = 0;
  if (!out) { const squeeze = c.createDynamicsCompressor(); squeeze.threshold.value = -10; squeeze.connect(c.destination); out = squeeze; }
  gain.connect(out);
  let players: AudioScheduledSourceNode[];
  if (name in BEATS) {
    const join = c.createChannelMerger(2), apart = BEATS[name as Beat] / 2;
    players = [-apart, apart].map((d, ear) => { const o = c.createOscillator(); o.frequency.value = CARRIER + d; o.connect(join, 0, ear); o.start(); return o; });
    join.connect(gain);
  } else {
    const buffer = ready.get(name as Loop);
    if (!buffer) { ask(name as Loop); return; }
    const p = c.createBufferSource(); p.buffer = buffer; p.loop = true; p.connect(gain); p.start(0, Math.random() * buffer.duration);
    players = [p];
  }
  const stop = (): void => { for (const p of players) p.stop(); gain.disconnect(); live.delete(name); };
  live.set(name, { gain, stop, ending: 0 });
  return stop;
}

/** Fade to this mix. Safe to call at any time with the same mix. */
export function hear(mix: Partial<Record<Source, number>>): void {
  want = mix;
  if (!ctx) return; // nothing may play before the first tap; that tap calls again
  // On an iPhone this lets it play with the ring switch off, but only while something is asked for.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = Object.keys(mix).length ? 'playback' : 'auto';
  for (const name of Object.keys(mix) as Source[]) if (!live.has(name)) start(ctx, name);
  for (const [name, l] of live) {
    const loud = mix[name];
    // Ears hear in steps of double, so the slider is squared. The bare tone is far louder than noise at the same number.
    l.gain.gain.setTargetAtTime(loud === undefined ? 0 : loud ** 2 * (name in BEATS ? 0.16 : 2.2), ctx.currentTime, loud === undefined ? 0.5 : 0.35);
    if (loud !== undefined) { clearTimeout(l.ending); l.ending = 0; } else l.ending ||= window.setTimeout(l.stop, 3500);
  }
}
