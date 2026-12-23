import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fan, PLACE, VERT_OUT, type Creature } from './creatures';
import { material, rng, view } from './shared';
import { cues } from '../cues';
import { cone, ellipsoid, sculpt, smax, smin } from './sculpt';

/* Viperfish, facing +z. The lower jaw is a separate piece turned about its hinge in the shader. */

const LEN = 6;
const tall = (z: number): number => 0.37 + (0.075 - 0.37) * Math.pow(Math.min(1, Math.max(0, -z / LEN)), 1.25);

// Jaw lines: long narrow arcs, the lower one reaching further forward.
const upper = (a: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * 0.2, 0.0 + 0.03 * Math.cos(a), 0.1 + Math.cos(a) * 0.8);
const lower = (a: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a) * 0.205, -0.13 + 0.05 * Math.pow(Math.max(0, Math.cos(a)), 6), 0.08 + Math.cos(a) * 0.98);
const arc = (f: (a: number) => THREE.Vector3): number[][] => Array.from({ length: 15 }, (_, i) => f(-1.54 + i * 0.22).toArray());

const along = (pts: number[][], x: number, y: number, z: number, r: number): number => {
  let d = 9;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, cone(x, y, z, pts[i]!, pts[i + 1]!, r, r));
  return d;
};

const POSE = /* glsl */ `
  uniform float uJaw; in float aW;
  vec3 rx(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, p.y*c-p.z*s, p.y*s+p.z*c); }
  void pose(inout vec3 q, inout vec3 n){
    vec3 H=vec3(0.,-.10,.06), P=vec3(0.,0.,-.35); float z=q.z, a=uJaw*aW;
    q=rx(q-H,a)+H; n=rx(n,a);
    float k=-uJaw*.3*max(smoothstep(-.75,.12,z),step(.001,aW)); q=rx(q-P,k)+P; n=rx(n,k);
    float b=max(-z,0.)/${LEN.toFixed(1)}, ph=uTime*1.35+z*1.15;
    q.x+=sin(ph)*b*.34+sin(z*.62)*b*.85; n.z-=n.x*(cos(ph)*b*.39+cos(z*.62)*b*.5);
    q.y+=sin(uTime*.5+z*.5)*b*.12;
  }`;
const FLICK = '(.74+.16*sin(uTime*1.9)+.10*sin(uTime*5.1+1.))';

export function buildViper(step: number): Creature {
  const grp = new THREE.Group(), uJaw = { value: 0.7 }, uTip = { value: new THREE.Vector3() }, uLure = { value: 1 };
  const uniforms = { uJaw, uTip, uLure };
  const up = arc(upper), low = arc(lower);

  const weigh = (g: THREE.BufferGeometry, w: number): THREE.BufferGeometry => {
    g.deleteAttribute('uv');
    return g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(w), 1));
  };

  const body = sculpt((x0, y, z) => {
    const x = Math.abs(x0), h = tall(z), wd = h * 0.6;
    let d = (Math.hypot(x / wd, (y - 0.03) / h) - 1) * wd;
    d = smax(d, z - 0.12, 0.25); d = smax(d, -LEN - z, 0.05);
    // skull, sloping to the snout
    d = smin(d, ellipsoid(x, y - 0.10 + (z - 0.4) * 0.20, z - 0.34, 0.185, 0.175, 0.60), 0.14);
    d = smin(d, cone(x, y, z, [0, 0.33, -0.25], [0, 0.185, 0.58], 0.05, 0.016), 0.10);
    d = smax(d, -ellipsoid(x, y + 0.13, z - 0.52, 0.15, 0.19, 0.62), 0.06);
    d = smin(d, along(up, x0, y, z, 0.042), 0.07);
    // brow over the eye, and the socket under it
    d = smin(d, cone(x, y, z, [0.175, 0.335, 0.20], [0.125, 0.165, 0.80], 0.058, 0.032), 0.05);
    d = smin(d, cone(x, y, z, [0.205, 0.045, 0.70], [0.225, 0.035, 0.16], 0.026, 0.040), 0.035);
    d = smax(d, -ellipsoid(x - 0.27, y - 0.13, z - 0.20, 0.075, 0.07, 0.10), 0.05);
    d = smax(d, -(Math.hypot(x - 0.215, y - 0.150, z - 0.53) - 0.112), 0.03);
    // gill cover with the slit behind it
    d = smin(d, ellipsoid(x - 0.17, y - 0.0, z - 0.02, 0.07, 0.30, 0.17), 0.06);
    d = smax(d, -(Math.hypot((x - 0.27) * 1.2, (z + 0.20 - y * y * 0.8) * 1.6) - 0.055), 0.04);
    const knob = Math.max(0, Math.min(1, z * 3 + 1));
    return d + knob * (0.008 * Math.sin(x * 34 + z * 9) * Math.sin(y * 31) * Math.sin(z * 27) + 0.004 * Math.sin(x * 71 - y * 40) * Math.sin(z * 63 + y * 22));
  }, [-0.4, -0.45, -6.1], [0.4, 0.55, 1.05], step);

  const jaw = sculpt((x, y, z) => {
    let d = along(low, x, y, z, 0.05);
    d = smin(d, ellipsoid(x, y + 0.20, z - 0.98, 0.075, 0.075, 0.09), 0.06);
    // floor of the mouth
    d = smin(d, ellipsoid(x, y + 0.185, z - 0.48, 0.175, 0.030, 0.52), 0.06);
    d = smin(d, ellipsoid(Math.abs(x) - 0.19, y + 0.11, z - 0.07, 0.055, 0.11, 0.10), 0.05);
    return d;
  }, [-0.35, -0.4, -0.12], [0.35, 0.1, 1.2], step * 0.8);

  // Skin stretched between the jaws at the corners of the mouth.
  const cheek = (s: number): THREE.BufferGeometry => {
    const p: number[] = [], w: number[] = [], id: number[] = [], A = 10, B = 12;
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
      const a = 0.98 + (i / A) * 0.56, v = j / B, u = upper(a), l = lower(a), pull = Math.sin(v * Math.PI) * (1 - i / A);
      const q = u.lerp(l, v); p.push(s * (q.x - pull * 0.02), q.y, q.z - pull * 0.16); w.push(v);
      if (i < A && j < B) { const k = i * (B + 1) + j; id.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1));
    g.setIndex(id); g.computeVertexNormals(); return g;
  };

  // Back of the throat, stretched the same way.
  const throat = (): THREE.BufferGeometry => {
    const p: number[] = [], w: number[] = [], id: number[] = [], A = 12, B = 12;
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) {
      const u = (i / A) * 2 - 1, v = j / B, pull = Math.sin(v * Math.PI) * 0.16 + (1 - u * u) * 0.16;
      p.push(u * 0.205, -0.01 - v * 0.15, 0.12 - pull); w.push(Math.min(1, Math.max(0.002, v)));
      if (i < A && j < B) { const k = i * (B + 1) + j; id.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 1));
    g.setIndex(id); g.computeVertexNormals(); return g;
  };

  const lure = new THREE.CatmullRomCurve3([[0, 0.34, -0.62], [0, 0.92, -0.66], [0.02, 1.16, -0.05], [0.06, 0.92, 1.02], [0.04, -0.14, 1.52]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
  const rod = weigh(new THREE.TubeGeometry(lure, 48, 0.011, 6), 0);

  const skin = material({
    uniforms,
    vertex: `out float vW; ${VERT_OUT} ${POSE} void main(){ vec3 q=position, n=normal; vW=aW; pose(q,n); ${PLACE} }`,
    fragment: /* glsl */ `uniform vec3 uTip; uniform float uLure; in float vW; in vec3 vP, vN, vL;
      vec4 hex(vec2 p){ const vec2 r=vec2(1.,1.7320508); vec2 h=r*.5, a=mod(p,r)-h, b=mod(p-h,r)-h, g=dot(a,a)<dot(b,b)?a:b;
        vec2 q=abs(g); return vec4(g, .5-max(dot(q,normalize(r)),q.x), hash(vec3(floor((p-g)*2.+.5),3.))); }
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); if(!gl_FrontFacing) N=-N;
        float back=smoothstep(-.02,-.30,vL.z)*(1.-step(.001,vW))*step(vL.y,.5);
        float h=mix(.37,.075,pow(clamp(-vL.z/${LEN.toFixed(1)},0.,1.),1.25));
        float ang=atan(vL.x/.6,-(vL.y-.03)); // 0 along the belly
        vec4 hx=hex(vec2(vL.z*4.6/mix(1.,.45,clamp(-vL.z/6.,0.,1.)),ang*2.2)*1.75); float edge=smoothstep(.0,.13,hx.z);
        vec3 sp=vL*12.; float n0=fbm(sp), pore=vnoise(vL*80.);
        vec3 grad=vec3(fbm(sp+vec3(.25,0,0)),fbm(sp+vec3(0,.25,0)),fbm(sp+vec3(0,0,.25)))-n0;
        N=normalize(N-grad*mix(3.0,.7,back)+vec3(0.,hx.y,hx.x)*back*.55);
        float nv=max(dot(N,V),0.);
        // black, wet skin; the sheen only shows where light glances off a scale
        vec3 film=.5+.5*cos(6.2832*(nv*.8+hx.w*.16+vec3(.06,.26,.44)));
        vec3 alb=mix(vec3(.010,.012,.015),vec3(.046,.044,.046),smoothstep(.25,.75,n0)); alb*=.7+.6*pore;
        alb=mix(alb,mix(vec3(.003),vec3(.020,.026,.032),edge),back);
        float mouth=(1.-step(.001,vW))*smoothstep(.04,-.03,vL.y)*step(-.14,vL.z)*smoothstep(1.,.75,length(vec2(vL.x/.185,max(vL.z-.1,0.)/.80)))+step(.999,vW)*smoothstep(-.205,-.175,vL.y)*smoothstep(1.,.75,length(vec2(vL.x/.185,max(vL.z-.08,0.)/.95)))+step(.001,vW)*(1.-step(.999,vW));
        mouth=clamp(mouth,0.,1.); float deep=smoothstep(-.05,.85,vL.z);
        float folds=.55+.45*sin(vL.x*70.+n0*9.);
        alb=mix(alb,mix(vec3(.030,.003,.004),vec3(.115,.018,.016),n0*folds)*(.10+.90*deep),mouth);
        float raw; vec3 lm=lamp(vP,N,V,mix(40.,60.,back),mix(.55,.75,back),raw);
        vec3 l=uTip-vP; float d=length(l); l/=d; vec3 hv=normalize(l+V);
        vec3 tl=vec3(.26,.80,1.)*uLure*${FLICK}/(.16+d*d*1.1);
        float shade=mix(1.,.35,mouth*(1.-deep));
        vec3 c=alb*(lm*1.1+tl*(max(dot(N,l),0.)*.95+.03)*4.2)*shade;
        c+=tl*(pow(max(dot(N,hv),0.),55.)*.32+pow(max(dot(N,hv),0.),9.)*.018)*shade;
        c+=film*edge*back*(lm*.035+raw*.02)*pow(1.-nv,1.2)*vec3(.6,.9,1.2);
        // cold glow from the water behind it picks out the outline
        vec3 bk=normalize(vec3(.45,.75,-.55)); c+=vec3(.035,.17,.30)*pow(max(dot(N,bk),0.),1.4)*pow(1.-nv,1.6)*(1.-mouth)*.9;
        // light organs: two rows low on each side, a few larger ones by the head
        float s=abs(ang), z=vL.z*6.4; float on=smoothstep(.05,-.12,vL.z)*(1.-step(.001,vW));
        float r1=length(vec2((fract(z)-.5)*.9,(s-.34)*h*7.5)), r2=length(vec2((fract(z+.5)-.5)*.9,(s-.86)*h*7.5));
        float org=smoothstep(.20,.09,r1)+smoothstep(.17,.07,r2)*.8, halo=exp(-r1*r1*9.)+exp(-r2*r2*11.)*.7;
        float run=.45+.55*pow(.5+.5*sin(vL.z*2.2+uTime*1.6),2.);
        c+=(vec3(.42,.80,1.15)*org*1.25+vec3(.03,.20,.62)*halo*.42)*on*run;
        float cheekLamp=length(vec3(abs(vL.x)-.21,vL.y-.02,vL.z-.36)); c+=vec3(.35,.75,1.1)*smoothstep(.040,.018,cheekLamp)*(1.-step(.001,vW))*1.1;
        outColor=vec4(applyWater(c,vP),1.); }`,
    extra: { side: THREE.DoubleSide },
  });
  weigh(body, 0); weigh(jaw, 1);
  for (const g of [mergeGeometries([body, jaw, cheek(1), cheek(-1), throat()])!, rod]) { const m = new THREE.Mesh(g, skin); m.frustumCulled = false; grp.add(m); }

  // Fangs: thin, curved, clear as glass, set along the outside of the jaws.
  const teeth: THREE.BufferGeometry[] = [], r = rng(77);
  const fang = (a: number, low_: boolean, len: number): void => {
    const p = (low_ ? lower : upper)(a), H = 14, S = 8, g = new THREE.CylinderGeometry(1, 1, 1, S, H, true), c = g.getAttribute('position');
    const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a) * 0.55).normalize(), dir = low_ ? 1 : -1, R = 0.010 + len * 0.021, lean = (r() - 0.5) * 0.05;
    for (let i = 0; i < c.count; i++) {
      const h = c.getY(i) + 0.5, rad = R * Math.pow(1 - h, 0.75) + 0.0006, bow = Math.sin(h * 2.5) * len * 0.15 - h * h * len * 0.20;
      c.setXYZ(i, p.x + out.x * (0.026 + bow * 0.35) + c.getX(i) * rad + lean * h, p.y + dir * (h * len - 0.02), p.z + out.z * 0.03 + bow + c.getZ(i) * rad);
    }
    g.computeVertexNormals(); teeth.push(weigh(g, low_ ? 1 : 0));
  };
  for (const s of [-1, 1]) {
    const L: [number, number][] = [[0.16, 0.66], [0.42, 0.40], [0.66, 0.46], [0.86, 0.27], [1.03, 0.30], [1.18, 0.17], [1.30, 0.12]];
    const U: [number, number][] = [[0.20, 0.44], [0.46, 0.52], [0.70, 0.27], [0.88, 0.34], [1.05, 0.17], [1.19, 0.20], [1.31, 0.10]];
    for (const [a, l] of L) fang(s * (a + (r() - 0.5) * 0.04), true, l * (0.93 + r() * 0.14));
    for (const [a, l] of U) fang(s * (a + (r() - 0.5) * 0.04), false, l * (0.93 + r() * 0.14));
  }
  const glass = new THREE.Mesh(mergeGeometries(teeth)!, material({
    uniforms,
    vertex: `${VERT_OUT} ${POSE} void main(){ vec3 q=position, n=normal; pose(q,n); ${PLACE} }`,
    fragment: /* glsl */ `uniform vec3 uTip; uniform float uLure; in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); float raw; vec3 lm=lamp(vP,N,V,90.,2.4,raw);
        float rim=pow(1.-abs(dot(N,V)),1.5); vec3 l=uTip-vP; float d=length(l); l/=d;
        vec3 c=vec3(.52,.56,.52)*(lm*(.16+rim*1.0)+raw*.05);
        c+=vec3(.24,.78,1.)*uLure*${FLICK}*(.05+rim*.75+pow(max(dot(N,normalize(l+V)),0.),40.)*1.6)/(.24+d*d*1.3);
        outColor=vec4(applyWater(c,vP),clamp(.42+rim*.7,0.,1.)); }`,
    extra: { transparent: true },
  })); glass.frustumCulled = false; grp.add(glass);

  // Large eyes that throw the lamp light back.
  const eyes = [-1, 1].map((s) => { const g = new THREE.SphereGeometry(0.106, 28, 20); g.translate(s * 0.168, 0.148, 0.53); return weigh(g, 0); });
  const eye = new THREE.Mesh(mergeGeometries(eyes)!, material({
    uniforms,
    vertex: `${VERT_OUT} ${POSE} void main(){ vec3 q=position, n=normal; pose(q,n); ${PLACE} }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); vec3 e=normalize(vec3(abs(vL.x),vL.yz)-vec3(.168,.148,.53));
        float f=dot(e,normalize(vec3(.80,-.02,.60))), pupil=smoothstep(.875,.90,f), iris=smoothstep(.60,.68,f);
        float raw; vec3 lm=lamp(vP,N,V,260.,3.5,raw); float nv=max(dot(N,V),0.);
        float ang=atan(e.y,e.z-e.x*.7), fib=vnoise(vec3(ang*11.,f*9.,2.))*.6+vnoise(vec3(ang*30.,f*3.,5.))*.4;
        vec3 alb=mix(vec3(.010),mix(vec3(.020,.032,.030),vec3(.20,.23,.17),fib*fib),iris); alb=mix(alb,vec3(.003),pupil);
        alb*=1.-.8*smoothstep(.10,.0,abs(f-.875)*3.); // dark ring round the pupil
        float shine=pow(smoothstep(.885,.995,f),1.4);
        vec3 c=alb*lm*1.2+pupil*vec3(.50,1.,.52)*raw*(.05+shine*1.25)*pow(nv,1.5);
        // heavy lid, slanting down toward the snout
        float lid=smoothstep(.30,.42,e.y+e.z*.42-e.x*.10); c=mix(c,vec3(.012,.013,.015)*(lm+raw*.2),lid);
        outColor=vec4(applyWater(c,vP),1.); }`,
  })); eye.frustumCulled = false; grp.add(eye);

  const tip = lure.getPoint(1);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.030, 18, 12), material({
    uniforms,
    vertex: `${VERT_OUT} void main(){ vec3 q=position, n=normal; ${PLACE} }`,
    fragment: /* glsl */ `uniform float uLure; in vec3 vP, vN, vL; void main(){ float f=max(dot(normalize(vN),normalize(uCam-vP)),0.);
      outColor=vec4(mix(vec3(.05,.34,.70),vec3(.80,1.5,1.7),pow(f,1.6))*${FLICK}*(.03+uLure*2.8),1.); }`,
  })); bulb.scale.set(1, 1.5, 1); grp.add(bulb);

  const M = (x: number, y: number, z: number, a: number, b: number, c: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, b, c)).setPosition(x, y, z);
  const fins = [fan(7, 0.42, 1.0, M(0, 0.34, -0.72, 0.9, 0, 0)), fan(9, 0.62, 1.5, M(0, 0.02, -5.9, 0, 0, 0)), fan(8, 0.34, 1.1, M(0, -0.10, -5.0, -0.7, 0, 0)), fan(4, 0.24, 0.7, M(0, 0.12, -5.1, 0.8, 0, 0)),
    ...[-1, 1].flatMap((s) => [fan(8, 0.52, 1.0, M(s * 0.20, -0.16, -0.34, -0.35, -s * 0.75, 0)), fan(6, 0.55, 0.8, M(s * 0.12, -0.26, -2.3, -0.75, -s * 0.4, 0))])];
  const finGeo = mergeGeometries(fins)!; finGeo.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(finGeo.getAttribute('position').count), 1));
  const fin = new THREE.Mesh(finGeo, material({
    uniforms,
    vertex: `out vec2 vU; ${VERT_OUT} ${POSE} void main(){ vU=uv; vec3 q=position, n=normal; pose(q,n); q.x+=sin(uTime*2.8+uv.x*.7+position.z)*uv.y*.05; ${PLACE} }`,
    fragment: /* glsl */ `in vec2 vU; in vec3 vP, vN, vL; void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.)N=-N;
      float ray=smoothstep(.28,.48,abs(fract(vU.x)-.5)); float raw; vec3 lm=lamp(vP,N,V,20.,.3,raw);
      vec3 c=mix(vec3(.035,.045,.055),vec3(.16,.19,.21),ray)*(lm+raw*.35); outColor=vec4(applyWater(c,vP),mix(.22,.92,ray)*(1.-vU.y*.45)); }`,
    extra: { side: THREE.DoubleSide, transparent: true, depthWrite: false },
  })); fin.frustumCulled = false; grp.add(fin);

  // It hangs still with its mouth open, then strikes.
  const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const fwd = new THREE.Vector3(), CYCLE = 9; let was = 0;
  grp.scale.setScalar(1.95);
  return {
    object: grp, y: -252, reach: 24,
    update: (t, camY) => {
      const p = (t + 7) % CYCLE;
      if (!view.calm && was < 6.1 && p >= 6.1 && p - was < 0.5) cues.strike?.(Math.max(0, 1 - Math.abs(camY + 252) / 15));
      was = p;
      const calm = view.calm; // no lunging at people who asked for less motion
      const lunge = calm ? 0 : -0.35 * S(5.2, 6.1, p) + 1.35 * S(6.1, 6.42, p) - S(6.75, 9, p);
      const open = 0.62 + Math.sin(t * 0.7) * 0.05 + (calm ? 0 : -0.16 * S(5.2, 6.0, p) + 0.66 * S(6.05, 6.30, p) - 0.80 * S(6.36, 6.48, p) + 0.30 * S(7.1, 8.8, p));
      uJaw.value = open; uLure.value = calm ? 1 : 1 - 0.85 * S(5.6, 6.0, p) + 0.85 * S(7.4, 8.8, p);
      grp.rotation.set(0.04 + Math.sin(t * 0.21) * 0.04, -0.66 + Math.sin(t * 0.13) * 0.12 + (calm ? 0 : S(5.4, 6.2, p) * 0.18 - S(7, 9, p) * 0.18), Math.sin(t * 0.17) * 0.05, 'YXZ');
      fwd.set(0, 0, 1).applyEuler(grp.rotation);
      grp.position.set((view.tall ? 1.35 : 0.95) + Math.sin(t * 0.11) * 0.22, (view.tall ? -251.15 : -251.6) + Math.sin(t * 0.23) * 0.16, -6.4).addScaledVector(fwd, lunge * (view.tall ? 1.35 : 2.8));
      // the lure rides on the raised head
      const k = -open * 0.3, y = tip.y, z = tip.z + 0.35, c = Math.cos(k), s = Math.sin(k);
      bulb.position.set(tip.x, y * c - z * s, y * s + z * c - 0.35);
      grp.updateMatrixWorld(); uTip.value.copy(bulb.position).applyMatrix4(grp.matrixWorld);
    },
  };
}
