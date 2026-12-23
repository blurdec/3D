import * as THREE from 'three';
import { material, Pass, rng, shared, TILE } from './shared';
import { title, TITLE_GLSL } from './title';

const WAVES = 40;

/** Wave height, slopes and the light pattern they focus, all on one repeating tile. */
export class WaterMaps {
  private wave: THREE.WebGLRenderTarget;
  private caustic: THREE.WebGLRenderTarget;
  private wavePass: Pass;
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);

  constructor(size: number) {
    const opt = (min: THREE.MinificationTextureFilter): THREE.RenderTargetOptions => ({
      type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
      minFilter: min, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 8,
    });
    this.wave = new THREE.WebGLRenderTarget(size, size, opt(THREE.LinearMipmapLinearFilter));
    this.caustic = new THREE.WebGLRenderTarget(size, size, { ...opt(THREE.LinearMipmapLinearFilter), format: THREE.RGBAFormat });

    const rand = rng(11);
    const waves: THREE.Vector4[] = [];
    const base = (2 * Math.PI) / TILE;
    while (waves.length < WAVES) {
      const n = Math.exp(rand() * Math.log(30));
      const a = 0.6 + (rand() + rand() - 1) * 1.5;
      const i = Math.round(Math.cos(a) * n), j = Math.round(Math.sin(a) * n);
      if (!i && !j) continue;
      const k = Math.hypot(i, j) * base;
      waves.push(new THREE.Vector4(i, j, (0.042 / k) * (0.6 + rand() * 0.8), rand() * 6.283));
    }
    this.wavePass = new Pass(/* glsl */ `
      uniform vec4 uW[${WAVES}];
      void main(){
        vec3 s = vec3(0.);
        for(int i=0;i<${WAVES};i++){
          vec4 w=uW[i]; vec2 k=w.xy*(2.*PI/TILE);
          float ph = dot(w.xy,vUv)*2.*PI + w.w - sqrt(9.81*length(k))*uTime*.8;
          float sn=sin(ph), cs=cos(ph);
          s += vec3(w.z*sn, k*w.z*cs);
        }
        outColor = vec4(s,1.);
      }`, { uW: { value: waves } });
    shared.uWave.value = this.wave.texture;
    shared.uCaustic.value = this.caustic.texture;

    // A sheet of light bent by the waves. Where it bunches up, the light is brighter.
    const grid = new THREE.PlaneGeometry(1.3, 1.3, Math.round(size * 0.6), Math.round(size * 0.6));
    grid.translate(0.5, 0.5, 0);
    const mesh = new THREE.Mesh(grid, material({
      vertex: /* glsl */ `out vec2 vO, vN;
        void main(){ vO=position.xy; vec2 s=textureLod(uWave,vO,1.).yz; vN=vO - s*.115;
          gl_Position=vec4(vN*2.-1.,0.,1.); }`,
      fragment: /* glsl */ `in vec2 vO, vN;
        void main(){ vec2 ax=dFdx(vO), ay=dFdy(vO), bx=dFdx(vN), by=dFdy(vN);
          float o=abs(ax.x*ay.y-ax.y*ay.x), n=abs(bx.x*by.y-bx.y*by.x);
          outColor=vec4(vec3(min(o/max(n,1e-9),9.)),1.); }`,
      extra: { depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true },
    }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  update(r: THREE.WebGLRenderer): void {
    this.wavePass.render(r, this.wave);
    // Bound as both input and output otherwise.
    const own = shared.uCaustic.value;
    shared.uCaustic.value = null;
    r.setRenderTarget(this.caustic);
    r.clear();
    r.render(this.scene, this.cam);
    shared.uCaustic.value = own;
  }
}

/** Paint the sky once; reflections and the view from below read the same picture. */
export function bakeSky(r: THREE.WebGLRenderer, width: number): void {
  const rt = new THREE.WebGLRenderTarget(width, width / 2, {
    type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true,
  });
  new Pass(/* glsl */ `
    float cl(vec2 p){ float n=fbm(vec3(p,3.)); n+=.28*(fbm(vec3(p*3.1,9.))-.5); return n; }
    void main(){
      float az=(vUv.x-.5)*2.*PI, el=(vUv.y-.5)*PI;
      vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
      float h=max(d.y,0.), s=max(dot(d,uSun),0.);
      vec3 c=mix(vec3(.12,.27,.46),vec3(.004,.030,.15),pow(h,.46));
      c+=vec3(1.,.34,.07)*(pow(s,9.)*.40+pow(s,60.)*.8);
      if(d.y>.005){
        vec2 p=d.xz/(d.y+.10)*.95+vec2(4.,1.);
        float n=cl(p), k=smoothstep(.46,.74,n);
        float lit=clamp((n-cl(p+normalize(uSun.xz)*.16))*3.2+.58,0.,1.);
        vec3 cc=mix(vec3(.060,.125,.27),vec3(.62,.36,.30),lit)*mix(vec3(.75,.8,.95),vec3(1.9,.95,.42),pow(s,5.))*(1.+pow(s,10.)*1.1);
        c=mix(c,cc,k*smoothstep(.0,.16,d.y)*.86);
      }
      c=mix(c,mix(vec3(.15,.27,.42),vec3(1.35,.48,.12),pow(s,9.)),exp(-h*15.)*.8);
      outColor=vec4(c,1.);
    }`).render(r, rt);
  shared.uSky.value = rt.texture;
}

/** Backdrop (sky or open water) and the wave surface seen from either side. */
export function buildSurface(segments: number): THREE.Object3D[] {
  const geo = new THREE.BufferGeometry().setAttribute(
    'position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const dome = new THREE.Mesh(geo, material({
    vertex: 'out vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,1.,1.); }',
    fragment: /* glsl */ `in vec2 vN;
      // The sky picture is magnified here, so smooth it with a wider filter.
      vec3 skyFine(vec3 d){
        vec2 sz=vec2(textureSize(uSky,0)), p=vec2(atan(d.x,-d.z)/(2.*PI)+.5, asin(clamp(d.y,-1.,1.))/PI+.5)*sz-.5, f=fract(p); p-=f;
        vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f*f+3.*f*f*f)/6., w3=f*f*f/6., w2=1.-w0-w1-w3, a=w0+w1, b=w2+w3;
        vec2 A=(p-.5+w1/a)/sz, B=(p+1.5+w3/b)/sz;
        return (textureLod(uSky,vec2(A.x,A.y),0.).rgb*a.x+textureLod(uSky,vec2(B.x,A.y),0.).rgb*b.x)*a.y+(textureLod(uSky,vec2(A.x,B.y),0.).rgb*a.x+textureLod(uSky,vec2(B.x,B.y),0.).rgb*b.x)*b.y;
      }
      void main(){
        vec4 a=uInvVP*vec4(vN,1.,1.); vec3 d=normalize(a.xyz/a.w-uCam);
        outColor=vec4(lensDepth(vN)>0. ? waterFar(d) : skyFine(d)+sunDisk(d,1.),1.);
      }`,
    extra: { depthTest: false, depthWrite: false },
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  // Rings that widen with distance: fine waves near the camera, few triangles far away.
  const rings = segments, spokes = 192;
  const pos = new Float32Array((rings + 1) * spokes * 3);
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, rad = 0.02 + 900 * Math.pow(t, 4.2) + t * 14;
    for (let j = 0; j < spokes; j++) {
      const a = (j / spokes) * Math.PI * 2, o = (i * spokes + j) * 3;
      pos[o] = Math.cos(a) * rad; pos[o + 2] = Math.sin(a) * rad;
      if (i < rings) {
        const n = (j + 1) % spokes, p = i * spokes + j, q = i * spokes + n;
        idx.push(p, q, p + spokes, q, q + spokes, p + spokes);
      }
    }
  }
  const sheet = new THREE.BufferGeometry();
  sheet.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sheet.setIndex(idx);
  const surf = new THREE.Mesh(sheet, material({
    uniforms: title,
    vertex: /* glsl */ `out vec3 vP;
      void main(){ vec3 p=position; p.xz+=uCam.xz; float r=length(position.xz);
        p.y=textureLod(uWave,p.xz/TILE,clamp(log2(r*.09),0.,7.)).x*exp(-r*.004);
        vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragment: /* glsl */ `${TITLE_GLSL} in vec3 vP;
      vec2 slope(vec2 x, float r){
        vec2 s=texture(uWave,x/TILE).yz;
        mat2 m=mat2(.80,.60,-.60,.80);
        s+=(texture(uWave,(m*x)/TILE*3.7+uTime*.004).yz*m)*.62;
        s+=(texture(uWave,(x*m)/TILE*11.3-uTime*.007).yz)*.34*exp(-r*.03);
        return s*mix(1.,.62,smoothstep(20.,260.,r));
      }
      void main(){
        vec3 v=vP-uCam; float r=length(v); v/=r;
        vec2 s=slope(vP.xz,r); vec3 N=normalize(vec3(-s.x,1.,-s.y));
        vec3 c;
        if(lensDepth(gl_FragCoord.xy/uRes*2.-1.)>0.){
          // From below: the sky squeezed into Snell's window, a mirror outside it.
          vec3 nd=-N; float ci=max(dot(-v,nd),.0);
          vec3 t=refract(v,nd,1.333);
          vec3 rf=reflect(v,nd); rf.y=-abs(rf.y);
          vec3 mir=waterRadiance(rf,-3.)*1.15;
          if(dot(t,t)<.01) c=mir;
          else {
            t.y=abs(t.y);
            float ct=max(dot(t,N),0.);
            float a=(1.333*ci-ct)/(1.333*ci+ct), b=(ci-1.333*ct)/(ci+1.333*ct);
            float F=clamp(.5*(a*a+b*b),0.,1.);
            c=mix((skyTex(normalize(t),1.)*vec3(.80,.96,1.)+sunDisk(normalize(t),14.)*.75)*1.15,mir,F);
          }
          float th=exp(-r*.030);
          c=c*exp(-r*EXT*.62)+waterRadiance(v,min(uCam.y,0.)+v.y*min(r*.6,16.))*(1.-exp(-r*.036));
          c+=vec3(.02,.09,.12)*th*.2;
        } else {
          float nv=max(dot(-v,N),.02);
          float F=.02+.98*pow(1.-nv,5.);
          F=mix(F,min(F,.62),smoothstep(30.,400.,r));
          vec3 rf=reflect(v,N); rf.y=abs(rf.y)+.01; rf=normalize(rf);
          vec3 sky=skyTex(rf,clamp(1.+r*.012,1.,4.5));
          if(vP.z>TITLE_Z && rf.z<-.02){ // the letters, mirrored in the waves
            vec3 q=vP+rf*((TITLE_Z-vP.z)/rf.z);
            float m=max(titleAt(q.xy,2.5),titleAt(q.xy+vec2(0.,.25),3.5)*.8)*smoothstep(11.,1.5,vP.z-TITLE_Z);
            sky=mix(sky,vec3(1.7,1.55,1.35),m*.9); F=mix(F,max(F,.30),m);
          }
          vec3 H=normalize(uSun-v);
          float gl=mix(900.,130.,smoothstep(4.,160.,r));
          float sp=pow(max(dot(N,H),0.),gl)*gl*.022;
          vec3 td=refract(v,N,.75);
          vec3 body=vec3(.003,.046,.070)*(1.+1.1*max(-td.y,0.));
          float crest=clamp(vP.y*1.3+.35,0.,1.);
          body+=vec3(.012,.125,.115)*crest*pow(max(dot(v,uSun)*.5+.5,0.),2.);
          c=mix(body,sky,F)+vec3(1.,.80,.52)*sp*(F*3.+.25);
          vec3 hz=skyTex(normalize(vec3(v.x,.015,v.z)),2.);
          c=mix(c,hz,(1.-exp(-r*.0026))*.86);
        }
        outColor=vec4(c,1.);
      }`,
    extra: { side: THREE.DoubleSide },
  }));
  surf.frustumCulled = false;
  return [dome, surf];
}
