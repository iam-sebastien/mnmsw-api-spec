import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import mono from "./assets/bashdojo-mark-mono.svg?raw";
import { BRAND } from "./brand";
import { BrandMark, Wordmark } from "./BrandLogo";

const doc = new DOMParser().parseFromString(mono, "image/svg+xml");

describe("the mark", () => {
  it("draws exactly what the approved mono file draws: the ring, the prompt and the cursor", () => {
    const { container } = render(<BrandMark />);
    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe(doc.documentElement.getAttribute("viewBox"));
    expect(svg.querySelector("path")!.getAttribute("d")).toBe(doc.querySelector("path")!.getAttribute("d"));
    const prompt = doc.querySelector("polyline")!;
    const ours = svg.querySelector("polyline")!;
    for (const name of ["points", "stroke-width", "stroke-linecap", "stroke-linejoin"]) {
      expect(ours.getAttribute(name), name).toBe(prompt.getAttribute(name));
    }
    const cursor = doc.querySelector("rect")!;
    const rect = svg.querySelector("rect")!;
    for (const name of ["x", "y", "width", "height", "rx"]) expect(rect.getAttribute(name), name).toBe(cursor.getAttribute(name));
  });

  it("takes its ink from the text colour and its cursor from --brand-accent, never a colour of its own", () => {
    const { container } = render(<BrandMark />);
    const shapes = [...container.querySelectorAll("path, polyline, rect")];
    expect(shapes.map((shape) => shape.getAttribute("fill") ?? shape.getAttribute("stroke")).filter(Boolean)).not.toContain(expect.stringMatching(/^#/));
    expect(container.querySelector("rect")).toHaveClass("brand-mark__cursor");
  });

  it("is decoration beside the name, and a labelled image where it stands alone", () => {
    const { container, rerender } = render(<BrandMark />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    rerender(<BrandMark title={BRAND.name} />);
    expect(screen.getByRole("img", { name: BRAND.name })).toBeInTheDocument();
  });
});

describe("the wordmark", () => {
  it("is the name as live text: the first part plain and the rest in the accent, with any ending plain again", () => {
    const { container } = render(<Wordmark />);
    expect(container.textContent).toBe(BRAND.name);
    expect(container.querySelector(".wordmark__accent")).toHaveTextContent(BRAND.accent);
    expect(container.querySelector(".wordmark")!.firstChild!.textContent).toBe(BRAND.plain);
    expect(container.querySelector(".wordmark")!.lastChild!.textContent).toBe(BRAND.suffix || BRAND.accent);
  });

  it("is text and not a link to an address: the ending is never turned into a URL", () => {
    const { container } = render(<Wordmark />);
    expect(container.querySelector("a")).toBeNull();
  });
});
