import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const page = readFileSync('index.html', 'utf8');
const tag = (name: string) => page.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1];

/** Width and height, from the frame header of a JPEG. */
function sizeOf(jpeg: Uint8Array): [number, number] {
  const short = (at: number) => jpeg[at]! * 256 + jpeg[at + 1]!;
  let at = 2;
  while (jpeg[at + 1]! < 0xc0 || jpeg[at + 1]! > 0xc2) at += 2 + short(at + 2);
  return [short(at + 7), short(at + 5)];
}

// Chat apps fetch the picture on their own, so its address has to be complete.
it('gives chat apps a title, a line and a picture for the link', () => {
  expect(tag('og:title')).toBe('แผ่นดินไหวทั่วโลก');
  expect(tag('og:description')).toContain('ไม่ใช่ระบบเตือนภัย');
  // It would send a shared link to one event to the start page instead.
  expect(tag('og:url')).toBeUndefined();
  expect(tag('og:image')).toBe('https://quake3d.vercel.app/share.jpg');
  expect(tag('og:image:alt')).toBeTruthy();
  expect(tag('twitter:card')).toBe('summary_large_image');
});

it('has the picture in the size the page promises, small enough for every app', () => {
  const picture = new Uint8Array(readFileSync('public/share.jpg'));
  expect(sizeOf(picture)).toEqual([Number(tag('og:image:width')), Number(tag('og:image:height'))]);
  expect(sizeOf(picture)).toEqual([1200, 630]);
  expect(picture.length).toBeLessThan(300_000);
});
