/* Short sounds made with Web Audio, no sound files: the notes at the end of a round, the clicks of the game, and what a companion says when it is stroked. */

const NOTES = { focus: [523.25, 659.25, 783.99, 1046.5], rest: [783.99, 659.25, 523.25] };
export let ctx: AudioContext | undefined;
/** When sound was last allowed to start. Never, until then. */
export let began = Infinity;

/** Browsers allow sound only after a tap or key press, so call this from one. Before one it does no harm: some browsers let a page they know play at once. */
export function unlock(allowed?: () => void): void {
  try { if (!ctx) { const c = ctx = new AudioContext(); c.onstatechange = () => { began = c.state === 'running' ? performance.now() : Infinity; if (c.state === 'running') allowed?.(); }; } if (ctx.state !== 'running') void ctx.resume().catch(() => {}); } catch { /* no sound on this device */ }
}

let output: DynamicsCompressorNode | undefined;
export function mixOutput(context: AudioContext): AudioNode {
  if (!output) {
    output = context.createDynamicsCompressor();
    output.threshold.value = -12; output.knee.value = 8; output.ratio.value = 16;
    output.attack.value = 0.003; output.release.value = 0.2;
    const headroom = context.createGain();
    headroom.gain.value = 0.82;
    output.connect(headroom).connect(context.destination);
  }
  return output;
}

/** How loud each kind may be, 0 to 1. The mixer sets these. */
export const levels = { bell: 1, game: 1, pet: 1 };

export function chime(kind: keyof typeof NOTES): void {
  // Notes given to a sleeping device would all ring later, at the first tap.
  if (ctx?.state !== 'running' || !levels.bell) return;
  const c = ctx, out = c.createGain(), soft = c.createBiquadFilter();
  soft.type = 'lowpass'; soft.frequency.value = 2400;
  out.gain.value = 0.16 * levels.bell ** 2;
  out.connect(soft).connect(mixOutput(c));
  NOTES[kind].forEach((hz, i) => {
    const at = c.currentTime + 0.03 + i * 0.19;
    for (const [times, loud, ring] of [[1, 1, 1.5], [3.93, 0.16, 0.22]] as const) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = hz * times;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(loud, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + ring);
      o.connect(g).connect(out);
      o.start(at); o.stop(at + ring + 0.05);
    }
  });
}

/** One small voice: a pitch that slides through these, over so many seconds. */
function voice(from: number, hz: readonly number[], long: number, loud: number, type: OscillatorType = 'sine', dull = 3000): void {
  if (ctx?.state !== 'running' || !loud) return;
  const c = ctx, at = c.currentTime + 0.01 + from, o = c.createOscillator(), g = c.createGain(), soft = c.createBiquadFilter();
  soft.type = 'lowpass'; soft.frequency.value = dull; o.type = type;
  o.frequency.setValueAtTime(hz[0]!, at); hz.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, at + (long * (i + 1)) / (hz.length - 1)));
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + Math.min(0.02, long / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
  o.connect(soft).connect(g).connect(mixOutput(c)); o.start(at); o.stop(at + long + 0.02);
}
/** The clicks of the game: something paid for, or something set down on the island. */
export function blip(kind: 'coin' | 'set'): void {
  const l = levels.game ** 2;
  if (kind === 'coin') { voice(0, [1318.5, 1318.5], 0.16, 0.07 * l); voice(0.08, [1975.5, 1975.5], 0.34, 0.07 * l); } else voice(0, [340, 190], 0.13, 0.16 * l, 'triangle', 1400);
}
/** Each kind of animal has its own small voice, higher for the small ones. */
const VOICES: Record<string, readonly (readonly [from: number, hz: readonly number[], long: number])[]> = {
  cat: [[0, [620, 880, 700], 0.32]], dog: [[0, [420, 520, 330], 0.13], [0.18, [440, 560, 340], 0.15]], rabbit: [[0, [980, 1240], 0.09], [0.12, [1040, 1320], 0.1]],
  bear: [[0, [240, 300, 210], 0.36]], fox: [[0, [700, 980, 760], 0.14], [0.17, [760, 1080, 800], 0.18]], panda: [[0, [330, 440, 360], 0.26], [0.28, [360, 420, 330], 0.2]],
};
export function coo(animal: string): void { const l = 0.07 * levels.pet ** 2, up = 0.96 + Math.random() * 0.08; for (const [from, hz, long] of VOICES[animal] ?? VOICES.cat!) voice(from, hz.map((f) => f * up), long, l, 'triangle', 2200); }
