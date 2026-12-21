import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TOURS } from "@/content/hiring";
import { HiringPage } from "./HiringPage";

const RESOURCE_HREFS = [
  "/work",
  "/architecture",
  "/about#skills",
  "/kubernetes/inventory",
  "/ci-cd/run",
  "/decisions",
];

const REVIEWER_ROWS = [
  {
    label: "Reviewer view",
    detail: "Live operations overview",
    groups: ["platform-lab-ops-readonly"],
    opens: /Live read-only cluster, GitOps and resource state/,
  },
  {
    label: "Open Argo CD",
    detail: "Applications",
    groups: ["platform-lab-ops-readonly", "argocd-readonly"],
    opens: /Applications with their sync and health, read-only/,
  },
  {
    label: "Open Jenkins",
    detail: "Jobs and pipeline builds",
    groups: ["platform-lab-ops-readonly", "jenkins-readonly"],
    opens: /Jobs and pipeline builds \(Overall\/Read, Job\/Read, View\/Read\)/,
  },
  {
    label: "Open Grafana",
    detail: "Observability dashboards",
    groups: ["platform-lab-ops-readonly", "grafana-viewers"],
    opens: /Dashboards with the Grafana Viewer role/,
  },
  {
    label: "Open Homepage",
    detail: "Platform directory",
    groups: ["platform-lab-ops-readonly"],
    opens: /own Keycloak gate and enforces its own access policy/,
  },
];

describe("HiringPage", () => {
  it("opens as the manager and recruiter view over public evidence", () => {
    render(<HiringPage />);

    expect(screen.getByRole("heading", { level: 1, name: "The hiring view." })).toBeInTheDocument();
    expect(screen.getByText("For recruiters & hiring managers")).toBeInTheDocument();
    const resources = screen.getByRole("region", { name: "The short route through the work." });
    expect(within(resources).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(RESOURCE_HREFS);
  });

  it("shows the two- and ten-minute tours and links to the full tour", () => {
    render(<HiringPage />);

    const tour = screen.getByRole("region", { name: "A tour for the time you have." });
    for (const minutes of [2, 10]) {
      const expected = TOURS.find((item) => item.minutes === minutes)!;
      const article = within(tour).getByRole("article", { name: new RegExp(`^${minutes} minutes`) });
      expect(within(article).getAllByRole("link").map((link) => link.getAttribute("href")))
        .toEqual(expected.stops.map((stop) => stop.href));
    }
    expect(within(tour).queryByRole("article", { name: /^30 minutes/ })).not.toBeInTheDocument();
    expect(within(tour).getByRole("link", { name: /full 30-minute engineer tour/i })).toHaveAttribute("href", "/about#tours");
  });

  it("explains reviewer cards, roles and boundaries without embedding private hosts", () => {
    const { container } = render(<HiringPage />);

    const access = screen.getByRole("region", { name: "Look inside the running platform." });
    expect(within(access).getByRole("link", { name: /open reviewer view/i })).toHaveAttribute("href", "/dashboard");
    expect(within(access).getByRole("heading", { level: 3, name: /Use the invited Tailnet address/i })).toBeInTheDocument();
    expect(within(access).getByText(/group assignment is manual; there is no self-service enrollment/i)).toBeInTheDocument();
    expect(within(access).getByText(/An elevated role for a service suppresses its card/i)).toBeInTheDocument();
    expect(within(access).getByText(/direct Tailnet break-glass Homepage address is for the account owner only/i)).toBeInTheDocument();
    expect(within(access).getByText(/Jenkins source-health line remains unavailable/i)).toBeInTheDocument();

    const table = within(access).getByRole("table", { name: "What each reviewer card needs." });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(REVIEWER_ROWS.length);
    REVIEWER_ROWS.forEach((expected, index) => {
      const row = rows[index];
      const header = within(row).getByRole("rowheader");
      expect(header).toHaveTextContent(expected.label);
      expect(header).toHaveTextContent(expected.detail);
      for (const group of expected.groups) {
        expect(within(row).getByText(group, { selector: "code" })).toBeInTheDocument();
      }
      expect(row).toHaveTextContent(expected.opens);
    });

    expect(within(access).getByRole("heading", { level: 4, name: "A card opens a destination, not extra access" })).toBeInTheDocument();
    expect(within(access).getByRole("heading", { level: 4, name: "The Homepage break-glass route is the owner's" })).toBeInTheDocument();
    expect(within(access).getByRole("heading", { level: 4, name: "The Jenkins card is a link into Jenkins" })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\.lab\.internal|\.ts\.net/i);
    for (const link of within(container).getAllByRole("link")) {
      expect(link.getAttribute("href") ?? "").not.toMatch(/\.lab\.internal|\.ts\.net/i);
    }
    expect(screen.getByRole("heading", { name: "Discuss a role with me." })).toBeInTheDocument();
  });
});
