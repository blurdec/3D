import { ctx, unlock } from '../chime';
import { $ } from './dom';

/** A file stays in this tab. Only the browser's decoder reads it. */
export function localMusic(refresh: () => void): (volume: number) => boolean {
  const file = $('local-file') as HTMLInputElement, player = $('local-player') as HTMLAudioElement;
  const status = $('local-title'), controls = $('local-controls');
  let url = '', gain: GainNode | undefined;
  function clear(): void {
    player.pause();
    player.removeAttribute('src');
    player.load();
    if (url) URL.revokeObjectURL(url);
    file.value = url = status.textContent = '';
    controls.hidden = true;
    refresh();
  }
  $('local-choose').onclick = () => file.click();
  $('local-remove').onclick = clear;
  $('local-repeat').onchange = (e) => { player.loop = (e.target as HTMLInputElement).checked; };
  player.onplay = () => { unlock(); refresh(); };
  player.onpause = refresh;
  player.onerror = () => {
    if (!url || !player.error) return;
    clear();
    status.textContent = 'เล่นไฟล์นี้ไม่ได้ ลองเลือกไฟล์เสียงอื่น';
  };
  file.onchange = () => {
    const selected = file.files?.[0];
    if (!selected) return;
    clear();
    unlock();
    if (ctx && !gain) {
      gain = ctx.createGain();
      ctx.createMediaElementSource(player).connect(gain).connect(ctx.destination);
    }
    url = URL.createObjectURL(selected);
    status.textContent = selected.name;
    controls.hidden = false;
    player.src = url;
    // If autoplay is restricted, the native play button remains available.
    void player.play().catch(() => refresh());
  };
  return (volume) => {
    if (!url) return false;
    if (gain) gain.gain.setTargetAtTime(volume, gain.context.currentTime, 0.02);
    else player.volume = volume;
    return !player.paused && !player.ended;
  };
}
