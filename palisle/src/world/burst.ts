import gsap from 'gsap';
import * as THREE from 'three';
import { dice } from './layout';

const COUNT = 26, COLORS = ['#ffd27a', '#ffb0c0', '#a9e0b0', '#ffffff', '#b9d4ff'];

/** Petals that fly out where something new appears. */
export function buildBurst(): { mesh: THREE.InstancedMesh; at(x: number, y: number, z: number): void } {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.13, 0).scale(1, 0.35, 1), new THREE.MeshBasicMaterial(), COUNT), m = new THREE.Object3D(), c = new THREE.Color(), roll = dice(5);
  const bits = Array.from({ length: COUNT }, (_, i) => { mesh.setColorAt(i, c.set(COLORS[i % COLORS.length]!)); return { a: roll() * Math.PI * 2, out: 0.9 + roll() * 1.7, up: 2.2 + roll() * 2.2, spin: 4 + roll() * 9, size: 0.6 + roll() * 0.8 }; });
  mesh.visible = false; mesh.frustumCulled = false;
  let last: gsap.core.Tween | undefined;
  return {
    mesh,
    at(x, y, z) {
      last?.kill();
      const go = { t: 0 };
      mesh.visible = true;
      last = gsap.to(go, {
        t: 1, duration: 1.5, ease: 'none', onComplete: () => { mesh.visible = false; },
        onUpdate() {
          const t = go.t, out = 1 - (1 - t) ** 3;
          bits.forEach((b, i) => {
            m.position.set(x + Math.cos(b.a) * b.out * out, y + 0.4 + b.up * t * 1.5 - 4.2 * t * t, z + Math.sin(b.a) * b.out * out);
            m.rotation.set(t * b.spin, t * b.spin * 0.7, 0);
            m.scale.setScalar(b.size * (1 - t ** 3)); m.updateMatrix(); mesh.setMatrixAt(i, m.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
        },
      });
    },
  };
}
