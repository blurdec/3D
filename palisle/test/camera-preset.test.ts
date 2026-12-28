import { expect, test } from 'vitest';
import { readCamera } from '../src/camera-preset';

test('island and room poses round-trip independently', () => {
  const island = { kind: 'island', eye: [12, 6, 4], target: [4, 1, 3] };
  const room = { kind: 'room', pitch: .6, yaw: .7, zoom: 1.8 };
  expect(readCamera(JSON.parse(JSON.stringify(island)))).toEqual(island);
  expect(readCamera(JSON.parse(JSON.stringify(room)))).toEqual(room);
});
test('bad saved angles cannot set a singular camera or a non-finite transform', () => {
  expect(readCamera({ kind: 'island', eye: [2, 1, 2], target: [2, 1, 2] })).toBeUndefined();
  expect(readCamera({ kind: 'island', eye: [NaN, 1, 2], target: [1, 0, 1] })).toBeUndefined();
  expect(readCamera({ kind: 'room', pitch: .6, yaw: .7, zoom: 8 })).toBeUndefined();
});
