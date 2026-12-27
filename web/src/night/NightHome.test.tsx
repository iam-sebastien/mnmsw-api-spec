import { readFileSync } from "node:fs";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicApplication } from "@/api/status";
import { EVIDENCE } from "@/content/evidence";
import { interviewStats } from "@/content/interview";
import { RUN_PATH, RUN_STEPS } from "@/content/run";
import { NightHome } from "./NightHome";

afterEach(() => {
  vi.unstubAllGlobals();
});

function app(name: string, sync: PublicApplication["sync"] = "Synced"): PublicApplication {
  return { name, project: "platform", namespace: name, sync, health: "Healthy", auto: true };
}

const HEALTHY = {
  status: "healthy" as const,
  checked_at: new Date().toISOString(),
  applications: [app("argocd"), app("grafana"), app("kyverno", "OutOfSync")],
  loading: false,
  stale: false,
};
const UNAVAILABLE = { status: "unavailable" as const, checked_at: null, loading: false, stale: true };

describe("the home page", () => {
  it("numbers the three lines of the headline in order, for the stagger of its arrival, and keeps it one sentence", () => {
    render(<NightHome status={HEALTHY} />);
    const heading = screen.getByRole("heading", { level: 1 });
    const lines = [...heading.querySelectorAll<HTMLElement>(".night-line")];
    expect(lines.map((line) => line.style.getPropertyValue("--line"))).toEqual(["0", "1", "2"]);
    expect(lines.map((line) => line.textContent).join(" ")).toBe("I run a seven-node Kubernetes platform with GitOps delivery.");
    expect(heading.querySelectorAll("h1 > *")).toHaveLength(3);
  });

  it("opens with what the owner does, the live strip and two ways on", () => {
    render(<NightHome status={HEALTHY} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("I run a seven-node Kubernetes platform with GitOps delivery.");
    // The site's own description of itself leads the one paragraph, where a label above the headline used to be.
    expect(screen.getByText("A homelab run like production.").closest("p")).toHaveTextContent(
      "A homelab run like production. On Proxmox, with observability and security gates.",
    );
    expect(screen.getByRole("heading", { level: 1 }).previousElementSibling).toBeNull();
    expect(screen.getByRole("link", { name: "See the architecture" })).toHaveAttribute("href", "/architecture");
    expect(screen.getByRole("link", { name: "Watch a real run" })).toHaveAttribute("href", "#run");
  });

  it("shows the feed it is given, and asks for nothing itself", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);

    render(<NightHome status={HEALTHY} />);

    const strip = screen.getByRole("link", { name: /See every application/ });
    expect(within(strip).getByText("Apps synced to Git").nextElementSibling).toHaveTextContent("2 of 3");
    expect(within(strip).getByText("Platform").nextElementSibling).toHaveTextContent("Healthy");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("says plainly that there is no live status, instead of a number, when the feed has none", () => {
    render(<NightHome status={UNAVAILABLE} />);

    expect(screen.getByText("Live status unavailable right now")).toBeInTheDocument();
    expect(screen.queryByText(/of 3|of 12/)).toBeNull();
  });

  it("has the real run in a window the first button scrolls to, with every step linked into the run page", () => {
    const { container } = render(<NightHome status={HEALTHY} />);

    const window = container.querySelector("#run") as HTMLElement;
    expect(window).not.toBeNull();
    expect(within(window).getByText("ci-cd / one real run")).toBeInTheDocument();
    expect(within(window).getByRole("link", { name: /Read the whole run/ })).toHaveAttribute("href", RUN_PATH);
    expect(within(window).getByRole("button", { name: "Watch the run" })).toBeInTheDocument();
    const steps = within(window).getAllByRole("link").filter((link) => link.getAttribute("href")?.includes("#") && link.getAttribute("href") !== "#run");
    expect(steps.map((link) => link.getAttribute("href"))).toEqual(RUN_STEPS.map((step) => `${RUN_PATH}#${step.id}`));
    expect(within(window).getByText(/The cluster refused it once, and was right to\./)).toBeInTheDocument();
  });

  it("has one ledger row for each page of evidence, in order, each with its figure", () => {
    render(<NightHome status={HEALTHY} />);

    const section = screen.getByRole("region", { name: "Six pages, each a click from its source" });
    const links = within(within(section).getAllByRole("list")[0]!).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(EVIDENCE.map((link) => link.href));
    expect(links.map((link) => link.textContent)).toEqual([
      "Kubernetes7 nodes3 control planes, 4 workers→",
      "CI/CD & GitOps1 hour 46 minutesFrom merge to a scanned staging→",
      "DevSecOps2 of 4 refusedFour requests sent to the real cluster→",
      "Observability3 signalsPrometheus, Loki, Tempo→",
      "The cluster, liveLiveEvery application, drawn in 3D from the status feed→",
      "A restore drill11 objects in 16 sA Velero backup, restored beside the original→",
    ]);
  });

  it("ends the ledger with one row to the interview page, whose count is the page's own", () => {
    render(<NightHome status={HEALTHY} />);

    const section = screen.getByRole("region", { name: "Six pages, each a click from its source" });
    const link = within(section).getByRole("link", { name: /^Interview Q&A/ });

    expect(link).toHaveAttribute("href", "/interview");
    expect(link.textContent).toBe(`Interview Q&A${interviewStats().questions} questions, each answered from these pages→`);
    // After the six rows, not among them.
    expect(section.querySelector("ul")?.contains(link)).toBe(false);
  });

  it("lays each row out figure first, as the departures board puts its time first, and is no longer six cards", () => {
    const css = readFileSync("src/night/home.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    // In the markup the name leads, so a link reads "Kubernetes, 7 nodes"; the grid puts the figure ahead of it.
    expect(css).toMatch(/\.night-ledger a \{[^}]*grid-template-areas:\s*"figure label go"\s*"figure caption go"/);
    expect(css).not.toContain("night-tile__");
    expect(css).not.toMatch(/text-transform:\s*uppercase/);
  });

  it("ends with the way in for a recruiter and the way to reach the owner", () => {
    render(<NightHome status={HEALTHY} />);

    const closing = screen.getByRole("region", { name: "Open the real platform" });
    expect(within(closing).getByRole("link", { name: "Explore environment" })).toHaveAttribute("href", "/environment");
    expect(within(closing).getByRole("link", { name: "Get in touch" })).toHaveAttribute("href", "/about#contact");
  });

  it("reads in order: the opening, the run, the cluster, the tiles, the way in", () => {
    const { container } = render(<NightHome status={HEALTHY} />);

    // The opening sits in the pinned stage; the rest follow it as sections of the page itself.
    const order = [...container.querySelectorAll("main > section, main > .night-stage > .night-pin > section")].map((section) => section.className.split(" ")[0]);
    expect(order).toEqual(["night-hero", "night-run", "morph", "night-tiles", "night-close"]);
  });

  it("shows the cluster from the feed it is given, and with no feed says so and draws nothing", () => {
    // Nothing here can draw (no WebGL in this environment), so the section is its list: one row for the one project.
    const { unmount } = render(<NightHome status={HEALTHY} />);
    const cluster = screen.getByRole("region", { name: "The cluster, live." });
    expect(within(cluster).getByText("3 applications, 3 healthy")).toBeInTheDocument();
    expect(within(cluster).getAllByRole("listitem")).toHaveLength(1);
    expect(within(cluster).getByRole("link", { name: /Open the live cluster/ })).toHaveAttribute("href", "/live");
    unmount();

    render(<NightHome status={UNAVAILABLE} />);
    const none = screen.getByRole("region", { name: "The cluster, live." });
    expect(within(none).getByText("The live feed is not reachable. Nothing is drawn rather than made up.")).toBeInTheDocument();
    expect(within(none).queryAllByRole("listitem")).toHaveLength(0);
  });

  it("names no internal host or address, and no email or phone, anywhere on the page", () => {
    const { container } = render(<NightHome status={HEALTHY} />);

    const html = container.innerHTML;
    expect(html).not.toMatch(/\.ts\.net|\.svc\b|10\.10\.|\/metrics|\/dashboard|mailto:|tel:|@gmail|\/Users\//);
  });
});
