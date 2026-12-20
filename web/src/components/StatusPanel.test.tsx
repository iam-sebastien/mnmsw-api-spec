import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { GlassSurface } from "./GlassSurface";
import { StatusPanel } from "./StatusPanel";

vi.mock("liquid-glass-react", () => ({
  default: ({ children }: { children: ReactNode }) => <div data-testid="liquid-glass">{children}</div>,
}));

const webglDescriptor = Object.getOwnPropertyDescriptor(window, "WebGLRenderingContext");

afterEach(() => {
  if (webglDescriptor) Object.defineProperty(window, "WebGLRenderingContext", webglDescriptor);
  else Reflect.deleteProperty(window, "WebGLRenderingContext");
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
    render(<GlassSurface>Live surface</GlassSurface>);

    expect(screen.getByTestId("liquid-glass")).toHaveTextContent("Live surface");
  });
});
