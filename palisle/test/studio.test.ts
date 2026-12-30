import { expect, test } from 'vitest';
import { owned, purse } from '../src/purse';
import { placed } from '../src/build';
import { keyboardNotes, packTake, readTake, roomNote, STUDIO_LIMIT, unpackTake, type Take } from '../src/studio';
import { fits, put } from '../src/things';

test('the starter ukulele can stand once without spending shells', () => {
  const note = { g: 'ukulele', x: 2, z: 2, r: 1, c: 'mint', s: 1.2 };
  let things = put({}, 'put:a', note, 1);
  things = put(things, 'put:b', { ...note, x: 3 }, 2);
  things = put(things, 'put:c', { ...note, g: 'guitar' }, 3);
  expect(owned(things).get('ukulele')).toBe(1);
  expect(purse({ log: [], things }, 4).left).toBe(0);
  expect(placed(things)).toMatchObject([{ id: 'a', ...note }]);
});

test('the longest supported recording fits the existing cloud entry and round-trips', () => {
  const take: Take = { name: 'A new song', strikes: Array.from({ length: STUDIO_LIMIT.strikes }, (_, i) => ({ ms: i * 500, instrument: 'xylophone', notes: [60, 67, 72] })) };
  const packed = packTake(take);
  expect(fits('studio:take:1', packed)).toBe(true);
  expect(unpackTake(packed)).toEqual(take);
  expect(readTake({ ...take, strikes: [...take.strikes].reverse() })).toBeUndefined();
});

test('room notes reject oversized or invalid values and remove duplicated pitches', () => {
  expect(roomNote({ instrument: 'piano', notes: [60, 60, 67] })).toEqual({ instrument: 'piano', notes: [60, 67] });
  for (const note of [-1, 99, '60', Infinity, 60.5, null]) expect(roomNote({ instrument: 'drums', notes: [note] })).toBeUndefined();
  expect(roomNote({ instrument: 'piano', notes: [60, 62, 64, 65] })).toBeUndefined();
  expect(roomNote({ instrument: '__proto__', notes: [60] })).toBeUndefined();
});

test('the highest piano keys retain three distinct chord tones that are valid for recordings and live rooms', () => {
  expect(keyboardNotes(96, 'major')).toEqual([96, 88, 91]);
  expect(keyboardNotes(94, 'minor')).toEqual([94, 85, 89]);
  expect(keyboardNotes(96, '')).toEqual([96]);
  const notes = keyboardNotes(96, 'major');
  expect(roomNote({ instrument: 'piano', notes })?.notes).toEqual(notes);
});
