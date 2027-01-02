import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeader } from "../SiteHeader";
import { AccountControls } from "./AccountControls";

const mocks = vi.hoisted(() => ({ enabled: { value: true }, snapshot: { value: "out" }, endSession: vi.fn() }));
vi.mock("@/account/enabled", () => ({ useAccountsEnabled: () => mocks.enabled.value }));
vi.mock("@/library/session", () => ({
  accountSnapshot: () => mocks.snapshot.value,
  subscribeAccount: () => () => undefined,
  endSession: mocks.endSession,
}));

beforeEach(() => {
  mocks.enabled.value = true;
  mocks.snapshot.value = "out";
  mocks.endSession.mockReset().mockResolvedValue(undefined);
  window.history.replaceState(null, "", "/skills");
});

describe("Sign in and Create account in the bar", () => {
  it("shows nothing at all until the site offers accounts", () => {
    mocks.enabled.value = false;
    const { container } = render(<AccountControls />);
    expect(container).toBeEmptyDOMElement();
  });

  it("offers both to a visitor who has not signed in, as links to the site's own pages that come back to the page they are on", () => {
    window.history.replaceState(null, "", "/books/notebook?q=kubernetes");
    render(<AccountControls />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fbooks%2Fnotebook%3Fq%3Dkubernetes");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup?next=%2Fbooks%2Fnotebook%3Fq%3Dkubernetes");
  });

  it("leaves `next` out on the home page, where coming back there is the default", () => {
    window.history.replaceState(null, "", "/");
    render(<AccountControls />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup");
  });

  it("marks the page it is on, and keeps where the person came from when they move between the two", () => {
    window.history.replaceState(null, "", "/signin?next=%2Fprogress");
    render(<AccountControls />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Create account" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup?next=%2Fprogress");
  });

  it("shows who is signed in, and signs out", async () => {
    mocks.snapshot.value = "in:ada";
    render(<AccountControls />);
    expect(screen.getByText("ada")).toBeInTheDocument();
    expect(screen.getByText("ada").parentElement).toHaveTextContent("Signed in as ada");
    expect(screen.getByText("ada").parentElement).toHaveAttribute("title", "Signed in as ada");
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(mocks.endSession).toHaveBeenCalledTimes(1));
  });

  it("says only that this browser is signed in until a page has asked the provider who", () => {
    mocks.snapshot.value = "in:";
    const { container } = render(<AccountControls />);
    expect(container.querySelector(".nav-who")).toHaveTextContent(/^Signed inSigned in$/);
    expect(container.querySelector(".nav-who__name")).toHaveAttribute("aria-hidden", "true");
  });
});

describe("the bar", () => {
  it("has the links among its others when accounts are on", () => {
    vi.stubGlobal("matchMedia", undefined);
    render(<SiteHeader activePath="/skills" reducedMotion />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fskills");
    expect(screen.queryByRole("alert")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("has none of it when accounts are off, and none on the private dashboard", () => {
    vi.stubGlobal("matchMedia", undefined);
    mocks.enabled.value = false;
    const off = render(<SiteHeader activePath="/skills" reducedMotion />);
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    off.unmount();
    mocks.enabled.value = true;
    render(<SiteHeader activePath="/dashboard" reducedMotion privateView />);
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    vi.unstubAllGlobals();
  });
});
