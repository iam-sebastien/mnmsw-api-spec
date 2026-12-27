import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import { ADMISSION_PATH } from "./admission";
import { DRILL_PATH } from "./drill";
import { INTERVIEW_PATH } from "./interview";
import { NOTES_PATH } from "./notes";
import { INVENTORY_PATH } from "./inventory";
import { HOME_META, pageMeta } from "./pageMeta";
import { PLATFORM_PAGES } from "./platform";
import { RUN_PATH } from "./run";
import { WALKTHROUGH_PATH } from "./walkthrough";

/** Every address the app renders a page for, after aliases are resolved (App.tsx). */
const ROUTES = [
  "/", "/architecture", "/live", "/about", "/resume", "/environment", "/dashboard",
  RUN_PATH, ADMISSION_PATH, INVENTORY_PATH, DRILL_PATH, INTERVIEW_PATH, NOTES_PATH, WALKTHROUGH_PATH,
  ...PLATFORM_PAGES.map((page) => page.path),
];

describe("page titles and descriptions", () => {
  it("gives every page its own title, so two tabs or two bookmarks are never alike", () => {
    const titles = ROUTES.map((path) => pageMeta(path).title);
    expect(new Set(titles).size).toBe(ROUTES.length);
    for (const title of titles) expect(title.length, title).toBeLessThanOrEqual(60);
  });

  it("gives every page a description of one or two sentences that fits a search result", () => {
    for (const path of ROUTES) {
      const { description } = pageMeta(path);
      expect(description.length, path).toBeGreaterThan(30);
      expect(description.length, path).toBeLessThanOrEqual(160);
      expect(description, path).toMatch(/^[A-Z]/);
      expect(description, path).toMatch(/[.]$/);
    }
  });

  it("repeats the lede of a platform page rather than saying something of its own", () => {
    for (const page of PLATFORM_PAGES) {
      expect(pageMeta(page.path).description.slice(1)).toBe(page.lede.slice(1));
      expect(pageMeta(page.path).title).toBe(`${page.navLabel} | Sebastien`);
    }
  });

  it("names a route that does not exist as not found", () => {
    expect(pageMeta("/nothing-here").title).toBe("Page not found | Sebastien");
  });

  it("never claims what the site does not have, and never names a private address", () => {
    for (const path of [...ROUTES, "/nothing-here"]) {
      const { title, description } = pageMeta(path);
      for (const text of [title, description]) {
        expect(text, path).not.toMatch(/case stud|testimonial|award|years of experience|benchmark/i);
        expect(text, path).not.toMatch(/\.lab\.internal|\.ts\.net|\.svc|10\.10\.|https?:\/\//i);
      }
    }
  });

  it("matches the description that web/index.html serves to visitors and crawlers that never run the script", () => {
    const description = /<meta name="description" content="([^"]*)"/.exec(indexHtml)?.[1];
    const title = /<title>([^<]*)<\/title>/.exec(indexHtml)?.[1];
    expect(description).toBe(HOME_META.description);
    expect(title).toBe(HOME_META.title);
  });
});
