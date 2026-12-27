import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EVIDENCE, evidenceCurrent, evidenceLinks, inEvidence } from "@/content/evidence";
import { EvidenceMenu } from "./EvidenceMenu";
import serverSource from "../../../app/main.py?raw";

const HREFS = ["/kubernetes", "/ci-cd", "/devsecops", "/observability", "/live", "/kubernetes/restore-drill"];

function wide(activePath = "/architecture") {
  return render(
    <div>
      <EvidenceMenu activePath={activePath} compact={false} variant="site" />
      <button type="button">elsewhere</button>
    </div>,
  );
}

describe("Evidence: what it links to", () => {
  it("lists the six pages that show the platform working, in order", () => {
    expect(EVIDENCE.map((link) => link.href)).toEqual(HREFS);
    expect(EVIDENCE.every((link) => link.label.length > 0)).toBe(true);
  });

  it("links only to addresses the server answers with the application, and to nothing private", () => {
    // The server's own list of browser routes: a link to anything else would get its JSON or a 404.
    const block = /_SPA_ROUTES = \(([\s\S]*?)\n\)/.exec(serverSource)?.[1] ?? "";
    const served = [...block.matchAll(/"(\/[^"]*)"/g)].map((match) => match[1]);
    expect(served.length).toBeGreaterThan(10);
    // evidenceLinks() also covers the walkthrough once it has screenshots: it cannot be linked before the server serves it.
    for (const link of evidenceLinks()) {
      expect(served, link.href).toContain(link.href);
      expect(link.href).not.toMatch(/lab\.internal|ts\.net|10\.10\.|\.svc|metrics/);
    }
  });

  it("marks a page under a link as that section, and the page itself as current", () => {
    expect(evidenceCurrent("/ci-cd", "/ci-cd")).toBe("page");
    expect(evidenceCurrent("/ci-cd/run", "/ci-cd")).toBe("true");
    expect(evidenceCurrent("/ci-cd-other", "/ci-cd")).toBeUndefined();
    expect(inEvidence("/devsecops/admission")).toBe(true);
    expect(inEvidence("/about")).toBe(false);
    expect(inEvidence("/")).toBe(false);
  });
});

describe("Evidence on a wide screen: a disclosure", () => {
  it("starts closed, with its links out of the way", () => {
    wide();

    const button = screen.getByRole("button", { name: "Evidence" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls");
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("opens to the six links and closes again from the same button", () => {
    wide();
    const button = screen.getByRole("button", { name: "Evidence" });

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(HREFS);

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it("closes on Escape and puts focus back on the button", () => {
    wide();
    const button = screen.getByRole("button", { name: "Evidence" });
    fireEvent.click(button);
    screen.getAllByRole("link")[2]?.focus();

    fireEvent.keyDown(document, { key: "Escape" });

    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();
  });

  it("closes when the page is clicked elsewhere, but not when its own links are", () => {
    wide();
    const button = screen.getByRole("button", { name: "Evidence" });
    fireEvent.click(button);

    fireEvent.pointerDown(screen.getAllByRole("link")[0]!);
    expect(button).toHaveAttribute("aria-expanded", "true");

    fireEvent.pointerDown(screen.getByRole("button", { name: "elsewhere" }));
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when focus leaves it, and stays open while focus moves between its own links", () => {
    wide();
    const button = screen.getByRole("button", { name: "Evidence" });
    fireEvent.click(button);
    const [first, second] = screen.getAllByRole("link");

    fireEvent.blur(first!, { relatedTarget: second });
    expect(button).toHaveAttribute("aria-expanded", "true");

    fireEvent.blur(second!, { relatedTarget: screen.getByRole("button", { name: "elsewhere" }) });
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("marks its button, and the link, when the page is one of the evidence pages", () => {
    wide("/ci-cd/run");
    const button = screen.getByRole("button", { name: "Evidence" });
    expect(button).toHaveAttribute("data-current");

    fireEvent.click(button);
    expect(screen.getByRole("link", { name: "CI/CD & GitOps" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Observability" })).not.toHaveAttribute("aria-current");
  });

  it("leaves its button unmarked on any other page", () => {
    wide("/about");
    expect(screen.getByRole("button", { name: "Evidence" })).not.toHaveAttribute("data-current");
  });
});

describe("Evidence on a narrow screen: part of the folded menu", () => {
  it("shows the links under a heading, with no button of its own", () => {
    render(<EvidenceMenu activePath="/live" compact variant="eagle" />);

    const group = screen.getByRole("group", { name: "Evidence" });
    expect(screen.queryByRole("button")).toBeNull();
    expect(within(group).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(HREFS);
    expect(within(group).getByRole("link", { name: "The cluster, live" })).toHaveAttribute("aria-current", "page");
  });

  it("tells the menu when a link is chosen, so it can fold", () => {
    const onNavigate = vi.fn();
    render(<EvidenceMenu activePath="/" compact variant="site" onNavigate={onNavigate} />);

    fireEvent.click(screen.getByRole("link", { name: "DevSecOps" }));

    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
