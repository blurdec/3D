import { $, say } from './dom';
import type { Timer } from '../timer';

/** Another view of the running round; the existing timer still handles all actions. */
export function focusWidget(current: () => Timer, time: () => string, picture: () => boolean, press: () => void, float: () => void): () => void {
  const box = $('focus-widget'), run = $<HTMLButtonElement>('widget-toggle');
  run.onclick = () => { press(); paint(); };
  $('widget-float').onclick = float;
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    $('widget-float').hidden = !picture();
    const { phase, status } = current();
    say($('widget-time'), time());
    say($('widget-phase'), phase === 'focus' ? 'โฟกัส' : phase === 'short' ? 'พักสั้น' : 'พักยาว');
    say(run, status === 'running' ? 'พักก่อน' : status === 'paused' ? 'ทำต่อ' : 'เริ่ม');
  }
  box.addEventListener('toggle', paint);
  return paint;
}
