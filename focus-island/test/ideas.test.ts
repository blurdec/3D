import { describe, expect, it } from 'vitest';
import file from '../help/road.json';
import news from '../help/news.json';
import { isPrivate, plantOf, readIdea, wordsOf } from '../src/ideas';
import { along, byDay, readStop, readUpdate } from '../src/road';
import { PLANT_IDS } from '../src/plants';

describe('ideas', () => {
  it('takes one that is whole, and says what is missing', () => {
    const put = { kind: 'animal', title: ' อยากได้แคปิบารา ', text: 'นั่งแช่น้ำเฉยๆ', named: true };
    expect(readIdea(put)).toEqual({ ...put, title: 'อยากได้แคปิบารา' });
    expect([readIdea({ ...put, kind: 'team' }), readIdea({ ...put, title: 'อยาก'.slice(0, 3) }), readIdea({ ...put, text: ' ' }), readIdea({ ...put, named: 'yes' })]).toEqual(['kind', 'title', 'text', { ...put, title: 'อยากได้แคปิบารา', named: false }]);
  });
  it('keeps addresses and phone numbers off the board, and lets other numbers through', () => {
    for (const t of ['เขียนมาที่ me@mail.com', 'โทร 081-234-5678', '+66 81 234 5678', '0812345678']) expect([t, isPrivate(t)]).toEqual([t, true]);
    for (const t of ['อ่านวันละ 25 นาที 4 รอบ', 'ปี 2569', 'ชั้น @ มุมขวา', '1000000 เปลือกหอย']) expect([t, isPrivate(t)]).toEqual([t, false]);
  });
  it('grows a plant with every heart, and it stays the same plant', () => {
    const at = (votes: number): string => plantOf({ id: 'abcdef123456', votes });
    expect([at(0), at(1), at(2)]).toEqual(['sprout', 'sprout', 'sprout']);
    const kinds = [3, 10, 30].map(at); expect(kinds.map((k) => k.at(-1))).toEqual(['0', '1', '2']); expect(new Set(kinds.map((k) => k.slice(0, -2))).size).toBe(1);
    expect(PLANT_IDS).toContain(kinds[0]!.slice(0, -2));
  });
  it('looks for the same idea with the words that say something', () => {
    expect(wordsOf('อยากได้แคปิบาราเป็นเพื่อนบ้าน')[0]).toBe('แคปิบารา');
    expect(wordsOf('Please add more music')).toEqual(['music']);
    expect(wordsOf('อยากได้')).toEqual([]);
  });
});

describe('the plan and what is new', () => {
  const stops = file.map(readStop), updates = news.map(readUpdate);
  it('reads every page in the files as it is written, in both languages', () => {
    expect(stops).toEqual(file); expect(updates).toEqual(news);
    for (const p of [...stops, ...updates]) expect([p?.id, !!p?.en]).toEqual([p?.id, true]);
    expect(new Set([...file, ...news].map((p) => p.id)).size).toBe(file.length + news.length);
  });
  it('never gives a day to what is not there yet', () => {
    const s = { ...file[0], stage: 'plan', day: '2027-01-01' };
    expect(readStop(s)).not.toHaveProperty('day'); expect(readStop({ ...s, stage: 'done' })).toHaveProperty('day', '2027-01-01');
    for (const x of file) expect([x.id, 'day' in x]).toEqual([x.id, x.stage === 'done']);
  });
  it('drops what makes no sense and keeps the rest', () => {
    const s = { ...file[0] };
    expect(readStop({ ...s, stage: 'soon' })).toBeUndefined(); expect(readStop({ ...s, part: [6, 5] })).not.toHaveProperty('part'); expect(readStop({ ...s, art: 'nothing' })?.art).toBe('idea'); expect(readStop({ ...s, idea: '../x' })).not.toHaveProperty('idea');
    expect(readUpdate({ ...news[0], day: '2026-02-30' })).toBeUndefined(); expect(readUpdate({ ...news[0], sort: 'x' })).toBeUndefined();
  });
  it('puts what is being built first and the newest day on top', () => {
    expect(along(stops.flatMap((s) => s ?? [])).map(([s]) => s)).toEqual(['doing', 'plan', 'look', 'done']);
    const days = byDay(updates.flatMap((u) => u ?? []), '2026-12-25'); expect(days.map(([d]) => d)).toEqual(['2026-12-25', '2026-12-24']);
  });
});
