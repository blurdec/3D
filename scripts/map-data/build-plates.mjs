// Makes public/map/plates.bin, the boundaries between tectonic plates, from PB2002_boundaries.json:
// https://github.com/fraxen/tectonicplates (Peter Bird 2003, converted by Hugo Ahlenius, Nordpil; ODC-By 1.0).
//
//   node scripts/map-data/build-plates.mjs <PB2002_boundaries.json>

import { readFileSync, writeFileSync } from 'node:fs';
import { pack, simplify } from './line-codec.mjs';

const file = process.argv[2];
if (!file) throw new Error('Give the path of PB2002_boundaries.json');
const { features } = JSON.parse(readFileSync(file, 'utf8'));
const lines = features.map(({ geometry }) => simplify(geometry.coordinates, 0.01));
const bytes = pack(lines);
writeFileSync('public/map/plates.bin', bytes);
console.log(`${lines.length} lines, ${lines.flat().length} points, ${bytes.length} bytes`);
