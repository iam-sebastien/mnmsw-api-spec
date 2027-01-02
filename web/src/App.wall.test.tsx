import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetAccountsAnswer } from "@/account/enabled";
import { forgetResumedSession } from "@/library/session";
import { signInForTest, signOutForTest } from "@/test/signedIn";
import { endGatedServer, stubGatedFetch, stubGatedServer } from "@/test/gatedServer";
import { App } from "./App";

// The real sign-in code and the real routes: a browser either holds a sign-in (test/signedIn.ts) or it does not.
const CONFIG = { accounts: true, visitor_issuer: "https://login.idp.example/", visitor_client_id: "site-client" };
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function server(accounts: boolean) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const address = String(input);
    if (address === "/api/config") return accounts ? answer(CONFIG) : answer({ accounts: false });
    return new Response("{}", { status: 500 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const at = (path: string) => window.history.replaceState({}, "", path);
const addresses = (fetchMock: ReturnType<typeof server>) => fetchMock.mock.calls.map(([input]) => String(input));

beforeEach(() => {
  forgetAccountsAnswer();
  forgetResumedSession();
  signOutForTest();
});
afterEach(() => {
  endGatedServer();
  forgetAccountsAnswer();
  forgetResumedSession();
  signOutForTest();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  at("/");
});

describe("the Books, the interview questions and Explore environment", () => {
  it("open only to someone signed in: anyone else gets the wall, in the site's frame, for every page and reader of the two", async () => {
    const fetchMock = server(true);
    for (const [path, heading] of [
      ["/books", "Sign in to open the books"],
      ["/books/some-book", "Sign in to open the books"],
      ["/study", "Sign in to open the interview questions"],
      ["/study/terraform", "Sign in to open the interview questions"],
      ["/study/git/book", "Sign in to open the interview questions"],
    ] as const) {
      at(path);
      const { container, unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: heading }), path).toBeInTheDocument();
      expect(container.querySelector(".site-header"), path).not.toBeNull();
      expect(container.querySelector(".site-footer"), path).not.toBeNull();
      // Both ways in come back to this very page.
      const wall = within(screen.getByRole("main"));
      expect(wall.getByRole("link", { name: "Sign in" }), path).toHaveAttribute("href", `/signin?next=${encodeURIComponent(path)}`);
      expect(wall.getByRole("link", { name: "Create account" }), path).toHaveAttribute("href", `/signup?next=${encodeURIComponent(path)}`);
      unmount();
    }
    // Nothing of the library is asked for, and no page of the two was even loaded, until there is a sign-in.
    expect(addresses(fetchMock).filter((address) => address.startsWith("/api/library"))).toEqual([]);
  });

  it("keep Explore environment behind the sign-in too, whichever of its addresses is used, and come back to it", async () => {
    server(true);
    for (const path of ["/environment", "/environment/", "/hiring"]) {
      at(path);
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: "Sign in to explore the environment" }), path).toBeInTheDocument();
      const wall = within(screen.getByRole("main"));
      // The four services are named, but not offered: no link to any of them is on the page.
      expect(wall.getByText(/Argo CD, Jenkins, Grafana, Homepage/), path).toBeInTheDocument();
      expect(wall.queryByRole("link", { name: /argo|jenkins|grafana|homepage/i }), path).toBeNull();
      expect(document.querySelector('a[href*="lab.internal"]'), path).toBeNull();
      expect(wall.getByRole("link", { name: "Sign in" }), path).toHaveAttribute("href", `/signin?next=${encodeURIComponent(path)}`);
      expect(wall.getByRole("link", { name: "Create account" }), path).toHaveAttribute("href", `/signup?next=${encodeURIComponent(path)}`);
      unmount();
    }
  });

  it("show Explore environment to someone who is signed in, with the four services linked from the addresses the server sends", async () => {
    const fetchMock = stubGatedServer();
    at("/environment");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Explore the running platform." })).toBeInTheDocument();
    const links = await within(screen.getByRole("list", { name: "Services you can open after signing in" })).findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://argocd.lab.internal/", "https://jenkins.lab.internal/", "https://grafana.lab.internal/", "https://homepage.lab.internal/",
    ]);
    expect(addresses(fetchMock).filter((address) => address.startsWith("/api/environment"))).toEqual(["/api/environment/services"]);
  });

  it("ask the server for no address while nobody is signed in: the wall has none, and the page's script holds none", async () => {
    const fetchMock = server(true);
    at("/environment");
    const { container } = render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in to explore the environment" })).toBeInTheDocument();
    expect(addresses(fetchMock).filter((address) => address.startsWith("/api/environment"))).toEqual([]);
    expect(container.innerHTML).not.toMatch(/lab\.internal/);
  });

  it("bring the wall back, saying the sign-in ended, when the server refuses the token on Explore environment", async () => {
    stubGatedServer();
    stubGatedFetch("a-token-this-browser-does-not-hold");
    at("/environment");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in to explore the environment" })).toBeInTheDocument();
    expect(screen.getByText(/Your sign-in has ended\. Sign in again to go on reading/)).toBeInTheDocument();
    expect(document.querySelector('a[href*="lab.internal"]')).toBeNull();
  });

  it("say so, and offer no way in, when this site is not taking sign-ins", async () => {
    server(false);
    at("/study");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "This part is closed for now" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Create account" })).toBeNull();
    expect(screen.getByRole("link", { name: "Back to the home page" })).toHaveAttribute("href", "/");
  });

  it("open to someone who is signed in, with no wall", async () => {
    server(true);
    signInForTest();
    for (const [path, heading] of [["/study", "DevOps & Cloud Interview Questions"], ["/study/terraform", "Terraform & IaC interview questions"], ["/books", "Books"]] as const) {
      at(path);
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: heading }), path).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Create account" }), path).toBeNull();
      unmount();
    }
  });

  it("leave the visitor's own notes and progress open to everyone", async () => {
    server(true);
    for (const [path, heading] of [["/progress", "Your progress."], ["/books/notebook", "Your notes."], ["/skills", "Skills"]] as const) {
      at(path);
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: heading }), path).toBeInTheDocument();
      unmount();
    }
  });

  it("are closed in a saved copy of the site: it has no accounts, no library and no questions to send", async () => {
    vi.stubEnv("MODE", "snapshot");
    const fetchMock = server(false);
    for (const path of ["/study", "/study/git", "/study/git/book", "/books", "/books/some-book"]) {
      at(path);
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: "This part is closed for now" }), path).toBeInTheDocument();
      unmount();
    }
    // Every other page is as it was, Explore environment included (a saved copy names the services and links to no address), and nothing was asked of a server for any of it.
    at("/environment");
    const environment = render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Explore the running platform." })).toBeInTheDocument();
    environment.unmount();
    at("/skills");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Skills" })).toBeInTheDocument();
    expect(addresses(fetchMock).filter((address) => address.startsWith("/api/study") || address.startsWith("/api/library"))).toEqual([]);
  });

  it("bring the wall back, saying the sign-in ended, when the server stops accepting the visitor's sign-in while a page is open", async () => {
    stubGatedServer();
    stubGatedFetch("a-token-this-browser-does-not-hold"); // the server no longer accepts the token this browser holds
    at("/study/git");
    render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in to open the interview questions" })).toBeInTheDocument();
    expect(screen.getByText(/Your sign-in has ended\. Sign in again to go on reading/)).toBeInTheDocument();
    // The wall is the way back in; the bar no longer says someone is signed in.
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fstudy%2Fgit");
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
});
