// Makes src/map/past.json, the past earthquakes that shook Thailand, from the USGS catalogue.
//
//   node scripts/map-data/build-past.mjs

import { writeFileSync } from 'node:fs';

const EVENTS = [
  'us7000pn9s', 'us70006ara', 'usb000qack', 'official20120411083836720_20', 'usp000hyfx', 'usp000fc2v', 'official20041226005853450_30', 'usp0001und',
];
const KEPT = ['mag', 'place', 'time', 'url', 'felt', 'status', 'type'];

const features = await Promise.all(EVENTS.map(async (id) => {
  const response = await fetch(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventid=${id}`);
  if (!response.ok) throw new Error(`${id}: HTTP ${response.status}`);
  const { properties, geometry } = await response.json();
  return { id, properties: Object.fromEntries(KEPT.map((key) => [key, properties[key]])), geometry };
}));
// The same shape as a USGS feed, so the page reads both in the same way.
writeFileSync('src/map/past.json', `${JSON.stringify({ metadata: { generated: Date.now() }, features }, null, 1)}\n`);
console.log(`${features.length} events`);
