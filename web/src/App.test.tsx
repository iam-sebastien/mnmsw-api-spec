import { BRAND, pageTitle } from "@/brand/brand";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubGatedFetch } from "./test/gatedServer";
import { App, resolveRoute } from "./App";
import { pageMeta } from "./content/pageMeta";
import { book, jsonAnswer, shelfOf, viewOf } from "./library/fixtures";

// The Books and the interview questions open only to someone signed in (App.wall.test.tsx goes through the real sign-in); here every visit is by one.
const session = vi.hoisted(() => ({ resumeSession: vi.fn() }));
vi.mock("./library/session", () => ({ resumeSession: session.resumeSession, beginSignIn: vi.fn(), endSession: vi.fn(), forgetSession: vi.fn(),
  hasSignedInBefore: vi.fn().mockReturnValue(false),
  accountSnapshot: vi.fn().mockReturnValue("out"),
  subscribeAccount: vi.fn().mockReturnValue(() => undefined),
  beginRegistration: vi.fn() }));

beforeEach(() => {
  session.resumeSession.mockResolvedValue({ token: async () => "tok", subject: "test|ada", name: "Ada" });
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});


describe(`${BRAND.name} application routes`, () => {
  it("gives each page its own tab title and description, also when it is reached through an older address", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    const description = () => document.head.querySelector('meta[name="description"]')?.getAttribute("content");

    for (const [path, title, sentence] of [
      ["/skills", pageTitle("Skills"), /^The tools that DevOps, SRE and platform work run on/],
      ["/hiring", pageTitle("Explore environment"), /real services/i],
      ["/architecture", pageTitle("Page not found"), /not part of the lab/],
      ["/flow", pageTitle("Page not found"), /not part of the lab/],
      ["/kubernetes", pageTitle("Page not found"), /not part of the lab/],
      ["/ci-cd/run", pageTitle("Page not found"), /not part of the lab/],
      ["/devsecops/admission", pageTitle("Page not found"), /not part of the lab/],
      ["/kubernetes/inventory", pageTitle("Page not found"), /not part of the lab/],
      ["/interview-qa", pageTitle("Page not found"), /not part of the lab/],
      ["/not-a-page", pageTitle("Page not found"), /not part of the lab/],
    ] as const) {
      window.history.replaceState({}, "", path);
      const { unmount } = render(<App />);
      expect(document.title, path).toBe(title);
      expect(description(), path).toMatch(sentence);
      unmount();
    }
    // One description tag is kept up to date, not one added per page.
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1);
  });


  it("serves the home page at the home address and its old alias, in the same frame as every other page, and asks for the status once per visit", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal("fetch", fetcher);

    for (const path of ["/", "/portfolio"]) {
      window.history.replaceState({}, "", path);
      const { container, unmount } = render(<App />);

      const headings = await screen.findAllByRole("heading", { level: 1 });
      expect(headings.map((heading) => heading.textContent), path).toEqual(["I build, ship, run and manage a 7-node Kubernetes platform for DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering and SRE Engineering."]);
      expect(container.querySelector(".site-header"), path).not.toBeNull();
      expect(screen.getByRole("navigation", { name: "Primary navigation" }), path).toBeInTheDocument();
      // The page's own sections; the foot has three column headings of its own (components/SiteFooter.tsx).
      expect(within(container.querySelector("main") as HTMLElement).getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent), path).toEqual([
        "Open the real platform",
      ]);
      expect(container.querySelector("footer"), path).not.toBeNull();
      // The sky is behind the page, once, and it is not announced.
      expect(container.querySelectorAll("canvas.night-sky--fixed"), path).toHaveLength(1);
      unmount();
    }
    // One request per visit, made by the app for the whole page (the saved-copy notice and the pages that draw the status read its answer; the home page itself no longer shows it).
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/api/public/status", "/api/public/status"]);
  });

  it("puts the same sky behind the other public pages, and no photograph", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/about");

    const { container } = render(<App />);

    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(container.querySelectorAll("canvas.night-sky--fixed")).toHaveLength(1);
    expect(container.innerHTML).not.toMatch(/eagle-ground|eagle-flight|haze\.webp/);
  });

  it("serves the interview page at /interview, in the same frame as every other page, with its own title", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/interview");

    const { container } = render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Questions an interviewer would ask about this platform" })).toBeInTheDocument();
    expect(container.querySelector(".site-header")).not.toBeNull();
    expect(container.querySelector(".site-footer")).not.toBeNull();
    expect(container.querySelectorAll("canvas.night-sky--fixed")).toHaveLength(1);
    expect(container.querySelectorAll("details").length).toBeGreaterThan(30);
    expect(document.title).toBe(pageMeta("/interview").title);
  });

  it("serves the study pages in the same frame, loaded on first use, each with its own title, and /notes as Books, with the notebook under it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    for (const [path, heading] of [
      ["/study", "DevOps & Cloud Interview Questions"],
      ["/study/terraform", "Terraform & IaC interview questions"],
      ["/progress", "Your progress."],
      ["/notes", "Books"],
      ["/books", "Books"],
      ["/books/notebook", "Your notes."],
      ["/study/", "DevOps & Cloud Interview Questions"],
    ] as const) {
      window.history.replaceState({}, "", path);
      const { container, unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1, name: heading }), path).toBeInTheDocument();
      expect(container.querySelector(".site-header"), path).not.toBeNull();
      expect(container.querySelector(".site-footer"), path).not.toBeNull();
      expect(document.title, path).toBe(pageMeta(resolveRoute(path)).title);
      unmount();
    }
    expect(pageMeta("/study/terraform").title).toBe(pageTitle("Terraform & IaC questions"));
  });

  it("serves a book's reader as a page of its own: no site header, footer or sky, no call for the platform's status, its own title", async () => {
    const fetchMock = stubGatedFetch("tok"); // the questions and answers come from the server, for a sign-in's token
    window.history.replaceState({}, "", "/study/git/book");
    const { container, unmount } = render(<App />);
    expect(await screen.findByRole("main", { name: "Git questions, as a book" })).toBeInTheDocument();
    expect(container.querySelector(".site-header")).toBeNull();
    expect(container.querySelector(".site-footer")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
    expect(document.title).toBe(pageMeta("/study/git/book").title);
    // Only the book's own questions and answers are asked for, with the token; the platform's status is not.
    expect(fetchMock.mock.calls.map(([address]) => String(address)).sort()).toEqual(["/api/study/answers/git", "/api/study/books/git"]);
    unmount();
    expect(resolveRoute("/study/git/book")).toBe("/study/git/book");
  });

  it("serves a book from the Books page in the same reader: a page of its own, with its own title and no call for the platform's status", async () => {
    // The book comes from the library (/api/library/shelf) and its file from /api/library/files, both with the sign-in's token; nothing else is asked of the server, and the platform's status is not.
    const sheet = book("production-troubleshooting", { title: "Kubernetes Production Troubleshooting", kind: "image", pages: 1 });
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => (String(input) === "/api/library/shelf"
      ? jsonAnswer(viewOf([shelfOf("Cheatsheets", [sheet])]))
      : new Response(new Blob(["x"], { type: "image/png" }), { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);
    // jsdom does not decode pictures: this one is 800 x 999 as soon as it is asked for.
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 800, height: 999, close: vi.fn() }));
    window.history.replaceState({}, "", "/books/production-troubleshooting");
    const { container, unmount } = render(<App />);
    expect(await screen.findByRole("main", { name: "Kubernetes Production Troubleshooting, as a book" })).toBeInTheDocument();
    expect(container.querySelector(".site-header")).toBeNull();
    expect(container.querySelector(".site-footer")).toBeNull();
    expect(screen.getByRole("link", { name: "Exit to the Books shelves" })).toHaveAttribute("href", "/books");
    expect(document.title).toBe(pageMeta("/books/production-troubleshooting").title);
    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual(["/api/library/shelf", "/api/library/files/production-troubleshooting"]);
    unmount();
    expect(resolveRoute("/books/production-troubleshooting/")).toBe("/books/production-troubleshooting");
  });

  it("calls an unknown book not found, and leaves the private dashboard's address to the private dashboard", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/study/not-a-book");
    const { unmount } = render(<App />);
    expect(document.title).toBe(pageTitle("Page not found"));
    unmount();
    expect(resolveRoute("/notes")).toBe("/books");
    expect(resolveRoute("/notes/")).toBe("/books");
    expect(resolveRoute("/books/notebook")).toBe("/books/notebook");
    expect(resolveRoute("/dashboard")).toBe("/dashboard");
    expect(resolveRoute("/progress")).toBe("/progress");
  });

  it("no longer has a Resume page: /resume is the not-found page, and the bar and footer do not offer it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/resume");
    const { unmount } = render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: /not part of the lab/i })).toBeInTheDocument();
    expect(document.title).toBe(pageTitle("Page not found"));
    for (const link of screen.getAllByRole("link")) expect(link.getAttribute("href")).not.toBe("/resume");
    unmount();
  });

  it("gives /walkthrough the not-found title while it has no screenshots, because what it draws is the not-found page", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/walkthrough");
    const { unmount } = render(<App />);
    expect(await screen.findByRole("heading", { level: 1, name: /not part of the lab/i })).toBeInTheDocument();
    expect(document.title).toBe(pageTitle("Page not found"));
    unmount();
  });

  it("does not start private dashboard authentication on the public host", async () => {
    window.history.replaceState({}, "", "/ops");
    vi.stubGlobal("fetch", vi.fn());

    render(<App />);

    expect(await screen.findByText(/tailscale-only operations host/i)).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  // Some pages load on first use (React.lazy), and on a busy CI node that can take longer than the default 1 s:
  // build #27 failed here while the cluster's disk was overloaded (the whole suite took 294 s), though the same
  // commit passed in GitHub Actions. So each heading gets up to 10 s, and the walk through all the pages 2 minutes.
  const HEADING_WAIT = { timeout: 10_000 };

  it("routes every public page, and the older addresses, through the same live React shell", async () => {
    const cases = [
      ["/about", "A homelab run like production."],
      ["/environment", "Explore the running platform."],
      ["/hiring", "Explore the running platform."],
      ["/about/", "A homelab run like production."],
    ];

    for (const [path, title] of cases) {
      window.history.replaceState({}, "", path);
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
      const { unmount } = render(<App />);
      expect(await screen.findByRole("heading", { level: 1 }, HEADING_WAIT)).toHaveTextContent(title);
      unmount();
    }
  }, 120_000);

  it("offers five ways in from the primary navigation, and Explore environment and source from the footer", () => {
    window.history.replaceState({}, "", "/skills");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);

    const navigation = screen.getByRole("navigation", { name: "Primary navigation" });
    const links = within(navigation).getAllByRole("link").map((link) => link.getAttribute("href"));
    // The brand mark first, then Home, Skills, Interview Q&A, Books and Explore environment.
    expect(links).toEqual(["/", "/", "/skills", "/study", "/books", "/environment"]);
    // No Evidence group, no Contact link and no About: the pages that show the platform working, the contact block and About are in the footer.
    expect(within(navigation).queryByRole("link", { name: "About" })).toBeNull();
    expect(within(navigation).queryByRole("button", { name: "Evidence" })).toBeNull();
    expect(within(navigation).queryByRole("link", { name: "Contact" })).toBeNull();
    const footer = screen.getByRole("navigation", { name: "Secondary navigation" });
    expect(within(footer).getByRole("link", { name: "Explore environment" })).toHaveAttribute("href", "/environment");
    expect(within(footer).getByRole("link", { name: "Platform Q&A" })).toHaveAttribute("href", "/interview");
    expect(within(footer).getByRole("link", { name: "Interview Q&A" })).toHaveAttribute("href", "/study");
    expect(within(footer).getByRole("link", { name: "Books" })).toHaveAttribute("href", "/books");
    expect(within(footer).getByRole("link", { name: "Get in touch" })).toHaveAttribute("href", "/about#contact");
    // Two columns: the pages, and the ways to get in touch. There is no Evidence column and no Search.
    expect(within(footer).getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["Pages", "Contact"]);
    expect(within(footer).queryByRole("link", { name: "Search" })).toBeNull();
    expect(within(footer).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/skills", "/about", "/interview", "/study", "/progress", "/books",
      "/about#contact", "/environment", "https://github.com/iam-sebastien/mnmsw-api-spec",
    ]);
  });

  it("lands the footer's Get in touch link on the contact block, which lists only what the owner published", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    window.history.replaceState({}, "", "/skills");
    const inner = render(<App />);
    const contact = within(screen.getByRole("navigation", { name: "Secondary navigation" })).getByRole("link", { name: "Get in touch" });
    expect(contact).toHaveAttribute("href", "/about#contact");
    inner.unmount();

    const [path, id] = contact.getAttribute("href")!.split("#");
    window.history.replaceState({}, "", path);
    const about = render(<App />);
    const block = about.container.querySelector(`#${id}`);
    expect(block).not.toBeNull();
    expect(within(block as HTMLElement).getByRole("heading", { name: "Get in touch" })).toBeInTheDocument();
    // No phone number: the page offers the published email and LinkedIn, and nothing else to dial or write to.
    expect(block?.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it("lets keyboard users skip the navigation, on public pages and on the private dashboard", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    for (const path of ["/skills", "/about", "/dashboard"]) {
      window.history.replaceState({}, "", path);
      const { container, unmount } = render(<App />);
      const first = container.querySelector("a[href], button, summary");
      expect(first, path).toHaveTextContent("Skip to content");
      expect(first, path).toHaveAttribute("href", "#content");
      const target = container.querySelector("#content");
      expect(target, path).toHaveAttribute("tabindex", "-1");
      expect(target?.compareDocumentPosition(container.querySelector(".site-header")!), path)
        .toBe(Node.DOCUMENT_POSITION_PRECEDING);
      unmount();
    }
  });

  it("marks the current page, also when it is reached through an older address", () => {
    window.history.replaceState({}, "", "/hiring");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);

    expect(within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("link", { name: "Explore environment" }))
      .toHaveAttribute("aria-current", "page");
  });

  it("serves the private dashboard at /dashboard and at its older /ops address", async () => {
    for (const path of ["/dashboard", "/ops"]) {
      window.history.replaceState({}, "", path);
      vi.stubGlobal("fetch", vi.fn());
      const { unmount } = render(<App />);
      expect(await screen.findByText(/tailscale-only operations host/i)).toBeInTheDocument();
      expect(fetch).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("resolves trailing slashes and aliases before routing", () => {
    expect(resolveRoute("/")).toBe("/");
    expect(resolveRoute("")).toBe("/");
    expect(resolveRoute("/about/")).toBe("/about");
    expect(resolveRoute("/hiring")).toBe("/environment");
    expect(resolveRoute("/ops")).toBe("/dashboard");
  });

  it("has no page at the addresses that were deleted, or at the older ones that led to them: each is not found", () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    for (const path of [
      "/kubernetes", "/ci-cd", "/devsecops", "/observability", "/live", "/search", "/learn/kubernetes-services",
      "/learn", "/kubernetes/restore-drill", "/security", "/work/platform", "/work/delivery", "/work/observability",
      "/ci-cd/run", "/devsecops/admission", "/kubernetes/inventory", "/interview-qa",
      "/architecture", "/flow", "/work", "/projects", "/docs",
    ]) {
      window.history.replaceState({}, "", path);
      const { unmount } = render(<App />);
      expect(screen.getByRole("heading", { level: 1 }), path).toHaveTextContent("This route is not part of the lab.");
      unmount();
    }
  });

  it("shows a not-found page for an unknown route", () => {
    window.history.replaceState({}, "", "/does-not-exist");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));

    render(<App />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("This route is not part of the lab.");
  });
});
