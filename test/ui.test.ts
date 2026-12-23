import { describe, expect, it } from 'vitest';
import { feedStatus, richText, summary } from '../src/text/messages';
import { growWindow, windowFor } from '../src/ui/window';

describe('summary', () => {
  it('says what the numbers cover', () => {
    expect(summary({ period: 'week', minMag: 2.5 }, 366)).toBe('7 วันที่ผ่านมา มีแผ่นดินไหวขนาด 2.5 ขึ้นไป 366 ครั้ง');
    expect(summary({ period: 'day', minMag: 0 }, 1204)).toBe('24 ชั่วโมงที่ผ่านมา มีแผ่นดินไหวทุกขนาด 1,204 ครั้ง');
  });
  it('says plainly when nothing matches', () => {
    expect(summary({ period: 'day', minMag: 6 }, 0)).toBe('24 ชั่วโมงที่ผ่านมา ไม่มีแผ่นดินไหวขนาด 6 ขึ้นไป');
    expect(summary({ period: 'day', minMag: 0 }, 0)).toBe('24 ชั่วโมงที่ผ่านมา ไม่มีแผ่นดินไหว');
  });
});


describe('feedStatus', () => {
  const generated = Date.UTC(2026, 11, 22, 17, 21, 5);
  it('gives the time of the data when all is well', () => {
    expect(feedStatus({ kind: 'ready', generated })).toBe('อัปเดต 23 ธันวาคม 2569 เวลา 00:21 น.');
  });
  it('says how old the data on screen is when a refresh fails', () => {
    const text = feedStatus({ kind: 'stale', generated, reason: 'network' });
    expect(text).toContain('ติดต่อ USGS ไม่ได้');
    expect(text).toContain('ข้อมูลที่เห็นเป็นของ 23 ธันวาคม 2569 เวลา 00:21 น.');
  });
  it('does not claim to show data when there is none', () => {
    const text = feedStatus({ kind: 'failed', reason: 'server' });
    expect(text).toContain('USGS ตอบกลับผิดปกติ');
    expect(text).not.toContain('ข้อมูลที่เห็น');
  });
});

describe('list window', () => {
  it('shows the first page of a long list', () => expect(windowFor(null, 10_000)).toEqual({ from: 0, to: 80 }));
  it('never goes past the end', () => expect(windowFor(null, 12)).toEqual({ from: 0, to: 12 }));
  it('opens around an event far down the list', () => {
    const { from, to } = windowFor(5000, 10_000);
    expect(from).toBeLessThan(5000);
    expect(to).toBeGreaterThan(5000);
    expect(to - from).toBe(80);
  });
  it('grows in both directions, inside the list', () => {
    expect(growWindow({ from: 40, to: 120 }, 'later', 150)).toEqual({ from: 40, to: 150 });
    expect(growWindow({ from: 40, to: 120 }, 'earlier', 150)).toEqual({ from: 0, to: 120 });
  });
});

describe('richText', () => {
  it('splits a text at its links', () => {
    expect(richText('ดูที่{tmd กรมอุตุนิยมวิทยา} ก่อน')).toEqual(['ดูที่', { link: 'tmd', text: 'กรมอุตุนิยมวิทยา' }, ' ก่อน']);
    expect(richText('plain')).toEqual(['plain']);
  });
});
