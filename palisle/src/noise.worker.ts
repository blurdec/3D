import { render, type Loop } from './noise';

// Working out a loop takes a moment, so it happens here and the island keeps moving.
onmessage = (e: MessageEvent<Loop>) => { const sides = render(e.data); postMessage([e.data, sides], { transfer: sides.map((s) => s.buffer) }); };
