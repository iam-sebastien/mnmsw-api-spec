import { EAGLE_H, EAGLE_W, EYE, HEAD, IRIS, PIVOT, SOFT, type Pose } from "./gaze";

/*
  Draws the eagle photograph with its head turned and its pupil moved, from the one picture.

  Stacking a second copy of the head over the first would leave a ghost of the beak where the copy moved away, and a
  second pupil where the first one was. So nothing is copied: each pixel of the output looks up the pixel of the
  photograph it should show, a little to one side. Inside the head the lookup shifts rigidly, so the head moves whole;
  it fades to nothing across the neck, so the neck bends rather than tears. The pupil works the same way inside the
  iris, so it slides and the iris around it holds still.
*/

const num = (value: number) => value.toFixed(1);
const vec = (x: number, y: number) => `vec2(${num(x)}, ${num(y)})`;

const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = vec2(corner.x, 1.0 - corner.y);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTexture;
uniform vec2 uSize;   // the picture's own size, in the pixels the constants below are measured in
uniform vec2 uHead;
uniform float uRoll;
uniform vec2 uEye;
out vec4 color;

const vec2 EYE = ${vec(EYE.x, EYE.y)};
const vec2 HEAD = ${vec(HEAD.x, HEAD.y)};
const vec2 HEAD_RADIUS = ${vec(HEAD.rx, HEAD.ry)};
const vec2 PIVOT = ${vec(PIVOT.x, PIVOT.y)};
const float SOFT = ${num(SOFT)};
const vec2 IRIS = ${vec(IRIS.inner, IRIS.outer)};

// How far the head has moved the content at point p: whole inside the ellipse, fading to nothing past SOFT.
vec2 headShift(vec2 p) {
  float inside = 1.0 - smoothstep(1.0, SOFT, length((p - HEAD) / HEAD_RADIUS));
  vec2 arm = p - PIVOT;
  return inside * (uHead + uRoll * vec2(-arm.y, arm.x));
}

void main() {
  vec2 p = vUv * uSize;
  // The pupil first, in the picture as drawn: around the eye where the head has carried it.
  vec2 eye = EYE + headShift(EYE);
  float pupil = 1.0 - smoothstep(IRIS.x, IRIS.y, length(p - eye));
  vec2 q = p - pupil * uEye;
  // Then the head: this pixel shows what lay behind it, against the way the head moved.
  color = texture(uTexture, (q - headShift(q)) / uSize);
}`;

export interface GazeRenderer {
  /** Size the drawing surface, in device pixels. */
  resize(width: number, height: number): void;
  draw(pose: Pose): void;
  dispose(): void;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

/**
 * Null when the browser cannot do it (no WebGL2, the shader will not build, the picture is not ready): the caller
 * keeps showing the plain picture. `onLost` runs if the GPU takes the context away later.
 */
export function createGazeRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement, onLost: () => void): GazeRenderer | null {
  if (!image.complete || image.naturalWidth === 0) return null;
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.useProgram(program);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const head = at("uHead");
  const roll = at("uRoll");
  const eye = at("uEye");
  gl.uniform1i(at("uTexture"), 0);
  gl.uniform2f(at("uSize"), EAGLE_W, EAGLE_H);
  gl.disable(gl.BLEND);

  const lost = (event: Event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    resize(width, height) {
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    },
    draw(pose) {
      gl.uniform2f(head, pose.headX, pose.headY);
      gl.uniform1f(roll, pose.roll);
      gl.uniform2f(eye, pose.eyeX, pose.eyeY);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
