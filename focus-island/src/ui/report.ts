import { WHYS, type Kind, type Why } from '../friends';
import { $, esc } from './dom';

const WHAT: Record<Kind, string> = { name: 'ชื่อของคนนี้', isle: 'ชื่อเกาะ', note: 'ข้อความในสมุดเยี่ยม', post: 'ข้อความในโปสการ์ด', idea: 'ไอเดียบนกระดาน', word: 'ความเห็นใต้ไอเดีย' };
/** Ask the people who look after the island to read something. */
/** `send` says what went wrong, or nothing. */
export function setupReport(send: (kind: Kind, ref: string, why: Why) => Promise<string | undefined>, tell: (text: string) => void): (kind: Kind, ref: string, words: string) => void {
  const box = $('report'), body = $('report-body');
  let kind: Kind = 'name', ref = '';
  body.addEventListener('submit', (e) => {
    e.preventDefault();
    const why = new FormData(e.target as HTMLFormElement).get('why') as Why | null, b = body.querySelector<HTMLButtonElement>('[type=submit]')!, wrong = body.querySelector<HTMLElement>('.wrong')!;
    if (!why) { wrong.hidden = false; wrong.textContent = 'เลือกเหตุผลก่อนนะ'; return; }
    b.disabled = true;
    void send(kind, ref, why).then((snag) => {
      b.disabled = false;
      if (snag) { wrong.hidden = false; wrong.textContent = snag; return; }
      box.hidePopover(); tell('ส่งให้ผู้ดูแลแล้ว ขอบคุณที่บอกนะ');
    });
  });
  return (k, id, words) => {
    kind = k; ref = id;
    body.innerHTML = `<p class="hint flat">${WHAT[k]}</p><blockquote>${esc(words)}</blockquote><form class="whys">${(Object.entries(WHYS) as [Why, string][]).map(([v, name]) => `<label><input type="radio" name="why" value="${v}"><i></i>${name}</label>`).join('')}<p class="wrong" role="alert" hidden></p><button class="btn main wide" type="submit">ส่งให้ผู้ดูแล</button></form><p class="hint">เขาจะไม่รู้ว่าใครแจ้ง</p>`;
    box.showPopover();
  };
}
