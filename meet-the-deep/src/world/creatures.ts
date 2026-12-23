import * as THREE from 'three';
import { material, rng } from './shared';
import { cues } from '../cues';
import { cone, ellipsoid, roundBox, sculpt, smax, smin } from './sculpt';

export const VERT_OUT = 'out vec3 vP, vN, vL;';
export const PLACE = `vL=position; vec4 w=modelMatrix*vec4(q,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w;`;

export interface Creature { object: THREE.Object3D; y: number; reach: number; update?: (t: number, camY: number) => void }

/** Ribbed fin that opens toward -z. */
export const fan = (n: number, len: number, spread: number, m: THREE.Matrix4): THREE.BufferGeometry => {
  const p: number[] = [], u: number[] = [], id: number[] = [], K = n * 4;
  for (let i = 0; i <= K; i++) {
    const a = (i / K - .5) * spread, ray = Math.abs(((i / K) * n) % 1 - .5) * 2, L = len * (0.82 + 0.18 * ray) * (1 - Math.abs(i / K - .5) * .4);
    p.push(0, Math.sin(a) * .1, -Math.cos(a) * .1, 0, Math.sin(a) * L, -Math.cos(a) * L); u.push(i / K * n, 0, i / K * n, 1);
    if (i < K) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(id);
  q.applyMatrix4(m); q.computeVertexNormals(); return q;
};

/* ---------- sperm whale, head toward +z ---------- */
export function buildWhale(step: number): Creature {
  const g = sculpt((x0, y, z) => {
    const x = Math.abs(x0);
    let d = roundBox(x, y - 0.12, z - 5.1, 1.02 + (z - 5) * 0.03, 1.42, 3.5, 0.98);
    d = smin(d, ellipsoid(x, y + 0.05, z - 0.4, 1.72, 1.78, 5.6), 1.5);
    d = smin(d, cone(x, y, z, [0, 0, -3], [0, 0.15, -9.3], 1.12, 0.24), 1.1);
    // narrow jaw slung under the head, with a groove above it
    const jaw = cone(x, y, z, [0, -1.5, 7.2], [0, -1.42, 2.6], 0.15, 0.42);
    d = smax(d, -cone(x, y, z, [0, -1.28, 8.6], [0, -1.18, 3.4], 0.13, 0.05), 0.2);
    d = smin(d, jaw, 0.16);
    // flippers
    const fx = x - 1.75, fy = y + 1.25, fz = z - 1.55, c = 0.8, s = 0.6;
    d = smin(d, ellipsoid(fx * c - fy * s, fx * s + fy * c, fz + fx * 0.45, 1.15, 0.13, 0.52), 0.35);
    // low hump and the knuckles behind it
    d = smin(d, ellipsoid(x, y - 1.35, z + 3.0, 0.2, 0.62, 0.95), 0.5);
    for (let i = 0; i < 4; i++) d = smin(d, ellipsoid(x, y - 0.98 + i * 0.17, z + 4.5 + i * 0.85, 0.12, 0.24, 0.3), 0.25);
    // flukes
    const ux = x - 1.15, uz = z + 9.55 + x * 0.42;
    d = smin(d, ellipsoid(ux, y - 0.15, uz, 1.45, 0.1, 0.62), 0.32);
    return smax(d, -(Math.hypot(x, z + 10.75) - 0.42), 0.15);
  }, [-3.2, -2.9, -11.4], [3.2, 2.7, 9.2], step);
  const mesh = new THREE.Mesh(g, material({
    vertex: /* glsl */ `${VERT_OUT}
      void main(){ vec3 q=position, n=normal; float b=max(2.-q.z,0.)/12.;
        float ph=uTime*.75-q.z*-.16; q.y+=sin(ph)*b*b*1.9; float sl=cos(ph)*b*.35; n.z+=n.y*sl;
        q.x+=sin(uTime*.2+q.z*.08)*.25*b; ${PLACE} }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN);
        // wrinkled skin behind the head, pale scars on it
        float wr=smoothstep(3.6,1.5,vL.z); vec3 np=vec3(vL.x*2.,vL.y*3.4,vL.z*.9);
        float b=fbm(np*1.6)*wr+vnoise(vL*7.)*.12; N=normalize(N+vec3(dFdx(b),dFdy(b),0.)*1.3*wr);
        float scar=smoothstep(.80,.86,vnoise(vec3(vL.x*1.5+vL.z*3.,vL.y*9.-vL.z*4.,vL.z*.7)))*smoothstep(3.,6.,vL.z);
        vec3 alb=mix(vec3(.10,.115,.125),vec3(.17,.18,.19),b)+scar*.16;
        alb=mix(alb,vec3(.34),smoothstep(.28,.12,length(vL-vec3(0,-1.35,6.6))*.2)*.5);
        float eye=1.-smoothstep(.07,.11,length(vec2(vL.y+.72,vL.z-2.4)));
        float raw; vec3 c=alb*(1.-eye*.8)*(ambient(vP,N)*1.1+sunlight(vP,N)*7.+lamp(vP,N,V,24.,.25,raw)*1.4);
        float rim=pow(1.-max(dot(N,V),0.),3.); c+=rim*waterRadiance(reflect(-V,N),vP.y)*.45;
        outColor=vec4(applyWater(c,vP),1.); }`,
  }));
  mesh.scale.setScalar(1.35);
  return {
    object: mesh, y: -164, reach: 75,
    update: (t, camY) => {
      const x = 2.5 + (camY + 160) * 0.42 + Math.sin(t * 0.05) * 1.5;
      cues.whaleAt = Math.max(-0.8, Math.min(0.8, x / 14));
      mesh.position.set(x, -155.5 + Math.sin(t * 0.09) * 0.6 + (camY + 160) * 0.12, -25);
      mesh.rotation.set(0.12, -Math.PI / 2 + 0.42, -0.1, 'YXZ');
    },
  };
}

/* ---------- manta ray ---------- */
export function buildManta(): Creature {
  const U = 64, W = 22, pos: number[] = [], idx: number[] = [], top: number[] = [];
  for (const side of [1, -1]) {
    const o = pos.length / 3;
    for (let i = 0; i <= U; i++) {
      const u = (i / U) * 2 - 1, a = Math.abs(u);
      const lead = 0.40 - 0.5 * Math.pow(a, 1.7) + 0.09 * Math.exp(-((a - 0.13) ** 2) / 0.004);
      const trail = -0.44 + 0.34 * Math.pow(a, 0.75) - 0.31 * Math.pow(a, 3);
      const th = 0.10 * Math.exp(-a * a * 9) + 0.026 * (1 - a) + 0.002;
      for (let j = 0; j <= W; j++) {
        const v = j / W, prof = Math.sqrt(v) * (1 - v) * 2.6;
        pos.push(u, side * th * prof + (side < 0 ? 0.012 * prof * (1 - a) : 0), lead + (trail - lead) * v); top.push(side);
        if (i < U && j < W) {
          const p = o + i * (W + 1) + j, q = p + W + 1;
          if (side > 0) idx.push(p, q, p + 1, q, q + 1, p + 1); else idx.push(p, p + 1, q, q, p + 1, q + 1);
        }
      }
    }
  }
  const tube = (pts: THREE.Vector3[], r: number, flat: number) => {
    const c = new THREE.CatmullRomCurve3(pts), o = pos.length / 3, N = 14, S = 7;
    for (let i = 0; i <= N; i++) {
      const p = c.getPoint(i / N), rr = r * (1 - (i / N) * 0.75);
      for (let j = 0; j < S; j++) {
        const a = (j / S) * 6.283;
        pos.push(p.x + Math.cos(a) * rr * flat, p.y + Math.sin(a) * rr, p.z); top.push(1);
        if (i < N) { const n = (j + 1) % S; idx.push(o + i * S + j, o + i * S + n, o + i * S + S + j, o + i * S + n, o + i * S + S + n, o + i * S + S + j); }
      }
    }
  };
  tube([new THREE.Vector3(0, 0.01, -0.40), new THREE.Vector3(0, 0.02, -0.75), new THREE.Vector3(0.02, 0, -1.25)], 0.012, 1);
  for (const s of [-1, 1]) tube([new THREE.Vector3(s * 0.125, 0, 0.42), new THREE.Vector3(s * 0.135, -0.015, 0.54), new THREE.Vector3(s * 0.10, -0.05, 0.63)], 0.032, 0.4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTop', new THREE.Float32BufferAttribute(top, 1));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material({
    vertex: /* glsl */ `in float aTop; out float vT; ${VERT_OUT}
      void main(){ vec3 q=position, n=normal; float a=abs(q.x); vT=aTop;
        float ph=uTime*1.05-a*1.7+q.z*.5; float am=a*a*.46+a*.05;
        q.y+=sin(ph)*am+a*a*.06; n.x-=sign(q.x)*(cos(ph)*-1.7*am+sin(ph)*(a*.92+.05))*n.y;
        q.x*=1.-abs(sin(ph))*a*.10; ${PLACE} }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL; in float vT;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN);
        float dark=vT*.5+.5; float sh=smoothstep(.08,.16,abs(vL.x))*smoothstep(.36,.24,vL.z)*smoothstep(.08,.17,vL.z)*smoothstep(.5,.3,abs(vL.x));
        vec3 alb=mix(vec3(.62,.67,.68),vec3(.045,.06,.07),dark); alb=mix(alb,vec3(.4),sh*dark);
        float sp=smoothstep(.70,.76,vnoise(vL*22.))*(1.-dark); alb=mix(alb,vec3(.08),sp*.75);
        float gl=0.; for(int i=0;i<5;i++) gl+=smoothstep(.006,.0,abs(vL.z-.20+float(i)*.045+abs(vL.x)*.25))*step(.05,abs(vL.x))*step(abs(vL.x),.14); alb*=1.-gl*(1.-dark)*.7;
        float raw; vec3 c=alb*(ambient(vP,N)*1.25+sunlight(vP,N)*.9+lamp(vP,N,V,20.,.2,raw));
        c+=(1.-dark)*downwell(vP.y)*vec3(.03,.08,.09)*exp(-abs(vL.x)*1.);
        outColor=vec4(applyWater(c,vP),1.); }`,
    extra: { side: THREE.DoubleSide },
  }));
  mesh.scale.setScalar(4.6);
  mesh.frustumCulled = false;
  return {
    object: mesh, y: -55, reach: 48,
    update: (t, camY) => {
      const s = camY + 60;
      mesh.position.set(1.6 + s * 0.24 + Math.sin(t * 0.12) * 1.3, -51.5 + s * 0.25 + Math.sin(t * 0.17) * 0.5, -13.5);
      mesh.rotation.set(-0.35 + Math.sin(t * 0.14) * 0.06, -0.75 + Math.sin(t * 0.09) * 0.2, 0.34 + Math.sin(t * 0.11) * 0.1, 'YXZ');
    },
  };
}

/* ---------- jellyfish ---------- */
function jelly(seed: number, glow: number): THREE.Group {
  const grp = new THREE.Group();
  const uniforms = { uSeed: { value: seed }, uGlow: { value: glow } };
  const pulse = /* glsl */ `uniform float uSeed, uGlow;
    float beat(float lag){ float x=fract(uTime*.30+uSeed*.37-lag); return x<.32? smoothstep(0.,.32,x) : 1.-smoothstep(.32,1.,x); }`;
  const bell = new THREE.PlaneGeometry(1, 1, 72, 34);
  const skin = material({
    uniforms,
    vertex: /* glsl */ `${pulse} out vec2 vU; ${VERT_OUT}
      vec3 shape(float a, float s){
        float b=beat(s*.10);
        float th=s*mix(1.62,1.95,b);
        float r=sin(min(th,1.95))*mix(1.,.80,b*s), y=cos(th)*mix(.72,.86,b)-.1;
        float lap=1.+.035*cos(a*16.)*smoothstep(.72,1.,s);
        return vec3(cos(a)*r*lap, y-.05*smoothstep(.8,1.,s)*(.5+.5*cos(a*16.)), sin(a)*r*lap);
      }
      void main(){ float a=uv.x*6.28319, s=pow(uv.y,.9); vU=vec2(a,s);
        vec3 q=shape(a,s), e1=shape(a+.02,s)-q, e2=shape(a,min(s+.02,1.02))-q;
        vec3 n=s<.01?vec3(0,1,0):normalize(cross(e2,e1)); if(dot(n,q)<0.) n=-n; ${PLACE} }`,
    fragment: /* glsl */ `${pulse} in vec2 vU; in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); float nv=abs(dot(N,V));
        float rim=pow(1.-nv,2.2), s=vU.y;
        float canal=smoothstep(.93,.995,cos(vU.x*16.))*smoothstep(.22,.45,s);
        float fine=smoothstep(.5,1.,cos(vU.x*64.+vnoise(vec3(vU*vec2(4.,9.),uSeed))*3.))*smoothstep(.6,1.,s)*.35;
        float gon=smoothstep(.055,.0,abs(length(vec2(s*cos(vU.x*2.)*.0+abs(cos(vU.x*2.))*s-.27,abs(sin(vU.x*2.))*s))-.105));
        float edge=smoothstep(.94,1.,s);
        float raw; vec3 lm=lamp(vP,N,V,50.,.9,raw);
        vec3 li=(waterRadiance(vec3(0,1,0),vP.y)*1.5+waterRadiance(-V,vP.y)*1.1)+lm*.55+raw*vec3(.10,.10,.10);
        float dens=.10+rim*.62+canal*.24+fine*.3+gon*.42+edge*.3;
        vec3 tint=mix(vec3(.80,.90,1.),vec3(1.,.72,.66),gon*.8+canal*.25);
        vec3 c=tint*li*dens*1.5;
        float w=beat(.05); c+=vec3(.10,.46,.95)*uGlow*(edge*.75+canal*.16+rim*.09)*(.45+.55*w);
        float t=length(uCam-vP); c*=exp(-t*EXT);
        outColor=vec4(c,clamp(dens*.34,0.,.62)*exp(-t*.03)); }`,
    extra: { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
  });
  const m = new THREE.Mesh(bell, skin); m.frustumCulled = false; grp.add(m);

  // Trailing arms (wide, frilled) and tentacles (thin), all in one mesh of ribbons.
  const pos: number[] = [], uv: number[] = [], seedA: number[] = [], idx: number[] = [], r = rng(seed * 97 + 5);
  const ribbon = (ang: number, rad: number, len: number, wid: number, frill: number) => {
    const o = pos.length / 3, N = 40, s = r();
    for (let i = 0; i <= N; i++) for (const e of [-1, 1]) {
      pos.push(ang, rad, len); uv.push(i / N, e); seedA.push(s, wid, frill);
      if (i < N && e < 0) { const p = o + i * 2; idx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3); }
    }
  };
  for (let i = 0; i < 44; i++) ribbon((i / 44) * 6.283 + r() * 0.08, 0.95, 2.4 + r() * 2.6, 0.011, 0);
  for (let i = 0; i < 8; i++) ribbon((i / 8) * 6.283 + 0.2, 0.15, 1.9 + r() * 0.9, 0.12, 1);
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  tg.setAttribute('aS', new THREE.Float32BufferAttribute(seedA, 3));
  tg.setIndex(idx);
  const tm = new THREE.Mesh(tg, material({
    uniforms,
    vertex: /* glsl */ `${pulse} in vec3 aS; out vec3 vP; out vec2 vU; out float vF;
      vec3 pt(float s){ float a=position.x, b=beat(.1+s*.35); float fr=aS.z;
        float r=position.y*mix(mix(1.,.76,b),1.,fr)*(1.-s*.35*(1.-fr));
        vec3 q=vec3(cos(a)*r, mix(-.36,.25,fr)-s*position.z*(1.-.1*b), sin(a)*r);
        float k=s*s*.6+s*.18;
        q.x+=(sin(s*5.-uTime*.9+aS.x*6.)+.6*sin(s*9.-uTime*1.3+a))*k*.34;
        q.z+=(cos(s*4.4-uTime*.8+aS.x*9.)+.5*sin(s*8.-uTime*1.1+a*2.))*k*.34; return q; }
      void main(){ float s=uv.x; vU=uv; vF=aS.z;
        vec4 w=modelMatrix*vec4(pt(s),1.), w2=modelMatrix*vec4(pt(s+.02),1.);
        vec3 side=normalize(cross(w2.xyz-w.xyz,uCam-w.xyz));
        float wd=aS.y*mix(1.,.15,s)*(1.+aS.z*(.55*sin(s*34.+aS.x*20.+uv.y*2.)));
        w.xyz+=side*uv.y*wd*length(modelMatrix[0].xyz); vP=w.xyz;
        gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragment: /* glsl */ `${pulse} in vec3 vP; in vec2 vU; in float vF;
      void main(){ vec3 V=normalize(uCam-vP); float raw; vec3 lm=lamp(vP,V,V,8.,.1,raw);
        float e=1.-abs(vU.y); float d=mix(.5,.26+.3*vnoise(vec3(vU.x*40.,vU.y*3.,uSeed)),vF)*smoothstep(0.,.35,e)*(1.-vU.x*.75)*mix(1.,smoothstep(0.,.16,vU.x),vF);
        vec3 c=mix(vec3(.8,.9,1.),vec3(1.,.80,.74),vF)*(waterRadiance(vec3(0,1,0),vP.y)*1.5+lm*.7)*d*1.4;
        c+=vec3(.08,.42,.95)*uGlow*(1.-vF)*.22*(1.-vU.x)*(.3+.7*beat(.1+vU.x*.4));
        float t=length(uCam-vP); c*=exp(-t*EXT); outColor=vec4(c,d*.3*exp(-t*.03)); }`,
    extra: { side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
  }));
  tm.frustumCulled = false; grp.add(tm);
  return grp;
}
export function buildJellies(): Creature[] {
  const spots: [number, number, number, number, number][] = [
    [2.0, -110.6, -8.5, 1.2, .1], [6.6, -113.5, -17, 1.5, .1], [-3.5, -122, -18, 1.3, .15], [0.8, -131, -12, 1.2, .2],
    [5, -196, -15, 1.1, .8], [-3.5, -207, -18, 1.4, 1], [1.8, -217, -8.5, 1.05, 1.1], [7.5, -224, -20, 1.5, 1.2], [0.8, -236, -13, 1.15, 1.4], [-3, -393, -21, 1.1, 1.3],
  ];
  return spots.map(([x, y, z, s, gl], i) => {
    const o = jelly(i + 1, gl); o.scale.setScalar(s);
    return {
      object: o, y, reach: 34,
      update: (t) => {
        const beat = t * 0.3 + (i + 1) * 0.37;
        o.position.set(x + Math.sin(t * 0.07 + i) * 0.9, y + Math.sin(beat * 6.283 - 1) * 0.16 + Math.sin(t * 0.05 + i * 2) * 1.4, z);
        o.rotation.set(0.28 * Math.sin(i * 2.1) + Math.sin(t * 0.21 + i) * 0.07, i, 0.3 * Math.cos(i * 1.7));
      },
    };
  });
}

/* ---------- siphonophore: a long chain of glowing bells ---------- */
export function buildSiphonophore(): Creature {
  const COUNT = 420, g = new THREE.InstancedBufferGeometry();
  const b = new THREE.SphereGeometry(1, 14, 10); g.index = b.index;
  g.setAttribute('position', b.getAttribute('position')); g.setAttribute('normal', b.getAttribute('normal'));
  const a = new Float32Array(COUNT * 2), r = rng(4);
  for (let i = 0; i < COUNT; i++) { a[i * 2] = i / COUNT; a[i * 2 + 1] = r(); }
  g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 2)); g.instanceCount = COUNT;
  const mesh = new THREE.Mesh(g, material({
    vertex: /* glsl */ `in vec2 aI; out vec2 vI; ${VERT_OUT}
      vec3 line(float s){ float t=uTime*.16; return vec3(s*21.-10.+sin(s*5.+t)*1.3, sin(s*6.2-t*1.6)*2.1+sin(s*13.-t*2.)*.5-s*2.5, cos(s*4.4-t)*3.)+vec3(2.,-268.,-13.); }
      void main(){ float s=aI.x; vI=aI; vec3 c=line(s), d=normalize(line(s+.004)-c), r=normalize(cross(d,vec3(0,1,.01))), u=cross(r,d);
        float head=smoothstep(.24,.2,s); float ang=float(gl_InstanceID)*2.4;
        float sz=mix(.050+.035*aI.y,.135*(.5+.5*smoothstep(0.,.05,s)),head)*(1.-.35*smoothstep(.7,1.,s));
        vec3 q=position*sz*mix(vec3(.8,.8,1.7),vec3(1.,1.,.75),head);
        q+=vec3(cos(ang),sin(ang),0.)*mix(.06,.12,head);
        float th=(1.-head)*step(.74,aI.y), dn=.5-position.y*.5; q.xz*=1.-th*(.55+.3*dn); q.y-=th*dn*(1.2+aI.y*2.2); q.x+=th*sin(dn*4.+uTime*.6+s*30.)*dn*.22;
        vP=c+r*q.x+u*q.y+d*q.z; vN=normalize(r*normal.x+u*normal.y+d*normal.z); vL=position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragment: /* glsl */ `in vec2 vI; in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); float nv=abs(dot(N,V)), rim=pow(1.-nv,2.);
        float raw; vec3 lm=lamp(vP,N,V,40.,.8,raw);
        float wave=pow(.5+.5*sin(vI.x*24.-uTime*1.5),6.)*.85+.15+.2*sin(uTime*.7+vI.y*20.);
        vec3 c=(lm*.30+raw*.05)*(rim*.9+.15)*vec3(.9,.95,1.);
        float core=pow(nv,5.); c+=mix(vec3(.05,.34,.95),vec3(.16,.74,.86),vI.y)*max(wave,0.)*(core*1.25+rim*.35);
        c+=vec3(.9,.25,.12)*core*step(.86,vI.y)*lm*.7;
        float t=length(uCam-vP); c*=exp(-t*EXT*.8); outColor=vec4(c,(rim*.34+.05)*exp(-t*.03)); }`,
    extra: { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
  }));
  mesh.frustumCulled = false;
  return { object: mesh, y: -268, reach: 40 };
}

/* ---------- deep-sea anglerfish, facing +z ---------- */
export function buildAngler(step: number): Creature {
  const grp = new THREE.Group();
  // Jaw lines: arcs around an upward-tilted gape.
  const jawPt = (a: number, lower: boolean): THREE.Vector3 => lower
    ? new THREE.Vector3(Math.sin(a) * 0.63, -0.40 - 0.10 * Math.cos(a), 0.30 + Math.cos(a) * 0.93)
    : new THREE.Vector3(Math.sin(a) * 0.55, 0.40 + 0.07 * Math.cos(a), 0.28 + Math.cos(a) * 0.62);
  const arcs = [true, false].map((l) => Array.from({ length: 13 }, (_, i) => jawPt(-1.5 + i * 0.25, l)));
  const g = sculpt((x, y, z) => {
    let d = ellipsoid(x, y - 0.02, z + 0.28, 0.80, 0.90, 1.08);
    d = smin(d, ellipsoid(x, y - 0.52, z - 0.18, 0.55, 0.40, 0.55), 0.3);
    d = smin(d, cone(x, y, z, [0, 0.02, -1.0], [0, 0.10, -1.82], 0.46, 0.15), 0.4);
    d = smin(d, ellipsoid(x, y + 0.52, z - 0.2, 0.60, 0.36, 0.75), 0.3);
    d = smax(d, -ellipsoid(x, y + 0.0, z - 0.72, 0.52, 0.38, 0.95), 0.12);
    let j = 9;
    for (const arc of arcs) for (let i = 0; i < arc.length - 1; i++) {
      const p = arc[i]!, q = arc[i + 1]!, r = arc === arcs[0] ? 0.115 : 0.095;
      j = Math.min(j, cone(x, y, z, [p.x, p.y, p.z], [q.x, q.y, q.z], r, r));
    }
    d = smin(d, j, 0.16);
    d = smin(d, ellipsoid(Math.abs(x) - 0.52, y - 0.60, z - 0.36, 0.17, 0.17, 0.17), 0.10);
    // lumps and folds
    return d + 0.018 * Math.sin(x * 11 + z * 5) * Math.sin(y * 12 - z * 4) * Math.sin(z * 9 + y * 3);
  }, [-1.05, -1.2, -2.1], [1.05, 1.2, 1.55], step);

  const lure = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.84, 0.32), new THREE.Vector3(0, 1.22, 0.52), new THREE.Vector3(0.03, 1.42, 0.98), new THREE.Vector3(0.02, 1.24, 1.42)]);
  const tip = lure.getPoint(1);
  const uTip = { value: new THREE.Vector3() };
  const swim = 'float b=max(-q.z-.2,0.); q.x+=sin(uTime*1.5+q.z*1.8)*b*b*.10;';
  const flick = '(.72+.18*sin(uTime*1.7)+.10*sin(uTime*4.3+1.))';
  const skin = material({
    uniforms: { uTip },
    vertex: `${VERT_OUT} void main(){ vec3 q=position, n=normal; ${swim} ${PLACE} }`,
    fragment: /* glsl */ `uniform vec3 uTip; in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN);
        vec3 e=vec3(.02,0,0); vec3 s=vL*9.; float n0=fbm(s);
        N=normalize(N+(vec3(fbm(s+vec3(.2,0,0)),fbm(s+vec3(0,.2,0)),fbm(s+vec3(0,0,.2)))-n0)*-2.6);
        float inside=smoothstep(.50,.30,length((vL-vec3(0,0.,.60))/vec3(.62,.46,1.)));
        vec3 alb=mix(vec3(.052,.040,.034),vec3(.105,.078,.062),n0); alb=mix(alb,vec3(.055,.010,.008),inside);
        vec3 ep=vec3(abs(vL.x),vL.yz)-vec3(.52,.60,.36); float ed=dot(normalize(ep),normalize(vec3(.78,.28,.56)))*step(length(ep),.24); float eye=smoothstep(.72,.76,ed), pupil=smoothstep(.87,.91,ed);
        float raw; vec3 lm=lamp(vP,N,V,mix(26.,140.,eye),mix(.34,2.4,eye),raw);
        vec3 l=uTip-vP; float d=length(l); l/=d;
        vec3 tipL=vec3(.22,.80,.95)*${flick}*(max(dot(N,l),0.)*.9+.1)*1.5/(.10+d*d*1.5);
        alb=mix(alb,mix(vec3(.22,.17,.09),vec3(.008),pupil),eye);
        vec3 c=alb*(lm*1.15+tipL*2.1)+pow(max(dot(N,normalize(l+V)),0.),30.)*tipL*.12+eye*tipL*.12+lm*eye*.03;
        outColor=vec4(applyWater(c*(1.-inside*.6),vP),1.); }`,
  });
  const body = new THREE.Mesh(g, skin); grp.add(body);

  // Long glassy teeth of uneven length.
  const teeth: THREE.BufferGeometry[] = []; const r = rng(21);
  const push = (a: number, lower: boolean, len: number) => {
    const p = jawPt(a, lower), c = new THREE.ConeGeometry(0.021 + len * 0.026, len, 7, 4);
    const cp = c.getAttribute('position');
    for (let i = 0; i < cp.count; i++) { const h = cp.getY(i) / len + 0.5; cp.setZ(i, cp.getZ(i) - h * h * len * 0.26); }
    c.translate(0, len * 0.5 + 0.05, 0);
    c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(lower ? 0.08 : Math.PI - 0.12, lower ? a : -a, 0, 'YXZ')).setPosition(p));
    teeth.push(c);
  };
  for (let i = 0; i < 17; i++) { const a = -1.32 + i * 0.165; push(a + (r() - .5) * .07, true, 0.13 + r() * r() * 0.36); if (i % 2) push(a * .95 + (r() - .5) * .08, false, 0.11 + r() * r() * 0.32); }
  const glass = material({
    uniforms: { uTip },
    vertex: `${VERT_OUT} void main(){ vec3 q=position, n=normal; ${PLACE} }`,
    fragment: /* glsl */ `uniform vec3 uTip; in vec3 vP, vN, vL; void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN);
      float raw; vec3 lm=lamp(vP,N,V,70.,1.5,raw); float d=length(uTip-vP);
      float rim=pow(1.-abs(dot(N,V)),1.6);
      vec3 c=vec3(.40,.42,.38)*(lm*(.35+rim*.6)+raw*.08)+vec3(.2,.7,.85)*${flick}*(.1+rim*.35)/(.25+d*d*2.);
      outColor=vec4(applyWater(c,vP),1.); }`,
  });
  for (const t of teeth) grp.add(new THREE.Mesh(t, glass));

  // Stalk and lit lure.
  const stalk = new THREE.Mesh(new THREE.TubeGeometry(lure, 26, 0.021, 7), skin); grp.add(stalk);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), material({
    vertex: `${VERT_OUT} void main(){ vec3 q=position, n=normal; ${PLACE} }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL; void main(){ float f=max(dot(normalize(vN),normalize(uCam-vP)),0.);
      outColor=vec4(mix(vec3(.06,.42,.60),vec3(.75,1.5,1.55),pow(f,2.))*${flick}*2.1,1.); }`,
  })); bulb.position.copy(tip); bulb.scale.set(1, 1.25, 1); grp.add(bulb);

  // Ribbed fins.
  const finMat = material({
    vertex: `out vec2 vU; ${VERT_OUT} void main(){ vU=uv; vec3 q=position, n=normal; ${swim} q.x+=sin(uTime*2.6+uv.x*.8)*uv.y*.05; ${PLACE} }`,
    fragment: /* glsl */ `in vec2 vU; in vec3 vP, vN, vL; void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.)N=-N;
      float ray=smoothstep(.30,.48,abs(fract(vU.x)-.5)); float raw; vec3 lm=lamp(vP,N,V,20.,.25,raw);
      vec3 c=mix(vec3(.075,.052,.043),vec3(.17,.13,.10),ray)*(lm+raw*.3); outColor=vec4(applyWater(c,vP),mix(.42,.96,ray)*(1.-vU.y*.35)); }`,
    extra: { side: THREE.DoubleSide, transparent: true, depthWrite: false },
  });
  const M = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  for (const f of [fan(9, .85, 1.7, M(0, .1, -1.72, 0, 0, 0)), fan(10, .50, 1.5, M(0, .52, -.98, .75, 0, 0)), fan(5, .38, 1.0, M(0, -.42, -1.12, -.7, 0, 0)),
    fan(9, .46, 1.7, M(.78, -.12, -.35, 0, -.8, 0)), fan(9, .46, 1.7, M(-.78, -.12, -.35, 0, .8, 0))]) grp.add(new THREE.Mesh(f, finMat));

  grp.scale.setScalar(1.25);
  return {
    object: grp, y: -316, reach: 30,
    update: (t) => {
      grp.position.set(0.9 + Math.sin(t * 0.11) * 0.5, -316.4 + Math.sin(t * 0.23) * 0.28, -6.6 + Math.sin(t * 0.08) * 0.5);
      grp.rotation.set(-0.05 + Math.sin(t * 0.2) * 0.04, -0.72 + Math.sin(t * 0.13) * 0.22, Math.sin(t * 0.17) * 0.05);
      grp.updateMatrixWorld(); uTip.value.copy(tip).applyMatrix4(grp.matrixWorld);
    },
  };
}

/* ---------- finned (dumbo) octopus ---------- */
export function buildDumbo(step: number): Creature {
  const g = sculpt((x0, y, z) => {
    const x = Math.abs(x0);
    let d = ellipsoid(x, y - 0.42, z + 0.05, 0.60, 0.78, 0.60);
    // ear-like fins
    const ex = x - 0.86, ey = y - 0.72;
    d = smin(d, ellipsoid(ex * 0.88 + ey * 0.47, -ex * 0.47 + ey * 0.88, z + 0.08, 0.56, 0.27, 0.065), 0.2);
    d = smin(d, ellipsoid(x - 0.40, y - 0.12, z - 0.42, 0.17, 0.17, 0.15), 0.12);
    // webbed skirt with eight arms
    const r = Math.hypot(x0, z), a = Math.atan2(z, x0), arm = 0.5 + 0.5 * Math.cos(a * 8);
    const h = Math.min(1, Math.max(0, (0.05 - y) / 1.15));
    const R = 0.44 + 0.80 * Math.pow(h, 0.85) - 0.16 * Math.pow(h, 5);
    const hem = -0.86 - 0.30 * arm;
    let skirt = Math.abs(r - R) * 0.72 - (0.045 + 0.055 * arm * (1 - h * 0.4));
    skirt = smax(skirt, hem - y, 0.1); skirt = smax(skirt, y - 0.1, 0.1);
    return smin(d, skirt, 0.24) * 0.85;
  }, [-1.6, -1.35, -1.45], [1.6, 1.4, 1.45], step);
  const mesh = new THREE.Mesh(g, material({
    vertex: /* glsl */ `${VERT_OUT} void main(){ vec3 q=position, n=normal;
      float fl=smoothstep(.55,1.4,abs(q.x))*step(.2,q.y), f=sin(uTime*2.1-abs(q.x)*1.3); q.y+=f*fl*.42; q.z-=cos(uTime*2.1-abs(q.x)*1.3)*fl*.24; n.x-=sign(q.x)*f*fl*.5*n.y;
      float h=smoothstep(.0,-1.2,q.y), p=sin(uTime*1.05-h*1.5); q.xz*=1.+p*h*.17; q.y+=p*h*.12;
      q.x+=sin(uTime*.6+q.y*2.)*h*.08; ${PLACE} }`,
    fragment: /* glsl */ `in vec3 vP, vN, vL;
      void main(){ vec3 V=normalize(uCam-vP), N=normalize(vN); float back=dot(N,V); if(!gl_FrontFacing) N=-N;
        float n0=fbm(vL*5.), fine=vnoise(vL*38.); N=normalize(N+(fine-.5)*.10);
        vec3 alb=mix(vec3(.30,.085,.045),vec3(.52,.22,.12),n0); alb=mix(alb,vec3(.20,.035,.025),smoothstep(-.1,-1.1,vL.y)*.7);
        float ain=0.; if(!gl_FrontFacing){ alb*=vec3(.62,.38,.36); float a=atan(vL.z,vL.x); ain=smoothstep(.9,.98,cos(a*8.))*smoothstep(.2,.35,abs(fract(vL.y*9.)-.5)); alb+=ain*.18; }
        vec3 e=vec3(abs(vL.x),vL.yz)-vec3(.475,.125,.52); float eye=1.-smoothstep(.095,.108,length(e)), ring=1.-smoothstep(.115,.14,length(e));
        float raw; vec3 lm=lamp(vP,N,V,mix(16.,160.,eye),mix(.13,2.6,eye),raw);
        float rim=pow(1.-abs(dot(N,V)),2.);
        alb=mix(alb,vec3(.55,.42,.34),ring*.6); alb=mix(alb,vec3(.012),eye);
        vec3 c=alb*lm*.72+vec3(.70,.16,.08)*raw*(.015+rim*.13)*(1.-eye);
        outColor=vec4(applyWater(c,vP),1.); }`,
    extra: { side: THREE.DoubleSide },
  }));
  mesh.scale.setScalar(1.2);
  return {
    object: mesh, y: -384, reach: 28,
    update: (t) => {
      mesh.position.set(0.8 + Math.sin(t * 0.09) * 0.9, -383.6 + Math.sin(t * 1.05 + 0.6) * 0.10 + Math.sin(t * 0.13) * 0.5, -6.4);
      mesh.rotation.set(-0.12, -0.35 + Math.sin(t * 0.1) * 0.35, 0.10 + Math.sin(t * 0.17) * 0.06);
    },
  };
}
