/* The free tools, as they stand in the page before a script wakes them (web/tools.ts). */
import { esc, icon, PALS, type Ctx } from './parts';

export const SOUNDS = {
  rain: ['ฝนโปรย', 'Soft drizzle', 'rain'], window: ['ฝนริมหน้าต่าง', 'Window rain', 'window'], garden: ['ฝนในสวน', 'Garden rain', 'garden'], far: ['ฝนไกลๆ', 'Distant rain', 'far'],
  waves: ['คลื่นทะเล', 'Ocean waves', 'waves'], river: ['ลำธาร', 'Stream', 'river'], aqua: ['ใต้น้ำ', 'Under water', 'aqua'],
  forest: ['ป่าบนเกาะ', 'Island forest', 'forest'], birds: ['นกยามเช้า', 'Morning birds', 'birds'], night: ['คืนฤดูร้อน', 'Summer night', 'moon'], wind: ['สายลม', 'Wind', 'wind'], snow: ['เดินบนหิมะ', 'Walk in the snow', 'snow'],
  fire: ['เตาผิง', 'Fireplace', 'fire'], cafe: ['ร้านกาแฟ', 'Café', 'cafe'], library: ['ห้องสมุด', 'Library', 'book'], white: ['เสียงขาว', 'White noise', 'noise'], pink: ['เสียงชมพู', 'Pink noise', 'noise'], brown: ['เสียงน้ำตาล', 'Brown noise', 'noise'],
} as const;
export type SoundId = keyof typeof SOUNDS;
export const soundName = (id: SoundId, c: Ctx): string => c.t(SOUNDS[id][0], SOUNDS[id][1]);
const SHELVES: readonly (readonly [th: string, en: string, ids: readonly SoundId[]])[] = [
  ['ฝน', 'Rain', ['rain', 'window', 'garden', 'far']], ['ทะเลกับสายน้ำ', 'Sea and water', ['waves', 'river', 'aqua']], ['ป่ากับท้องฟ้า', 'Forest and sky', ['forest', 'birds', 'night', 'wind', 'snow']],
  ['ในบ้านในเมือง', 'Indoors and in town', ['fire', 'cafe', 'library']], ['เสียงนิ่ง', 'Steady noise', ['white', 'pink', 'brown']],
];
const one = (id: SoundId, c: Ctx): string => `<li class="snd" data-layer="${id}"><button type="button" aria-pressed="false">${icon(SOUNDS[id][2])}<span>${soundName(id, c)}</span></button><input type="range" min="5" max="100" value="60" aria-label="${c.t('ความดัง', 'Volume of')} ${soundName(id, c)}"></li>`;

const BLENDS = [['rain:60 window:30 fire:35', 'อ่านหนังสือวันฝนตก', 'Rainy day reading'], ['waves:65 wind:25', 'ริมทะเล', 'By the sea'], ['cafe:50 far:35', 'คาเฟ่อุ่นๆ', 'Warm café'], ['forest:55 birds:30 river:35', 'เช้าในป่า', 'Forest morning'], ['night:45 library:40', 'อ่านดึก', 'Late night']] as const;
/** `only` gives a small one with a few sounds. */
export function mixer(c: Ctx, only?: readonly SoundId[]): string {
  const foot = `<div class="mixfoot"><button type="button" class="btn" data-stop disabled>${icon('pause')}${c.t('หยุดทั้งหมด', 'Stop all')}</button><label>${c.t('ปิดเองใน', 'Turn off after')} <select data-off><option value="0">${c.t('ไม่ปิด', 'Never')}</option>${[15, 25, 45, 60].map((m) => `<option value="${m}">${m} ${c.t('นาที', 'min')}</option>`).join('')}</select></label><p data-say role="status"></p></div>`;
  const say = `data-loading="${c.t('กำลังโหลดเสียง', 'Loading the sound')}" data-failed="${c.t('โหลดเสียงไม่ได้ ลองแตะอีกครั้ง', 'The sound did not load. Tap it again')}"`;
  if (only) return `<div class="mixer small" data-tool="mixer" ${say}><ul>${only.map((id) => one(id, c)).join('')}</ul>${foot}</div>`;
  return `<div class="mixer" data-tool="mixer" ${say}><div class="blends" role="group" aria-label="${c.t('ชุดพร้อมฟัง', 'Ready mixes')}">${BLENDS.map(([mix, th, en]) => `<button type="button" data-blend="${mix}">${c.t(th, en)}</button>`).join('')}</div>${SHELVES.map(([th, en, ids]) => `<h2>${c.t(th, en)}</h2><ul>${ids.map((id) => one(id, c)).join('')}</ul>`).join('')}${foot}</div>`;
}

/** `pomodoro` goes round by itself, `study` counts up or down and keeps a list of the day, `pal` has an animal beside it. */
export function timer(c: Ctx, kind: 'pomodoro' | 'study' | 'pal'): string {
  const opts = kind === 'pomodoro' ? [['25/5', '25', '5'], ['50/10', '50', '10'], ['15/3', '15', '3']] as const : kind === 'pal' ? [[c.t('15 นาที', '15 min'), '15', '5'], [c.t('25 นาที', '25 min'), '25', '5'], [c.t('45 นาที', '45 min'), '45', '10']] as const : [[c.t('นับขึ้น', 'Count up'), '0', '0'], [c.t('30 นาที', '30 min'), '30', '0'], [c.t('1 ชม.', '1 hour'), '60', '0'], [c.t('2 ชม.', '2 hours'), '120', '0']] as const;
  const first = kind === 'study' ? 0 : kind === 'pal' ? 1 : 0;
  const words = { focus: c.t('โฟกัส', 'Focus'), rest: c.t('พัก', 'Break'), long: c.t('พักยาว', 'Long break'), go: c.t('เริ่ม', 'Start'), hold: c.t('พักไว้', 'Pause'), on: c.t('ต่อ', 'Go on'), round: c.t('ครบรอบแล้ว ถ้าโฟกัสในเกาะ รอบนี้จะได้ของใหม่ 1 ชิ้น', 'Round done. On the island, it would have brought you one new thing'), over: c.t('หมดเวลาพักแล้ว', 'The break is over'), total: c.t('วันนี้อ่านไป', 'Read today'), min: c.t('นาที', 'min'), hour: c.t('ชม.', 'h'), none: c.t('ไม่ระบุวิชา', 'No subject') };
  return `<div class="clock" data-tool="timer" data-kind="${kind}" data-words="${esc(JSON.stringify(words))}">
${kind === 'pal' ? `<div class="mates" role="radiogroup" aria-label="${c.t('เลือกเพื่อนอ่าน', 'Choose a companion')}">${PALS.map((p, i) => `<label><input type="radio" name="mate" value="${p.id}"${i ? '' : ' checked'}><img src="/i/${p.id}.webp" alt="${c.t(p.th[0], p.en[0])}" width="300" height="400"></label>`).join('')}</div>
<div class="stand"><p class="talk" data-talk role="status">${c.t('วันนี้อ่านอะไรดี', 'What are we reading today?')}</p><button type="button" data-greet aria-label="${c.t('ทักทายคู่หู', 'Greet companion')}"><img data-pal loading="lazy" src="/i/cat-wave.webp" alt="" width="300" height="400"></button>
<div class="treats">${[['read','หนังสือ','Book'],['snack','ขนม','Snack'],['sleep','หมอน','Pillow']].map(([id,th,en]) => `<button type="button" data-pose="${id}">${c.t(th!,en!)}</button>`).join('')}</div></div><script type="application/json" data-lines="read">${JSON.stringify([c.t('เราอ่านของเรา เธออ่านของเธอนะ', 'I read mine, you read yours'), c.t('อยู่ตรงนี้นะ ไม่ไปไหน', 'I am right here'), c.t('ค่อยๆ อ่าน ไม่ต้องรีบ', 'Take it slowly'), c.t('อีกนิดเดียว', 'Just a little more')]).replace(/</g, '\\u003c')}</script><script type="application/json" data-lines="done">${JSON.stringify([c.t('ครบแล้ว เก่งมาก', 'Done! Well done, you'), c.t('ไปยืดเส้นกันเถอะ', 'Let us have a stretch')]).replace(/</g, '\\u003c')}</script>` : ''}
<p class="phase" data-phase>${words.focus}</p><p class="digits" data-digits role="timer">${kind === 'study' ? '00:00' : opts[first]![1] + ':00'}</p>
${kind === 'pomodoro' ? `<p class="dots" data-dots role="img" aria-label="${c.t('รอบที่ 1 จาก 4', 'Round 1 of 4')}"><i></i><i></i><i></i><i></i></p>` : ''}
<div class="picks" role="group" aria-label="${c.t('เวลา', 'Length')}">${opts.map(([name, a, b], i) => `<button type="button" data-len="${a}/${b}" aria-pressed="${i === first}">${name}</button>`).join('')}</div>
${kind === 'study' ? `<label class="subject">${c.t('วิชา', 'Subject')}<input name="subject" maxlength="24" autocomplete="off" placeholder="${c.t('เช่น ชีวะ', 'e.g. Biology')}"></label>` : ''}
<div class="acts"><button type="button" class="btn main" data-go>${icon('play')}<span>${words.go}</span></button><button type="button" class="btn" data-end hidden>${kind === 'study' ? c.t('จบและบันทึก', 'End and save') : c.t('เริ่มใหม่', 'Start over')}</button></div>
<p class="after" data-after role="status" hidden></p>${kind === 'study' ? `<div class="book" data-book hidden><h2 data-total></h2><ul></ul><button type="button" class="text" data-clear>${c.t('ล้างรายการของวันนี้', 'Clear today')}</button></div>` : ''}</div>`;
}

export function planner(c: Ctx): string {
  const words = { subject: c.t('วิชา', 'Subject'), parts: c.t('จำนวนบท', 'Chapters'), exam: c.t('วันสอบ', 'Exam day'), drop: c.t('ลบวิชานี้', 'Remove this subject'), part: c.t('บทที่', 'Chapter'), review: c.t('ทบทวน', 'Review'), day: c.t('สอบ', 'Exam'), none: c.t('ใส่ชื่อวิชา จำนวนบท และวันสอบอย่างน้อยหนึ่งวิชา', 'Fill in one subject, its chapters and the exam day'), past: c.t('วันสอบต้องเป็นวันข้างหน้า', 'The exam day has to be ahead'), full: c.t('บทเยอะกว่าเวลาที่มี บางวันจึงมีหลายบท ลองเพิ่มวันอ่าน', 'There are more chapters than days, so some days have several. Try adding study days'), copied: c.t('คัดลอกแล้ว', 'Copied') };
  const days = c.lang === 'th' ? ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return `<div class="planner" data-tool="planner" data-words="${esc(JSON.stringify(words))}"><form><ol class="rows" data-rows></ol><button type="button" class="btn" data-more>${icon('plus')}${c.t('เพิ่มวิชา', 'Add a subject')}</button>
<fieldset><legend>${c.t('วันที่อ่านได้', 'Days I can study')}</legend>${days.map((d, i) => `<label class="day"><input type="checkbox" name="day" value="${i}" checked><span>${d}</span></label>`).join('')}</fieldset><button class="btn main">${c.t('จัดตารางให้หน่อย', 'Make my plan')}</button><p class="wrong" data-wrong role="alert"></p></form>
<div data-plan hidden><h2>${c.t('ตารางของคุณ', 'Your plan')}</h2><p data-note></p><ol class="table" data-table></ol><div class="acts"><button type="button" class="btn" data-copy>${c.t('คัดลอกตาราง', 'Copy the plan')}</button><button type="button" class="btn" data-print>${c.t('พิมพ์', 'Print')}</button></div></div></div>`;
}
