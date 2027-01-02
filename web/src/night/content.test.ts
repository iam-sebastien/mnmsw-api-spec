import { describe, expect, it } from "vitest";
import { pageMeta } from "@/content/pageMeta";
import { CLOSING, TAGLINE } from "./content";

describe("the home page's copy", () => {
  it("carries no internal hostname, address or private route", () => {
    const text = JSON.stringify([TAGLINE, CLOSING]);

    expect(text).not.toMatch(/\.ts\.net|\.svc|10\.10\.|\/metrics|\/dashboard|@|\/Users\//);
  });

  it("quotes the site's own descriptions rather than writing new claims", () => {
    expect(pageMeta("/environment").description).toContain(CLOSING.body.replace(/\.$/, ""));
    expect(pageMeta("/about").description).toContain(TAGLINE);
  });
});
