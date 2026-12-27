import { describe, expect, it } from 'vitest';
import { adopt, blank, count, dayList, doneOn, dropExam, examsOf, finished, groups, isFor, jobOf, jobsOf, keep, keepExam, plus, readJob, remove, spentOf, tick, until, weekday, weekOf, type Job } from '../src/jobs';
import { empty, parse } from '../src/save';
import { dayKey, note } from '../src/stats';
import { get, type Things } from '../src/things';

// 24 December 2026 is a Thursday.
const TODAY = '2026-12-24', at = (day: string, h = 10): number => { const [y, m, d] = day.split('-').map(Number); return new Date(y!, m! - 1, d!, h).getTime(); }, NOW = at(TODAY);
let n = 0;
const book = (...jobs: Partial<Job>[]): Things => jobs.reduce<Things>((t, j) => keep(t, { ...blank(j.id ?? `j${++n}`, j.name ?? 'งาน', j.made ?? NOW - 1000 + n), ...j }, NOW), {});
const names = (jobs: readonly Job[]): string[] => jobs.map((j) => j.name);

describe('dates', () => {
  it('step over months, years and leap days', () => {
    expect([plus('2026-12-31', 1), plus('2028-02-28', 1), plus('2026-01-01', -1)]).toEqual(['2027-01-01', '2028-02-29', '2025-12-31']);
    expect(weekday(TODAY)).toBe(4); expect(count(plus(TODAY, 5)) - count(TODAY)).toBe(5);
    expect(weekOf(TODAY)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
    expect(weekOf('2026-12-27')[0]).toBe('2026-12-21');
  });
  it('say how far a day is', () => { expect(['2026-12-24', '2026-12-25', '2027-01-05', '2026-12-01'].map((d) => until(d, TODAY))).toEqual(['วันนี้', 'พรุ่งนี้', 'อีก 12 วัน', 'ผ่านไปแล้ว']); });
});

describe('jobs', () => {
  it('come back from the things exactly as they were kept', () => {
    const j: Job = { ...blank('a1', '  ทำโจทย์  ', NOW), sub: 'math', rank: 2, day: TODAY, every: [1, 4], want: 3, steps: [{ t: 'ข้อ 1', ok: true }, { t: 'ข้อ 2', ok: false }], note: 'หน้า 12', days: [20000, 20001] };
    expect(jobOf(keep({}, j, NOW), 'a1')).toEqual(j); expect(j.name).toBe('ทำโจทย์');
  });
  it('are left out when they make no sense, and odd parts fall away', () => {
    expect([readJob('a', {}), readJob('a', { n: '  ' }), readJob('', { n: 'x' }), readJob('a', 7)]).toEqual([undefined, undefined, undefined, undefined]);
    expect(readJob('a', { n: 'x', p: 9, d: '2026-02-31', w: [1, 1, 9, 'x'], r: -1, x: [['', 0], 7, ['ok', 1]], k: ['x', 5] })).toMatchObject({ rank: 0, day: '', every: [1], want: 0, steps: [{ t: 'ok', ok: true }], days: [5] });
  });
  it('always fit, even one that was done for years with everything filled in', () => {
    const j: Job = { ...blank('a', 'ก'.repeat(80), NOW), every: [0, 1, 2, 3, 4, 5, 6], note: '\n'.repeat(500), steps: Array.from({ length: 20 }, () => ({ t: '"'.repeat(60), ok: true })), days: Array.from({ length: 200 }, (_, i) => 20000 + i) };
    const back = jobOf(keep({}, j, NOW), 'a')!;
    expect(back.note).toBe(j.note); expect(back.steps).toEqual(j.steps); expect(back.days.at(-1)).toBe(20199);
  });
  it('are finished once, or once for each day they come back', () => {
    const one = blank('a', 'x', NOW), daily: Job = { ...one, every: [4, 5], day: '2026-12-20' };
    expect(tick(one, TODAY, NOW).done).toBe(NOW); expect(tick(tick(one, TODAY, NOW), TODAY, NOW).done).toBe(0);
    const t = tick(daily, TODAY, NOW);
    expect([doneOn(t, TODAY), doneOn(t, '2026-12-25'), doneOn(tick(t, TODAY, NOW), TODAY)]).toEqual([true, false, false]);
    expect(['2026-12-17', '2026-12-24', '2026-12-25', '2026-12-26'].map((d) => isFor(daily, d))).toEqual([false, true, true, false]);
  });
  it('fill a day: what is for it, what was left before, and what was finished on it', () => {
    const t = book({ name: 'วันนี้' }, { name: 'ของวันนี้', day: TODAY }, { name: 'สำคัญ', day: TODAY, rank: 2 }, { name: 'ค้าง', day: '2026-12-20' }, { name: 'พรุ่งนี้', day: '2026-12-25' }, { name: 'พฤหัส', every: [4], day: '2026-12-01' }, { name: 'เสร็จแล้ว', day: '2026-12-25', done: NOW });
    expect(names(dayList(t, TODAY, TODAY))).toEqual(['สำคัญ', 'พฤหัส', 'ค้าง', 'ของวันนี้', 'เสร็จแล้ว']);
    // Tomorrow does not carry anything over, and shows what is for it even when that is finished already.
    expect(names(dayList(t, '2026-12-25', TODAY))).toEqual(['พรุ่งนี้', 'เสร็จแล้ว']);
    expect(names(dayList(t, '2026-12-20', TODAY))).toEqual(['ค้าง']);
  });
  it('are grouped by when', () => {
    const t = book({ name: 'a', day: '2026-12-01' }, { name: 'b', day: TODAY }, { name: 'c', day: '2026-12-25' }, { name: 'd', day: '2026-12-31' }, { name: 'e', day: '2027-02-01' }, { name: 'f' }, { name: 'g', every: [1] }, { name: 'h', done: 5 }, { name: 'i', done: 9 });
    expect(groups(jobsOf(t), TODAY).map(([g, l]) => [g, names(l).join('')])).toEqual([['late', 'a'], ['today', 'b'], ['soon', 'c'], ['week', 'd'], ['later', 'e'], ['some', 'f'], ['again', 'g'], ['done', 'ih']]);
  });
  it('keep their name for the rounds spent on them after they are taken away', () => {
    const t = book({ id: 'a', name: 'มีรอบ' }, { id: 'b', name: 'ไม่มีรอบ' }), log = note([], NOW, 25, '', 'a');
    const after = remove(remove(t, jobOf(t, 'a')!, log, NOW), jobOf(t, 'b')!, log, NOW);
    expect(jobsOf(after)).toEqual([]); expect(jobOf(after, 'a')?.name).toBe('มีรอบ'); expect(jobOf(after, 'b')).toBeUndefined(); expect(get(after, 'job:b')).toBeUndefined();
  });
  it('count their time from the rounds', () => {
    let log = note([], NOW, 25, 'm', 'a'); log = note(log, NOW + 1, 50, 'm', 'a'); log = note(log, NOW + 2, 25, 'm');
    expect([...spentOf(log)]).toEqual([['a', { min: 75, rounds: 2 }]]); expect(log[2]).not.toHaveProperty('job');
  });
  it('that were finished in some days are counted, each day of one that comes back', () => {
    const t = book({ done: NOW }, { done: at('2026-12-01') }, { every: [4], days: [count(TODAY), count('2026-12-17')] }, {});
    expect([finished(t, TODAY, TODAY), finished(t, '2026-12-17', TODAY), finished(t, '2026-11-30', '2026-12-31')]).toEqual([2, 3, 4]);
  });
});

it('days that matter stand in order', () => {
  let t = keepExam({}, { id: 'b', name: 'ปลายภาค', day: '2027-03-01' }, NOW); t = keepExam(t, { id: 'a', name: 'กลางภาค', day: '2027-01-10' }, NOW);
  expect(examsOf(t).map((e) => e.name)).toEqual(['กลางภาค', 'ปลายภาค']); expect(examsOf(dropExam(t, 'a', NOW))).toHaveLength(1);
  expect(examsOf({ 'exam:x': { v: { n: 'x', d: 'soon' }, t: 1 } })).toEqual([]);
});

describe('the save', () => {
  it('turns the old line of text into the first job, for today', () => {
    const s = adopt({ ...empty(), task: ' เขียนรายงาน ', subject: '' }, 'j', NOW);
    expect([s.task, s.job]).toEqual(['', 'j']); expect(jobOf(s.things, 'j')).toMatchObject({ name: 'เขียนรายงาน', day: dayKey(NOW) });
    const none = empty(); expect(adopt(none, 'j', NOW)).toBe(none); expect(adopt({ ...none, task: '  ' }, 'j', NOW)).toMatchObject({ task: '', job: '' });
  });
  it('keeps the chosen job and the job of each round, and forgets one that is not there', () => {
    const s = { ...empty(), things: book({ id: 'a' }), job: 'a', log: note([], NOW, 25, '', 'a') }, back = parse(JSON.stringify(s));
    expect([back.job, back.log[0]!.job]).toEqual(['a', 'a']); expect(parse(JSON.stringify({ ...s, job: 'zz' })).job).toBe('');
  });
});
