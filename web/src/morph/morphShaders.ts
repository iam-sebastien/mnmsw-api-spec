/**
 * The morph is one front sweeping across the cloud, in the cloud's own frame (`vLocal.x`). Everything on the front's
 * far side is solid, shaded and coloured by health as the live view colours it; everything behind it is wire, with the
 * edge nearest the front burning brightest. The same number cuts every layer, so a sphere on the front is cut through the
 * middle: part shaded, part wire.
 */

export const SOLID_VERTEX = /* glsl */ `
attribute vec3 aTone;
varying vec3 vTone;
varying vec3 vLocal;
varying vec3 vWorldNormal;
varying float vFresnel;
void main() {
  vec4 local = instanceMatrix * vec4(position, 1.0);
  mat3 scaleless = mat3(instanceMatrix);
  vLocal = local.xyz;
  vTone = aTone;
  vWorldNormal = normalize(mat3(modelMatrix) * scaleless * normal);
  vec3 viewNormal = normalize(normalMatrix * scaleless * normal);
  vFresnel = pow(1.0 - abs(viewNormal.z), 2.5);
  gl_Position = projectionMatrix * modelViewMatrix * local;
}
`;

export const SOLID_FRAGMENT = /* glsl */ `
uniform float uFront;
varying vec3 vTone;
varying vec3 vLocal;
varying vec3 vWorldNormal;
varying float vFresnel;
void main() {
  if (vLocal.x < uFront) discard;
  float light = max(dot(normalize(vWorldNormal), normalize(vec3(0.45, 0.8, 0.55))), 0.0);
  vec3 colour = vTone * (0.32 + 0.68 * light) + vec3(0.55, 0.7, 0.85) * vFresnel * 0.22;
  float edge = smoothstep(0.35, 0.0, vLocal.x - uFront);
  colour += vec3(1.0, 0.86, 0.56) * edge * 0.7;
  gl_FragColor = vec4(colour, 1.0);
}
`;

export const HALO_FRAGMENT = /* glsl */ `
uniform float uFront;
varying vec3 vTone;
varying vec3 vLocal;
void main() {
  if (vLocal.x < uFront) discard;
  gl_FragColor = vec4(vTone, 0.13);
}
`;

export const WIRE_VERTEX = /* glsl */ `
attribute float aKind;
varying float vKind;
varying vec3 vLocal;
void main() {
  vKind = aKind;
  vLocal = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const WIRE_FRAGMENT = /* glsl */ `
uniform float uFront;
varying float vKind;
varying vec3 vLocal;
void main() {
  if (vLocal.x > uFront) discard;
  float glow = exp(-(uFront - vLocal.x) * 2.6);
  vec3 base;
  float alpha;
  if (vKind < 0.5) { base = vec3(0.839, 0.741, 0.569); alpha = 0.95; }
  else if (vKind < 1.5) { base = vec3(0.62, 0.74, 0.86); alpha = 0.5; }
  else { base = vec3(0.62, 0.71, 0.77); alpha = 0.26; }
  gl_FragColor = vec4(mix(base, vec3(1.0, 0.93, 0.74), glow * 0.85), clamp(alpha + glow * 0.45, 0.0, 1.0));
}
`;

export const DOT_VERTEX = /* glsl */ `
uniform float uPx;
varying vec3 vLocal;
void main() {
  vLocal = position;
  gl_PointSize = 6.0 * uPx;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const DOT_FRAGMENT = /* glsl */ `
uniform float uFront;
varying vec3 vLocal;
void main() {
  if (vLocal.x > uFront) discard;
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25) discard;
  gl_FragColor = vec4(0.839, 0.741, 0.569, 1.0);
}
`;

export const SHEET_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SHEET_FRAGMENT = /* glsl */ `
uniform float uShow;
varying vec2 vUv;
void main() {
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
  float rim = smoothstep(0.02, 0.0, edge);
  gl_FragColor = vec4(1.0, 0.9, 0.66, (0.035 + rim * 0.4) * uShow);
}
`;
