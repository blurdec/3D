import * as THREE from 'three';
import { material, rng } from './shared';

/** One fish, nose toward +z, length 1. aPart: 0 body, 1 fin. */
function fishGeometry(slim: number): THREE.BufferGeometry {
  const rings = 16, seg = 12;
  const pos: number[] = [], nor: number[] = [], part: number[] = [], idx: number[] = [];
  const prof = (s: number): [number, number, number] => {
    // height grows quickly behind the snout, then tapers to a thin tail stem
    const h = 0.122 * slim * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.62)), 0.82) + 0.011 + 0.004 * s;
    const w = 0.068 * slim * Math.pow(Math.sin(Math.PI * Math.pow(s, 0.52)), 0.9) + 0.006;
    return [s === 0 ? 0.004 : h, s === 0 ? 0.004 : w, -0.012 * Math.sin(Math.PI * s)];
  };
  for (let i = 0; i <= rings; i++) {
    const s = i / rings, z = 0.42 - s * 0.80;
    const [h, w, cy] = prof(s);
    const [h2] = prof(Math.min(1, s + 0.02)), [h1] = prof(Math.max(0, s - 0.02));
    const slope = (h2 - h1) / 0.032;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      pos.push(c * w, cy + sn * h, z);
      const n = new THREE.Vector3(c / w, sn / h, 0).normalize(); n.z = slope; n.normalize();
      nor.push(n.x, n.y, n.z); part.push(0);
      if (i < rings) {
        const q = i * seg + ((j + 1) % seg), p = i * seg + j;
        idx.push(p, p + seg, q, q, p + seg, q + seg);
      }
    }
  }
  const fin = (pts: [number, number, number][], tris: number[]) => {
    const o = pos.length / 3;
    for (const p of pts) { pos.push(...p); nor.push(1, 0, 0); part.push(1); }
    for (const t of tris) idx.push(o + t);
  };
  // forked tail, back fin, belly fins, side fins
  fin([[0, .012, -.36], [0, .055, -.43], [0, .135, -.545], [0, .045, -.465], [0, -.012, -.36], [0, -.06, -.43], [0, -.14, -.54], [0, -.045, -.465], [0, 0, -.43]],
    [0, 1, 8, 1, 2, 3, 1, 3, 8, 4, 8, 5, 5, 7, 6, 5, 8, 7, 0, 8, 4]);
  const k = slim;
  fin([[0, .112 * k, .08], [0, .165 * k, .02], [0, .128 * k, -.05], [0, .096 * k, -.09]], [0, 1, 2, 0, 2, 3]);
  fin([[0, -.075 * k, -.12], [0, -.115 * k, -.19], [0, -.04 * k, -.25]], [0, 1, 2]);
  fin([[.05 * k, -.03, .19], [.105, -.085, .10], [.055 * k, -.06, .12]], [0, 1, 2]);
  fin([[-.05 * k, -.03, .19], [-.105, -.085, .10], [-.055 * k, -.06, .12]], [0, 2, 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx);
  return g;
}

export interface SchoolOptions {
  count: number; center: [number, number, number]; size: [number, number];
  /** ball: circling a centre. stream: crossing the view and wrapping round. */
  mode: 'ball' | 'stream';
  /** ball: radius, half height. stream: half length, half thickness. */
  extent: [number, number]; speed: number; slim: number; glow?: number; seed: number;
}

export function buildSchool(o: SchoolOptions): THREE.Mesh {
  const g = new THREE.InstancedBufferGeometry();
  const f = fishGeometry(o.slim);
  g.index = f.index;
  for (const n of ['position', 'normal', 'aPart']) g.setAttribute(n, f.getAttribute(n));
  const r = rng(o.seed), seeds = new Float32Array(o.count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = r();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = o.count;
  const mesh = new THREE.Mesh(g, material({
    uniforms: {
      uC: { value: new THREE.Vector3(...o.center) }, uE: { value: new THREE.Vector2(...o.extent) },
      uSize: { value: new THREE.Vector2(...o.size) }, uSpeed: { value: o.speed }, uGlow: { value: o.glow ?? 0 },
    },
    vertex: /* glsl */ `
      #define STREAM ${o.mode === 'stream' ? 1 : 0}
      in float aPart; in vec4 aSeed;
      uniform vec3 uC; uniform vec2 uE, uSize; uniform float uSpeed;
      out vec3 vP, vN, vL; out float vPart, vR;
      vec3 path(vec4 s, float t){
        vec3 p;
      #if STREAM
        float x=fract(s.x+t*uSpeed*(.94+.12*s.w)/(2.*uE.x))*2.-1.;
        float a=s.y*6.283, r=sqrt(s.z)*uE.y;
        p=vec3(x*uE.x, cos(a)*r*.55, sin(a)*r);
        p.y+=sin(x*3.1+t*.13)*uE.y*.42; p.z+=cos(x*2.3+t*.1)*uE.y*.6;
      #else
        float h=(s.y+s.w-1.);
        float rr=mix(.38,1.,pow(s.z,.55))*sqrt(max(1.-h*h*.86,.04));
        float a=s.x*6.283 + t*uSpeed/(uE.x*(.35+.65*rr)) + h*1.1;
        float lobe=1.+.16*sin(a*2.+t*.21)+.10*sin(a*3.-t*.17+h*3.);
        p=vec3(cos(a)*rr*uE.x*lobe, h*uE.y+sin(a+t*.23)*uE.y*.22, sin(a)*rr*uE.x*lobe*.82);
      #endif
        p+=vec3(sin(p.y*.55+t*.5+s.w*2.),sin(p.x*.42+t*.42+s.x*3.),cos(p.y*.47-t*.38+s.z*2.))*.42;
        return p+uC;
      }
      void main(){
        float t=uTime;
        vec3 a=path(aSeed,t), b=path(aSeed,t+.12);
        vec3 f=b-a; f=length(f)>3.||dot(f,f)<1e-8?vec3(1,0,0):normalize(f);
        vec3 r=normalize(cross(vec3(0,1,0),f)), u=cross(f,r);
        // each fish banks a little, on its own beat, which is what makes a school flicker
        float bk=sin(t*(.7+aSeed.w*.6)+aSeed.x*40.)*.30; vec3 r2=r*cos(bk)+u*sin(bk); u=cross(f,r2); r=r2;
        float sz=mix(uSize.x,uSize.y,aSeed.w*aSeed.w);
        vec3 q=position; float back=.42-q.z;
        float w=sin(back*6.2-t*(9.+aSeed.z*4.)-aSeed.x*50.)*(.012+back*back*.095);
        q.x+=w;
        vec3 n=normal; n.z+=n.x*cos(back*6.2-t*(9.+aSeed.z*4.)-aSeed.x*50.)*back*.45;
        vP=a+(r*q.x+u*q.y+f*q.z)*sz; vN=normalize(r*n.x+u*n.y+f*n.z);
        vL=position; vPart=aPart; vR=aSeed.z;
        gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
      }`,
    fragment: /* glsl */ `
      in vec3 vP, vN, vL; in float vPart, vR; uniform float uGlow;
      void main(){
        vec3 V=normalize(uCam-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
        float side=clamp(1.-abs(vL.y+.012)*8.,0.,1.);
        float back=smoothstep(.012,.062,vL.y), belly=smoothstep(-.02,-.075,vL.y);
        vec3 alb=mix(vec3(.46,.50,.52),vec3(.012,.032,.040),back); alb=mix(alb,vec3(.72,.76,.76),belly);
        float bars=smoothstep(.35,.75,sin(vL.z*95.+sin(vL.y*70.)*1.4)*.5+.5)*back; alb*=1.-bars*.55;
        float mirror=(1.-back)*(1.-vPart);
        float scale=vnoise(vec3(vL.yz*190.,vR*9.)); N=normalize(N+(scale-.5)*.22*mirror);
        float eye=1.-smoothstep(.013,.016,length(vL.yz-vec2(.012,.335)));
        float ering=1.-smoothstep(.018,.022,length(vL.yz-vec2(.012,.335)));
        float gill=1.-smoothstep(.0,.007,abs(length(vL.yz-vec2(.0,.31))-.085)); gill*=step(vL.z,.30)*(1.-vPart);
        float raw; vec3 lm=lamp(vP,N,V,60.,1.8*mirror,raw);
        vec3 c=alb*(ambient(vP,N)*1.3+sunlight(vP,N)*.62+lm*.8);
        vec3 R=reflect(-V,N);
        c+=mirror*waterRadiance(R,vP.y)*.72;
        c+=mirror*downwell(vP.y)*pow(max(dot(R,uSunW),0.),10.)*caustic(vP)*3.4;
        c*=1.-gill*.4; c=mix(c,vec3(.75)*(ambient(vP,N)+lm*.5),ering*.7*(1.-vPart)); c*=1.-eye*.95;
        if(uGlow>0.){
          // light organs along the belly
          float row=smoothstep(.007,.003,abs(fract(vL.z*16.)-.5)/16.)*smoothstep(.010,.004,abs(vL.y+.052+.02*vL.z));
          c*=.7; c+=vec3(.16,.62,1.)*row*uGlow*(1.-vPart)*step(vL.z,.3);
        }
        c=mix(c,c*.7+waterRadiance(-V,vP.y)*.2,vPart);
        outColor=vec4(applyWater(c,vP),1.);
      }`,
    extra: { side: THREE.DoubleSide },
  }));
  mesh.frustumCulled = false;
  return mesh;
}
