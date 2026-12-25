/* The board in the town hall: what is on now, what comes soon, and what was announced. All of it is real. No page here. */
import { jars, ripe } from './capsule';
import { examsOf, until } from './jobs';
import notes from './notices.json';
import type { Save } from './save';
import { coming, current, daysLeft, FESTIVALS, oddsFor } from './seasons';
import { live, posted, type Notice as Posted, type Words } from './site';
import { back, dayKey } from './stats';
import { english, inTongue } from './tongue';
import { dayKind, KINDS, skyOf, type Kind } from './weather';

export type Opens = 'paper' | 'feast' | 'plan' | 'capsule';
export interface Pin { title: string; body: string; opens?: Opens; sky?: Kind }
interface Notice { from: string; to: string; title: string; body: string }
const file = inTongue(notes);
export const wordsOf = (n: Posted): Words => (english && n.en) || n;
const DAY = 86_400_000, MONTH = new Intl.DateTimeFormat('th-TH', { day: 'numeric', month: 'short' });
const ADVICE: Record<Kind, string> = { sunny: 'ผ้าแห้งไวแน่นอน', cloudy: 'เดินเล่นกำลังสบาย', rainy: 'พกร่มไว้หน่อยก็ดี', snowy: 'ใส่ผ้าพันคอด้วยนะ' };

export function pins(save: Pick<Save, 'log' | 'things'>, now: number, { fresh, born, notices = file.notices }: { /** The newest paper has not been read. */ fresh: boolean; born?: string | undefined; notices?: readonly Notice[] }): Pin[] {
  const out: Pin[] = [], today = dayKey(now), odds = oddsFor(born), set = skyOf(save.things), on = current(now, born)[0], next = coming(now, born, 1)[0];
  if (fresh) out.push({ title: 'หนังสือพิมพ์ฉบับใหม่', body: 'เรื่องของสัปดาห์ที่แล้ว อ่านฟรีเหมือนเดิม', opens: 'paper' });
  const all = jars(save.things).filter((j) => !j.seen), open = all.filter((j) => ripe(j, now)).length;
  if (open) out.push({ title: 'แคปซูลเวลาครบกำหนด', body: `มีจดหมายจากคุณในอดีต ${open} ใบ`, opens: 'capsule' });
  if (on) out.push({ title: FESTIVALS[on.id].name, body: daysLeft(on, now) === 1 ? 'วันนี้วันสุดท้าย' : `อีก ${daysLeft(on, now)} วันจะจบงาน`, opens: 'feast' });
  const exam = examsOf(save.things).find((e) => e.day >= today);
  if (exam) out.push({ title: exam.name, body: until(exam.day, today), opens: 'plan' });
  for (const n of posted(live.site, today)) { const { title, body } = wordsOf(n); out.push({ title, body }); }
  for (const n of notices) if (n.from <= today && today <= n.to) out.push({ title: n.title, body: n.body });
  const kind = dayKind(new Date(now), odds, set), morrow = dayKind(back(now, -1), odds, set);
  out.push({ title: `วันนี้${KINDS[kind]}`, body: morrow === kind ? ADVICE[kind] : `พรุ่งนี้${KINDS[morrow]} ${ADVICE[morrow]}`, sky: kind });
  if (!on && next && next.from - now < 45 * DAY) out.push({ title: FESTIVALS[next.id].name, body: `เริ่ม ${MONTH.format(next.from)}` });
  return out;
}
