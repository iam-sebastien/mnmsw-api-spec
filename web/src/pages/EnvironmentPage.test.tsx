import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetGatedData } from "@/account/gated";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import { EnvironmentPage } from "./EnvironmentPage";

const HOSTS = ["argocd.lab.internal", "grafana.lab.internal", "homepage.lab.internal", "jenkins.lab.internal"];

beforeEach(() => {
  stubGatedServer(); // a signed-in visitor, and the server that sends the services' addresses to one
});
afterEach(endGatedServer);

describe("EnvironmentPage", () => {
  it("lists the four services, each opening the real service in a new tab once the server has sent its address", async () => {
    const { container } = render(<EnvironmentPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Explore the running platform." })).toBeInTheDocument();
    expect(screen.getByText("For recruiters & hiring managers")).toBeInTheDocument();
    const options = screen.getByRole("list", { name: "Services you can open after signing in" });
    const links = await within(options).findAllByRole("link");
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

  it("names the services, with no address and no link to any of them, until the server has sent the addresses, and asks for them with the sign-in's token", async () => {
    const fetchMock = stubGatedServer("a-token");
    const { container } = render(<EnvironmentPage />);

    const options = screen.getByRole("list", { name: "Services you can open after signing in" });
    expect(within(options).getAllByRole("listitem").map((item) => item.querySelector("strong")?.textContent)).toEqual(["Argo CD", "Jenkins", "Grafana", "Homepage"]);
    expect(within(options).queryAllByRole("link")).toHaveLength(0);
    expect(container.innerHTML).not.toMatch(/lab\.internal/);
    await within(options).findAllByRole("link");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/environment/services", { headers: { Authorization: "Bearer a-token" } });
  });

  it("says so, and leaves the services named but not linked, when the addresses cannot be had", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    forgetGatedData();
    const { container } = render(<EnvironmentPage />);

    expect(await screen.findByRole("status")).toHaveTextContent("The addresses could not be loaded just now. Reload the page to try again.");
    expect(within(screen.getByRole("list", { name: "Services you can open after signing in" })).queryAllByRole("link")).toHaveLength(0);
    expect(container.innerHTML).not.toMatch(/lab\.internal/);
  });

  it("uses only a plain https address from the server, and leaves out a service whose address is anything else", async () => {
    const offered = [
      { id: "argocd", href: "https://argocd.lab.internal/" },
      { id: "jenkins", href: "javascript:alert(1)" },
      { id: "grafana", href: "http://grafana.lab.internal/" },
      { id: "homepage", href: "https://user:pw@homepage.lab.internal/" },
      { id: "other", href: "https://other.lab.internal/" },
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(offered), { status: 200 })));
    forgetGatedData();
    render(<EnvironmentPage />);

    const links = await within(screen.getByRole("list", { name: "Services you can open after signing in" })).findAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["https://argocd.lab.internal/"]);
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

  it("carries only those four private addresses, once they have come, and no tailnet name or numeric address", async () => {
    const { container } = render(<EnvironmentPage />);

    await within(screen.getByRole("list", { name: "Services you can open after signing in" })).findAllByRole("link");
    const text = container.innerHTML;
    expect(text).not.toMatch(/\.ts\.net|\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
    const hosts = new Set(text.match(/[a-z0-9-]+\.lab\.internal/g));
    expect([...hosts].sort()).toEqual(HOSTS);
  });

  it("has nothing below the services: no reviewer-access disclosure, and no other way on from this page", async () => {
    const { container } = render(<EnvironmentPage />);

    await within(screen.getByRole("list", { name: "Services you can open after signing in" })).findAllByRole("link");
    expect(container.querySelector("details, summary, table")).toBeNull();
    expect(screen.queryByText(/How reviewer access works/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /reviewer overview/i })).toBeNull();
    // Only the four services and the request-a-login address are links on the page.
    const hrefs = [...container.querySelectorAll("a[href]")].map((link) => link.getAttribute("href") ?? "");
    expect(hrefs.filter((href) => !/^https:\/\/[a-z0-9-]+\.lab\.internal\/$|^mailto:/.test(href))).toEqual([]);
  });
});
