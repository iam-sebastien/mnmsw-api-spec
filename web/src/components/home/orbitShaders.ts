/**
 * Shaders for the orbit's bodies. The surface is banded fractal noise in each layer's two colours, lit by one fixed
 * key light with a soft terminator, plus a thin fresnel rim. The atmosphere is a back-face shell that only shows past
 * the silhouette. Both end with three's tone-mapping and colour-space chunks, like a built-in material.
 *
 * The surface can also erode under the pointer. The solid and the grains that replace it (orbitGrainShaders.ts) share
 * one erosion function, evaluated at the rest position in both passes, so they agree on where the surface is gone.
 */

export const noiseChunk = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float sum = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amplitude * noise(p);
    p *= 2.03;
    amplitude *= 0.5;
  }
  return sum;
}
`;

/**
 * Exposure runs 0 to 1. A point of the surface gives way once the level passes its threshold: its distance to the
 * brush, in brush radii, plus a little continuous noise so the edge is ragged rather than a clean circle. The level
 * reaches slightly past 1 so the full radius is cleared at full exposure.
 */
export const erosionChunk = /* glsl */ `
uniform vec3 uBrush;
uniform float uBrushRadius;
uniform float uExposure;

const float REACH = 1.2;
const float BAND = 0.07;

float erosionThreshold(vec3 rest) {
  return distance(rest, uBrush) / uBrushRadius + (noise(rest * 5.5) - 0.5) * 0.36;
}

float erosionLevel() {
  return uExposure * REACH;
}
`;

export const bodyVertexShader = /* glsl */ `
varying vec3 vNormalW;
varying vec3 vSurface;
varying vec3 vViewDir;

void main() {
  vSurface = normalize(position);
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const bodyFragmentShader = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uShade;
uniform vec3 uRim;
uniform vec3 uLight;
uniform float uBands;
uniform float uWarp;
uniform float uFocus;
uniform float uTime;

varying vec3 vNormalW;
varying vec3 vSurface;
varying vec3 vViewDir;

${noiseChunk}
${erosionChunk}

void main() {
  // At rest (no exposure) this whole block is skipped: one solid surface.
  float ember = 0.0;
  if (uExposure > 0.0) {
    float threshold = erosionThreshold(normalize(vSurface));
    float level = erosionLevel();
    if (level > threshold) discard;
    ember = 1.0 - smoothstep(0.0, 0.1, threshold - level);
  }

  vec3 n = normalize(vNormalW);
  float warp = fbm(vSurface * 2.1 + vec3(0.0, uTime * 0.012, 0.0));
  float bands = sin((vSurface.y + (warp - 0.5) * uWarp) * uBands) * 0.5 + 0.5;
  float detail = fbm(vSurface * 7.5);
  float pattern = mix(bands, detail, 0.38);
  vec3 albedo = mix(uShade, uBase, smoothstep(0.08, 0.92, pattern));

  float light = smoothstep(-0.28, 1.0, dot(n, normalize(uLight)));
  float fresnel = pow(1.0 - max(dot(n, normalize(vViewDir)), 0.0), 3.2);
  vec3 color = albedo * (0.045 + 1.08 * light);
  color += uRim * fresnel * (0.18 + 0.55 * light) * (0.55 + 0.45 * uFocus);
  color += uRim * ember * 0.7;

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const atmosphereVertexShader = /* glsl */ `
varying vec3 vNormalV;

void main() {
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const atmosphereFragmentShader = /* glsl */ `
uniform vec3 uRim;
uniform float uStrength;
varying vec3 vNormalV;

void main() {
  float rim = pow(1.0 - abs(vNormalV.z), 2.6) * uStrength;
  gl_FragColor = vec4(uRim * rim, rim);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
