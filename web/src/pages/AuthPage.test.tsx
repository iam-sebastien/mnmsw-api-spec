import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "./AuthPage";

const mocks = vi.hoisted(() => ({
  provider: { value: null as Promise<{ issuer: string; clientId: string } | null> | null },
  snapshot: { value: "out" },
  beginSignIn: vi.fn(), beginRegistration: vi.fn(), endSession: vi.fn(),
}));
vi.mock("@/account/provider", () => ({ visitorProvider: () => mocks.provider.value }));
vi.mock("@/library/session", () => ({
  accountSnapshot: () => mocks.snapshot.value, subscribeAccount: () => () => undefined,
  beginSignIn: mocks.beginSignIn, beginRegistration: mocks.beginRegistration, endSession: mocks.endSession,
}));

const PROVIDER = { issuer: "https://login.idp.example/", clientId: "site-client" };
const at = (address: string) => window.history.replaceState(null, "", address);

beforeEach(() => {
  mocks.provider.value = Promise.resolve(PROVIDER);
  mocks.snapshot.value = "out";
  mocks.beginSignIn.mockReset().mockReturnValue(new Promise(() => {})); // the page is on its way to the provider
  mocks.beginRegistration.mockReset().mockReturnValue(new Promise(() => {}));
  mocks.endSession.mockReset().mockResolvedValue(undefined);
  at("/signin");
});

describe("the sign-in page", () => {
  it("goes straight to the provider, and until it has gone says what it is for, where the password is typed and what an account keeps", async () => {
    render(<AuthPage mode="signin" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Sign in to your account");
    expect(await screen.findByText("login.idp.example")).toBeInTheDocument();
    expect(screen.getByText(/never sees your password/)).toHaveTextContent("You will enter your email and password on login.idp.example");
    await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Opening the sign-in page…" })).toBeDisabled();
    expect(screen.getByRole("heading", { level: 2, name: "What an account keeps" })).toBeInTheDocument();
    expect(screen.getByText(/study files and your place in a book stay in this browser/)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "How creating an account works" })).toBeNull();
  });

  it("waits for the site to say whether it has accounts, and starts nothing until it does", async () => {
    let answer: (value: typeof PROVIDER) => void = () => {};
    mocks.provider.value = new Promise((resolve) => { answer = resolve; });
    render(<AuthPage mode="signin" />);
    expect(screen.getByRole("button", { name: "Continue to sign in" })).toBeDisabled();
    expect(screen.getByText("Checking the sign-in service…")).toBeInTheDocument();
    expect(screen.queryByText(/Accounts are/)).toBeNull();
    expect(mocks.beginSignIn).not.toHaveBeenCalled();
    await act(async () => answer(PROVIDER));
    await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledTimes(1));
  });

  it("sends the person to the provider and back to the page named by `next`, once, in place of this page in the history", async () => {
    at("/signin?next=%2Fbooks%2Fnotebook");
    const view = render(<AuthPage mode="signin" />);
    await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledTimes(1));
    expect(mocks.beginSignIn).toHaveBeenCalledWith("/books/notebook", true);
    expect(mocks.beginRegistration).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Opening the sign-in page…" })).toHaveAttribute("aria-busy", "true");
    view.rerender(<AuthPage mode="signin" />);
    expect(mocks.beginSignIn).toHaveBeenCalledTimes(1);
  });

  it("never sends anyone on to another address, or back to an account page", async () => {
    for (const next of ["https%3A%2F%2Fevil.example%2F", "%2F%2Fevil.example", "%2Fsignup"]) {
      at(`/signin?next=${next}`);
      mocks.beginSignIn.mockClear();
      const view = render(<AuthPage mode="signin" />);
      await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledWith("/", true));
      view.unmount();
    }
  });

  it("says so and lets the person try again, by hand, when the provider could not be reached or the site has none set up", async () => {
    mocks.beginSignIn.mockRejectedValueOnce(new Error("offline"));
    render(<AuthPage mode="signin" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The sign-in service could not be reached, so nothing started. Check your connection and try again.");
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus(); // the keyboard does not have to find its way back
    expect(mocks.beginSignIn).toHaveBeenCalledTimes(1);
    mocks.beginSignIn.mockResolvedValueOnce(false);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledTimes(2));
    expect(mocks.beginSignIn).toHaveBeenLastCalledWith("/", false);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Opening the sign-in page…" })).toBeDisabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("is ready for a press when the Back button brings the page back as it was left, and does not start again by itself", async () => {
    render(<AuthPage mode="signin" />);
    expect(await screen.findByRole("button", { name: "Opening the sign-in page…" })).toBeDisabled();
    const event = new Event("pageshow") as PageTransitionEvent;
    Object.defineProperty(event, "persisted", { value: true });
    act(() => void window.dispatchEvent(event));
    expect(screen.getByRole("button", { name: "Continue to sign in" })).toBeEnabled();
    expect(mocks.beginSignIn).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Continue to sign in" }));
    await waitFor(() => expect(mocks.beginSignIn).toHaveBeenCalledTimes(2));
  });

  it("links to the other page and keeps where the person came from", async () => {
    at("/signin?next=%2Fprogress");
    render(<AuthPage mode="signin" />);
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/signup?next=%2Fprogress");
  });
});

describe("the create account page", () => {
  it("goes straight to the provider's page for making an account, and links back to signing in", async () => {
    at("/signup?next=%2Fprogress");
    render(<AuthPage mode="signup" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Create your account");
    expect(await screen.findByText(/You will choose your email and password on/)).toHaveTextContent("login.idp.example");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fprogress");
    await waitFor(() => expect(mocks.beginRegistration).toHaveBeenCalledWith("/progress", true));
    expect(mocks.beginSignIn).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Opening the sign-up page…" })).toBeDisabled();
  });

  it("is not a copy of the sign-in page: it walks through the three steps of making an account", async () => {
    render(<AuthPage mode="signup" />);
    const steps = await screen.findByRole("list", { name: "How creating an account works" });
    expect(within(steps).getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent)).toEqual([
      "Choose an email and a password", "Come straight back", "Keep your work",
    ]);
    expect(within(steps).getByText("login.idp.example")).toBeInTheDocument();
  });
});

describe("a site with no accounts, and a browser that is signed in", () => {
  it("says accounts are not open, and offers no way to sign in", async () => {
    mocks.provider.value = Promise.resolve(null);
    render(<AuthPage mode="signup" />);
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Accounts are not open");
    expect(screen.getByRole("link", { name: "Back to the home page" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("button", { name: /Continue/ })).toBeNull();
    expect(screen.queryByText("What an account keeps")).toBeNull();
    expect(mocks.beginRegistration).not.toHaveBeenCalled();
  });

  it("tells a signed-in browser so, carries on to the page named by `next`, and signs out", async () => {
    at("/signin?next=%2Fbooks");
    mocks.snapshot.value = "in:ada";
    render(<AuthPage mode="signin" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("You are signed in");
    expect(screen.getByText("Signed in as ada.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/books");
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    await waitFor(() => expect(mocks.endSession).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("button", { name: /Continue to/ })).toBeNull();
    expect(mocks.beginSignIn).not.toHaveBeenCalled();
  });

  it("does not know the name until a page has asked the provider, and still says so", () => {
    mocks.snapshot.value = "in:";
    render(<AuthPage mode="signup" />);
    expect(screen.getByText("This browser is signed in.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue to the home page" })).toHaveAttribute("href", "/");
  });
});
