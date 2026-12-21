// Adapted from paper-design/liquid-logo, https://github.com/paper-design/liquid-logo
// file src/hero/canvas.tsx (and the defaults in src/hero/params.ts) at commit
// 689bb38a1e0d5a6a8baf2d34847635eefde19994.
// Licensed under the PolyForm Shield License 1.0.0 (https://polyformproject.org/licenses/shield/1.0.0);
// the full terms are in ./LICENSE.
// Changes: one effect instead of several, sized to its container rather than a fixed 1000px canvas, no toasts
// (a failure calls onUnavailable so the caller shows the static mark), the loop pauses off screen and in hidden
// tabs, reduced motion draws a single still frame, and GL objects are released on unmount.
import { useEffect, useRef } from "react";
import { liquidFragSource } from "./liquidFrag";
import { buildHeightMap, rasterizeBrandMark } from "./heightMap";

const vertexShaderSource = `#version 300 es
precision mediump float;

in vec2 a_position;
out vec2 vUv;

void main() {
    vUv = .5 * (a_position + 1.);
    gl_Position = vec4(a_position, 0.0, 1.0);
}`;

/** The upstream defaults (src/hero/params.ts). */
export const LIQUID_DEFAULTS = {
  patternScale: 2,
  refraction: 0.015,
  edge: 0.4,
  patternBlur: 0.005,
  liquid: 0.07,
  speed: 0.3,
} as const;

interface LiquidMetalCanvasProps {
  /** Rendered size in CSS pixels (the canvas is square). */
  size: number;
  /** Texture resolution for the height map; small logos need far less than the upstream 1000px. */
  textureSize?: number;
  /** Poisson iterations: more gives a rounder bevel. */
  iterations?: number;
  animate: boolean;
  /**
   * How long the shader may play on its own, in ms. After that it holds its last frame, and pointing at or focusing
   * the link around it (or the canvas itself) plays it for that long again. Unlimited when left out.
   */
  playForMs?: number;
  onUnavailable?: () => void;
  className?: string;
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

export function LiquidMetalCanvas({
  size,
  textureSize = 160,
  iterations = 48,
  animate,
  playForMs = Number.POSITIVE_INFINITY,
  onUnavailable,
  className,
}: LiquidMetalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const unavailable = useRef(onUnavailable);
  useEffect(() => {
    unavailable.current = onUnavailable;
  }, [onUnavailable]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
    const mask = canvas && gl ? rasterizeBrandMark(textureSize) : null;
    if (!canvas || !gl || !mask) {
      unavailable.current?.();
      return;
    }

    const vertexShader = compile(gl, gl.VERTEX_SHADER, vertexShaderSource);
    const fragmentShader = compile(gl, gl.FRAGMENT_SHADER, liquidFragSource);
    const program = gl.createProgram();
    if (!vertexShader || !fragmentShader || !program) {
      unavailable.current?.();
      return;
    }
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      unavailable.current?.();
      return;
    }
    gl.useProgram(program);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const heightMap = buildHeightMap(mask, textureSize, textureSize, iterations);
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, heightMap.width, heightMap.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, heightMap.data);
    gl.uniform1i(uniform("u_image_texture"), 0);

    const pixels = Math.round(size * Math.min(window.devicePixelRatio || 1, 2));
    canvas.width = pixels;
    canvas.height = pixels;
    gl.viewport(0, 0, pixels, pixels);
    gl.uniform1f(uniform("u_ratio"), 1);
    gl.uniform1f(uniform("u_img_ratio"), 1);
    gl.uniform1f(uniform("u_edge"), LIQUID_DEFAULTS.edge);
    gl.uniform1f(uniform("u_patternBlur"), LIQUID_DEFAULTS.patternBlur);
    gl.uniform1f(uniform("u_patternScale"), LIQUID_DEFAULTS.patternScale);
    gl.uniform1f(uniform("u_refraction"), LIQUID_DEFAULTS.refraction);
    gl.uniform1f(uniform("u_liquid"), LIQUID_DEFAULTS.liquid);
    const timeUniform = uniform("u_time");

    let elapsed = 0;
    let last = performance.now();
    let frame = 0;
    let onScreen = true;
    let budget = playForMs;
    const draw = () => {
      gl.uniform1f(timeUniform, elapsed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const tick = (now: number) => {
      const step = now - last;
      elapsed += step * LIQUID_DEFAULTS.speed;
      last = now;
      draw();
      budget -= step;
      if (budget <= 0) {
        // Out of play time: hold this frame until the next replay.
        frame = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!animate || frame || !onScreen || document.hidden || budget <= 0) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    // A fixed, pleasant phase for the still frame shown with reduced motion (and before the first animation frame).
    elapsed = 2400;
    draw();
    start();

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (onScreen) start();
      else stop();
    });
    observer?.observe(canvas);
    const replayHost: HTMLElement = canvas.closest("a") ?? canvas;
    const replay = () => {
      budget = playForMs;
      start();
    };
    replayHost.addEventListener("pointerenter", replay);
    replayHost.addEventListener("focusin", replay);

    return () => {
      stop();
      observer?.disconnect();
      replayHost.removeEventListener("pointerenter", replay);
      replayHost.removeEventListener("focusin", replay);
      document.removeEventListener("visibilitychange", onVisibility);
      gl.deleteTexture(texture);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, [animate, iterations, playForMs, size, textureSize]);

  return <canvas ref={canvasRef} className={className} style={{ width: size, height: size }} aria-hidden="true" />;
}
