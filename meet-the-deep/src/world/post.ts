import * as THREE from 'three';
import { Pass, shared } from './shared';

const LEVELS = 6;

/** Scene -> light shafts -> glow -> film-style finish. */
export class Post {
  readonly main: THREE.WebGLRenderTarget;
  private rays: THREE.WebGLRenderTarget;
  private chain: THREE.WebGLRenderTarget[] = [];
  private up: THREE.WebGLRenderTarget[] = [];
  private rayPass: Pass; private down: Pass; private upPass: Pass; private final: Pass;
  readonly exposure = { value: 1 };
  private raySize: number;

  constructor(samples: number, steps: number, raySize: number) {
    this.raySize = raySize;
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rays = rt();
    for (let i = 0; i < LEVELS; i++) { this.chain.push(rt()); this.up.push(rt()); }

    this.rayPass = new Pass(/* glsl */ `
      uniform sampler2D uDepth;
      void main(){
        vec2 ndc=vUv*2.-1.;
        if(lensDepth(ndc)<0.){ outColor=vec4(0.); return; }
        float z=texture(uDepth,vUv).r; vec4 w=uInvVP*vec4(ndc,z*2.-1.,1.); vec3 d=w.xyz/w.w-uCam; float far=min(length(d),62.); d=normalize(d);
        if(d.y>0.) far=min(far,max(-uCam.y,0.05)/d.y);
        float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        float ph=.12+.95*pow(max(dot(d,uSunW),0.),3.)+.16*(d.y*.5+.5);
        vec3 sum=vec3(0.); float prev=0.; float deep=smoothstep(-205.,-90.,uCam.y);
        const int N=${steps};
        for(int i=0;i<N;i++){
          float f=(float(i)+j)/float(N); float t=far*f*f*.35+far*f*.65; float dt=far*(.7*f+.65)/float(N);
          vec3 p=uCam+d*t;
          if(deep>.005){
            vec2 uv=(p.xz-uSunW.xz/uSunW.y*p.y)/TILE;
            float a=textureLod(uCaustic,uv,2.6).r, b=textureLod(uCaustic,uv*.23+.31,3.2).r;
            float s=max(a*.62+b*.62-.62,0.); s*=s*1.25;
            sum+=deep*downwell(p.y)*vec3(.17,.40,.56)*s*ph*exp(-t*.040)*dt*.105;
          }
          if(uLamp>.001 && t<17.){
            float g=0.; for(int k=0;k<2;k++){ vec3 lp=uCam+uRight*(k==0?-2.4:3.4)+vec3(0,k==0?.2:2.6,0); vec3 l=p-lp; float q=length(l);
              g+=smoothstep(.72,.98,dot(l/q,normalize(uFwd*14.+uCam-lp)))/(2.5+q*q)*exp(-q*.07); }
            sum+=uLamp*g*exp(-t*vec3(.13,.055,.045))*vec3(.52,.64,.66)*.36*(.55+.9*vnoise(p*.55+vec3(0,uTime*.06,0)))*dt*.105;
          }
        }
        outColor=vec4(sum,1.);
      }`, { uDepth: { value: this.main.depthTexture } });

    const uSrc = { value: null as THREE.Texture | null }, uPx = { value: new THREE.Vector2() }, uFirst = { value: 0 };
    this.down = new Pass(/* glsl */ `uniform sampler2D uSrc; uniform vec2 uPx; uniform float uFirst;
      vec3 s(vec2 o){ vec3 c=min(texture(uSrc,vUv+o*uPx).rgb,vec3(40.)); return uFirst>.5? c/(1.+max(c.r,max(c.g,c.b))*.25) : c; }
      void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1)))*.125+(s(vec2(2,0))+s(vec2(-2,0))+s(vec2(0,2))+s(vec2(0,-2)))*.0625; outColor=vec4(c,1.); }`, { uSrc, uPx, uFirst });
    const uA = { value: null as THREE.Texture | null }, uB = { value: null as THREE.Texture | null }, uPu = { value: new THREE.Vector2() };
    this.upPass = new Pass(/* glsl */ `uniform sampler2D uA,uB; uniform vec2 uPu;
      void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) c+=texture(uB,vUv+vec2(x,y)*uPu).rgb*float((2-abs(x))*(2-abs(y)))/16.;
        outColor=vec4(texture(uA,vUv).rgb*.42+c*.72,1.); }`, { uA, uB, uPu });
    this.final = new Pass(/* glsl */ `uniform sampler2D uScene,uRays,uBloom; uniform vec2 uRp; uniform float uExp;
      vec3 rays(vec2 u){ vec3 c=vec3(0.); for(int x=-2;x<=1;x++) for(int y=-2;y<=1;y++) c+=texture(uRays,u+(vec2(x,y)+.5)*uRp).rgb; return c/16.; }
      vec3 film(vec3 x){ // fitted filmic curve with highlight desaturation
        x=mat3(.842479,.042328,.042376,.078434,.878469,.078434,.079224,.079166,.879143)*x;
        x=clamp((log2(max(x,1e-10))+12.47393)/16.5,0.,1.);
        vec3 a=x*x, b=a*a; x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;
        x=pow(max(x,0.),vec3(1.16)); float l=dot(x,vec3(.2126,.7152,.0722)); x=l+(x-l)*1.26;
        x=mat3(1.19688,-.052897,-.052972,-.098021,1.151903,-.098043,-.099030,-.098961,1.151074)*x; return clamp(x,0.,1.); }
      void main(){
        vec2 u=vUv; float line=0.;
        if(abs(uCam.y)<1.6){ // water clinging to the lens while it crosses the surface
          float ld=lensDepth(u*2.-1.); float k=exp(-abs(ld)*70.); u.y+=k*.035*sign(ld); u.x+=sin(u.y*40.)*k*.004; line=exp(-abs(ld)*190.);
        }
        vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*.0045;
        vec3 c=vec3(texture(uScene,u+ca).r,texture(uScene,u).g,texture(uScene,u-ca).b);
        c+=rays(u); c=mix(c,texture(uBloom,u).rgb,.085)+texture(uBloom,u).rgb*.035;
        c*=1.-line*.55; c+=line*vec3(.03,.07,.08);
        c*=uExp*(1.-r2*.62);
        c=film(c);
        float g=hash(vec3(gl_FragCoord.xy,fract(uTime*7.)*91.))-.5; float l=dot(c,vec3(.3,.6,.1)); c+=g*(.008+.012*sqrt(max(l,0.))*(1.-l));
        outColor=vec4(c,1.);
      }`, { uScene: { value: this.main.texture }, uRays: { value: this.rays.texture }, uBloom: { value: this.up[0]!.texture }, uRp: { value: new THREE.Vector2() }, uExp: this.exposure });
  }

  resize(w: number, h: number): void {
    this.main.setSize(w, h); shared.uRes.value.set(w, h);
    const rw = Math.max(2, Math.round(w * this.raySize)), rh = Math.max(2, Math.round(h * this.raySize));
    this.rays.setSize(rw, rh); (this.final.mat.uniforms.uRp!.value as THREE.Vector2).set(1 / rw, 1 / rh);
    let a = w, b = h;
    for (let i = 0; i < LEVELS; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.chain[i]!.setSize(a, b); this.up[i]!.setSize(a, b); }
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    this.rayPass.render(r, this.rays);
    const d = this.down.mat.uniforms, u = this.upPass.mat.uniforms;
    let src: THREE.WebGLRenderTarget = this.main;
    for (let i = 0; i < LEVELS; i++) {
      d.uSrc!.value = src.texture; (d.uPx!.value as THREE.Vector2).set(1 / src.width, 1 / src.height); d.uFirst!.value = i === 0 ? 1 : 0;
      this.down.render(r, this.chain[i]!); src = this.chain[i]!;
    }
    let low = this.chain[LEVELS - 1]!;
    for (let i = LEVELS - 2; i >= 0; i--) {
      u.uA!.value = this.chain[i]!.texture; u.uB!.value = low.texture; (u.uPu!.value as THREE.Vector2).set(1 / low.width, 1 / low.height);
      this.upPass.render(r, this.up[i]!); low = this.up[i]!;
    }
    this.final.render(r, null);
  }
}
