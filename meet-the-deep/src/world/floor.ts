import * as THREE from 'three';
import { material, rng } from './shared';
import { cone, ellipsoid, sculpt, smin } from './sculpt';

import { BED } from '../dive';

const n2 = (() => {
  const r = rng(77), t = Float32Array.from({ length: 4096 }, r);
  const v = (x: number, y: number) => t[((x & 63) + (y & 63) * 64)]!;
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y); let u = x - i, w = y - j; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
    return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - w) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * w;
  };
})();
export const ground = (x: number, z: number): number =>
  BED + (n2(x * 0.045 + 9, z * 0.045) - 0.5) * 5.5 + (n2(x * 0.17, z * 0.17 + 5) - 0.5) * 1.1 + (n2(x * 0.6, z * 0.6) - 0.5) * 0.22 + Math.max(0, -z - 26) * 0.10;

const SEDIMENT = /* glsl */ `
  float grain(vec3 p){ return fbm(p*vec3(1.7,1.,1.7))*.6+vnoise(p*13.)*.16+vnoise(p*41.)*.09; }
  vec3 mud(float n){ return mix(vec3(.25,.185,.125),vec3(.44,.345,.245),n); }`;

export function buildFloor(nodules: number, step: number): THREE.Group {
  const grp = new THREE.Group();
  const g = new THREE.PlaneGeometry(130, 110, 230, 200); g.rotateX(-Math.PI / 2); g.translate(0, 0, -34);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const PL = 'vL=position; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w;';
  grp.add(new THREE.Mesh(g, material({
    vertex: `out vec3 vP, vN, vL; void main(){ ${PL} }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL; ${SEDIMENT}
      float track(vec2 x){ // feeding trails left in the mud
        float a=abs(x.y+sin(x.x*.55)*1.6+sin(x.x*1.7)*.25+7.5); return smoothstep(.20,.05,a)*(.6+.4*sin(x.x*22.)); }
      float bump(vec3 q){ return grain(vec3(q.x,0.,q.z)*1.3)*.24-track(q.xz)*.06; }
      void main(){ vec3 V=normalize(uCam-vP); float t=length(uCam-vP); float e=.02+t*.002;
        float h=bump(vP); vec3 N=normalize(normalize(vN)+vec3(h-bump(vP+vec3(e,0,0)),0.,h-bump(vP+vec3(0,0,e)))/e*.85);
        float raw; vec3 lm=lamp(vP,N,V,10.,.03,raw);
        vec3 c=mud(clamp(h*4.2-.1,0.,1.))*lm*1.05; outColor=vec4(applyWater(c,vP),1.); }`,
  })));

  // Manganese nodules, half sunk in the mud.
  const r = rng(5), lump = new THREE.IcosahedronGeometry(1, 2), lp = lump.getAttribute('position');
  for (let i = 0; i < lp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(lp, i);
    v.multiplyScalar(0.88 + 0.12 * Math.sin(v.x * 4 + 1) * Math.cos(v.z * 3.5) + 0.07 * Math.sin(v.x * 9 + v.y * 11) * Math.sin(v.z * 10)); lp.setXYZ(i, v.x, v.y, v.z);
  }
  lump.computeVertexNormals();
  const im = new THREE.InstancedMesh(lump, material({
    vertex: `out vec3 vP, vN, vL; void main(){ vL=position*2.+instanceMatrix[3].xyz; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(instanceMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL; ${SEDIMENT}
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); float n=fbm(vL*3.), m=vnoise(vL*17.); N=normalize(N+(m-.5)*.5+(n-.5)*.4);
        float dust=smoothstep(.35,.95,N.y+(n-.5)*.7)*.55; vec3 alb=mix(vec3(.020,.017,.016),vec3(.055,.045,.039),m); alb=mix(alb,mud(.4),dust*.6);
        float raw; vec3 lm=lamp(vP,N,V,22.,.10*(1.-dust),raw); outColor=vec4(applyWater(alb*lm*1.1,vP),1.); }`,
  }), nodules);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < nodules; i++) {
    const z = 4 - Math.pow(r(), 1.5) * 50, x = (r() - 0.5) * (22 + -z * 1.5), clump = n2(x * 0.35 + 30, z * 0.35);
    const s = (0.07 + Math.pow(r(), 2.4) * 0.27) * (0.65 + clump * 0.8);
    q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6));
    im.setMatrixAt(i, m.compose(new THREE.Vector3(x, ground(x, z) + s * 0.12, z), q, new THREE.Vector3(s, s * (0.62 + r() * .25), s * (0.8 + r() * .3))));
  }
  im.frustumCulled = false; grp.add(im);

  // Sea cucumbers: soft, see-through, on stubby feet.
  const cuke = sculpt((x0, y, z) => {
    const x = Math.abs(x0);
    let d = ellipsoid(x, y - 0.34, z, 0.31, 0.27, 0.98);
    for (let i = 0; i < 6; i++) { const f = -0.68 + i * 0.27; d = smin(d, cone(x, y, z, [0.2, 0.2, f], [0.29, 0.02, f + .03], 0.065, 0.045), 0.08); }
    for (let i = 0; i < 3; i++) { const f = -0.4 + i * 0.36; d = smin(d, cone(x, y, z, [0.13, 0.52, f], [0.21, 0.98 - i * .12, f - 0.22], 0.045, 0.014), 0.09); }
    for (let i = 0; i < 4; i++) { const a = i * 0.5; d = smin(d, cone(x, y, z, [0.05, 0.2, 0.88], [0.05 + Math.sin(a) * .16, 0.05, 0.93 + Math.cos(a) * .16], 0.035, 0.05), 0.05); }
    return d;
  }, [-0.5, -0.1, -1.1], [0.5, 1.15, 1.3], step);
  const cm = material({
    vertex: `out vec3 vP, vN, vL; void main(){ vec3 position2=position; position2.x+=sin(uTime*.5+position.z*2.+modelMatrix[3].x)*max(position.y-.5,0.)*.16; vL=position; vec4 w=modelMatrix*vec4(position2,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL; void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN);
      N=normalize(N+(vnoise(vL*30.)-.5)*.14); float rim=pow(1.-max(dot(N,V),0.),2.); float raw; vec3 lm=lamp(vP,N,V,45.,.45,raw);
      float gut=smoothstep(.12,.0,abs(vL.y-.30-.05*sin(vL.z*7.)))*(1.-rim)*smoothstep(.9,.6,abs(vL.z));
      vec3 alb=mix(vec3(.80,.52,.55),vec3(.40,.20,.17),gut*.7); outColor=vec4(applyWater(alb*lm*.7+vec3(.9,.45,.5)*raw*(.05+rim*.20),vP),1.); }`,
  });
  for (const [x, z, s, a] of [[2.5, -6.2, .85, -1.0], [-3.1, -10.5, .75, 1.9], [6.3, -13.5, .9, .4], [-1.0, -17.5, .9, -2.2]] as const) {
    const o = new THREE.Mesh(cuke, cm); o.scale.setScalar(s); o.position.set(x, ground(x, z) - 0.02, z); o.rotation.y = a; grp.add(o);
  }

  // Stalked glass sponges bending in the current.
  const sm = material({
    vertex: `out vec3 vP, vN, vL; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); float h=max(position.y,0.); w.x+=sin(uTime*.35+modelMatrix[3].x)*h*h*.022+h*h*.03; vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL; void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.)N=-N;
      float a=atan(vL.z,vL.x), net=smoothstep(.2,.8,abs(sin(a*11.+vL.y*16.))*abs(sin(a*11.-vL.y*16.))); float cup=smoothstep(1.5,1.7,vL.y);
      float raw; vec3 lm=lamp(vP,N,V,20.,.2,raw); float rim=pow(1.-abs(dot(N,V)),2.);
      vec3 c=vec3(.72,.69,.60)*lm*mix(1.,.45+.55*(1.-net),cup)*.75+raw*.10*rim; outColor=vec4(applyWater(c,vP),1.); }`,
    extra: { side: THREE.DoubleSide },
  });
  const prof = [[.10, -.3], [.03, 0], [.022, .8], [.024, 1.5], [.06, 1.58], [.17, 1.74], [.26, 1.98], [.27, 2.2], [.21, 2.42], [.20, 2.46], [.17, 2.38], [.18, 2.1]].map(([a, b]) => new THREE.Vector2(a, b));
  const sponge = new THREE.LatheGeometry(new THREE.SplineCurve(prof).getPoints(54), 28);
  for (const [x, z, s] of [[4.8, -9.5, 1.05], [5.7, -10.4, .7], [-5.5, -14, 1.2], [1.0, -20, 1.3], [9.5, -19, 1.2], [-9, -21, 1.1], [3.3, -26, 1.5]] as const) {
    const o = new THREE.Mesh(sponge, sm); o.scale.setScalar(s); o.position.set(x, ground(x, z), z); o.rotation.set((r() - .5) * .14, r() * 6, (r() - .5) * .14); grp.add(o);
  }
  grp.traverse((o) => { o.frustumCulled = false; });
  return grp;
}
