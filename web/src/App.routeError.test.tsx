import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signInForTest, signOutForTest } from "@/test/signedIn";
import { App } from "./App";

// A page that throws while it draws (mocked in place of the lazy study pages, so the test goes through the real lazy import and the real App).
vi.mock("./pages/StudyRoutes", () => ({
  default: () => {
    throw new Error("the page broke");
  },
}));

beforeEach(() => {
  signInForTest(); // the study pages open only to someone signed in
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  signOutForTest();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("a routed page that throws", () => {
  it("is replaced by a plain message, and the navigation and footer stay, so every other page is one click away", async () => {
    window.history.replaceState({}, "", "/study");
    render(<App />);
    expect(await screen.findByRole("alert")).toHaveTextContent("This page did not load.");
    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(navigation).getByRole("link", { name: "Books" })).toHaveAttribute("href", "/books");
    expect(screen.getByRole("link", { name: "Reload this page" })).toHaveAttribute("href", "/study");
    expect(document.querySelector("footer.site-footer")).not.toBeNull();
  });

  it("does not affect a page that does not throw", async () => {
    window.history.replaceState({}, "", "/skills");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
