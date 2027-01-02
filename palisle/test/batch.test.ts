import * as THREE from 'three';
import { expect, test } from 'vitest';
import { Batch } from '../src/world/batch';

test('each shown thing is drawn once, in the mesh of its shape, with its place and colour', () => {
  const b = new Batch(5, new THREE.Material()), ids = [0, 1].map(() => b.addGeometry(new THREE.BoxGeometry())), at = (i: number, shape: number): void => { b.setGeometryIdAt(i, ids[shape]!); b.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i, 0, 0)); b.setColorAt(i, new THREE.Color(0.5, 1, 0)); b.setVisibleAt(i, true); };
  const seen = (): number[][] => { b.updateMatrixWorld(); return (b.children as THREE.InstancedMesh[]).map((m) => (m.visible ? Array.from({ length: m.count }, (_, k) => m.instanceMatrix.array[k * 16 + 12]!) : [])); };
  expect(seen()).toEqual([[], []]);
  at(0, 0); at(1, 1); at(2, 0);
  expect(seen()).toEqual([[0, 2], [1]]);
  // More than there was room for, one that changes shape, and one that goes.
  at(3, 0); at(4, 0); b.setGeometryIdAt(1, ids[0]!); b.setVisibleAt(2, false);
  expect(seen()).toEqual([[0, 1, 3, 4], []]);
  // The paint of the walls goes along in the red.
  b.setColorAt(0, new THREE.Color(0.5, 1, 0), 3); b.updateMatrixWorld();
  expect(Array.from((b.children[0] as THREE.InstancedMesh).instanceColor!.array.slice(0, 6))).toEqual([8.5, 1, 0, 0.5, 1, 0]);
});
