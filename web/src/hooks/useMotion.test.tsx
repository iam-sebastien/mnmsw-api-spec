import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY, useLiteMedia, useReducedMotion, webglAvailable } from "./useMotion";

const connectionDescriptor = Object.getOwnPropertyDescriptor(navigator, "connection");
const webglDescriptor = Object.getOwnPropertyDescriptor(window, "WebGLRenderingContext");
const memoryDescriptor = Object.getOwnPropertyDescriptor(navigator, "deviceMemory");
const matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
const getContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");

afterEach(() => {
  if (connectionDescriptor) Object.defineProperty(navigator, "connection", connectionDescriptor);
  else Reflect.deleteProperty(navigator, "connection");
  if (webglDescriptor) Object.defineProperty(window, "WebGLRenderingContext", webglDescriptor);
  else Reflect.deleteProperty(window, "WebGLRenderingContext");
  if (memoryDescriptor) Object.defineProperty(navigator, "deviceMemory", memoryDescriptor);
  else Reflect.deleteProperty(navigator, "deviceMemory");
  if (matchMediaDescriptor) Object.defineProperty(window, "matchMedia", matchMediaDescriptor);
  else Reflect.deleteProperty(window, "matchMedia");
  if (getContextDescriptor) Object.defineProperty(HTMLCanvasElement.prototype, "getContext", getContextDescriptor);
  else Reflect.deleteProperty(HTMLCanvasElement.prototype, "getContext");
});

describe("motion and rendering capability", () => {
  it("fails closed when motion preferences are unavailable", () => {
    Reflect.deleteProperty(window, "matchMedia");
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(true);
  });

  it("tracks changes to prefers-reduced-motion", () => {
    let onChange: (() => void) | undefined;
    let matches = false;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn(() => ({
        get matches() { return matches; },
        addEventListener: (_name: string, handler: () => void) => { onChange = handler; },
        removeEventListener: vi.fn(),
      })),
    });
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);

    act(() => {
      matches = true;
      onChange?.();
    });
    expect(result.current).toBe(true);
  });

  it("requires WebGL, sufficient memory, and a non-mobile viewport for the 3D canvas", () => {
    Object.defineProperty(window, "WebGLRenderingContext", { value: function WebGLRenderingContext() {}, configurable: true });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: () => ({}), configurable: true });
    Object.defineProperty(navigator, "deviceMemory", { value: 8, configurable: true });
    Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false }), configurable: true });
    expect(webglAvailable()).toBe(true);

    Object.defineProperty(navigator, "deviceMemory", { value: 2, configurable: true });
    expect(webglAvailable()).toBe(false);

    Object.defineProperty(navigator, "deviceMemory", { value: 8, configurable: true });
    Object.defineProperty(window, "matchMedia", { value: () => ({ matches: true }), configurable: true });
    expect(webglAvailable()).toBe(false);
  });

  it("falls back when the browser exposes WebGL but cannot create a context", () => {
    Object.defineProperty(window, "WebGLRenderingContext", { value: function WebGLRenderingContext() {}, configurable: true });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: () => null, configurable: true });
    expect(webglAvailable()).toBe(false);
  });
});

describe("when to leave out the large background clips", () => {
  function phoneWindow(phone: boolean) {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        matches: phone && query === PHONE_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
      }),
    });
  }
  function connection(value?: { saveData?: boolean; effectiveType?: string }) {
    if (value) Object.defineProperty(navigator, "connection", { value, configurable: true });
    else Reflect.deleteProperty(navigator, "connection");
  }

  it("keeps the clips on a desktop window, with a good connection or one the browser does not report", () => {
    phoneWindow(false);
    connection();
    expect(renderHook(() => useLiteMedia()).result.current).toBe(false);
    connection({ saveData: false, effectiveType: "4g" });
    expect(renderHook(() => useLiteMedia()).result.current).toBe(false);
  });

  it("leaves them out on a phone-width window, whatever the connection", () => {
    phoneWindow(true);
    connection({ saveData: false, effectiveType: "4g" });
    expect(renderHook(() => useLiteMedia()).result.current).toBe(true);
  });

  it("leaves them out when the visitor has asked for less data", () => {
    phoneWindow(false);
    connection({ saveData: true, effectiveType: "4g" });
    expect(renderHook(() => useLiteMedia()).result.current).toBe(true);
  });

  it.each(["slow-2g", "2g", "3g"])("leaves them out on a %s connection", (effectiveType) => {
    phoneWindow(false);
    connection({ saveData: false, effectiveType });
    expect(renderHook(() => useLiteMedia()).result.current).toBe(true);
  });

  it("follows the window when it crosses the phone width", () => {
    let phone = false;
    let onChange: (() => void) | undefined;
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({
        get matches() { return phone && query === PHONE_QUERY; }, media: query,
        addEventListener: (_name: string, handler: () => void) => { onChange = handler; }, removeEventListener: vi.fn(),
      }),
    });
    connection();
    const { result } = renderHook(() => useLiteMedia());
    expect(result.current).toBe(false);

    act(() => { phone = true; onChange?.(); });
    expect(result.current).toBe(true);
  });
});
