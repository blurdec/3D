import * as THREE from 'three';
import { dice } from './layout';
import { at, join, paint, rough } from './sculpt';

export interface Sky { mesh: THREE.Mesh; top: THREE.Color; low: THREE.Color }

/** A big ball around everything, shaded from the horizon up. */
export function buildSky(): Sky {
  const top = new THREE.Color('#9fd3ee'), low = new THREE.Color('#fbeee0');
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: top }, low: { value: low } },
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 top, low; varying vec3 v;
      void main() { gl_FragColor = vec4(mix(low, top, smoothstep(-.01, .42, normalize(v).y)), 1.);
      #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, top, low };
}

export interface Clouds { mesh: THREE.InstancedMesh; material: THREE.MeshLambertMaterial; drift(time: number, camera: THREE.Camera): void }

export function buildClouds(): Clouds {
  const puff = (r: number, x: number, y: number, z: number, s: number): THREE.BufferGeometry =>
    at(paint(rough(new THREE.IcosahedronGeometry(r, 1), 0.07, s), '#ffffff', 0.012, s).scale(1, 0.78, 1), x, y, z);
  const shape = join(puff(1.25, 0, 0.15, 0, 1), puff(0.95, 1.35, -0.05, 0.15, 2), puff(0.85, -1.3, -0.08, 0.1, 3), puff(0.7, 0.55, 0.05, 0.8, 4), puff(0.55, -2.15, -0.2, 0, 5), puff(0.6, 2.25, -0.2, -0.1, 6));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: '#6d6a72' });
  const roll = dice(77), list = Array.from({ length: 11 }, (_, i) => ({
    a: (i / 11) * Math.PI * 2 + roll() * 0.4, d: 25 + roll() * 26, y: 9 + roll() * 6, s: 0.9 + roll() * 1.1, turn: (roll() - 0.5) * 0.9, pace: 0.006 + roll() * 0.006,
  }));
  const mesh = new THREE.InstancedMesh(shape, material, list.length), m = new THREE.Object3D();
  mesh.frustumCulled = false;
  return {
    mesh, material,
    drift(time, camera) {
      const seen = Math.atan2(camera.position.z, camera.position.x);
      list.forEach((c, i) => {
        const a = c.a + time * c.pace, gap = Math.abs(Math.atan2(Math.sin(a - seen), Math.cos(a - seen)));
        // Clouds between you and the island step aside.
        const s = c.s * THREE.MathUtils.smoothstep(gap, 0.75, 1.25);
        m.position.set(Math.cos(a) * c.d, c.y, Math.sin(a) * c.d);
        m.rotation.y = -a + Math.PI / 2 + c.turn;
        m.scale.setScalar(Math.max(s, 0.0001));
        m.updateMatrix(); mesh.setMatrixAt(i, m.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
