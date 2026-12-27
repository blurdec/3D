/*
 * A station playing in a small window of its own, so it goes on when the radio is shut. It is YouTube's own
 * player, told to play, pause and how loud; nothing of YouTube is asked for before someone presses play.
 */
import { $ } from './dom';

export interface StationPlayer {
  play(id: string, name: string, src: string): void;
  pause(): void;
  stop(): void;
  /** Lift it above a window that has just opened. */
  raise(): void;
  readonly station: string;
  readonly playing: boolean;
}
const PLAYER = 'https://www.youtube-nocookie.com';

export function stationPlayer(changed: () => void): StationPlayer {
  const box = $('station'), screen = $('station-screen'), title = $('station-name'), toggle = $<HTMLButtonElement>('station-toggle'), loud = $<HTMLInputElement>('station-volume');
  let frame: HTMLIFrameElement | undefined, station = '', playing = false;
  const tell = (func: string, ...args: number[]): void => frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), PLAYER);
  const set = (on: boolean): void => { playing = on; toggle.textContent = on ? 'พัก' : 'เล่น'; changed(); };
  const it: StationPlayer = {
    play(id, name, src) {
      title.textContent = name;
      if (station !== id || !frame) {
        frame = document.createElement('iframe');
        frame.title = name; frame.allow = 'autoplay; encrypted-media'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
        frame.src = `${src}&origin=${encodeURIComponent(location.origin)}`;
        frame.onload = () => tell('setVolume', Number(loud.value));
        screen.replaceChildren(frame); station = id;
      } else tell('playVideo');
      set(true); it.raise();
    },
    pause() { if (!playing) return; tell('pauseVideo'); set(false); },
    stop() { if (!frame) return; frame = undefined; station = ''; screen.replaceChildren(); if (box.matches(':popover-open')) box.hidePopover(); set(false); },
    raise() { if (!frame) return; if (box.matches(':popover-open')) box.hidePopover(); box.showPopover(); },
    get station() { return station; },
    get playing() { return playing; },
  };
  toggle.onclick = () => { tell(playing ? 'pauseVideo' : 'playVideo'); set(!playing); };
  loud.oninput = () => tell('setVolume', Number(loud.value));
  $('station-close').onclick = () => it.stop();
  return it;
}
