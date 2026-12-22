import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnvironmentPage } from "./EnvironmentPage";

const REVIEWER_ROWS = [
  { label: "Reviewer view", groups: ["platform-lab-ops-readonly"], opens: /Live read-only cluster, GitOps and resource state/ },
  { label: "Open Argo CD", groups: ["platform-lab-ops-readonly", "argocd-readonly"], opens: /Applications with their sync and health, read-only/ },
  { label: "Open Jenkins", groups: ["platform-lab-ops-readonly", "jenkins-readonly"], opens: /Jobs and pipeline builds \(Overall\/Read, Job\/Read, View\/Read\)/ },
  { label: "Open Grafana", groups: ["platform-lab-ops-readonly", "grafana-viewers"], opens: /Dashboards with the Grafana Viewer role/ },
  { label: "Open Homepage", groups: ["platform-lab-ops-readonly"], opens: /own Keycloak gate and enforces its own access policy/ },
];

describe("EnvironmentPage", () => {
  it("puts the four services on the picture, each opening the real service in a new tab", () => {
    const { container } = render(<EnvironmentPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Explore the running platform." })).toBeInTheDocument();
    expect(screen.getByText("For recruiters & hiring managers")).toBeInTheDocument();
    const options = screen.getByRole("list", { name: "Services you can open after signing in" });
    const links = within(options).getAllByRole("link");
    expect(links.map((link) => link.querySelector("strong")?.firstChild?.textContent)).toEqual(["Argo CD", "Jenkins", "Grafana", "Homepage"]);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://argocd.lab.internal/",
      "https://jenkins.lab.internal/",
      "https://grafana.lab.internal/",
      "https://homepage.lab.internal/",
    ]);
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link).toHaveAccessibleName(/\(opens in a new tab\)/);
    }
    // The picture is decoration, and nothing from the template's product copy survives.
    expect(container.querySelector(".solis__scene")).toHaveAttribute("aria-hidden", "true");
    expect(container.textContent).not.toMatch(/18 days|Reserve|Solis|titanium|Single charge/i);
  });

  it("says plainly that the login is temporary and the services need the invited tailnet", () => {
    render(<EnvironmentPage />);

    expect(screen.getByText(/temporary Keycloak login you were sent, from a device on the invited tailnet\. No login\?/i)).toBeInTheDocument();
  });

  it("lets someone with no login ask for one by email", () => {
    render(<EnvironmentPage />);

    const ask = screen.getByRole("link", { name: "Ask for one" });
    expect(ask).toHaveAttribute("href", expect.stringMatching(/^mailto:[^?]+\?subject=Access%20to%20the%20live%20environment$/));
  });

  it("carries only those four private addresses, and no tailnet name or numeric address", () => {
    const { container } = render(<EnvironmentPage />);

    const text = container.innerHTML;
    expect(text).not.toMatch(/\.ts\.net|\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
    const hosts = new Set(text.match(/[a-z0-9-]+\.lab\.internal/g));
    expect([...hosts].sort()).toEqual(["argocd.lab.internal", "grafana.lab.internal", "homepage.lab.internal", "jenkins.lab.internal"]);
    // The overview stays a same-origin link, and is the only other way on.
    expect(screen.getByRole("link", { name: /Open the reviewer overview/ })).toHaveAttribute("href", "/dashboard");
  });

  it("keeps the reviewer roles and boundaries one click away", () => {
    render(<EnvironmentPage />);

    const access = screen.getByRole("region", { name: "How reviewer access works" });
    expect(within(access).getByText(/Use the invited Tailnet address/i)).toBeInTheDocument();
    expect(within(access).getByText(/group assignment is manual; there is no self-service enrollment/i)).toBeInTheDocument();
    expect(within(access).getByText(/An elevated role for a service suppresses its card/i)).toBeInTheDocument();
    expect(within(access).getByText(/direct Tailnet break-glass Homepage address is for the account owner only/i)).toBeInTheDocument();

    const table = within(access).getByRole("table", { name: "What each reviewer card needs." });
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(REVIEWER_ROWS.length);
    REVIEWER_ROWS.forEach((expected, index) => {
      expect(within(rows[index]).getByRole("rowheader")).toHaveTextContent(expected.label);
      for (const group of expected.groups) {
        expect(within(rows[index]).getByText(group, { selector: "code" })).toBeInTheDocument();
      }
      expect(rows[index]).toHaveTextContent(expected.opens);
    });
  });
});
