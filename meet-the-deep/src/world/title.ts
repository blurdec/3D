import * as THREE from 'three';
import { material } from './shared';

/** Distance of the letters from the camera's path, and how thick they are. */
const Z = -14, DEPTH = 0.38, LAYERS = 12;
const EM = 220;

/** Read by the letters themselves and by the water, which mirrors them. */
export const title = {
  uTitle: { value: null as THREE.Texture | null },
  uTitleBox: { value: new THREE.Vector4(0, 0, 1, 1) },
};
export const TITLE_GLSL = /* glsl */ `
uniform sampler2D uTitle; uniform vec4 uTitleBox;
const float TITLE_Z=${Z.toFixed(1)};
float titleAt(vec2 p, float lod){ vec2 u=(p-uTitleBox.xy)/uTitleBox.zw; vec2 e=step(vec2(0.),u)*step(u,vec2(1.)); return e.x*e.y*textureLod(uTitle,u,lod).r; }
`;

/** The site's name as solid letters standing in the sea, half in and half out of the waves. */
export class Title {
  readonly object: THREE.Mesh;
  private size = { w: 1, h: 1, base: 0, ink: 1 };

  constructor(private anisotropy: number) {
    const pos: number[] = [], lay: number[] = [], idx: number[] = [];
    for (let i = 0; i < LAYERS; i++) {
      const o = i * 4, f = i / (LAYERS - 1);
      pos.push(0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0); lay.push(f, f, f, f); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(lay, 1)); g.setIndex(idx);
    this.object = new THREE.Mesh(g, material({
      uniforms: title,
      vertex: /* glsl */ `${TITLE_GLSL} in float aL; out float vL; out vec2 vU; out vec3 vP;
        void main(){ vU=position.xy; vL=aL; vP=vec3(uTitleBox.xy+position.xy*uTitleBox.zw, TITLE_Z-(1.-aL)*${DEPTH.toFixed(2)}); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragment: /* glsl */ `${TITLE_GLSL} in float vL; in vec2 vU; in vec3 vP;
        void main(){
          float a=texture(uTitle,vU).r; if(a<.04) discard;
          float front=step(.999,vL), wave=textureLod(uWave,vP.xz/TILE,1.).x, up=vP.y-wave;
          // light wraps round the edges from the sun behind
          float edge=1.-smoothstep(.5,1.,textureLod(uTitle,vU,3.5).r);
          vec3 c=mix(mix(vec3(.03,.10,.15),vec3(1.5,.62,.20),smoothstep(.2,2.2,vP.y))*(.35+.65*vL), mix(vec3(1.7,2.0,2.15),vec3(3.1,2.9,2.6),smoothstep(-.1,1.9,vP.y))+vec3(1.4,.6,.15)*edge*.5, front);
          float wet=smoothstep(.42,.0,up); c*=1.-wet*.45; c+=vec3(.02,.20,.24)*wet*.6;
          if(uCam.y<textureLod(uWave,uCam.xz/TILE,0.).x){
            vec3 N=vec3(0.,0.,1.); float ca=caustic(vP);
            c=mix(vec3(.45,.55,.58),vec3(.92),front)*(ambient(vP,N)*1.9+downwell(vP.y)*vec3(1.,.97,.9)*ca*.55);
            c=applyWater(c,vP);
          }
          outColor=vec4(c,smoothstep(.14,.86,a));
        }`,
      extra: { transparent: true },
    }));
    this.object.frustumCulled = false; this.object.renderOrder = 2;
  }

  /** Draw the words. The font must be loaded by now. */
  write(lines: string[]): void {
    const c = document.createElement('canvas'), x = c.getContext('2d')!, font = `700 ${EM}px "LINE Seed Sans TH", sans-serif`;
    x.font = font;
    const m = lines.map((l) => x.measureText(l)), pad = 40, lead = EM * 1.08;
    const ink = Math.max(...m.map((t) => t.width)), rise = m[0]!.actualBoundingBoxAscent, fall = m[m.length - 1]!.actualBoundingBoxDescent;
    c.width = Math.ceil(ink + pad * 2); c.height = Math.ceil(rise + fall + lead * (lines.length - 1) + pad * 2);
    x.font = font; x.fillStyle = '#fff'; x.textAlign = 'center';
    lines.forEach((l, i) => x.fillText(l, c.width / 2, pad + rise + lead * i));
    title.uTitle.value?.dispose();
    const t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = this.anisotropy;
    title.uTitle.value = t;
    this.size = { w: c.width, h: c.height, base: pad + fall, ink };
  }

  /** Fit the words to what the camera sees at their distance. */
  fit(visible: number, tall: boolean): void {
    const s = this.size, k = Math.min((visible * (tall ? 0.80 : 0.74)) / s.ink, 4.3 / EM);
    title.uTitleBox.value.set((-s.w * k) / 2, (tall ? 0.02 : -0.02) - s.base * k, s.w * k, s.h * k);
  }
}
export const TITLE_DISTANCE = 2 - Z;
