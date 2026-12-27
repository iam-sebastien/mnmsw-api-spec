import { FRAGMENT, VERTEX } from "./shaders";

export interface SkyFrame {
  seconds: number;
  progress: number;
  dim: number;
  /** How far the cloud deck has streamed toward the viewer with the page's scroll (shader units). */
  drift: number;
  /** Where the pointer is, from -0.5 to 0.5 across and up the window. */
  pointer: readonly [number, number];
}

export interface Painter {
  /** Sets the drawing size in device pixels. */
  resize(width: number, height: number): void;
  draw(frame: SkyFrame): void;
  /** Frees the program and its buffers. The context stays with the canvas, so a canvas can be given a new painter. */
  dispose(): void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

/**
 * The sky's one program on a canvas: a single triangle that covers it, and the fragment shader does the rest. Returns null
 * where there is no WebGL or the shader will not build, so the caller can fall back to the stars.
 */
export function createPainter(canvas: HTMLCanvasElement): Painter | null {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const attribute = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(attribute);
  gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const resolution = uniform("uRes");
  const time = uniform("uTime");
  const progress = uniform("uP");
  const dim = uniform("uDim");
  const drift = uniform("uDrift");
  const mouse = uniform("uMouse");
  let width = 2;
  let height = 2;

  return {
    resize(nextWidth, nextHeight) {
      width = Math.max(2, Math.round(nextWidth));
      height = Math.max(2, Math.round(nextHeight));
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    draw(frame) {
      gl.uniform2f(resolution, width, height);
      gl.uniform1f(time, frame.seconds);
      gl.uniform1f(progress, frame.progress);
      gl.uniform1f(dim, frame.dim);
      gl.uniform1f(drift, frame.drift);
      gl.uniform2f(mouse, frame.pointer[0], frame.pointer[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteBuffer(buffer);
    },
  };
}

let available: boolean | undefined;

/** Whether this browser can draw the sky. Asked once: a page may only hold so many graphics contexts. */
export function skyAvailable(): boolean {
  if (available === undefined) {
    const probe = typeof document === "undefined" ? null : document.createElement("canvas");
    const painter = probe ? createPainter(probe) : null;
    available = painter !== null;
    painter?.dispose();
    // The probe is thrown away, so its context is given back at once instead of waiting to be collected.
    probe?.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return available;
}

/** For tests: forget the answer, so the next question probes again. */
export function forgetSkyProbe(): void {
  available = undefined;
}
