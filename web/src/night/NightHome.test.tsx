import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BRAND } from "@/brand/brand";
import { RUN_STEPS } from "@/content/run";
import { BOOKS } from "@/study/books";
import { topics } from "./content";
import { NightHome } from "./NightHome";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the home page", () => {
  it("numbers the three lines of the headline in order, for the stagger of its arrival, and keeps it one sentence", () => {
    render(<NightHome />);
    const heading = screen.getByRole("heading", { level: 1 });
    const lines = [...heading.querySelectorAll<HTMLElement>(".night-line")];
    expect(lines.map((line) => line.style.getPropertyValue("--line"))).toEqual(["0", "1", "2"]);
    // A hyphenated word is one unit, so a narrow screen cannot end a line on "7-"; the words of the line are the same.
    expect([...heading.querySelectorAll(".night-whole")].map((word) => word.textContent)).toEqual(["7-node"]);
    expect(lines.map((line) => line.textContent).join(" ")).toBe("I build, ship, run and manage a 7-node Kubernetes platform for DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering and SRE Engineering.");
    expect(heading.querySelectorAll("h1 > *")).toHaveLength(3);
  });

  it("opens with what the owner does and one way on, and has no live status strip under it", () => {
    const { container } = render(<NightHome />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("I build, ship, run and manage a 7-node Kubernetes platform for DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering and SRE Engineering.");
    // The site's own description of itself is the small line over the headline, as the landing page has one; the paragraph follows.
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.previousElementSibling).toHaveTextContent("A homelab run like production");
    expect(heading.nextElementSibling).toHaveTextContent("On Proxmox, with GitOps delivery, observability and security gates.");
    // The one button under the headline is the environment page (which is named for what it is).
    const hero = container.querySelector(".night-hero") as HTMLElement;
    const buttons = [...hero.querySelectorAll(".night-actions a")];
    expect(buttons.map((button) => [button.textContent, button.getAttribute("href")])).toEqual([
      ["Explore environment", "/environment"],
    ]);
    // The strip (Platform, Apps synced to Git, Apps healthy) was taken off at the owner's word; the live cluster has its own page.
    expect(hero.querySelector(".night-status")).toBeNull();
    expect(screen.queryByText("Apps synced to Git")).toBeNull();
    expect(screen.queryByRole("link", { name: /See every application/ })).toBeNull();
  });

  it("asks for nothing itself: no request for a status feed or anything else", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);

    render(<NightHome />);

    expect(fetcher).not.toHaveBeenCalled();
  });

  it("has the mark and name over the headline, and one phrase of the headline in colour", () => {
    const { container } = render(<NightHome />);

    const logo = container.querySelector(".night-logo") as HTMLElement;
    expect(logo.querySelector("svg")).not.toBeNull();
    expect(logo).toHaveTextContent(BRAND.name);
    // Decorative: the header already names the site, so a screen reader is not told twice.
    expect(logo).toHaveAttribute("aria-hidden", "true");
    // The one phrase in colour is the word at the end, drawn from data-text, so it is not text in the page; it is hidden from a screen
    // reader, which is given the whole list once instead of a word that changes.
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.querySelectorAll("em")).toHaveLength(0);
    const typed = heading.querySelector(".night-typed") as HTMLElement;
    expect(typed.dataset.text).toBe("DevOps");
    expect(typed.closest(".night-type")).toHaveAttribute("aria-hidden", "true");
    expect(typed.closest(".night-type")).toHaveAttribute("data-longest", "Platform Engineering");
    expect(heading).toHaveAccessibleName("I build, ship, run and manage a 7-node Kubernetes platform for DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering and SRE Engineering.");
  });

  it("plays the recorded run in a window with a title, then a strip with the name of each interview book", () => {
    const { container } = render(<NightHome />);

    const demo = screen.getByRole("region", { name: "A recorded run of the platform" });
    expect(within(demo).getByText(`${BRAND.name} / a recorded run`)).toBeInTheDocument();
    expect(demo.querySelector(".night-eyebrow")).toHaveTextContent("See a run in action");
    // The run's own steps are in the window, every one of them, and the sky that used to be there is gone.
    expect(demo.querySelectorAll(".night-reel__steps li")).toHaveLength(RUN_STEPS.length);
    expect(demo.querySelector(".sky-panel")).toBeNull();
    // Nothing sits under the window: the sentence about how long the playback is and how long the run took, and its link to every step, were
    // taken off at the owner's word ("delete this completely"), so the window is the last thing in its section.
    expect(container.querySelector(".night-window__caption")).toBeNull();
    expect(demo.querySelector(".night-window")?.nextElementSibling).toBeNull();
    expect(demo.querySelector("a")).toBeNull();
    expect(screen.queryByText(/A real run, recorded/)).toBeNull();
    expect(screen.queryByText(/Played here in/)).toBeNull();
    expect(screen.queryByRole("link", { name: "See every step" })).toBeNull();
    const strip = container.querySelector(".night-marquee") as HTMLElement;
    // Twice, so that it can run round without a gap; decorative, because the interview page lists the books.
    expect(strip).toHaveAttribute("aria-hidden", "true");
    expect(strip.querySelectorAll("span")).toHaveLength(topics().length * 2);
    expect(topics()).toHaveLength(BOOKS.length);
    expect(topics()).toContain("kubernetes");
    expect(strip.querySelector("b")).toHaveTextContent("$");
  });

  it("no longer has the run window, the live cluster or the list of evidence pages: each has its own page", () => {
    const { container } = render(<NightHome />);

    expect(container.querySelector("#run, .run-board, .morph, .night-run, .night-tiles, .night-ledger")).toBeNull();
    for (const name of ["The run, as a departures board", "The cluster, live.", "Six pages, each a click from its source"]) {
      expect(screen.queryByRole("heading", { name })).toBeNull();
      expect(screen.queryByRole("region", { name })).toBeNull();
    }
    expect(screen.queryByRole("button", { name: "Watch the run" })).toBeNull();
    expect(screen.queryByRole("link", { name: /^Interview Q&A/ })).toBeNull();
    // The quiet button under the headline used to scroll to the window, then opened the run page; it opens Explore environment now, and
    // the line under the window that linked the run page is gone too, and the run page itself has been deleted.
    expect(screen.queryByRole("link", { name: "Watch a real run" })).toBeNull();
  });

  it("ends with the way in for a recruiter and the way to reach the owner", () => {
    render(<NightHome />);

    const closing = screen.getByRole("region", { name: "Open the real platform" });
    expect(within(closing).getByRole("link", { name: "Explore environment" })).toHaveAttribute("href", "/environment");
    expect(within(closing).getByRole("link", { name: "Get in touch" })).toHaveAttribute("href", "/about#contact");
  });

  it("reads in order: the opening, the window, the strip, then the way in", () => {
    const { container } = render(<NightHome />);

    const order = [...container.querySelectorAll("main > section, main > .night-marquee")].map((section) => section.className.split(" ")[0]);
    expect(order).toEqual(["night-hero", "night-demo", "night-marquee", "night-close"]);
  });

  it("names no internal host or address, and no email or phone, anywhere on the page", () => {
    const { container } = render(<NightHome />);

    const html = container.innerHTML;
    expect(html).not.toMatch(/\.ts\.net|\.svc\b|10\.10\.|\/metrics|\/dashboard|mailto:|tel:|@gmail|\/Users\//);
  });
});
