import { focusKey, subjectMinutes } from '../focus-settings';
import { goalOf, REACH, type Span } from '../goals';
import { minutes, ONCE, RANGE, single, type Save, type Settings } from '../save';
import { long } from '../stats';
import { put } from '../things';
import { LEAST, LONGEST, type Phase } from '../timer';
import { $, say } from './dom';
import { flip } from './flip';
import { NAME } from './panel';

const GOALS: Record<Span, string> = { day: 'วันละ', week: 'สัปดาห์ละ', month: 'เดือนละ' };

/** The time window: which way to count, how long each round is, and the goals. */
export function setupTimes(current: () => Save, commit: (next: Partial<Save>) => void): () => void {
  const change = (next: Partial<Settings>): void => { commit({ settings: { ...current().settings, ...next } }); paint(); };
  const timing = $<HTMLDetailsElement>('subject-timing'), timingInput = $<HTMLInputElement>('subject-timing-min'), timingStatus = $('subject-timing-status');
  let target = '';
  $('subject-timing-form').onsubmit = (e) => {
    e.preventDefault();
    const s = current();
    if (target !== s.subject || !s.subjects.some((item) => item.id === target && !item.gone)) return;
    const value = timingInput.value;
    commit({ things: put(s.things, focusKey(target), value ? minutes('focus', Number(value)) : null, Date.now()) });
    say(timingStatus, 'บันทึกเวลาแล้ว');
    paint();
  };
  $('times').addEventListener('beforetoggle', (e) => { if ((e as ToggleEvent).newState === 'open') paint(); });
  const ways = [...$('way').querySelectorAll('button')];
  for (const b of ways) b.onclick = () => change({ up: b.value === 'up', solo: b.value === 'solo' });

  const rows = ([...Object.keys(RANGE), 'once'] as (Phase | 'once')[]).map((phase) => {
    const [min, max] = phase === 'once' ? ONCE : RANGE[phase], step = phase === 'focus' || phase === 'once' ? 5 : 1, name = phase === 'once' ? 'โฟกัส' : NAME[phase], row = document.createElement('div');
    row.className = 'stepper';
    row.innerHTML = `<label for="m-${phase}">${name}</label><button type="button" aria-label="ลดเวลา${name}">−</button><input id="m-${phase}" type="number" inputmode="numeric" min="${min}" max="${max}"><button type="button" aria-label="เพิ่มเวลา${name}">+</button><span>นาที</span>`;
    const input = row.querySelector('input')!, [less, more] = row.querySelectorAll('button');
    const now = (): number => current().settings[phase], set = (v: number): void => change({ [phase]: phase === 'once' ? single(v) : minutes(phase, v) });
    // From 1 the next step up is 5, not 6: steps land on round numbers.
    less!.onclick = () => set(Math.ceil(now() / step - 1) * step);
    more!.onclick = () => set(Math.floor(now() / step + 1) * step);
    input.onchange = () => set(input.value ? Number(input.value) : now());
    $('steppers').append(row);
    return { phase, row, input, less: less!, more: more!, min, max };
  });
  const auto = flip($('time-switches'), 'again', 'เริ่มรอบถัดไปให้เอง', 'พักกับโฟกัสสลับกันไป หยุดหลังพักยาว', () => change({ auto: !current().settings.auto }));
  const deep = flip($('time-switches'), 'moon', 'โฟกัสลึก', 'เหลือแค่เวลากับน้อง ข้อความรอจนครบรอบ', () => change({ deep: !current().settings.deep }));

  const goals = (Object.keys(GOALS) as Span[]).map((span) => {
    const row = document.createElement('div'), [most, step] = REACH[span];
    row.className = 'stepper wide';
    row.innerHTML = `<span>${GOALS[span]}</span><button type="button" aria-label="ลดเป้าหมาย${GOALS[span]}">−</button><output></output><button type="button" aria-label="เพิ่มเป้าหมาย${GOALS[span]}">+</button>`;
    const out = row.querySelector('output')!, [less, more] = row.querySelectorAll('button');
    const set = (v: number): void => { commit({ things: put(current().things, `goal:${span}`, Math.min(most, Math.max(0, v)), Date.now()) }); paint(); };
    less!.onclick = () => set(goalOf(current().things, span) - step);
    more!.onclick = () => set(goalOf(current().things, span) + step);
    $('goals').append(row);
    return { span, out, less: less!, more: more!, most };
  });

  function paint(): void {
    const s = current(), { settings, things } = s, subject = s.subjects.find((x) => x.id === s.subject && !x.gone);
    timing.hidden = !subject || settings.solo || settings.up;
    if (target !== (subject?.id ?? '')) { target = subject?.id ?? ''; timing.open = false; say(timingStatus, ''); }
    say($('subject-timing-label'), subject ? `${subject.name} · นาที` : '');
    if (document.activeElement !== timingInput) timingInput.value = String(subjectMinutes(s) ?? '');
    for (const b of ways) b.ariaPressed = String(b.value === (settings.up ? 'up' : settings.solo ? 'solo' : ''));
    say($('way-hint'), settings.up ? `กดจบรอบเมื่อพอแล้ว ตั้งแต่ ${LEAST} นาทีขึ้นไปได้ของ 1 ชิ้น นับได้นานสุด ${LONGEST / 60} ชั่วโมง` : settings.solo ? 'จับเวลาครั้งเดียว ไม่มีช่วงพัก ครบแล้วได้ของ 1 ชิ้น' : 'โฟกัสสลับพัก ครบทุกรอบได้ของ 1 ชิ้น');
    $('times-note').hidden = settings.solo; $('time-switches').querySelector('li')!.hidden = settings.solo;
    for (const r of rows) { const v = settings[r.phase]; r.input.value = String(v); r.less.disabled = v <= r.min; r.more.disabled = v >= r.max; r.row.hidden = r.phase === 'once' ? !settings.solo : settings.solo || (r.phase === 'focus' && settings.up); }
    auto(settings.auto); deep(settings.deep);
    for (const g of goals) { const v = goalOf(things, g.span); say(g.out, v ? long(v) : 'ไม่ตั้ง'); g.less.disabled = !v; g.more.disabled = v >= g.most; }
  }
  paint();
  return paint;
}
