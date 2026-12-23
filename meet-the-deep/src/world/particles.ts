import * as THREE from 'three';
import { material, rng } from './shared';

const dots = (n: number, seed: number): THREE.BufferGeometry => {
  const r = rng(seed), p = new Float32Array(n * 3), s = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) { p[i] = r(); s[i] = r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 3));
  return g;
};
const add: Partial<THREE.ShaderMaterialParameters> = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const WRAP = 'vec3 wrap(vec3 p, vec3 box){ return mod(p-uCam+box*.5,box)-box*.5+uCam; }';

export function buildParticles(snow: number, sparks: number): THREE.Points[] {
  // Marine snow: flakes that drift down and catch whatever light there is.
  const a = new THREE.Points(dots(snow, 1), material({
    vertex: /* glsl */ `in vec3 aS; out vec3 vC; out float vK; ${WRAP}
      void main(){ vec3 box=vec3(26.,20.,26.); vec3 p=position*box+vec3(sin(uTime*.13+aS.x*6.)*.7+uTime*.05,-uTime*(.05+aS.y*.11),cos(uTime*.11+aS.z*6.)*.7);
        p=wrap(p,box); vec4 v=viewMatrix*vec4(p,1.); float d=max(-v.z,.01), t=length(p-uCam);
        float sz=mix(.010,.040,aS.x*aS.x*aS.x*aS.x); float px=sz*projectionMatrix[1][1]*uRes.y/d; float fz=smoothstep(2.4,.5,d); px*=1.+fz*1.6;
        gl_PointSize=clamp(px,1.4,46.); vK=aS.z; float raw; lamp(p,vec3(0,1,0),vec3(0,0,1),1.,0.,raw);
        vec3 li=waterRadiance(vec3(0,1,0),p.y)*.75+raw*exp(-t*EXT*1.6)*vec3(.40,.42,.42);
        vC=li*min(px/1.4,1.)*min(px/1.4,1.)*smoothstep(13.,8.,t)*smoothstep(.35,.9,d)/(1.+fz*3.)*smoothstep(-.2,-1.2,p.y); gl_Position=projectionMatrix*v; }`,
    fragment: /* glsl */ `in vec3 vC; in float vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float a=atan(q.y,q.x); float r=length(q*vec2(1.,1.+vK*.5))*(1.+.07*sin(a*2.+vK*20.)+.06*sin(a*5.-vK*9.)); outColor=vec4(vC*exp(-r*r*3.4)*smoothstep(1.,.6,r)*1.3,1.); }`,
    extra: add,
  }));
  // Living sparks: short blue flashes in the midnight zone.
  const b = new THREE.Points(dots(sparks, 2), material({
    vertex: /* glsl */ `in vec3 aS; out vec3 vC; ${WRAP}
      void main(){ vec3 box=vec3(46.,34.,46.); vec3 p=wrap(position*box+vec3(sin(uTime*.1+aS.x*9.),sin(uTime*.08+aS.y*9.),cos(uTime*.09+aS.z*9.))*1.2,box);
        vec4 v=viewMatrix*vec4(p,1.); float d=max(-v.z,.01), t=length(p-uCam);
        float c=fract(uTime*(.05+.10*aS.y)+aS.x*17.), f=smoothstep(0.,.03,c)*exp(-c*13.)*(.8+.2*sin(uTime*30.*aS.z));
        f+=.05*step(.7,aS.z)*(.6+.4*sin(uTime*.9+aS.x*30.));
        float zone=smoothstep(-185.,-245.,p.y)*(1.-.75*smoothstep(-350.,-420.,p.y));
        float px=mix(.03,.075,aS.z)*projectionMatrix[1][1]*uRes.y/d; gl_PointSize=clamp(px*2.2,2.,40.);
        vC=mix(vec3(.05,.30,1.),vec3(.12,.85,.80),aS.y*aS.y)*f*zone*3.2*exp(-t*.055)*min(px*2.2/2.,1.)*smoothstep(1.5,4.,d); gl_Position=projectionMatrix*v; }`,
    fragment: 'in vec3 vC; void main(){ float r=length(gl_PointCoord*2.-1.); outColor=vec4(vC*(exp(-r*r*9.)*1.5+exp(-r*r*2.8)*.22)*smoothstep(1.,.7,r),1.); }',
    extra: add,
  }));
  // Bubbles left by the plunge.
  const c = new THREE.Points(dots(620, 3), material({
    vertex: /* glsl */ `in vec3 aS; out float vA; out vec3 vP;
      void main(){ float life=fract(position.y+uTime*(.05+aS.x*.05)); float dp=15.*(1.-life); float a=position.x*6.283, r=sqrt(position.z)*(1.6+dp*.36);
        vec3 p=vec3(cos(a)*r+sin(uTime*3.+aS.y*20.)*.07+1.2,-dp,sin(a)*r-6.); vP=p; vec4 v=viewMatrix*vec4(p,1.); float d=max(-v.z,.01);
        float sz=mix(.012,.085,pow(aS.z,6.))*(1.+life*.5); gl_PointSize=clamp(sz*projectionMatrix[1][1]*uRes.y/d,1.,70.);
        vA=smoothstep(.4,1.2,d)*smoothstep(0.,.12,life)*smoothstep(-17.,-6.,uCam.y)*smoothstep(.1,-.4,uCam.y); gl_Position=projectionMatrix*v; }`,
    fragment: /* glsl */ `in float vA; in vec3 vP; void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float r=dot(q,q); if(r>1.||vA<.01) discard;
      vec3 n=vec3(q,sqrt(1.-r)); float rim=pow(1.-n.z,1.6); vec3 V=normalize(uCam-vP);
      vec3 c=waterRadiance(vec3(0,1,0),vP.y)*(rim*1.5+smoothstep(.35,.95,n.y)*.5)+smoothstep(.93,.99,dot(n,normalize(vec3(-.35,.6,.7))))*downwell(vP.y)*1.5;
      outColor=vec4(applyWater(c,vP)*vA*(rim*.8+.2),1.); }`,
    extra: add,
  }));
  for (const p of [a, b, c]) { p.frustumCulled = false; p.renderOrder = 20; }
  return [a, b, c];
}
