import { ctx, mixOutput, unlock } from './chime';
import type { Instrument } from './studio';

type Partial = readonly [ratio: number, level: number, decay: number];
/** Original one-note patches. Each mode has its own detuned string, tine, or struck-bar spectrum. */
const MODES: Record<Exclude<Instrument, 'drums'>, readonly Partial[]> = {
  piano: [[1, .62, 1.3], [1.002, .16, 1.0], [2.002, .22, .45], [3.009, .12, .26], [4.023, .06, .14], [5.05, .04, .07]],
  guitar: [[1, .69, .85], [2, .25, .55], [3.005, .19, .29], [4.01, .09, .16], [5.007, .055, .07]],
  ukulele: [[1, .86, .49], [1.004, .09, .4], [2, .21, .27], [3, .10, .17], [4.018, .065, .10]],
  kalimba: [[1, .83, 1.1], [2.76, .19, .18], [5.49, .11, .055], [8.09, .04, .035]],
  xylophone: [[1, .72, .52], [3.997, .23, .12], [9.21, .09, .035]],
};
type LiveVoice = { source: AudioScheduledSourceNode; gain: GainNode };
const MAX_VOICES = 28;

export function studioVoice() {
  let bus: GainNode | undefined;
  const live = new Set<LiveVoice>();
  const notes = new Map<string, AudioBuffer>();
  function wake(): AudioContext | undefined {
    unlock();
    if (ctx && !bus) { bus = ctx.createGain(); bus.gain.value = 0; bus.connect(mixOutput(ctx)); }
    return ctx;
  }
  function level(value: number): void {
    if (ctx && bus) bus.gain.setTargetAtTime(Math.max(0, Math.min(1, value)), ctx.currentTime, .018);
  }
  function release(voice: LiveVoice, c: AudioContext): void {
    const now = c.currentTime;
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setTargetAtTime(0, now, .018);
    try { voice.source.stop(now + .1); } catch { /* already ended */ }
    live.delete(voice);
  }
  function stop(): void { if (ctx) for (const voice of live) release(voice, ctx); }
  function sample(c: AudioContext, instrument: Instrument, note: number): AudioBuffer {
    const key = instrument + note, cached = notes.get(key);
    if (cached) return cached;
    // The nearest note in a new octave is built on demand. Keep the sample cache bounded.
    const rate = 24_000, modes = instrument === 'drums' ? undefined : MODES[instrument], length = instrument === 'drums' ? .34 : Math.max(...modes!.map(m => m[2])) * 2.5;
    const buffer = c.createBuffer(1, Math.ceil(length * rate), rate), data = buffer.getChannelData(0);
    const f = 440 * 2 ** ((note - 69) / 12), wave = f * Math.PI * 2, drum = (note - 36) % 4;
    const partials = modes?.filter(m => m[0] * f < rate / 2) ?? [];
    let rng = 2785113 + note * 317, smooth = 0;
    for (let i = 0; i < data.length; i++) {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      const t = i / rate, noise = rng / 2 ** 31 - 1;
      smooth = smooth * .72 + noise * .28;
      let value = 0;
      if (instrument === 'drums') {
        const body = drum === 0 ? 51 : drum === 3 ? 117 : 178;
        const ring = Math.sin(2 * Math.PI * (body * t + 2.2 * (1 - Math.exp(-34 * t))));
        value = drum === 2 ? (noise - smooth) * .41 * Math.exp(-30 * t) :
          ring * (drum === 0 ? .76 : .31) * Math.exp(-t * (drum === 0 ? 16 : 24)) + smooth * (drum === 0 ? .13 : .95) * Math.exp(-t * 24);
      } else {
        for (const [ratio, gain, decay] of partials) value += Math.sin(t * wave * ratio) * gain * Math.exp(-5 * t / decay);
        value += smooth * .10 * Math.exp(-70 * t);
      }
      data[i] = value * Math.min(1, i / 98, (data.length - i - 1) / 280);
    }
    if (notes.size >= 64) notes.delete(notes.keys().next().value!);
    notes.set(key, buffer);
    return buffer;
  }
  function play(instrument: Instrument, values: readonly number[], when?: number): void {
    const c = ctx;
    if (!c || !bus || c.state === 'closed') return;
    // Notes requested by touches during browser resume use the same clock once it wakes.
    const at = Math.max(c.currentTime, when ?? c.currentTime) + .006;
    for (const note of values) {
      if (live.size >= MAX_VOICES) release(live.values().next().value!, c);
      const source = c.createBufferSource(), gain = c.createGain(), voice = { source, gain };
      source.buffer = sample(c, instrument, note);
      gain.gain.value = .19 / Math.sqrt(values.length);
      source.connect(gain).connect(bus);
      source.onended = () => { live.delete(voice); source.disconnect(); gain.disconnect(); };
      live.add(voice); source.start(at);
    }
  }
  function click(when: number, accented: boolean): void {
    const c = ctx;
    if (!c || !bus || c.state !== 'running') return;
    const oscillator = c.createOscillator(), gain = c.createGain(), voice = { source: oscillator, gain };
    if (live.size >= MAX_VOICES) release(live.values().next().value!, c);
    oscillator.frequency.value = accented ? 1050 : 740;
    gain.gain.setValueAtTime(.0001, when);
    gain.gain.linearRampToValueAtTime(.054, when + .005);
    gain.gain.exponentialRampToValueAtTime(.0001, when + .063);
    oscillator.connect(gain).connect(bus); live.add(voice);
    oscillator.onended = () => { live.delete(voice); oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(when); oscillator.stop(when + .07);
  }
  return { wake, level, stop, play, click };
}
