import { KEY } from '../save';
import type { Site } from '../site';
import { isTrial, trialKey, TRIALS, type Reach, type Trial } from '../trials';
import { $, swap } from './dom';
import flask from './icons/flask.webp';

interface Hooks { joined(): boolean; join(on: boolean): void; site(): Site; /** Can this browser do it? */ can(t: Trial): boolean; /** One was turned on or off. */ turned(t: Trial, on: boolean): void; open(t: Trial): void; /** Tell us how it went. */ ask(title: string): void; tell(text: string): void }
export interface Trials { paint(): void; /** Is this one on, here and now? */ has(t: Trial): boolean }

/** Things that are not finished yet: joining, turning each on, and what is known to be wrong with it. */
export function setupTrials(on: Hooks): Trials {
  const box = $('trials'), body = $('trials-body');
  let was = '';
  const reach = (t: Trial): Reach => on.site().trials[t] ?? 'test';
  const mayUse = (t: Trial): boolean => reach(t) === 'all' || (reach(t) === 'test' && on.joined());
  const kept = (t: Trial): boolean => { try { return localStorage.getItem(trialKey(KEY, t)) === '1'; } catch { return false; } };
  const has = (t: Trial): boolean => mayUse(t) && on.can(t) && kept(t);
  const all = (): Trial[] => (Object.keys(TRIALS) as Trial[]).filter((t) => reach(t) !== 'off');

  function one(t: Trial): string {
    const { name, say, known } = TRIALS[t], can = on.can(t), use = mayUse(t);
    return `<li class="trial">${use && can ? `<button class="switch" type="button" role="switch" aria-checked="${kept(t)}" data-k="t-${t}" data-turn="${t}"><span>${name}<small>${say}</small></span><i class="flip"></i></button>` : `<p><b>${name}</b><small>${say}</small></p>`}
${use && !can ? '<p class="cannot">เบราว์เซอร์นี้ยังใช้ชิ้นนี้ไม่ได้</p>' : ''}<details><summary>เรื่องที่รู้แล้ว</summary><ul>${known.map((k) => `<li>${k}</li>`).join('')}</ul></details>
${use && can ? `<div class="row">${t === 'float' && kept(t) ? '<button class="btn" type="button" data-k="open-float" data-open="float">เปิดนาฬิกาลอย</button>' : ''}<button class="btn" type="button" data-k="a-${t}" data-ask="${t}">เล่าให้เราฟัง</button></div>` : ''}</li>`;
  }
  function paint(): void {
    if (!box.matches(':popover-open')) return;
    const joined = on.joined(), list = all();
    const html = `<div class="counter"><img src="${flask}" alt="" width="192" height="192"><p><b>${joined ? 'คุณเป็นนักทดลองของเกาะ' : 'ลองของใหม่ก่อนใคร'}</b>${joined ? 'เปิดทีละอย่างได้ตามใจ ถ้าอันไหนแปลกๆ ปิดแล้วเล่าให้เราฟังนะ' : 'ของพวกนี้ยังไม่เสร็จดี อาจแปลกหรือหายไปได้ แต่ไม่แตะเกาะ รอบโฟกัส และเปลือกหอยของคุณ'}</p></div>
${joined ? '' : '<button class="btn main wide" type="button" data-k="join" data-join="on">ขอลองด้วย</button>'}${list.length ? `<ul class="trials">${list.map(one).join('')}</ul>` : '<p class="none">ตอนนี้ยังไม่มีของให้ลอง ถ้ามีจะบอกในข่าวเกาะ</p>'}
${joined ? '<button class="text wide" type="button" data-k="out" data-join="off">เลิกเป็นนักทดลอง</button>' : ''}`;
    if (html !== was) { const open = [...body.querySelectorAll('details')].map((d) => d.open); was = html; swap(body, html); body.querySelectorAll('details').forEach((d, i) => { d.open = !!open[i]; }); }
  }
  const turn = (t: Trial, to: boolean): void => { try { if (to) localStorage.setItem(trialKey(KEY, t), '1'); else localStorage.removeItem(trialKey(KEY, t)); } catch { on.tell('เบราว์เซอร์นี้ไม่ให้จำค่าไว้'); return; } on.turned(t, to); };
  body.addEventListener('click', (e) => {
    const d = (e.target as Element).closest<HTMLButtonElement>('button')?.dataset; if (!d) return;
    if (d.join) { const to = d.join === 'on'; if (!to) for (const t of Object.keys(TRIALS) as Trial[]) if (kept(t)) turn(t, false); on.join(to); on.tell(to ? 'ยินดีต้อนรับ นักทดลอง' : 'ปิดของทดลองทั้งหมดแล้ว'); paint(); }
    else if (isTrial(d.turn)) { turn(d.turn, !kept(d.turn)); paint(); }
    else if (isTrial(d.open)) on.open(d.open);
    else if (isTrial(d.ask)) { box.hidePopover(); on.ask(TRIALS[d.ask].name); }
  });
  box.addEventListener('toggle', (e) => { if ((e as ToggleEvent).newState === 'open') { was = ''; paint(); } });
  return { paint, has };
}
