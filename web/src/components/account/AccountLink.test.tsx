import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountLink } from "./AccountLink";

const mocks = vi.hoisted(() => ({ beginSignIn: vi.fn(), beginRegistration: vi.fn(), provider: vi.fn(), discover: vi.fn(), go: vi.fn() }));
vi.mock("@/library/session", () => ({ beginSignIn: mocks.beginSignIn, beginRegistration: mocks.beginRegistration }));
vi.mock("@/account/provider", () => ({ visitorProvider: mocks.provider }));
vi.mock("@/library/navigate", () => ({ go: mocks.go }));
vi.mock("@/library/oidc", async (original) => ({ ...(await original<typeof import("@/library/oidc")>()), discover: mocks.discover }));

const PROVIDER = { issuer: "https://login.idp.example/", clientId: "site-client" };

beforeEach(() => {
  for (const fn of Object.values(mocks)) fn.mockReset();
  mocks.beginSignIn.mockReturnValue(new Promise(() => {})); // the page is on its way to the provider
  mocks.beginRegistration.mockReturnValue(new Promise(() => {}));
  mocks.provider.mockResolvedValue(PROVIDER);
  mocks.discover.mockResolvedValue({});
  window.history.replaceState(null, "", "/books");
});

describe("a link to sign in or to make an account", () => {
  it("is a link to the site's own page that comes back to this page", () => {
    render(<><AccountLink way="signin">Sign in</AccountLink><AccountLink way="signup">Create account</AccountLink></>);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fbooks");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup?next=%2Fbooks");
  });

  it("goes straight to the provider's page on a plain click, for the page it is on, and says it is busy", async () => {
    render(<AccountLink way="signin">Sign in</AccountLink>);
    const link = screen.getByRole("link", { name: "Sign in" });
    expect(fireEvent.click(link)).toBe(false); // the browser's own navigation is cancelled
    await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledWith("/books", false));
    expect(link).toHaveAttribute("aria-busy", "true");
    fireEvent.click(link);
    expect(mocks.beginSignIn).toHaveBeenCalledTimes(1);
    expect(mocks.beginRegistration).not.toHaveBeenCalled();
    expect(mocks.go).not.toHaveBeenCalled();
  });

  it("goes to the provider's page for making an account from the other link", async () => {
    window.history.replaceState(null, "", "/study/git?level=advanced");
    render(<AccountLink way="signup">Create account</AccountLink>);
    fireEvent.click(screen.getByRole("link", { name: "Create account" }));
    await waitFor(() => expect(mocks.beginRegistration).toHaveBeenCalledWith("/study/git?level=advanced", false));
    expect(mocks.beginSignIn).not.toHaveBeenCalled();
  });

  it("leaves a click that means something else to the browser: a new tab, a new window, the middle button", () => {
    render(<AccountLink way="signin">Sign in</AccountLink>);
    const link = screen.getByRole("link", { name: "Sign in" });
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      expect(fireEvent.click(link, init), JSON.stringify(init)).toBe(true);
    }
    expect(mocks.beginSignIn).not.toHaveBeenCalled();
  });

  it("falls back to the site's own page, which says what is wrong, when the provider's page could not be started", async () => {
    mocks.beginSignIn.mockResolvedValue(false);
    render(<AccountLink way="signin">Sign in</AccountLink>);
    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
    await waitFor(() => expect(mocks.go).toHaveBeenCalledWith("/signin?next=%2Fbooks"));
    expect(screen.getByRole("link", { name: "Sign in" })).not.toHaveAttribute("aria-busy");
    mocks.beginSignIn.mockRejectedValue(new Error("offline"));
    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
    await waitFor(() => expect(mocks.go).toHaveBeenCalledTimes(2));
  });

  it("asks the provider to describe itself only once a person reaches for the link, not before", async () => {
    render(<AccountLink way="signin">Sign in</AccountLink>);
    await Promise.resolve();
    expect(mocks.provider).not.toHaveBeenCalled();
    fireEvent.pointerEnter(screen.getByRole("link", { name: "Sign in" }));
    await waitFor(() => expect(mocks.discover).toHaveBeenCalledWith(PROVIDER));
  });
});
