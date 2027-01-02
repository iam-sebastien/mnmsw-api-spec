import { erosionChunk, noiseChunk } from "./orbitShaders";

/**
 * The grains that stand in for the surface where it has eroded. Each one sits on the surface at rest, with the colour
 * and light the solid would have had there, and uses the same erosion function as the solid, at the same rest
 * position. It fades in over a narrow band around that threshold, so grains and solid overlap rather than swap, and
 * every offset is multiplied by exposure, so at exposure 0 each grain is exactly home (and invisible).
 *
 * Roughly 65% of grains stay close, 26% drift a little and 9% travel further.
 */

export const grainVertexShader = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uShade;
uniform vec3 uRim;
uniform vec3 uLight;
uniform float uBands;
uniform float uWarp;
uniform float uTime;
uniform float uSize;
uniform float uScale;
uniform float uPixelRatio;

attribute vec3 aNormal;
attribute vec4 aSeed; // x: how far it travels, y: how far within that, z: size, w: warm highlight

varying vec3 vColor;
varying float vAlpha;

${noiseChunk}
${erosionChunk}

void main() {
  vec3 rest = normalize(position);
  float threshold = erosionThreshold(rest);
  float level = erosionLevel();

  float presence = uExposure > 0.0 ? smoothstep(threshold - BAND, threshold + BAND, level) : 0.0;
  // Grains start to travel once the solid under them is gone, and stop exactly home when exposure returns to 0.
  float release = smoothstep(threshold, threshold + 0.4, level) * uExposure;

  float reach = aSeed.x < 0.65 ? 0.03 : (aSeed.x < 0.91 ? 0.11 : 0.3);
  float spread = reach * (0.4 + 0.6 * aSeed.y);
  vec3 seed = rest * 3.0 + aSeed.y * 17.0 + uTime * 0.22;
  vec3 flow = vec3(noise(seed), noise(seed + 11.3), noise(seed + 27.7)) - 0.5;
  vec3 moved = position + (aNormal * spread + flow * reach * 1.6) * release;

  // The colour and light the solid has at this spot.
  float warp = fbm(rest * 2.1 + vec3(0.0, uTime * 0.012, 0.0));
  float bands = sin((rest.y + (warp - 0.5) * uWarp) * uBands) * 0.5 + 0.5;
  float detail = fbm(rest * 7.5);
  vec3 albedo = mix(uShade, uBase, smoothstep(0.08, 0.92, mix(bands, detail, 0.38)));
  vec3 n = normalize(mat3(modelMatrix) * aNormal);
  float light = smoothstep(-0.28, 1.0, dot(n, normalize(uLight)));
  vec3 color = albedo * (0.045 + 1.08 * light) * 1.05;
  float glint = step(0.93, aSeed.w);
  color = mix(color, vec3(1.0, 0.82, 0.58) * (0.5 + light), glint * 0.75);

  vColor = color + uRim * 0.08;
  vAlpha = presence;

  vec4 view = modelViewMatrix * vec4(moved, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = max(1.0, uSize * (0.65 + aSeed.z * 0.9) * uPixelRatio * (uScale / -view.z));
}
`;

export const grainFragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;

void main() {
  float edge = length(gl_PointCoord - 0.5);
  float alpha = (1.0 - smoothstep(0.16, 0.5, edge)) * vAlpha;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(vColor, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
