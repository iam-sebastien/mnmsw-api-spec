import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnvironmentPage } from "./EnvironmentPage";

describe("EnvironmentPage", () => {
  it("lists the four services, each opening the real service in a new tab", () => {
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
    // No picture of its own (the page shows the site's background), and nothing from the template's product copy survives.
    expect(container.querySelector("img, video, canvas, .solis__scene")).toBeNull();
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
  });

  it("has nothing below the services: no reviewer-access disclosure, and no other way on from this page", () => {
    const { container } = render(<EnvironmentPage />);

    expect(container.querySelector("details, summary, table")).toBeNull();
    expect(screen.queryByText(/How reviewer access works/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /reviewer overview/i })).toBeNull();
    // Only the four services and the request-a-login address are links on the page.
    const hrefs = [...container.querySelectorAll("a[href]")].map((link) => link.getAttribute("href") ?? "");
    expect(hrefs.filter((href) => !/^https:\/\/[a-z0-9-]+\.lab\.internal\/$|^mailto:/.test(href))).toEqual([]);
  });
});
