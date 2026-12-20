import { render } from "@testing-library/react";
import { ShaderChunk } from "three";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import HeroGradientCanvas from "./HeroGradientCanvas";

const received = vi.hoisted(() => ({ canvas: {} as Record<string, unknown>, gradient: {} as Record<string, unknown> }));

vi.mock("@shadergradient/react", () => ({
  ShaderGradientCanvas: ({ children, ...props }: { children: ReactNode }) => {
    received.canvas = props;
    return <div data-testid="gradient-canvas">{children}</div>;
  },
  ShaderGradient: (props: Record<string, unknown>) => {
    received.gradient = props;
    return null;
  },
}));

describe("HeroGradientCanvas", () => {
  it("patches three.js before ShaderGradient compiles its shaders", () => {
    expect((ShaderChunk as unknown as Record<string, string>).encodings_fragment).toBeTypeOf("string");
  });

  it("renders a light, local-only gradient", () => {
    const { getByTestId } = render(<HeroGradientCanvas />);

    expect(getByTestId("gradient-canvas")).toBeInTheDocument();
    // "env" lighting downloads HDR files from a third-party host, which the CSP blocks; "3d" lighting is local.
    expect(received.gradient).toMatchObject({ lightType: "3d", grain: "off", control: "props" });
    expect(received.canvas).toMatchObject({ pixelDensity: 1, powerPreference: "low-power", pointerEvents: "none" });
  });
});
