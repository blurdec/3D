import * as THREE from 'three';
import { lightAt, lightFrom } from '../daylight';
import { glass, LAMP } from './buildings';
import { dice, height, HOUSE, ISLET, MAIN } from './layout';
import type { Clouds, Sky } from './sky';
import type { Water } from './water';

export interface Lighting {
  group: THREE.Group;
  set(hour: number): void;
  /** Turn the lamps on only where there is a building to hold them. */
  lamps(house: boolean, lighthouse: boolean): void;
  turn(time: number): void;
}

export function buildLighting(scene: THREE.Scene, sky: Sky, water: Water, clouds: Clouds): Lighting {
  const group = new THREE.Group();
  const sun = new THREE.DirectionalLight(), fill = new THREE.HemisphereLight();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
  sun.shadow.radius = 3; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -23, right: 23, top: 23, bottom: -23, near: 1, far: 80 });
  scene.fog!.color = sky.low;

  const roll = dice(9), dots = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) { const a = roll() * Math.PI * 2, y = 0.03 + roll() ** 1.4 * 0.95, r = Math.sqrt(1 - y * y); dots.set([Math.cos(a) * r * 380, y * 380, Math.sin(a) * r * 380], i * 3); }
  const starry = new THREE.PointsMaterial({ color: '#f4f1ff', size: 2.4, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false });
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dots, 3)), starry);
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(15, 2), new THREE.MeshBasicMaterial({ fog: false }));
  sky.mesh.add(stars, orb);

  // Light from the windows falls on the garden in front of the house.
  const porch = new THREE.PointLight('#ffb25e', 0, 9, 1.5), a = HOUSE.turn;
  porch.position.set(HOUSE.x + Math.sin(a) * 1.7 - Math.cos(a) * 0.3, height(MAIN, HOUSE.x, HOUSE.z) + 1.05, HOUSE.z + Math.cos(a) * 1.7 + Math.sin(a) * 0.3);

  const shine = { value: 0 }, ray = new THREE.CylinderGeometry(1.35, 0.2, 11, 24, 1, true).translate(0, 5.5, 0).rotateZ(-Math.PI / 2);
  const beams = new THREE.Group(), glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { shine },
    vertexShader: `varying float far; varying vec3 n, eye;
      void main() { far = position.x / 11.; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; eye = -p.xyz; gl_Position = projectionMatrix * p; }`,
    // Soft at the rim, at the far end, and wherever it sweeps close to the camera.
    fragmentShader: `uniform float shine; varying float far; varying vec3 n, eye;
      void main() {
        float rim = pow(abs(dot(normalize(n), normalize(eye))), 1.6);
        gl_FragColor = vec4(vec3(1., .86, .58) * shine * .62 * rim * pow(1. - far, 1.3) * smoothstep(8., 20., length(eye)), 1.);
      }`,
  });
  for (const r of [0, Math.PI]) { const m = new THREE.Mesh(ray, glow); m.rotation.y = r; beams.add(m); }
  beams.position.set(ISLET.x, height(ISLET, ISLET.x, ISLET.z) - 0.12 + LAMP, ISLET.z);
  beams.renderOrder = 2;
  group.add(sun, sun.target, fill, porch, beams);

  let home = false, tower = false, lit = 0;
  const lamps = (): void => { porch.intensity = home ? lit * 11 : 0; shine.value = lit; beams.visible = tower && lit > 0.02; glass.emissiveIntensity = lit * 1.25; };
  const put = (c: THREE.Color, v: readonly [number, number, number]): THREE.Color => c.setRGB(...v, THREE.SRGBColorSpace);
  return {
    group,
    set(hour) {
      const l = lightAt(hour), from = lightFrom(hour);
      put(sky.top, l.top); put(sky.low, l.low);
      put(water.colors.shallow, l.shallow); put(water.colors.mid, l.mid); put(water.colors.deep, l.deep); put(water.colors.foam, l.foam);
      put(clouds.material.emissive, l.cloud);
      put(sun.color, l.sun); sun.intensity = l.sunPower; sun.position.set(...from);
      put(fill.color, l.above); put(fill.groundColor, l.below); fill.intensity = l.fillPower;
      orb.position.set(...from).setLength(370);
      put(orb.material.color, l.sun).lerp(new THREE.Color('#ffffff'), 0.5);
      starry.opacity = Math.max(0, l.glow * 1.6 - 0.6); stars.visible = starry.opacity > 0;
      lit = l.glow; lamps();
    },
    lamps(house, lighthouse) { home = house; tower = lighthouse; lamps(); },
    turn(time) { beams.rotation.y = 0.9 + time * 0.35; },
  };
}
