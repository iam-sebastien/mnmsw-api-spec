import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RouteFallback } from "./RouteFallback";

// The stylesheet and the app, as text: the footer rule is CSS, which jsdom does not apply.
const app = readFileSync("src/App.tsx", "utf8");
const navigation = readFileSync("src/styles/navigation.css", "utf8");

describe("RouteFallback", () => {
  it("is a status message that marks the frame as still loading", () => {
    render(<RouteFallback>Loading…</RouteFallback>);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading…");
    expect(status).toHaveAttribute("data-route-loading");
    expect(status.tagName).toBe("MAIN");
  });

  it("keeps the footer out of the frame while it shows (a footer under one line moves when the page arrives)", () => {
    expect(navigation).toMatch(/\.site-frame:has\(\[data-route-loading\]\)\s*>\s*\.site-footer\s*\{\s*display:\s*none/);
  });

  it("is the only loading message in App: no page falls back to a bare status main that would leave the footer showing", () => {
    expect(app).not.toMatch(/role="status"/);
    expect((app.match(/<Suspense fallback=\{<RouteFallback/g) ?? []).length).toBe(4);
    expect(app).not.toMatch(/<Suspense fallback=\{<main/);
  });
});
