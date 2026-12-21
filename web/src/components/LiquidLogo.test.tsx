import { render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrandMark, LiquidLogo } from "./LiquidLogo";

const state = vi.hoisted(() => ({ webgl2: true, fail: false, props: {} as Record<string, unknown> }));

vi.mock("../hooks/useMotion", () => ({ webgl2Available: () => state.webgl2 }));
vi.mock("../effects/liquid-logo/LiquidMetalCanvas", () => ({
  LiquidMetalCanvas: (props: { onUnavailable?: () => void } & Record<string, unknown>) => {
    state.props = props;
    useEffect(() => {
      if (state.fail) props.onUnavailable?.();
    }, [props]);
    return <canvas data-testid="liquid-canvas" />;
  },
}));

describe("BrandMark", () => {
  beforeEach(() => {
    state.webgl2 = true;
    state.fail = false;
    state.props = {};
  });

  it("draws the static SVG mark unless asked for the live effect", () => {
    const { container } = render(<BrandMark />);

    expect(container.querySelector(".brand-mark")).toHaveAttribute("data-mode", "static");
    expect(container.querySelector("svg path")).toBeInTheDocument();
    expect(screen.queryByTestId("liquid-canvas")).toBeNull();
  });

  it("renders the liquid-metal canvas when live and WebGL2 is available", () => {
    const { container } = render(<BrandMark live size={200} />);

    expect(container.querySelector(".brand-mark")).toHaveAttribute("data-mode", "liquid");
    expect(screen.getByTestId("liquid-canvas")).toBeInTheDocument();
    // Texture resolution follows the rendered size, within bounds.
    expect(state.props).toMatchObject({ size: 200, textureSize: 260, animate: true });
    // It plays for under five seconds on its own (WCAG 2.2.2), then holds still until pointed at or focused.
    expect(state.props.playForMs).toBeLessThan(5000);
  });

  it("draws a still frame with reduced motion", () => {
    render(<BrandMark live reducedMotion size={20} />);

    expect(state.props).toMatchObject({ animate: false, textureSize: 128 });
  });

  it("falls back to the SVG without WebGL2", () => {
    state.webgl2 = false;
    const { container } = render(<BrandMark live />);

    expect(container.querySelector(".brand-mark")).toHaveAttribute("data-mode", "static");
  });

  it("falls back to the SVG when the shader cannot run", () => {
    state.fail = true;
    const { container } = render(<BrandMark live />);

    expect(container.querySelector(".brand-mark")).toHaveAttribute("data-mode", "static");
    expect(screen.queryByTestId("liquid-canvas")).toBeNull();
  });
});

describe("LiquidLogo", () => {
  it("names the site once for assistive technology and hides the mark", () => {
    const { container } = render(<LiquidLogo active reducedMotion={false} />);

    expect(screen.getByLabelText("Platform Engineering Lab")).toBeInTheDocument();
    expect(container.querySelector(".brand-mark")).toHaveAttribute("aria-hidden", "true");
    expect(state.props).toMatchObject({ size: 34 });
  });
});
