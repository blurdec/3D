import { BRIDGE, CAT, fromTown, height, HOUSE, ISLET, KEEP_Y, landOf, meadow, PIER, PLOTS, SPECIAL, SQUARE, TOWN } from './layout';

/* Where the camera can go. No Three.js here. */
export interface Place {
  id: string; name: string;
  /** Rounds it takes to earn. */
  at: number;
  /** Only there with this piece of land, one bit (plots.ts). */
  land?: number;
  x: number; y: number; z: number;
  /** How far away the camera stops, and how steeply it looks down (0 level, 1 steep). */
  away: number; tilt: number;
  /** Radius that counts as tapping it. */
  r: number;
}
const spot = (name: keyof typeof SPECIAL, up: number): { x: number; y: number; z: number } => { const { u, v } = SPECIAL[name], [x, z] = fromTown(u, v); return { x, y: (name === 'castle' ? KEEP_Y : meadow(u, v)) + up, z }; };
const middle = (([x, z]) => ({ x, y: meadow(SQUARE.u, SQUARE.v) + 0.9, z }))(fromTown(SQUARE.u, SQUARE.v));
export const PLACES: readonly Place[] = [
  { id: 'pal', name: 'เพื่อนของคุณ', at: 0, ...CAT, y: TOWN.y + 0.62, away: 3.8, tilt: 0.3, r: 0.4 },
  { id: 'tree', name: 'ต้นไม้ประจำรอบ', at: 0, x: 0, y: TOWN.y + 1.5, z: 0, away: 11, tilt: 0.3, r: 1.6 },
  { id: 'house', name: 'บ้าน', at: 5, x: HOUSE.x, y: TOWN.y + 1.2, z: HOUSE.z, away: 9.5, tilt: 0.34, r: 1.6 },
  { id: 'bridge', name: 'สะพานไม้', at: 10, x: (BRIDGE.from.x + BRIDGE.to.x) / 2, y: 1.6, z: (BRIDGE.from.z + BRIDGE.to.z) / 2, away: 12, tilt: 0.36, r: 1.7 },
  { id: 'lighthouse', name: 'ประภาคาร', at: 20, x: ISLET.x, y: 4.4, z: ISLET.z, away: 17, tilt: 0.2, r: 2.4 },
  { id: 'square', name: 'ลานกลางเมือง', at: 40, ...middle, away: 13, tilt: 0.4, r: 1.6 },
  { id: 'pier', name: 'ท่าเรือ', at: 55, x: PIER.x - 3.2, y: 0.9, z: PIER.z + 4.2, away: 14, tilt: 0.42, r: 2.8 },
  { id: 'clock', name: 'หอนาฬิกา', at: 70, ...spot('clock', 3.6), away: 14, tilt: 0.42, r: 2.2 },
  { id: 'library', name: 'หอสมุด', at: 85, ...spot('library', 1.6), away: 12.5, tilt: 0.36, r: 2.6 },
  { id: 'pond', name: 'บึงบัว', at: 100, ...spot('pond', 0.4), away: 14, tilt: 0.7, r: 2.8 },
  { id: 'windmill', name: 'กังหันลม', at: 120, ...spot('windmill', 2.8), away: 14, tilt: 0.32, r: 2.6 },
  { id: 'watermill', name: 'โรงสีน้ำ', at: 150, ...spot('watermill', 1.2), away: 11, tilt: 0.4, r: 1.9 },
  { id: 'castle', name: 'ปราสาท', at: 250, ...spot('castle', 3.4), away: 31, tilt: 0.42, r: 6 },
  ...PLOTS.map(({ id, name, apart, mark: { x, z, r } }, i): Place => ({ id, name, at: 0, land: 1 << i, x, y: height(landOf(0, 0, 1 << i), x, z) + 0.8, z, away: apart ? 11 : 14, tilt: 0.5, r: r + 0.2 })),
];
