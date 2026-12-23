// Makes the small map files the page loads, from two public-domain Natural Earth sources:
//   1. ne_10m_admin_1_states_provinces (.shp and .dbf), https://www.naturalearthdata.com/downloads/10m-cultural-vectors/
//   2. world-atlas countries-10m.json, already in node_modules
// Run: node scripts/build-map.mjs <folder with the unzipped shapefile>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { feature } from 'topojson-client';

const folder = process.argv[2];
if (!folder) throw new Error('Give the folder that holds ne_10m_admin_1_states_provinces.shp');
const base = join(folder, 'ne_10m_admin_1_states_provinces');
const LANGUAGES = ['en', 'zh', 'ja', 'ko', 'id', 'es', 'fr'];

/** The file's own Thai names are wrong in places (Bangkok is listed as Chiang Mai), so these are written out. */
const THAI = {
  10: 'กรุงเทพมหานคร', 11: 'สมุทรปราการ', 12: 'นนทบุรี', 13: 'ปทุมธานี', 14: 'พระนครศรีอยุธยา', 15: 'อ่างทอง', 16: 'ลพบุรี',
  17: 'สิงห์บุรี', 18: 'ชัยนาท', 19: 'สระบุรี', 20: 'ชลบุรี', 21: 'ระยอง', 22: 'จันทบุรี', 23: 'ตราด', 24: 'ฉะเชิงเทรา',
  25: 'ปราจีนบุรี', 26: 'นครนายก', 27: 'สระแก้ว', 30: 'นครราชสีมา', 31: 'บุรีรัมย์', 32: 'สุรินทร์', 33: 'ศรีสะเกษ',
  34: 'อุบลราชธานี', 35: 'ยโสธร', 36: 'ชัยภูมิ', 37: 'อำนาจเจริญ', 38: 'บึงกาฬ', 39: 'หนองบัวลำภู', 40: 'ขอนแก่น', 41: 'อุดรธานี',
  42: 'เลย', 43: 'หนองคาย', 44: 'มหาสารคาม', 45: 'ร้อยเอ็ด', 46: 'กาฬสินธุ์', 47: 'สกลนคร', 48: 'นครพนม', 49: 'มุกดาหาร',
  50: 'เชียงใหม่', 51: 'ลำพูน', 52: 'ลำปาง', 53: 'อุตรดิตถ์', 54: 'แพร่', 55: 'น่าน', 56: 'พะเยา', 57: 'เชียงราย', 58: 'แม่ฮ่องสอน',
  60: 'นครสวรรค์', 61: 'อุทัยธานี', 62: 'กำแพงเพชร', 63: 'ตาก', 64: 'สุโขทัย', 65: 'พิษณุโลก', 66: 'พิจิตร', 67: 'เพชรบูรณ์',
  70: 'ราชบุรี', 71: 'กาญจนบุรี', 72: 'สุพรรณบุรี', 73: 'นครปฐม', 74: 'สมุทรสาคร', 75: 'สมุทรสงคราม', 76: 'เพชรบุรี',
  77: 'ประจวบคีรีขันธ์', 80: 'นครศรีธรรมราช', 81: 'กระบี่', 82: 'พังงา', 83: 'ภูเก็ต', 84: 'สุราษฎร์ธานี', 85: 'ระนอง', 86: 'ชุมพร',
  90: 'สงขลา', 91: 'สตูล', 92: 'ตรัง', 93: 'พัทลุง', 94: 'ปัตตานี', 95: 'ยะลา', 96: 'นราธิวาส',
};

/** USGS ends most place texts in the United States with the state. */
const STATES_THAI = {
  AL: 'แอละแบมา', AK: 'อะแลสกา', AZ: 'แอริโซนา', AR: 'อาร์คันซอ', CA: 'แคลิฟอร์เนีย', CO: 'โคโลราโด', CT: 'คอนเนตทิคัต', DE: 'เดลาแวร์',
  FL: 'ฟลอริดา', GA: 'จอร์เจีย', HI: 'ฮาวาย', ID: 'ไอดาโฮ', IL: 'อิลลินอยส์', IN: 'อินดีแอนา', IA: 'ไอโอวา', KS: 'แคนซัส', KY: 'เคนทักกี',
  LA: 'ลุยเซียนา', ME: 'เมน', MD: 'แมริแลนด์', MA: 'แมสซาชูเซตส์', MI: 'มิชิแกน', MN: 'มินนิโซตา', MS: 'มิสซิสซิปปี', MO: 'มิสซูรี',
  MT: 'มอนแทนา', NE: 'เนแบรสกา', NV: 'เนวาดา', NH: 'นิวแฮมป์เชียร์', NJ: 'นิวเจอร์ซีย์', NM: 'นิวเม็กซิโก', NY: 'นิวยอร์ก',
  NC: 'นอร์ทแคโรไลนา', ND: 'นอร์ทดาโคตา', OH: 'โอไฮโอ', OK: 'โอคลาโฮมา', OR: 'ออริกอน', PA: 'เพนซิลเวเนีย', RI: 'โรดไอแลนด์',
  SC: 'เซาท์แคโรไลนา', SD: 'เซาท์ดาโคตา', TN: 'เทนเนสซี', TX: 'เท็กซัส', UT: 'ยูทาห์', VT: 'เวอร์มอนต์', VA: 'เวอร์จิเนีย',
  WA: 'วอชิงตัน', WV: 'เวสต์เวอร์จิเนีย', WI: 'วิสคอนซิน', WY: 'ไวโอมิง',
};

// --- Reading the shapefile ---------------------------------------------------------

function readTable(file) {
  const b = readFileSync(file);
  const [rows, header, size] = [b.readUInt32LE(4), b.readUInt16LE(8), b.readUInt16LE(10)];
  const fields = [];
  for (let o = 32; b[o] !== 0x0d; o += 32) fields.push([b.toString('latin1', o, o + 11).split('\0')[0].toLowerCase(), b[o + 16]]);
  return Array.from({ length: rows }, (_, i) => {
    let o = header + i * size + 1;
    const row = {};
    for (const [name, length] of fields) row[name] = b.toString('utf8', o, (o += length)).replace(/\0/g, '').trim();
    return row;
  });
}

function readShapes(file) {
  const b = readFileSync(file);
  const shapes = [];
  for (let o = 100; o < b.length; ) {
    const length = b.readInt32BE(o + 4) * 2;
    const at = o + 8;
    const rings = [];
    if (b.readInt32LE(at) === 5) {
      const parts = b.readInt32LE(at + 36);
      const points = b.readInt32LE(at + 40);
      const first = at + 44 + parts * 4;
      for (let p = 0; p < parts; p++) {
        const from = b.readInt32LE(at + 44 + p * 4);
        const to = p + 1 < parts ? b.readInt32LE(at + 48 + p * 4) : points;
        rings.push(Array.from({ length: to - from }, (_, i) => [b.readDoubleLE(first + (from + i) * 16), b.readDoubleLE(first + (from + i) * 16 + 8)]));
      }
    }
    shapes.push(rings);
    o = at + length;
  }
  return shapes;
}

// --- Geometry ----------------------------------------------------------------------

const RAD = Math.PI / 180;
/** Longitudes that run on past 180 instead of jumping to -180 (Russia, Fiji). */
function unwrap(ring) {
  let turn = 0;
  return ring.map(([lon, lat], i) => {
    const before = i ? ring[i - 1][0] : lon;
    if (lon - before > 180) turn -= 360;
    if (lon - before < -180) turn += 360;
    return [lon + turn, lat];
  });
}

/** Area of a ring in square kilometres, always positive. */
function areaKm2(ring) {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) {
    sum += (ring[i][0] - ring[i - 1][0]) * RAD * (2 + Math.sin(ring[i - 1][1] * RAD) + Math.sin(ring[i][1] * RAD));
  }
  return Math.abs((sum * 6371 ** 2) / 2);
}

/** Drops points that move the line by less than `tolerance` degrees (Douglas and Peucker). */
function simplify(line, tolerance) {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const work = [[0, line.length - 1]];
  while (work.length) {
    const [a, b] = work.pop();
    const wide = Math.cos(line[a][1] * RAD);
    const [ax, ay] = [line[a][0] * wide, line[a][1]];
    const [dx, dy] = [line[b][0] * wide - ax, line[b][1] - ay];
    const long = dx * dx + dy * dy;
    let far = tolerance;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [line[i][0] * wide - ax, line[i][1] - ay];
      const t = long ? Math.max(0, Math.min(1, (px * dx + py * dy) / long)) : 0;
      const away = Math.hypot(px - t * dx, py - t * dy);
      if (away > far) [far, at] = [away, i];
    }
    if (at !== -1) {
      keep[at] = 1;
      work.push([a, at], [at, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** The point deepest inside a polygon: where a name fits best. */
function middle(rings) {
  const outer = rings[0];
  const wide = Math.cos((Math.min(...outer.map((p) => p[1])) + Math.max(...outer.map((p) => p[1]))) / 2 * RAD);
  const flat = rings.map((ring) => ring.map(([x, y]) => [x * wide, y]));
  const depth = (x, y) => {
    let inside = false;
    let near = Infinity;
    for (const ring of flat) {
      for (let i = 1; i < ring.length; i++) {
        const [[ax, ay], [bx, by]] = [ring[i - 1], ring[i]];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
        const long = (bx - ax) ** 2 + (by - ay) ** 2;
        const t = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long)) : 0;
        near = Math.min(near, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
      }
    }
    return inside ? near : -near;
  };
  const xs = flat[0].map((p) => p[0]);
  const ys = flat[0].map((p) => p[1]);
  let [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  let best = [(x0 + x1) / 2, (y0 + y1) / 2, -Infinity];
  for (let round = 0; round < 6; round++) {
    for (let i = 0; i <= 16; i++) {
      for (let j = 0; j <= 16; j++) {
        const [x, y] = [x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * j) / 16];
        const d = depth(x, y);
        if (d > best[2]) best = [x, y, d];
      }
    }
    const [w, h] = [(x1 - x0) / 6, (y1 - y0) / 6];
    [x0, x1, y0, y1] = [best[0] - w / 2, best[0] + w / 2, best[1] - h / 2, best[1] + h / 2];
  }
  return [best[0] / wide, best[1]];
}

const round = (n, digits) => Number(n.toFixed(digits));

// --- Lines between provinces ---------------------------------------------------------

/** Every stretch shared by two provinces of one country, once. Coasts and country borders come from world-atlas. */
function innerBorders(shapes, countryOf) {
  const nodes = new Map();
  const places = [];
  const node = ([x, y]) => {
    const key = Math.round((x + 180) * 1e5) * 2 ** 25 + Math.round((y + 90) * 1e5);
    let id = nodes.get(key);
    if (id === undefined) {
      nodes.set(key, (id = places.length));
      places.push([x, y]);
    }
    return id;
  };
  const owner = new Map();
  const shared = new Map();
  shapes.forEach((rings, province) => {
    for (const ring of rings) {
      let a = node(ring[0]);
      for (let i = 1; i < ring.length; i++) {
        const b = node(ring[i]);
        if (a === b) continue;
        const key = Math.min(a, b) * 2 ** 22 + Math.max(a, b);
        const other = owner.get(key);
        if (other === undefined) owner.set(key, province);
        else if (other !== province && countryOf[other] === countryOf[province]) shared.set(key, [a, b]);
        a = b;
      }
    }
  });
  const next = new Map();
  for (const [key, [a, b]] of shared) for (const [from, to] of [[a, b], [b, a]]) next.set(from, [...(next.get(from) ?? []), [to, key]]);
  const used = new Set();
  const lines = [];
  const walk = (start) => {
    for (const [first, key] of next.get(start)) {
      if (used.has(key)) continue;
      used.add(key);
      const line = [start, first];
      for (let at = first; next.get(at).length === 2; ) {
        const step = next.get(at).find(([, k]) => !used.has(k));
        if (!step) break;
        used.add(step[1]);
        line.push((at = step[0]));
      }
      lines.push(line.map((id) => places[id]));
    }
  };
  for (const [id, ways] of next) if (ways.length !== 2) walk(id);
  for (const id of next.keys()) walk(id);
  return lines;
}

/** Lines as variable-length whole numbers: point count, then the step from the point before, in thousandths of a degree. */
function pack(lines) {
  const bytes = [];
  const put = (n) => {
    for (; n > 127; n = Math.floor(n / 128)) bytes.push((n % 128) | 128);
    bytes.push(n);
  };
  const signed = (n) => put(n < 0 ? -2 * n - 1 : 2 * n);
  let [x, y] = [0, 0];
  for (const line of lines) {
    put(line.length);
    for (const [lon, lat] of line) {
      const [px, py] = [Math.round(lon * 1000), Math.round(lat * 1000)];
      signed(px - x);
      signed(py - y);
      [x, y] = [px, py];
    }
  }
  return Buffer.from(bytes);
}

// --- Writing ------------------------------------------------------------------------

const table = readTable(`${base}.dbf`);
const shapes = readShapes(`${base}.shp`);
if (table.length !== shapes.length) throw new Error('The table and the shapes do not match');
mkdirSync('public/map', { recursive: true });
mkdirSync('src/map', { recursive: true });

const lines = innerBorders(shapes, table.map((r) => r.adm0_a3)).map((line) => simplify(line, 0.004));
writeFileSync('public/map/provinces.bin', pack(lines));

// A country with one province would show the same name twice.
const provincesOf = Object.groupBy(table.keys(), (i) => table[i].adm0_a3);
const labelled = [...table.keys()]
  .filter((i) => (table[i].name_en || table[i].name) && provincesOf[table[i].adm0_a3].length > 1)
  .map((i) => ({ i, size: Math.sqrt(shapes[i].reduce((sum, ring) => sum + areaKm2(ring), 0)) }))
  .sort((a, b) => b.size - a.size);
/** Places whose spot in the file is wrong, or the same as a neighbour's once rounded. One name would hide the other for good. */
const MOVED = {"Isles of Scilly": [-6.3, 49.93], "Noumbiel": [-2.92, 9.88], "Nibok": [166.918, -0.514], "Uaboe": [166.924, -0.507], "Baiti": [166.927, -0.504], "Ewa": [166.934, -0.498], "Msida": [14.484, 35.894], "Santa Venera": [14.476, 35.888], "Valletta": [14.512, 35.895], "Senglea": [14.514, 35.887], "Ta' Xbiex": [14.494, 35.895], "Pietà": [14.493, 35.888]};
writeFileSync('public/map/provinces.json', JSON.stringify(
  labelled.map(({ i, size }) => [...(MOVED[table[i].name_en || table[i].name] ?? [round(Number(table[i].longitude), 2), round(Number(table[i].latitude), 2)]), Math.round(size)]),
));
for (const language of LANGUAGES) {
  writeFileSync(`public/map/names.${language}.json`, JSON.stringify(labelled.map(({ i }) => table[i][`name_${language}`] || table[i].name_en || table[i].name)));
}
// Natural Earth has no Thai names. Thailand and the United States get theirs here, the rest stay in English.
const thaiName = (row) => ({ TH: THAI, US: STATES_THAI })[row.iso_a2]?.[row.iso_3166_2.slice(3)] ?? null;
writeFileSync('public/map/names.th.json', JSON.stringify(labelled.map(({ i }) => thaiName(table[i]) ?? (table[i].name_en || table[i].name))));

const thailand = [...table.keys()].filter((i) => table[i].iso_a2 === 'TH').map((i) => ({
  code: Number(table[i].iso_3166_2.slice(3)),
  th: thaiName(table[i]),
  ...Object.fromEntries(LANGUAGES.map((l) => [l, table[i][`name_${l}`]])),
  rings: shapes[i].filter((ring) => areaKm2(ring) > 15).map((ring) => simplify(ring, 0.01).map(([x, y]) => [round(x, 3), round(y, 3)])),
}));
if (thailand.length !== 77 || thailand.some((p) => !p.th || p.rings.length === 0)) throw new Error('Thailand should have 77 named provinces');
writeFileSync('src/map/thailand.json', JSON.stringify(thailand));

const states = Object.fromEntries([...table.keys()].filter((i) => table[i].iso_a2 === 'US' && STATES_THAI[table[i].iso_3166_2.slice(3)]).map((i) => [
  table[i].iso_3166_2.slice(3),
  { th: thaiName(table[i]), ...Object.fromEntries(LANGUAGES.map((l) => [l, table[i][`name_${l}`]])) },
]));
if (Object.keys(states).length !== 50) throw new Error('There should be 50 states');
writeFileSync('src/map/states.json', JSON.stringify(states));

// --- Countries: a two-letter code (the browser knows their names in every language) and where the name goes ---------

const SAME = {
  'Antigua and Barb.': 'AG', 'Bosnia and Herz.': 'BA', 'Br. Indian Ocean Ter.': 'IO', 'British Virgin Is.': 'VG', 'Cayman Is.': 'KY',
  'Central African Rep.': 'CF', Congo: 'CG', 'Cook Is.': 'CK', "Côte d'Ivoire": 'CI', 'Dem. Rep. Congo': 'CD', 'Dominican Rep.': 'DO',
  'Eq. Guinea': 'GQ', 'Faeroe Is.': 'FO', 'Falkland Is.': 'FK', 'Fr. Polynesia': 'PF', 'Fr. S. Antarctic Lands': 'TF', 'Heard I. and McDonald Is.': 'HM',
  'Hong Kong': 'HK', Macao: 'MO', Macedonia: 'MK', 'Marshall Is.': 'MH', Myanmar: 'MM', 'N. Mariana Is.': 'MP', Palestine: 'PS', 'Pitcairn Is.': 'PN',
  'S. Geo. and the Is.': 'GS', 'S. Sudan': 'SS', 'Saint Helena': 'SH', 'Saint Lucia': 'LC', 'Solomon Is.': 'SB', 'St-Barthélemy': 'BL', 'St-Martin': 'MF',
  'St. Kitts and Nevis': 'KN', 'St. Pierre and Miquelon': 'PM', 'St. Vin. and Gren.': 'VC', 'São Tomé and Principe': 'ST', 'Trinidad and Tobago': 'TT', Turkey: 'TR',
  'Turks and Caicos Is.': 'TC', 'U.S. Virgin Is.': 'VI', 'United States of America': 'US', Vatican: 'VA', 'W. Sahara': 'EH', 'Wallis and Futuna Is.': 'WF',
  eSwatini: 'SZ', Åland: 'AX', Kosovo: 'XK', 'Cabo Verde': 'CV',
};
const english = new Intl.DisplayNames('en', { type: 'region', fallback: 'none' });
const codes = new Map(Object.entries(SAME));
for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const name = english.of(a + b);
    // Old codes such as DD also answer "Germany". Their modern form is a different code.
    const current = Intl.getCanonicalLocales(`und-${a + b}`)[0] === `und-${a + b}`;
    if (name && current && !codes.has(name)) codes.set(name, a + b);
  }
}
const atlas = JSON.parse(readFileSync('node_modules/world-atlas/countries-10m.json', 'utf8'));
const unnamed = [];
const countries = [];
for (const { properties, geometry } of feature(atlas, atlas.objects.countries).features) {
  const code = codes.get(properties.name);
  if (!code) {
    unnamed.push(properties.name);
    continue;
  }
  const polygons = (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates).map((rings) => rings.map(unwrap));
  const largest = polygons.reduce((a, b) => (areaKm2(b[0]) > areaKm2(a[0]) ? b : a));
  const size = code === 'AQ' ? 3700 : Math.sqrt(polygons.reduce((sum, p) => sum + areaKm2(p[0]), 0));
  const [lon, lat] = code === 'AQ' ? [0, -82] : code === 'MT' ? [14.4, 35.92] : middle(largest);
  countries.push([code, round(((lon + 540) % 360) - 180, 2), round(lat, 2), Math.round(size)]);
}
countries.sort((a, b) => b[3] - a[3]);
writeFileSync('src/map/countries.json', JSON.stringify(countries));

console.log({ provinces: labelled.length, lines: lines.length, points: lines.reduce((n, l) => n + l.length, 0), countries: countries.length, unnamed });
