import { afterEach, describe, expect, it, vi } from "vitest";
import { createPainter, forgetSkyProbe, skyAvailable } from "./painter";
import { FRAGMENT } from "./shaders";
import { glStub, lastUniform, type GlStub } from "./gl-stub";

const getContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");

function contextIs(gl: GlStub | null) {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: () => gl });
}

afterEach(() => {
  if (getContextDescriptor) Object.defineProperty(HTMLCanvasElement.prototype, "getContext", getContextDescriptor);
  forgetSkyProbe();
});

describe("the sky's shader", () => {
  it("declares every uniform the painter sets, so the flight and the dimming reach it", () => {
    for (const name of ["uRes", "uTime", "uP", "uDim", "uDrift", "uMouse"]) expect(FRAGMENT).toMatch(new RegExp(`uniform [^;]*\\b${name}\\b`));
  });

  it("names no remote address, so nothing is fetched to draw it", () => {
    expect(FRAGMENT).not.toMatch(/https?:/);
  });
});

describe("createPainter", () => {
  it("gives nothing back where there is no WebGL, so the caller can fall back to the stars", () => {
    contextIs(null);

    expect(createPainter(document.createElement("canvas"))).toBeNull();
  });

  it("gives nothing back when the shader will not compile or link", () => {
    contextIs(glStub({ compiles: false }));
    expect(createPainter(document.createElement("canvas"))).toBeNull();
    contextIs(glStub({ links: false }));
    expect(createPainter(document.createElement("canvas"))).toBeNull();
  });

  it("asks for a low-power context without antialiasing, because it is a backdrop", () => {
    const gl = glStub();
    const getContext = vi.fn(() => gl);
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: getContext });

    createPainter(document.createElement("canvas"));

    expect(getContext).toHaveBeenCalledWith("webgl", expect.objectContaining({ powerPreference: "low-power", antialias: false }));
  });

  it("sizes the canvas and the viewport together, and never to nothing", () => {
    const gl = glStub();
    contextIs(gl);
    const canvas = document.createElement("canvas");
    const painter = createPainter(canvas)!;

    painter.resize(1080.4, 675.6);
    expect([canvas.width, canvas.height]).toEqual([1080, 676]);
    expect(gl.viewport).toHaveBeenLastCalledWith(0, 0, 1080, 676);
    painter.resize(0, 0);
    expect([canvas.width, canvas.height]).toEqual([2, 2]);
  });

  it("draws one triangle with the frame's numbers as uniforms", () => {
    const gl = glStub();
    contextIs(gl);
    const painter = createPainter(document.createElement("canvas"))!;
    painter.resize(800, 600);

    painter.draw({ seconds: 3.5, progress: 0.4, dim: 0.25, drift: 1.5, pointer: [0.1, -0.2] });

    expect(gl.uniform2f).toHaveBeenCalledWith("uRes", 800, 600);
    expect(gl.uniform2f).toHaveBeenCalledWith("uMouse", 0.1, -0.2);
    expect(lastUniform(gl, "uTime")).toBe(3.5);
    expect(lastUniform(gl, "uP")).toBe(0.4);
    expect(lastUniform(gl, "uDim")).toBe(0.25);
    expect(lastUniform(gl, "uDrift")).toBe(1.5);
    expect(gl.drawArrays).toHaveBeenCalledWith(gl.TRIANGLES, 0, 3);
  });

  it("frees what it made, and keeps the context so the canvas can be given another painter", () => {
    const gl = glStub();
    contextIs(gl);
    const painter = createPainter(document.createElement("canvas"))!;

    painter.dispose();

    expect(gl.deleteProgram).toHaveBeenCalledTimes(1);
    expect(gl.deleteBuffer).toHaveBeenCalledTimes(1);
    expect(gl.deleteShader).toHaveBeenCalledTimes(2);
    expect(gl.getExtension).not.toHaveBeenCalled();
  });
});

describe("skyAvailable", () => {
  it("is false where a canvas cannot draw, true where it can, and asks only once", () => {
    contextIs(null);
    expect(skyAvailable()).toBe(false);

    const gl = glStub();
    const getContext = vi.fn(() => gl);
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, value: getContext });
    expect(skyAvailable()).toBe(false); // remembered: a page may only hold so many contexts

    forgetSkyProbe();
    expect(skyAvailable()).toBe(true);
    const asked = getContext.mock.calls.length;
    skyAvailable();
    skyAvailable();
    expect(getContext.mock.calls.length).toBe(asked);
  });

  it("gives the probe's context back at once", () => {
    const loseContext = vi.fn();
    const gl = glStub();
    gl.getExtension.mockImplementation(() => ({ loseContext }));
    contextIs(gl);

    skyAvailable();

    expect(loseContext).toHaveBeenCalledTimes(1);
  });
});
