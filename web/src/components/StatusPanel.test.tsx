import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { GlassSurface } from "./GlassSurface";
import { StatusPanel } from "./StatusPanel";

vi.mock("liquid-glass-react", () => ({
  default: ({ children }: { children: ReactNode }) => <div data-testid="liquid-glass">{children}</div>,
}));

const webglDescriptor = Object.getOwnPropertyDescriptor(window, "WebGLRenderingContext");
const getContextDescriptor = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "getContext");

afterEach(() => {
  vi.restoreAllMocks();
  if (webglDescriptor) Object.defineProperty(window, "WebGLRenderingContext", webglDescriptor);
  else Reflect.deleteProperty(window, "WebGLRenderingContext");
  if (getContextDescriptor) Object.defineProperty(HTMLCanvasElement.prototype, "getContext", getContextDescriptor);
  else Reflect.deleteProperty(HTMLCanvasElement.prototype, "getContext");
});

describe("StatusPanel", () => {
  it("labels a live healthy response and its checked time", () => {
    render(<StatusPanel status="healthy" checkedAt="2026-12-19T12:00:00Z" stale={false} />);

    expect(screen.getByRole("status")).toHaveTextContent("Healthy");
    expect(screen.getByText(/checked/i)).toBeInTheDocument();
  });

  it("does not present stale data as live", () => {
    render(<StatusPanel status="healthy" checkedAt="2026-12-19T12:00:00Z" stale />);

    expect(screen.getByRole("status")).toHaveTextContent("Stale");
    expect(screen.getByRole("status")).toHaveTextContent("Healthy");
  });

  it("renders an explicit unavailable state without a green status", () => {
    render(<StatusPanel status="unavailable" checkedAt={null} stale />);

    expect(screen.getByRole("status")).toHaveTextContent("Unavailable");
    expect(screen.getByText(/no live status/i)).toBeInTheDocument();
  });

  it("uses the liquid-glass package when the browser supports WebGL", () => {
    Object.defineProperty(window, "WebGLRenderingContext", { value: function WebGLRenderingContext() {}, configurable: true });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: () => ({}), configurable: true });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 320, height: 120 } as DOMRect);
    render(<GlassSurface>Live surface</GlassSurface>);

    // The refraction is a decorative layer behind the panel; the content stays in normal flow, once.
    expect(screen.getByTestId("liquid-glass").closest("[aria-hidden='true']")).not.toBeNull();
    expect(screen.getByTestId("liquid-glass")).not.toHaveTextContent("Live surface");
    expect(screen.getAllByText("Live surface")).toHaveLength(1);
  });

  it("mounts the glass only once the panel has a measured size", () => {
    Object.defineProperty(window, "WebGLRenderingContext", { value: function WebGLRenderingContext() {}, configurable: true });
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: () => ({}), configurable: true });
    render(<GlassSurface>Unmeasured surface</GlassSurface>);

    // liquid-glass-react measures itself once at mount; mounting it at 0x0 leaves its borders as a sliver.
    expect(screen.queryByTestId("liquid-glass")).toBeNull();
    expect(screen.getByText("Unmeasured surface")).toBeInTheDocument();
  });

  it("keeps the plain panel where the liquid-glass filter is unsupported", () => {
    render(<GlassSurface className="metric">Plain surface</GlassSurface>);

    expect(screen.queryByTestId("liquid-glass")).toBeNull();
    expect(screen.getByText("Plain surface")).toHaveClass("glass-surface", "metric");
  });
});
