import { describe, expect, it } from "vitest";
import { ADMISSION_REQUESTS } from "@/content/admission";
import { EVIDENCE } from "@/content/evidence";
import { PLATFORM_PAGES } from "@/content/platform";
import { RUN_PATH, RUN_TIMING } from "@/content/run";
import { pageMeta } from "@/content/pageMeta";
import { CLOSING, RUN_FRAME, TAGLINE, flightLine, tiles } from "./content";

describe("the home page's tiles", () => {
  it("has one for each page in the Evidence group, in its order, each linking there", () => {
    const all = tiles();

    expect(all.map((tile) => tile.href)).toEqual(EVIDENCE.map((link) => link.href));
    expect(all.map((tile) => tile.label)).toEqual(EVIDENCE.map((link) => link.label));
  });

  it("gives each one a figure and a caption, and no two the same figure", () => {
    const all = tiles();

    for (const tile of all) {
      expect(tile.figure.length).toBeGreaterThan(0);
      expect(tile.caption.length).toBeGreaterThan(0);
    }
    expect(new Set(all.map((tile) => tile.figure)).size).toBe(all.length);
  });

  it("repeats only what the pages it links to publish", () => {
    const byHref = Object.fromEntries(tiles().map((tile) => [tile.href, tile]));
    const kubernetes = PLATFORM_PAGES.find((page) => page.path === "/kubernetes")!;
    const cp = kubernetes.facts.find((fact) => fact.label === "Control-plane nodes")!.value;
    const workers = kubernetes.facts.find((fact) => fact.label === "Worker nodes")!.value;

    expect(byHref["/kubernetes"].figure).toBe("7 nodes");
    expect(byHref["/kubernetes"].caption).toBe(`${cp} control planes, ${workers} workers`);
    expect(Number(cp) + Number(workers)).toBe(7);
    expect(byHref["/ci-cd"].figure).toBe(RUN_TIMING.find((timing) => timing.span === "Merge to a scanned staging")!.took);
    expect(byHref["/ci-cd"].figure).toBe("1 hour 46 minutes");
    expect(byHref["/devsecops"].figure).toBe("2 of 4 refused");
    expect(byHref["/devsecops"].caption).toBe("Four requests sent to the real cluster");
    expect(ADMISSION_REQUESTS.map((request) => request.verdict).sort()).toEqual(["Admitted", "Admitted, with warnings", "Refused", "Refused"]);
    expect(byHref["/observability"].caption).toBe("Prometheus, Loki, Tempo");
    expect(byHref["/kubernetes/restore-drill"].figure).toBe("11 objects in 16 s");
  });

  it("carries no internal hostname, address or private route", () => {
    const text = JSON.stringify([tiles(), TAGLINE, flightLine(), RUN_FRAME, CLOSING]);

    expect(text).not.toMatch(/\.ts\.net|\.svc|10\.10\.|\/metrics|\/dashboard|@|\/Users\//);
  });
});

describe("the line in the sky", () => {
  it("is the CI/CD tile's own figure in a sentence, so the two cannot disagree", () => {
    const figure = tiles().find((tile) => tile.href === "/ci-cd")!.figure;

    expect(flightLine()).toBe(`Merge to a scanned staging in ${figure}`);
    expect(flightLine()).toBe("Merge to a scanned staging in 1 hour 46 minutes");
  });
});

describe("the rest of the home page's copy", () => {
  it("quotes the site's own descriptions rather than writing new claims", () => {
    expect(RUN_FRAME.caption).toBe(pageMeta(RUN_PATH).description);
    expect(RUN_FRAME.link.href).toBe(RUN_PATH);
    expect(pageMeta("/environment").description).toContain(CLOSING.body.replace(/\.$/, ""));
    expect(pageMeta("/about").description).toContain(TAGLINE);
  });
});
