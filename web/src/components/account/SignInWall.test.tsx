import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SignInWall } from "./SignInWall";

vi.mock("@/library/session", () => ({ beginSignIn: vi.fn(), beginRegistration: vi.fn() }));
vi.mock("@/account/provider", () => ({ visitorProvider: vi.fn() }));

describe("the wall in front of the Books and the interview questions", () => {
  it("names the section, offers both ways in and says where the password is typed", () => {
    window.history.replaceState(null, "", "/study/git");
    render(<SignInWall section="study" access="sign-in" />);
    expect(screen.getByRole("heading", { level: 1, name: "Sign in to open the interview questions" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fstudy%2Fgit");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup?next=%2Fstudy%2Fgit");
    expect(screen.getByText(/typed on the sign-in provider's page, never on this site/)).toBeInTheDocument();
    // What is behind the sign-in is said with this site's own counts, and nothing is shown of it.
    expect(screen.getByRole("region", { name: "What is behind the sign-in" })).toHaveTextContent(/questions in \d+ books, each with an answer/);
  });

  it("says why the person is asked again when it is given a note", () => {
    render(<SignInWall section="books" access="sign-in" note="Your sign-in has ended. Sign in again to go on reading." />);
    expect(screen.getByText("Your sign-in has ended. Sign in again to go on reading.")).toBeInTheDocument();
  });

  it("only says it is checking, and shows no way in yet, until the sign-in is known", () => {
    render(<SignInWall section="books" access="checking" />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your sign-in…");
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("is closed, with no sign-in to offer, where the site has no provider", () => {
    render(<SignInWall section="study" access="closed" />);
    expect(screen.getByRole("heading", { level: 1, name: "This part is closed for now" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Sign in|Create account/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to the home page" })).toHaveAttribute("href", "/");
  });
});
