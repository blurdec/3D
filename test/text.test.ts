import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLang } from '../src/i18n';
import {
  formatAgo, formatClock, formatCoordinates, formatDate, formatDay, formatDepth, formatKm, formatMag, formatMoment, formatRough, formatTime, zoneName,
} from '../src/text/format';
import { placeLine, placeParts } from '../src/text/place';

beforeEach(() => setLang('th', 'America/New_York'));
afterEach(() => setLang('th'));

describe('formatTime', () => {
  // 22 Dec 2026 17:12:35 UTC is already the 23rd in Thailand.
  const time = Date.UTC(2026, 11, 22, 17, 12, 35);
  it('shows Bangkok time with the Buddhist year in Thai, whatever the computer is set to', () => {
    expect(formatTime(time)).toBe('23 ธันวาคม 2569 เวลา 00:12:35 น.');
  });
  it('shows the time where the reader is in other languages', () => {
    setLang('en', 'America/New_York');
    expect(formatTime(time)).toBe('22 December 2026 at 12:12:35');
    expect(zoneName(time)).toBe('GMT-5');
    setLang('ja', 'Asia/Tokyo');
    expect(formatTime(time)).toContain('2026年12月23日');
  });
});

it('writes a moment on the time strip', () => {
  const time = Date.UTC(2026, 11, 19, 8, 30, 45);
  expect(formatMoment(time)).toBe('19 ธันวาคม 15:30 น.');
  expect(formatClock(time)).toBe('15:30 น.');
  setLang('en', 'Asia/Bangkok');
  expect(formatMoment(time)).toBe('19 December 15:30');
});

describe('formatDay', () => {
  const now = Date.UTC(2026, 11, 22, 17, 30); // 00:30 on the 23rd in Thailand
  it('names today and yesterday by the Thai calendar day', () => {
    expect(formatDay(Date.UTC(2026, 11, 22, 17, 5), now)).toBe('วันนี้');
    expect(formatDay(Date.UTC(2026, 11, 22, 16, 55), now)).toBe('เมื่อวาน');
  });
  it('uses the calendar day of the reader in other languages', () => {
    setLang('en', 'America/New_York');
    expect(formatDay(Date.UTC(2026, 11, 22, 16, 55), now)).toBe('Today');
  });
  it('writes the date for older days', () => {
    expect(formatDay(Date.UTC(2026, 11, 20, 12), now)).toBe('20 ธันวาคม');
  });
});

describe('formatAgo', () => {
  const now = 1_797_960_135_000;
  it.each([
    [12 * 60_000, '12 นาทีที่ผ่านมา'],
    [3 * 3_600_000 + 50 * 60_000, '3 ชั่วโมงที่ผ่านมา'],
    [73 * 3_600_000, '3 วันที่ผ่านมา'],
  ])('%s ms', (age, text) => expect(formatAgo(now - age, now)).toBe(text));
});

describe('numbers', () => {
  it('shows magnitude with one decimal', () => {
    expect(formatMag(7.1)).toBe('7.1');
    expect(formatMag(5)).toBe('5.0');
    expect(formatMag(2.49)).toBe('2.5');
    expect(formatMag(-0.71)).toBe('−0.7');
    expect(formatMag(null)).toBe('–');
  });
  it('uses the decimal mark of the language', () => {
    setLang('fr');
    expect(formatMag(7.1)).toBe('7,1');
  });
  it('shows depth like the USGS page does', () => {
    expect(formatDepth(79.744)).toBe('79.7 กม.');
    expect(formatDepth(10)).toBe('10.0 กม.');
    expect(formatDepth(-1.7)).toBe('−1.7 กม.');
    expect(formatDepth(null)).toBe('ไม่ระบุ');
  });
  it('shows a measured distance whole and an estimate rounded', () => {
    expect(formatKm(1234.4)).toBe('1,234 กม.');
    expect(formatRough(237)).toBe('240 กม.');
    expect(formatRough(1163)).toBe('1,200 กม.');
    expect(formatRough(8.4)).toBe('8 กม.');
  });
});

describe('placeLine', () => {
  it.each([
    ['46 km SW of Kandrian, Papua New Guinea', 'Kandrian, ปาปัวนิวกินี', '46 กม. ทางตะวันตกเฉียงใต้'],
    ['2 km WNW of Agrón, Spain', 'Agrón, สเปน', '2 กม. ทางตะวันตกค่อนเหนือ'],
    ['14 km E of Naalehu, Hawaii', 'Naalehu, ฮาวาย', '14 กม. ทางตะวันออก'],
    ['5 km WNW of Cobb, CA', 'Cobb, แคลิฟอร์เนีย', '5 กม. ทางตะวันตกค่อนเหนือ'],
    ['East of Hokkaido, Japan', 'Hokkaido, ญี่ปุ่น', 'ทางตะวันออก'],
    ['south of the Fiji Islands', 'Fiji Islands', 'ทางใต้'],
    ['Izu Islands, Japan region', 'Izu Islands, บริเวณญี่ปุ่น', ''],
    ['Fiji region', 'บริเวณฟิจิ', ''],
    ['12 km S of Bitlis, Turkey', 'Bitlis, ตุรกี', '12 กม. ทางใต้'],
    ['20 km N of Kawthaung, Burma (Myanmar)', 'Kawthaung, เมียนมา', '20 กม. ทางเหนือ'],
    ['0 km SSW of Magas Arriba, Puerto Rico', 'Magas Arriba, เปอร์โตริโก', ''],
    ['Carlsberg Ridge', 'Carlsberg Ridge', ''],
    ['', 'ไม่ระบุสถานที่', ''],
  ])('%s', (place, name, offset) => {
    expect(placeParts(place)).toEqual({ name, offset });
    expect(placeLine(place)).toBe(offset ? `${name} · ${offset}` : name);
  });

  it.each([
    ['en', 'Kandrian, Papua New Guinea', '46 km southwest'],
    ['zh', 'Kandrian, 巴布亚新几内亚', '西南方向 46 公里'],
    ['ja', 'Kandrian, パプアニューギニア', '南西に46 km'],
    ['es', 'Kandrian, Papúa Nueva Guinea', '46 km al suroeste'],
    ['fr', 'Kandrian, Papouasie-Nouvelle-Guinée', '46 km au sud-ouest'],
  ] as const)('in %s', (lang, name, offset) => {
    setLang(lang);
    expect(placeParts('46 km SW of Kandrian, Papua New Guinea')).toEqual({ name, offset });
  });
  it('knows the states in every language', () => {
    setLang('ja');
    expect(placeParts('5 km WNW of Cobb, CA').name).toBe('Cobb, カリフォルニア州');
    setLang('en');
    expect(placeParts('5 km WNW of Cobb, CA').name).toBe('Cobb, California');
  });
});

describe('formatCoordinates', () => {
  it('rounds the way the USGS event page does', () => {
    expect(formatCoordinates(147.6085, 44.0264)).toBe('44.026° เหนือ, 147.609° ตะวันออก');
    expect(formatCoordinates(-23.2279, -60.9289)).toBe('60.929° ใต้, 23.228° ตะวันตก');
  });
});

describe('events of long ago', () => {
  const now = Date.UTC(2026, 11, 23);
  it('are counted in months and years', () => {
    expect(formatAgo(Date.UTC(2026, 11, 3), now)).toBe('20 วันที่ผ่านมา');
    expect(formatAgo(Date.UTC(2026, 7, 15), now)).toBe('4 เดือนที่ผ่านมา');
    expect(formatAgo(Date.UTC(2025, 11, 23), now)).toBe('11 เดือนที่ผ่านมา');
    expect(formatAgo(Date.UTC(2026, 9, 23), now)).toBe('2 เดือนที่ผ่านมา');
    // "Last year" would be wrong for an event of 2025 once it is 2027.
    expect(formatAgo(Date.UTC(2025, 2, 28), Date.UTC(2027, 0, 5))).toBe('1 ปีที่แล้ว');
    expect(formatAgo(Date.UTC(2004, 11, 26), now)).toBe('21 ปีที่แล้ว');
  });
  it('show their year', () => {
    expect(formatDate(Date.UTC(2004, 11, 26, 0, 58))).toBe('26 ธ.ค. 2547');
    setLang('en', 'Asia/Bangkok');
    expect(formatDate(Date.UTC(2004, 11, 26, 0, 58))).toBe('26 Dec 2004');
  });
});
