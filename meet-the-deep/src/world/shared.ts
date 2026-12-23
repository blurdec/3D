import * as THREE from 'three';

/** Side of one wave tile in world units. */
export const TILE = 32;

/** Staging: is the picture taller than wide, and has the visitor asked for less motion. */
export const view = { tall: false, calm: false };

/** Uniforms every material shares by reference. */
export const shared = {
  uTime: { value: 0 },
  uCam: { value: new THREE.Vector3() },
  uFwd: { value: new THREE.Vector3(0, 0, -1) },
  uRight: { value: new THREE.Vector3(1, 0, 0) },
  uSun: { value: new THREE.Vector3(0, 0.185, -0.983).normalize() },
  uSunW: { value: new THREE.Vector3(0, 1, 0) },
  uLamp: { value: 0 },
  uInvVP: { value: new THREE.Matrix4() },
  uRes: { value: new THREE.Vector2(1, 1) },
  uWave: { value: null as THREE.Texture | null },
  uCaustic: { value: null as THREE.Texture | null },
  uSky: { value: null as THREE.Texture | null },
};

// Where light comes from under water (Snell, n = 1.333), set a little higher than the low morning sun
// so the shafts reach down through the picture.
{
  const s = new THREE.Vector3(0, 0.325, -0.94).normalize();
  const x = s.x / 1.333, z = s.z / 1.333;
  shared.uSunW.value.set(x, Math.sqrt(1 - x * x - z * z), z);
}

export const COMMON = /* glsl */ `
precision highp float;
uniform float uTime, uLamp;
uniform vec3 uCam, uFwd, uRight, uSun, uSunW;
uniform mat4 uInvVP;
uniform vec2 uRes;
uniform sampler2D uWave, uCaustic, uSky;
const float TILE = ${TILE.toFixed(1)};
const float PI = 3.14159265;

float hash(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vnoise(vec3 p){
  vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }

/* Light left after travelling straight down to world height y. Red goes first, blue last. */
vec3 downwell(float y){ return exp(-max(-y,0.)*vec3(.082,.0262,.0182))*smoothstep(-236.,-120.,y); }

/* Light scattered by open water toward the viewer from direction d. */
vec3 waterRadiance(vec3 d, float y){
  float up = d.y*.5+.5;
  float g = mix(.16, 1.45, up*up*(1.4-.4*up));
  float s = max(dot(d,uSunW),0.);
  float lobe = (pow(s,4.)*.55 + pow(s,22.)*.9) * exp(min(y,0.)*.011);
  return downwell(y)*vec3(.055,.275,.40)*(g+lobe);
}
vec3 waterFar(vec3 d){ return waterRadiance(d, min(uCam.y,0.) + d.y*16.); }

const vec3 EXT = vec3(.105,.040,.031);
/* Fade a surface colour through the water between it and the camera. */
vec3 applyWater(vec3 c, vec3 p){
  vec3 v = p-uCam; float t = length(v); v/=max(t,1e-4);
  vec3 ins = waterRadiance(v, min(uCam.y,0.) + v.y*min(t*.6,16.));
  return c*exp(-t*EXT) + ins*(1.-exp(-t*.046));
}

float caustic(vec3 p){
  float d = max(-p.y,0.);
  vec2 uv = (p.xz + uSunW.xz/uSunW.y*d)/TILE;
  float c = textureLod(uCaustic, uv, min(1.+d*.045,5.)).r;
  return mix(c, 1., smoothstep(20.,130.,d));
}

/* Two lamps on the vehicle that carries the camera. */
vec3 lamp(vec3 p, vec3 N, vec3 V, float gloss, float spec, out float raw){
  vec3 sum = vec3(0.); raw = 0.;
  for(int i=0;i<2;i++){
    vec3 lp = uCam + uRight*(i==0?-2.4:3.4) + vec3(0,i==0?.2:2.6,0);
    vec3 l = lp-p; float d = length(l); l/=d;
    float cone = smoothstep(.72,.97,dot(-l,normalize(uFwd*14.+uCam-lp)));
    float at = uLamp*cone*(i==0?30.:112.)/(6.+d*d);
    float nl = max(dot(N,l)*.95+.05,0.);
    float sp = pow(max(dot(N,normalize(l+V)),0.),gloss)*spec;
    vec3 a = exp(-d*EXT)*at*vec3(1.75,1.06,.86);
    raw += at*.5; sum += a*vec2(nl,sp).xxx + a*sp;
  }
  return sum;
}
vec3 sunlight(vec3 p, vec3 N){
  float nl = max(dot(N,uSunW)*.9+.1,0.);
  return downwell(p.y)*vec3(1.,.97,.9)*nl*caustic(p)*1.25;
}
vec3 ambient(vec3 p, vec3 N){ return waterRadiance(N,p.y)*1.15; }

/* World position of this pixel on the near plane, and whether it is under the wave surface. */
float lensDepth(vec2 ndc){
  vec4 w = uInvVP*vec4(ndc,-1.,1.); w.xyz/=w.w;
  return textureLod(uWave, w.xz/TILE, 0.).x - w.y;
}

vec3 skyTex(vec3 d, float lod){
  vec2 uv = vec2(atan(d.x,-d.z)/(2.*PI)+.5, asin(clamp(d.y,-1.,1.))/PI+.5);
  return textureLod(uSky, uv, lod).rgb;
}
vec3 sunDisk(vec3 d, float spread){
  float s = dot(d,uSun);
  return vec3(1.,.90,.74)*(smoothstep(1.-.00055*spread,1.-.00004*spread,s)*smoothstep(1.-.00055*spread,1.-.00004*spread,s)*70./sqrt(spread) + pow(max(s,0.),420.)*1.7 + pow(max(s,0.),38.)*.22);
}
`;

export function material(opts: {
  vertex: string; fragment: string; uniforms?: Record<string, THREE.IUniform>;
  extra?: Partial<THREE.ShaderMaterialParameters>;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: { ...shared, ...opts.uniforms },
    vertexShader: COMMON + opts.vertex,
    fragmentShader: COMMON + 'layout(location=0) out vec4 outColor;\n' + opts.fragment,
    ...opts.extra,
  });
}

/** Small seeded generator, so the scene looks the same on every visit. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs one fragment shader over a render target. */
export class Pass {
  private static cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private static geo = new THREE.BufferGeometry().setAttribute(
    'position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  private scene = new THREE.Scene();
  readonly mat: THREE.ShaderMaterial;
  constructor(fragment: string, uniforms: Record<string, THREE.IUniform> = {}) {
    this.mat = material({
      vertex: 'out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragment: 'in vec2 vUv;\n' + fragment, uniforms,
      extra: { depthTest: false, depthWrite: false },
    });
    const m = new THREE.Mesh(Pass.geo, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null): void {
    r.setRenderTarget(target);
    r.render(this.scene, Pass.cam);
  }
}
