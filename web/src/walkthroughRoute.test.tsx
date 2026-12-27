import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { EvidenceMenu } from "@/components/EvidenceMenu";
import { EnvironmentPage } from "@/pages/EnvironmentPage";

/* The walkthrough with screenshots, which the repository does not have yet: two approved screens are stood in for. */
vi.mock("@/content/walkthrough", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/content/walkthrough")>();
  const shown = [
    { service: "argocd", file: "argocd-applications", caption: "The application list, with sync and health.", alt: "Argo CD's application list, every row Synced and Healthy",
      taken: "2026-12-26", src: "/img/argocd.webp", name: "Argo CD", sees: "Every application, with its sync and health." },
    { service: "grafana", file: "grafana-dashboard", caption: "A cluster dashboard.", alt: "A Grafana dashboard of node and pod metrics",
      taken: "2026-12-26", src: "/img/grafana.webp", name: "Grafana", sees: "Dashboards for metrics, logs and traces." },
  ];
  return { ...original, walkthroughSteps: () => shown, walkthroughReady: () => true };
});

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  window.history.replaceState({}, "", "/");
});

describe("the walkthrough, once it has screenshots", () => {
  it("is a page, with a section for each service that has one, and each screenshot with its text and date", async () => {
    window.history.replaceState({}, "", "/walkthrough");
    const { container } = render(<App />);

    expect(await screen.findByRole("heading", { level: 1, name: "Inside the consoles." })).toBeInTheDocument();
    expect([...container.querySelectorAll("main section")].map((section) => section.id)).toEqual(["argocd", "grafana"]);
    expect(screen.getByRole("heading", { level: 2, name: "Argo CD" })).toBeInTheDocument();
    expect(screen.getByText("Every application, with its sync and health.")).toBeInTheDocument();

    const image = screen.getByRole("img", { name: "Argo CD's application list, every row Synced and Healthy" });
    expect(image).toHaveAttribute("src", "/img/argocd.webp");
    expect(image).toHaveAttribute("loading", "lazy");
    const figure = image.closest("figure")!;
    expect(within(figure).getByText(/The application list, with sync and health\./)).toBeInTheDocument();
    expect(within(figure).getByText("Taken 26 Dec 2026.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for a temporary login" })).toHaveAttribute("href", expect.stringMatching(/^mailto:/));
  });

  it("names no private address", async () => {
    window.history.replaceState({}, "", "/walkthrough");
    const { container } = render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Inside the consoles." });

    expect(container.innerHTML).not.toMatch(/lab\.internal|ts\.net|10\.10\.|\.svc\b/);
  });

  it("joins the Evidence menu as its last link, and marks it when it is the page", () => {
    render(<EvidenceMenu activePath="/walkthrough" compact={false} variant="site" />);
    const button = screen.getByRole("button", { name: "Evidence" });
    expect(button).toHaveAttribute("data-current");
    fireEvent.click(button);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(7);
    expect(links.at(-1)).toHaveTextContent("Inside the consoles");
    expect(links.at(-1)).toHaveAttribute("href", "/walkthrough");
    expect(links.at(-1)).toHaveAttribute("aria-current", "page");
  });

  it("is what a saved copy's service cards link to, for the services that have a screen, and only those", () => {
    vi.stubEnv("MODE", "snapshot");
    render(<EnvironmentPage />);

    const options = screen.getByRole("list", { name: "Services behind the sign-in" });
    const links = within(options).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/walkthrough#argocd", "/walkthrough#grafana"]);
    expect(links.every((link) => !link.hasAttribute("target"))).toBe(true);
    expect(within(options).getAllByRole("listitem").map((item) => item.querySelector("strong")?.firstChild?.textContent))
      .toEqual(["Argo CD", "Jenkins", "Grafana", "Homepage"]);
  });

  it("leaves the normal build's cards opening the real services", () => {
    render(<EnvironmentPage />);

    const options = screen.getByRole("list", { name: "Services you can open after signing in" });
    expect(within(options).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "https://argocd.lab.internal/", "https://jenkins.lab.internal/", "https://grafana.lab.internal/", "https://homepage.lab.internal/",
    ]);
  });
});
