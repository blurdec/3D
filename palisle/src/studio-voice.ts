import { ctx, mixOutput, unlock } from './chime';
import type { Instrument } from './studio';
import { render } from './studio-sound';

type LiveVoice = { source: AudioScheduledSourceNode; gain: GainNode };
const MAX_VOICES = 28, RATE = 32_000;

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
    const data = render(instrument, note, RATE), buffer = c.createBuffer(1, data.length, RATE);
    buffer.copyToChannel(data, 0);
    if (notes.size >= 64) notes.delete(notes.keys().next().value!);
    notes.set(key, buffer);
    return buffer;
  }
  /** Work out samples ahead of the first touch, one at a time so nothing stutters. */
  let warming = 0;
  function warm(instrument: Instrument, values: readonly number[]): void {
    clearTimeout(warming);
    const [first, ...rest] = values;
    if (first === undefined || !ctx || ctx.state === 'closed') return;
    sample(ctx, instrument, first);
    warming = window.setTimeout(warm, 16, instrument, rest);
  }
  function play(instrument: Instrument, values: readonly number[], when?: number): void {
    const c = ctx;
    if (!c || !bus || c.state === 'closed') return;
    // A cold sample can take more than one audio block to render. Prepare the whole
    // chord first so every voice is still scheduled on the same audio clock.
    const buffers = values.map((note) => sample(c, instrument, note));
    const at = Math.max(c.currentTime, when ?? c.currentTime) + .006;
    const strum = instrument === 'guitar' || instrument === 'ukulele' ? .026 : 0;
    for (const [i, buffer] of buffers.entries()) {
      if (live.size >= MAX_VOICES) release(live.values().next().value!, c);
      const source = c.createBufferSource(), gain = c.createGain(), voice = { source, gain };
      source.buffer = buffer;
      gain.gain.value = .19 / Math.sqrt(values.length);
      source.connect(gain).connect(bus);
      source.onended = () => { live.delete(voice); source.disconnect(); gain.disconnect(); };
      live.add(voice); source.start(at + i * strum);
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
  return { wake, level, stop, play, click, warm };
}
