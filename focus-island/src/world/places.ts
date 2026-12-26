import { CAT, height, landOf, plan, type Isle, type Special } from './layout';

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
const list: (readonly Place[] | undefined)[] = [];
/** Everything there is to see on an island. `at` counts the rounds of that island. */
export function placesOn(isle: Isle): readonly Place[] {
  return (list[isle] ??= isle ? second() : first());
}
function tools(isle: Isle) {
  const p = plan(isle), { SPECIAL, GRAND, KEEP_Y, SQUARE, fromTown, meadow, HOUSE, BRIDGE, PIER, TOWN } = p;
  return {
    ...p,
    spot(name: Special, up: number): { x: number; y: number; z: number } { const s = SPECIAL[name]!, [x, z] = fromTown(s.u, s.v); return { x, y: (s === GRAND ? KEEP_Y : meadow(s.u, s.v)) + up, z }; },
    /** What every island has. */
    pal: { id: 'pal', name: 'เพื่อนของคุณ', at: 0, ...CAT, y: TOWN.y + 0.62, away: 3.8, tilt: 0.3, r: 0.4 } as Place,
    tree: { id: 'tree', name: 'ต้นไม้ประจำรอบ', at: 0, x: 0, y: TOWN.y + 1.5, z: 0, away: 11, tilt: 0.3, r: 1.6 } as Place,
    house: { at: 5, x: HOUSE.x, y: TOWN.y + 1.2, z: HOUSE.z, away: 9.5, tilt: 0.34, r: 1.6 },
    bridge: { at: 10, x: (BRIDGE.from.x + BRIDGE.to.x) / 2, y: 1.6, z: (BRIDGE.from.z + BRIDGE.to.z) / 2, away: 12, tilt: 0.36, r: 1.7 },
    pier: { y: 0.9, z: PIER.z + 4.2, away: 14, tilt: 0.42, r: 2.8 },
    middle: (([x, z]) => ({ x, y: meadow(SQUARE.u, SQUARE.v) + 0.9, z }))(fromTown(SQUARE.u, SQUARE.v)),
  };
}
function first(): readonly Place[] {
  const { spot, pal, tree, house, bridge, pier, middle, ISLET, PIER, PLOTS } = tools(0);
  return [
    pal, tree,
    { id: 'house', name: 'บ้าน', ...house }, { id: 'bridge', name: 'สะพานไม้', ...bridge },
    { id: 'lighthouse', name: 'ประภาคาร', at: 20, x: ISLET.x, y: 4.4, z: ISLET.z, away: 17, tilt: 0.2, r: 2.4 },
    { id: 'square', name: 'ลานกลางเมือง', at: 40, ...middle, away: 13, tilt: 0.4, r: 1.6 },
    { id: 'pier', name: 'ท่าเรือ', at: 55, ...pier, x: PIER.x - 3.2 },
    { id: 'clock', name: 'หอนาฬิกา', at: 70, ...spot('clock', 3.6), away: 14, tilt: 0.42, r: 2.2 },
    { id: 'library', name: 'หอสมุด', at: 85, ...spot('library', 1.6), away: 12.5, tilt: 0.36, r: 2.6 },
    { id: 'pond', name: 'บึงบัว', at: 100, ...spot('pond', 0.4), away: 14, tilt: 0.7, r: 2.8 },
    { id: 'windmill', name: 'กังหันลม', at: 120, ...spot('windmill', 2.8), away: 14, tilt: 0.32, r: 2.6 },
    { id: 'watermill', name: 'โรงสีน้ำ', at: 150, ...spot('watermill', 1.2), away: 11, tilt: 0.4, r: 1.9 },
    { id: 'castle', name: 'ปราสาท', at: 250, ...spot('castle', 3.4), away: 31, tilt: 0.42, r: 6 },
    ...PLOTS.map(({ id, name, apart, mark: { x, z, r } }, i): Place => ({ id, name, at: 0, land: 1 << i, x, y: height(landOf(0, 0, 1 << i), x, z) + 0.8, z, away: apart ? 11 : 14, tilt: 0.5, r: r + 0.2 })),
  ];
}
function second(): readonly Place[] {
  const { spot, pal, tree, house, bridge, pier, middle, ISLET, PIER } = tools(1);
  return [
    pal, tree,
    { id: 'pier2', name: 'ท่าเรือ', at: 0, ...pier, x: PIER.x + 3.2 },
    { id: 'house2', name: 'บ้านริมน้ำ', ...house }, { id: 'bridge2', name: 'สะพานโค้ง', ...bridge },
    { id: 'spring', name: 'บ่อน้ำพุร้อน', at: 15, x: ISLET.x, y: 1.6, z: ISLET.z, away: 11, tilt: 0.5, r: 2.4 },
    { id: 'square2', name: 'ลานริมทะเลสาบ', at: 20, ...middle, away: 13, tilt: 0.4, r: 1.6 },
    { id: 'balloon', name: 'ลานบอลลูน', at: 90, ...spot('balloon', 3), away: 15, tilt: 0.3, r: 2.6 },
    { id: 'wheel', name: 'ชิงช้าสวรรค์', at: 115, ...spot('wheel', 3.2), away: 16, tilt: 0.3, r: 3 },
    { id: 'giant', name: 'ต้นไม้ยักษ์', at: 130, ...spot('giant', 5), away: 30, tilt: 0.36, r: 5 },
    { id: 'stars', name: 'หอดูดาว', at: 165, ...spot('stars', 2.2), away: 13, tilt: 0.36, r: 2.4 },
  ];
}
/** The first island's. */
export const PLACES = placesOn(0);
