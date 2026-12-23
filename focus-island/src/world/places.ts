import { BRIDGE, fromTown, HOUSE, ISLET, PIER, PITCH, SPECIAL, TOWN } from './layout';

/* Where the camera can go. No Three.js here. */
export interface Place {
  id: string; name: string;
  /** Rounds it takes to earn. */
  at: number;
  x: number; y: number; z: number;
  /** How far away the camera stops, and how steeply it looks down (0 level, 1 steep). */
  away: number; tilt: number;
  /** Radius that counts as tapping it. */
  r: number;
}
const block = (name: keyof typeof SPECIAL): { x: number; z: number } => { const [i, j] = SPECIAL[name], [x, z] = fromTown(i * PITCH.u, j * PITCH.v); return { x, z }; };
/** Where the cat sits. */
export const CAT = { x: 0.95, z: 0.7 };
export const PLACES: readonly Place[] = [
  { id: 'cat', name: 'น้องมะลิ', at: 0, ...CAT, y: TOWN.y + 0.62, away: 3.4, tilt: 0.3, r: 0.4 },
  { id: 'tree', name: 'ต้นไม้ประจำรอบ', at: 0, x: 0, y: TOWN.y + 1.5, z: 0, away: 11, tilt: 0.3, r: 1.6 },
  { id: 'house', name: 'บ้าน', at: 5, x: HOUSE.x, y: TOWN.y + 1.2, z: HOUSE.z, away: 9.5, tilt: 0.34, r: 1.6 },
  { id: 'bridge', name: 'สะพานไม้', at: 10, x: (BRIDGE.from.x + BRIDGE.to.x) / 2, y: 1.6, z: (BRIDGE.from.z + BRIDGE.to.z) / 2, away: 12, tilt: 0.36, r: 1.7 },
  { id: 'lighthouse', name: 'ประภาคาร', at: 20, x: ISLET.x, y: 4.4, z: ISLET.z, away: 17, tilt: 0.2, r: 2.4 },
  { id: 'pier', name: 'ท่าเรือ', at: 55, x: PIER.x - 3.2, y: 0.9, z: PIER.z + 4.2, away: 14, tilt: 0.42, r: 2.8 },
  { id: 'clock', name: 'หอนาฬิกา', at: 70, ...block('clock'), y: TOWN.y + 5.4, away: 17, tilt: 0.52, r: 2.6 },
  { id: 'library', name: 'หอสมุด', at: 85, ...block('library'), y: TOWN.y + 2, away: 15, tilt: 0.3, r: 3.2 },
  { id: 'park', name: 'สวนสาธารณะ', at: 100, ...block('park'), y: TOWN.y + 0.5, away: 15, tilt: 1.1, r: 2.6 },
  { id: 'turbines', name: 'กังหันลม', at: 120, x: 32, y: 6.5, z: -43, away: 32, tilt: 0.16, r: 6 },
  { id: 'wheel', name: 'ชิงช้าสวรรค์', at: 150, ...block('wheel'), y: TOWN.y + 4.8, away: 19, tilt: 0.24, r: 4 },
  { id: 'tower', name: 'ตึกระฟ้า', at: 250, ...block('tower'), y: TOWN.y + 15, away: 42, tilt: 0.42, r: 4 },
];
