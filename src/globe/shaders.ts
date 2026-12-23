// Every colour goes to the screen exactly as written in theme.ts, so no colour-space chunk is used.
// The globe is a perfect sphere worked out for each pixel, so nothing on it has facets or floats above it.

const KM = 'const float EARTH_KM = 6371.0088;';

/** Point of the sphere that this pixel shows. `vRay` runs from the camera through the pixel. */
const onSphere = /* glsl */ `
uniform vec3 uCamera;
varying vec3 vRay;
vec3 surface(vec3 ray) {
  float b = dot(ray, uCamera);
  return uCamera + ray * (-b - sqrt(max(b * b - dot(uCamera, uCamera) + 1.0, 0.0)));
}`;

export const earthVertex = /* glsl */ `
uniform vec3 uCamera;
varying vec3 vRay;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vRay = world.xyz - uCamera;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const earthFragment = /* glsl */ `
${onSphere}
uniform sampler2D uMask;
uniform sampler2D uDetail;
uniform sampler2D uGlow;
/** West, south, width and height of the detailed part, in degrees. */
uniform vec4 uWindow;
uniform float uDetailed;
uniform vec2 uScreen;
uniform vec3 uSea;
uniform vec3 uLand;
uniform vec3 uRamp[6];
/** Middle and distance of a circle on the ground: for the chosen event and for the one under the mouse. */
uniform vec4 uCircle[2];
uniform float uCircleAlpha[2];
uniform vec3 uCircleColor;
uniform float uDensity;

vec3 ramp(float level) {
  float at = clamp(level, 0.0, 1.0) * 5.0;
  int from = int(min(at, 4.0));
  return mix(uRamp[from], uRamp[from + 1], at - float(from));
}

void main() {
  vec3 ray = normalize(vRay);
  // How far this line of sight passes from the middle of the globe. 1 is its outline.
  float miss = length(cross(uCamera, ray));
  float soft = fwidth(miss);
  float inside = 1.0 - smoothstep(1.0 - soft, 1.0 + soft * 0.5, miss);
  vec3 normal = surface(ray);

  vec2 uv = vec2(atan(normal.x, normal.z) / 6.2831853 + 0.5, asin(clamp(normal.y, -1.0, 1.0)) / 3.14159265 + 0.5);
  // The longitude jumps at 180 degrees. The version shifted by half a turn is smooth there.
  float turned = fract(uv.x + 0.5);
  vec2 dx = vec2(abs(dFdx(uv.x)) < abs(dFdx(turned)) ? dFdx(uv.x) : dFdx(turned), dFdx(uv.y));
  vec2 dy = vec2(abs(dFdy(uv.x)) < abs(dFdy(turned)) ? dFdy(uv.x) : dFdy(turned), dFdy(uv.y));
  if (inside <= 0.0) discard;

  // Sharpens the soft edge of the land mask, so coasts stay clean when zoomed in.
  float land = textureGrad(uMask, uv, dx, dy).r;
  float edgeWidth = clamp(fwidth(land), 0.02, 0.5);
  land = smoothstep(0.5 - edgeWidth, 0.5 + edgeWidth, land);

  vec2 degrees = uv * vec2(360.0, 180.0) - vec2(180.0, 90.0);
  vec2 local = vec2(mod(degrees.x - uWindow.x, 360.0), degrees.y - uWindow.y) / uWindow.zw;
  float fine = textureLod(uDetail, local, 0.0).a;
  float fineWidth = clamp(fwidth(fine), 0.02, 0.5);
  fine = smoothstep(0.5 - fineWidth, 0.5 + fineWidth, fine);
  vec2 border = step(vec2(0.002), local) * step(local, vec2(0.998));
  land = mix(land, fine, uDetailed * border.x * border.y);

  // The land reads as a sheet laid on the sea: a blurred copy of it shades the water around it.
  float near = textureLod(uMask, uv, 3.0).r * 0.5 + textureLod(uMask, uv, 4.6).r * 0.5;
  vec3 sea = uSea * (1.0 - 0.17 * near);
  vec3 color = mix(sea, uLand, land);

  vec3 toCamera = normalize(-ray);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uCamera));
  vec3 front = normalize(uCamera);
  vec3 sun = normalize(-0.45 * side + 0.6 * cross(front, side) + 0.66 * front);
  float light = dot(normal, sun);
  // The shaded side turns cool rather than grey.
  color *= mix(vec3(0.72, 0.83, 0.87), vec3(1.03), smoothstep(-0.3, 0.8, light));
  float edge = 1.0 - clamp(dot(normal, toCamera), 0.0, 1.0);
  color = mix(color, vec3(0.93, 0.97, 0.97), 0.35 * pow(edge, 3.0) * smoothstep(-0.1, 0.8, light));

  // Shaking. Red is how strong it is, green is how much of the map it covers.
  vec2 shaking = texture2D(uGlow, gl_FragCoord.xy / uScreen).rg;
  color = mix(color, ramp(shaking.r), shaking.g);

  for (int i = 0; i < 2; i++) {
    if (uCircleAlpha[i] <= 0.0) continue;
    float away = length(normal - uCircle[i].xyz);
    float pixels = abs(away - uCircle[i].w) / max(fwidth(away), 1e-9) / uDensity;
    color = mix(color, uCircleColor, uCircleAlpha[i] * (1.0 - smoothstep(0.5, 1.3, pixels)));
  }
  gl_FragColor = vec4(color, inside);
}`;

/** A glow around the globe and a soft shadow on the page behind it. */
export const haloVertex = /* glsl */ `
varying vec2 vPlane;
void main() {
  vPlane = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

export const haloFragment = /* glsl */ `
varying vec2 vPlane;
void main() {
  float away = length(vPlane) - 1.0;
  float shadowAway = length(vPlane - vec2(0.05, -0.08)) - 1.0;
  float shadow = 0.24 * exp(-pow(max(shadowAway + 0.06, 0.0) * 6.5, 1.25));
  float glow = 0.6 * exp(-max(away, 0.0) * 34.0);
  float alpha = glow + shadow * (1.0 - glow);
  alpha *= 1.0 - smoothstep(0.42, 0.6, away);
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(mix(vec3(0.16, 0.3, 0.34), vec3(1.0), glow / max(alpha, 0.001)), alpha);
}`;

export const lineVertex = /* glsl */ `
uniform vec3 uCamera;
varying float vFacing;
void main() {
  vFacing = dot(position, uCamera) - 1.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

export const lineFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vFacing;
void main() {
  if (vFacing < 0.0) discard;
  gl_FragColor = vec4(uColor, uOpacity);
}`;

/** Lines wider than a pixel: one flat strip per piece, turned to face the camera. */
export const plateVertex = /* glsl */ `
uniform vec3 uCamera;
uniform vec2 uView;
uniform float uWidth;
attribute vec3 aFrom;
attribute vec3 aTo;
varying float vFacing;
void main() {
  mat4 toScreen = projectionMatrix * viewMatrix;
  vec4 a = toScreen * vec4(aFrom, 1.0);
  vec4 b = toScreen * vec4(aTo, 1.0);
  vec2 way = (b.xy / b.w - a.xy / a.w) * uView;
  way /= max(length(way), 1e-5);
  bool far = position.x > 0.0;
  gl_Position = far ? b : a;
  // A little longer than the piece, so no gap shows where two of them meet at an angle.
  vec2 side = vec2(-way.y, way.x) * position.y + way * position.x * 0.5;
  gl_Position.xy += side * uWidth / uView * gl_Position.w;
  vFacing = dot(far ? aTo : aFrom, uCamera) - 1.0;
}`;

const play = /* glsl */ `
uniform float uTime;
/** Position of the replay from 0 to 1. */
uniform float uPlay;
/** One second of replay, in the same units. */
uniform float uSecond;
uniform float uStill;
uniform float uPixel;
uniform float uScale;
const vec4 NOWHERE = vec4(2.0, 2.0, 2.0, 1.0);
/** Seconds of replay since an event happened. Negative means not yet. */
float sinceEvent(float when) { return (uPlay - when) / uSecond; }`;

/**
 * One patch of ground per event, large enough for everything it shakes. Patches are blended by taking the
 * larger value, so where two events overlap the map shows the stronger shaking, never a sum.
 */
export const glowVertex = /* glsl */ `
${play}
uniform vec3 uCamera;
attribute vec3 aCenter;
/** Fixed parts of the formula: its constant, the near-source distance squared, and the depth in km. */
attribute vec3 aShake;
/** Distance at which it has faded out in globe radii, strongest level, and smallest size on screen in pixels. */
attribute vec3 aSize;
/** Place in the period, and when it was added to and taken off the map. */
attribute vec3 aLife;
varying vec3 vRay;
varying vec3 vCenter;
varying vec3 vShake;
varying float vLevel;
varying float vLeast;
varying float vFront;
varying float vAlive;
void main() {
  float since = sinceEvent(aLife.x);
  float born = clamp((uTime - aLife.y) / 0.5, 0.0, 1.0);
  float gone = clamp((uTime - aLife.z) / 0.3, 0.0, 1.0);
  vLeast = aSize.z * uScale * uPixel;
  float reach = max(aSize.x, vLeast);
  // The shaking runs out from the middle, quickly at first.
  float grown = mix(1.0 - pow(1.0 - clamp(since / 1.1, 0.0, 1.0), 3.0), 1.0, uStill);
  vFront = grown >= 1.0 ? 9.0 : max(vLeast * min(1.0, since * 6.0), reach * grown);
  vAlive = born * born * (3.0 - 2.0 * born) * (1.0 - gone);
  vCenter = aCenter;
  vShake = aShake;
  vLevel = aSize.y;

  float angle = 2.0 * asin(min(1.0, reach * 0.5)) * 1.05;
  float horizon = acos(1.0 / length(uCamera));
  bool behind = acos(clamp(dot(aCenter, normalize(uCamera)), -1.0, 1.0)) > horizon + angle * 1.42;
  if (since < 0.0 || vAlive <= 0.0 || behind) {
    gl_Position = NOWHERE;
    return;
  }
  vec3 side = abs(aCenter.y) > 0.9999 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), aCenter));
  vec3 up = cross(aCenter, side);
  vec2 corner = position.xy * angle;
  float turn = max(length(corner), 1e-9);
  vec3 point = aCenter * cos(turn) + (side * corner.x + up * corner.y) * (sin(turn) / turn);
  vRay = point - uCamera;
  gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.0);
}`;

export const glowFragment = /* glsl */ `
${KM}
${onSphere}
uniform float uTime;
varying vec3 vCenter;
varying vec3 vShake;
varying float vLevel;
varying float vLeast;
varying float vFront;
varying float vAlive;
void main() {
  float chord = length(surface(normalize(vRay)) - vCenter);
  // The same formula as intensity() in shaking.ts.
  float away2 = vShake.z * vShake.z + chord * chord * EARTH_KM * (EARTH_KM - vShake.z);
  float mmi = vShake.x - 0.701 * log(away2 + vShake.y) + 0.039 * log(max(1.0, away2 / 2500.0));
  float level = clamp((mmi - 2.0) / 6.0, 0.0, 1.0);
  float cover = 0.9 * smoothstep(0.0, 0.4, level);

  // From far away, or deep down, an event would be too faint to find. It keeps a small soft mark.
  float mark = 1.0 - smoothstep(0.1, 1.0, chord / vLeast);
  level = max(level, vLevel * mark);
  cover = max(cover, 0.88 * mark);

  float shown = vAlive * (vFront > 8.0 ? 1.0 : 1.0 - smoothstep(vFront * 0.7, vFront, chord));
  if (cover * shown < 0.004) discard;
  gl_FragColor = vec4(level * min(1.0, shown * 2.0), cover * shown, 0.0, 1.0);
}`;

/** Kinds of ring: 0 slow ripple for the last hour, 1 middle of the chosen event, 2 one ripple in the replay, 3 row under the mouse. */
export const ringVertex = /* glsl */ `
${play}
uniform vec3 uCamera;
uniform float uPicked;
attribute vec3 aCenter;
attribute float aRadius;
attribute float aWhen;
attribute vec3 aColor;
attribute float aKind;
varying vec2 vPoint;
varying vec3 vColor;
varying float vRadius;
varying float vWidth;
varying float vAlpha;
varying float vFill;
void main() {
  float radius = aRadius * uScale;
  float since = sinceEvent(aWhen);
  bool hidden = since < 0.0 || dot(aCenter, uCamera) < 1.0;
  vAlpha = 1.0;
  vWidth = 1.4;
  vFill = 0.0;
  if (aKind < 0.5) {
    float phase = fract(uTime / 2.8);
    float moving = 1.0 - uStill;
    vRadius = radius + mix(3.0, 20.0 * (1.0 - pow(1.0 - phase, 2.0)), moving);
    vAlpha = mix(1.0, pow(1.0 - phase, 1.3), moving);
  } else if (aKind < 1.5) {
    float pop = clamp((uTime - uPicked) / 0.5, 0.0, 1.0);
    vRadius = 5.5 + 22.0 * pow(1.0 - pop, 4.0) * (1.0 - uStill);
    vAlpha = mix(smoothstep(0.0, 0.3, pop), 1.0, uStill);
    vWidth = 2.2;
    vFill = 1.0;
  } else if (aKind < 2.5) {
    float phase = since / 1.5;
    hidden = hidden || phase >= 1.0 || uStill > 0.5;
    vRadius = radius + (8.0 + radius * 2.4) * (1.0 - pow(1.0 - clamp(phase, 0.0, 1.0), 3.0));
    vAlpha = 0.8 * pow(1.0 - clamp(phase, 0.0, 1.0), 1.5);
    vWidth = 1.5;
  } else {
    vRadius = 5.5;
    vFill = 1.0;
  }
  vColor = aColor;
  float reach = vRadius + vWidth + 1.0;
  vPoint = position.xy * reach;
  vec3 side = abs(aCenter.y) > 0.9999 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), aCenter));
  vec3 up = cross(aCenter, side);
  vec3 point = aCenter + (side * position.x + up * position.y) * reach * uPixel;
  gl_Position = hidden ? NOWHERE : projectionMatrix * viewMatrix * vec4(point, 1.0);
}`;

export const ringFragment = /* glsl */ `
varying vec2 vPoint;
varying vec3 vColor;
varying float vRadius;
varying float vWidth;
varying float vAlpha;
varying float vFill;
void main() {
  float from = length(vPoint);
  float soft = fwidth(from) * 0.6;
  float line = 1.0 - smoothstep(vWidth * 0.5 - soft, vWidth * 0.5 + soft, abs(from - vRadius));
  float white = vFill * (1.0 - smoothstep(vRadius - soft, vRadius + soft, from));
  float alpha = max(line, white * 0.92);
  if (alpha <= 0.0) discard;
  gl_FragColor = vec4(mix(vec3(1.0), vColor, line), alpha * vAlpha);
}`;
