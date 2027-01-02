import { afterEach, describe, expect, it } from "vitest";
import { accountHref, afterSignIn, isAccountPage, nextOf } from "./links";

const at = (address: string) => window.history.replaceState(null, "", address);
afterEach(() => at("/"));

describe("where a person goes after signing in", () => {
  it("is a path on this site, and nothing else", () => {
    expect(afterSignIn("/books/notebook?q=a")).toBe("/books/notebook?q=a");
    for (const bad of ["https://evil.example/", "//evil.example", "/\\evil.example", "javascript:alert(1)", "books", "", null, undefined, 5]) {
      expect(afterSignIn(bad)).toBe("/");
    }
  });

  it("is never one of the two account pages themselves, which would leave a signed-in person looking at a sign-in page", () => {
    for (const page of ["/signin", "/signup", "/signin/", "/signin?next=/books", "/signup#x"]) expect(afterSignIn(page)).toBe("/");
    expect(afterSignIn("/signing-off")).toBe("/signing-off");
    expect(isAccountPage("/signin?next=%2Fbooks")).toBe(true);
    expect(isAccountPage("/signin-help")).toBe(false);
  });

  it("is read from `?next=` and made safe the same way", () => {
    expect(nextOf("?next=%2Fprogress")).toBe("/progress");
    expect(nextOf("?next=https%3A%2F%2Fevil.example%2F")).toBe("/");
    expect(nextOf("?next=%2F%2Fevil.example")).toBe("/");
    expect(nextOf("?next=%2Fsignup")).toBe("/");
    expect(nextOf("")).toBe("/");
  });
});

describe("the address of the sign-in and sign-up pages", () => {
  it("names the page the person is on, so they come back to it", () => {
    at("/progress#paths");
    expect(accountHref("/signin")).toBe("/signin?next=%2Fprogress");
    at("/books/notebook?q=a%20b");
    expect(accountHref("/signup")).toBe("/signup?next=%2Fbooks%2Fnotebook%3Fq%3Da%2520b");
  });

  it("leaves `next` out on the home page", () => {
    at("/");
    expect(accountHref("/signin")).toBe("/signin");
  });

  it("keeps the page's own `next` when it is built on one of the two pages, and drops one that is not safe", () => {
    at("/signin?next=%2Fprogress");
    expect(accountHref("/signup")).toBe("/signup?next=%2Fprogress");
    at("/signup?next=https%3A%2F%2Fevil.example%2F");
    expect(accountHref("/signin")).toBe("/signin");
  });
});
