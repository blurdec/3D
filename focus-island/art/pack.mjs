/* Make Blender's GLB files small enough for phones: node art/pack.mjs <from> <to> [name…] */
import { readdirSync, mkdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { compactPrimitive, dedup, prune, quantize, reorder, resample, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { ready, resample as wasm } from 'keyframe-resample';

const [from, to, ...only] = process.argv.slice(2);
await Promise.all([ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
mkdirSync(to, { recursive: true });
/** Shapes seen from far away: drop what is too small to see, then thin the rest. */
function thin(doc) {
  for (const mesh of doc.getRoot().listMeshes()) if (/^(?!cat|dog|rabbit|bear|fox|panda).*_far/.test(mesh.getName())) for (const p of mesh.listPrimitives()) {
    const at = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray(), col = p.getAttribute('COLOR_0'), n = at.length / 3, more = new Float32Array(n * 6), c = [];
    for (let i = 0; i < n; i++) { col.getElement(i, c); more.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], c[0], c[1], c[2]], i * 6); }
    const from = new Uint32Array(p.getIndices().getArray()), [index] = MeshoptSimplifier.simplifyWithAttributes(from, new Float32Array(at), 3, more, 6, [0.15, 0.15, 0.15, 0.7, 0.7, 0.7], null, Math.floor(Math.min(from.length * 0.3, 2600 * 3) / 3) * 3, 0.05, ['Prune', 'Permissive']);
    p.getIndices().setArray(index); compactPrimitive(p);
  }
}
for (const file of readdirSync(from).filter((f) => f.endsWith('.glb') && (!only.length || only.some((o) => f === `${o}.glb` || (o === 'plants' && f.startsWith('plant_')))))) {
  const doc = await io.read(join(from, file));
  await doc.transform(weld()); thin(doc);
  // Bones that never leave their place need no keys, and curves need only as many as the eye can tell apart.
  await doc.transform(dedup(), weld(), resample({ ready, resample: wasm, tolerance: 2e-4 }), prune({ keepAttributes: true, keepLeaves: true }), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 8, quantizeWeight: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(join(to, file), doc);
  for (const m of doc.getRoot().listMeshes()) if (process.env.LIST) console.log(' ', m.getName(), m.listPrimitives()[0].getIndices().getCount() / 3);
  console.log(file, Math.round(statSync(join(from, file)).size / 1024), '→', Math.round(statSync(join(to, file)).size / 1024), 'KB');
}
