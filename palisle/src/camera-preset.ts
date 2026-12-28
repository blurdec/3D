type Point = readonly [number, number, number];

export type CameraPreset =
  | { kind: 'island'; target: Point; eye: Point; manual?: boolean }
  | { kind: 'room'; pitch: number; yaw: number; zoom: number };

const point = (value: unknown): value is Point =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 400);

export function readCamera(value: unknown): CameraPreset | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const v = value as Record<string, unknown>;
  if (v.kind === 'island' && point(v.target) && point(v.eye) && v.eye[1] >= 0.6 &&
      Math.hypot(v.eye[0] - v.target[0], v.eye[1] - v.target[1], v.eye[2] - v.target[2]) >= 1) {
    return { kind: 'island', target: v.target, eye: v.eye, ...(typeof v.manual === 'boolean' && { manual: v.manual }) };
  }
  if (v.kind === 'room' && typeof v.pitch === 'number' && v.pitch >= .16 && v.pitch <= 1.05 &&
      typeof v.yaw === 'number' && v.yaw >= .12 && v.yaw <= 1.42 && typeof v.zoom === 'number' && v.zoom >= 1 && v.zoom <= 2.6) {
    return { kind: 'room', pitch: v.pitch, yaw: v.yaw, zoom: v.zoom };
  }
  return undefined;
}
