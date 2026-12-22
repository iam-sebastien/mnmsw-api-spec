import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PublicApplication } from "@/api/status";
import { INVENTORY_LIMITS, READING } from "@/content/inventory";
import { InventoryPage } from "./InventoryPage";

const APPLICATIONS: PublicApplication[] = [
  { name: "jenkins", project: "platform", namespace: "ci", sync: "OutOfSync", health: "Healthy", auto: true },
  { name: "vault", project: "platform", namespace: "vault", sync: "Synced", health: "Healthy", auto: false },
  { name: "mnmsw-api-spec-prod", project: "workloads", namespace: "app-prod", sync: "Synced", health: "Degraded", auto: false },
  { name: "lab-extra", project: "sandbox", namespace: null, sync: "Synced", health: "Healthy", auto: true },
  { name: "loose", project: null, namespace: "loose", sync: "Unknown", health: "Unknown", auto: false },
];

function status(overrides: Partial<Parameters<typeof InventoryPage>[0]["status"]> = {}) {
  return {
    status: "degraded" as const,
    checked_at: "2026-12-20T13:55:07Z",
    applications: APPLICATIONS,
    loading: false,
    stale: false,
    ...overrides,
  };
}

describe("InventoryPage", () => {
  it("groups the live list by project, known projects first, and counts it", () => {
    render(<InventoryPage status={status()} />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Everything it runs, right now.");
    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings.slice(0, 4)).toEqual(["Platform", "Workloads", "sandbox", "No project"]);
    const summary = screen.getByLabelText("The list in brief");
    expect(summary).toHaveTextContent("Applications5");
    expect(summary).toHaveTextContent("Synced3 of 5");
    expect(summary).toHaveTextContent("Healthy3 of 5");
    expect(summary).toHaveTextContent("13:55:07 UTC");
    expect(summary).not.toHaveTextContent("out of date");
  });

  it("puts every application on the wall, marks states that are not green and explains the expected one", () => {
    render(<InventoryPage status={status()} />);

    const platform = screen.getByRole("list", { name: "Platform" });
    const jenkins = within(platform).getByText("jenkins").closest("li") as HTMLElement;
    expect(jenkins).toHaveClass("is-alert");
    expect(jenkins).toHaveTextContent("OutOfSync · Healthy");
    expect(jenkins).toHaveTextContent("Automatic");
    const vault = within(platform).getByText("vault").closest("li") as HTMLElement;
    expect(vault).not.toHaveClass("is-alert");
    expect(vault).toHaveTextContent("By hand");

    const workloads = screen.getByRole("list", { name: "Workloads" });
    expect(within(workloads).getByText("mnmsw-api-spec-prod").closest("li")).toHaveClass("is-alert");
    expect(screen.getByRole("link", { name: /Why production has no image/ })).toHaveAttribute("href", "/ci-cd/run#production");
    expect(screen.getByRole("list", { name: "sandbox" })).toHaveTextContent("none set");
  });

  it("says when the list is out of date", () => {
    render(<InventoryPage status={status({ stale: true })} />);

    expect(screen.getByLabelText("The list in brief")).toHaveTextContent("13:55:07 UTC, out of date");
  });

  it("shows nothing from memory while loading or when the live list is unavailable", () => {
    const { rerender } = render(<InventoryPage status={status({ status: "unavailable", checked_at: null, applications: undefined, loading: true })} />);
    expect(screen.getByText("Reading the live list…")).toBeInTheDocument();
    expect(document.querySelector(".wall")).toBeNull();

    rerender(<InventoryPage status={status({ status: "unavailable", checked_at: null, applications: undefined })} />);
    expect(screen.getByRole("heading", { name: "The live list is unavailable right now." })).toBeInTheDocument();
    expect(screen.getByLabelText("The list in brief")).toHaveTextContent("Read atnot yet");
    expect(document.querySelector(".wall")).toBeNull();
  });

  it("keeps the states and the page's limits one click away", () => {
    render(<InventoryPage status={status()} />);

    const reading = screen.getByRole("region", { name: "How to read it" });
    expect(within(reading).getAllByRole("term").map((term) => term.textContent)).toEqual(READING.map((item) => item.term));
    const limits = screen.getByRole("region", { name: "What it does not show" });
    expect(within(limits).getAllByRole("heading", { level: 3 })).toHaveLength(INVENTORY_LIMITS.length);
  });
});
