import { minutes, RANGE, type Settings } from '../save';
import type { Phase } from '../timer';
import { $ } from './dom';
import { NAME } from './panel';

/** The three minute steppers. */
export function setupTimes(current: () => Settings, change: (phase: Phase, value: number) => void): () => void {
  const rows = (Object.keys(RANGE) as Phase[]).map((phase) => {
    const [min, max] = RANGE[phase], step = phase === 'focus' ? 5 : 1, row = document.createElement('div');
    row.className = 'stepper';
    row.innerHTML = `<label for="m-${phase}">${NAME[phase]}</label><button type="button" aria-label="ลดเวลา${NAME[phase]}">−</button><input id="m-${phase}" type="number" inputmode="numeric" min="${min}" max="${max}"><button type="button" aria-label="เพิ่มเวลา${NAME[phase]}">+</button><span>นาที</span>`;
    const input = row.querySelector('input')!, [less, more] = row.querySelectorAll('button');
    const set = (v: number): void => { change(phase, minutes(phase, v)); paint(); };
    // From 1 the next step up is 5, not 6: steps land on round numbers.
    less!.onclick = () => set(Math.ceil(current()[phase] / step - 1) * step);
    more!.onclick = () => set(Math.floor(current()[phase] / step + 1) * step);
    input.onchange = () => set(input.value ? Number(input.value) : current()[phase]);
    $('steppers').append(row);
    return { phase, input, less: less!, more: more!, min, max };
  });
  function paint(): void {
    for (const r of rows) { const v = current()[r.phase]; r.input.value = String(v); r.less.disabled = v <= r.min; r.more.disabled = v >= r.max; }
  }
  paint();
  return paint;
}
