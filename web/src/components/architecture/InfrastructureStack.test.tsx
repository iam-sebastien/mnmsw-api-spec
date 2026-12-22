import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FOUNDATION, LANES } from "@/content/architecture";
import { ROLE_ROWS, STACK } from "@/content/infrastructure";
import { InfrastructureStack } from "./InfrastructureStack";

describe("InfrastructureStack", () => {
  it("draws the layers from the visitor's device down to the hardware, in order", () => {
    render(<InfrastructureStack />);

    const layers = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(layers).toEqual(STACK.map((layer) => layer.title));
    expect(layers[0]).toBe("Outside");
    expect(layers.at(-1)).toBe("Hardware");
    expect(screen.getByRole("heading", { level: 2, name: "Machines and network" })).toBeInTheDocument();
  });

  it("shows the control planes and the workers from the same numbers as the map", () => {
    const { container } = render(<InfrastructureStack />);

    expect(container.querySelectorAll('.infra-node[data-role="cp"] i')).toHaveLength(FOUNDATION.controlPlanes);
    expect(container.querySelectorAll('.infra-node[data-role="worker"] i')).toHaveLength(FOUNDATION.workers);
    expect(screen.getByText(`×${FOUNDATION.controlPlanes}`)).toBeInTheDocument();
    expect(screen.getByText(`×${FOUNDATION.workers}`)).toBeInTheDocument();
  });

  it("says where the single point of failure is, in plain words", () => {
    render(<InfrastructureStack />);

    const hardware = screen.getByRole("region", { name: "Hardware" });
    expect(within(hardware).getByText(/single point of failure/)).toBeInTheDocument();
    expect(within(hardware).getByText("Dell PowerEdge R740")).toBeInTheDocument();
  });

  it("shows the API front door and the Proxmox row as virtual machines on the one host", () => {
    render(<InfrastructureStack />);

    const front = screen.getByRole("region", { name: "API front door" });
    expect(within(front).getByText(/primary and a backup virtual machine/)).toBeInTheDocument();
    const virtual = screen.getByRole("region", { name: "Virtual machines" });
    expect(within(virtual).getByText(/seven nodes and both API front-door machines as virtual machines/)).toBeInTheDocument();
  });

  it("points each capability card at its lane on the services map", () => {
    render(<InfrastructureStack />);

    const cards = within(screen.getByRole("list", { name: "What the platform does" })).getAllByRole("link");
    expect(cards.length).toBeGreaterThanOrEqual(4);
    for (const card of cards) {
      const target = (card.getAttribute("href") ?? "").replace("#lane-", "");
      expect(LANES.some((lane) => lane.id === target)).toBe(true);
    }
    expect(cards.map((card) => card.getAttribute("href"))).not.toContain("#lane-outside");
  });

  it("lists who can do what as a table of the repository's bindings", () => {
    render(<InfrastructureStack />);

    const table = screen.getByRole("table", { name: /Tailscale group/ });
    expect(within(table).getAllByRole("row")).toHaveLength(1 + ROLE_ROWS.length);
    expect(within(table).getByRole("rowheader", { name: "group:platform-admins" })).toBeInTheDocument();
    expect(within(table).getByText("cluster-admin")).toBeInTheDocument();
    expect(screen.getByText(/Nobody is bound as an individual/)).toBeInTheDocument();
  });

  it("says when it was read, opens its sources in a new tab, and admits the undocumented row", () => {
    render(<InfrastructureStack />);

    expect(screen.getByText(/read from the running cluster and the Tailscale network on 2026-12-21/i)).toBeInTheDocument();
    const sources = screen.getByText("Where each row comes from").closest("details")!;
    for (const link of within(sources).getAllByRole("link")) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link.getAttribute("href")).toMatch(/^https:\/\/github\.com\/iam-sebastien\//);
    }
    expect(within(sources).getByText(/not in the public repositories/)).toBeInTheDocument();
  });

  it("names no node, address or tailnet", () => {
    const { container } = render(<InfrastructureStack />);

    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|\.ts\.net|\.lab\.internal|k8s-(cp|wrk)\d/);
  });
});
