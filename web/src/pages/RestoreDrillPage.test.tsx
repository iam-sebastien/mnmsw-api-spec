import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { COMPARISONS, DRILL_SECTIONS, DRILL_STEPS, LEFT_OUT } from "@/content/drill";
import { RestoreDrillPage } from "./RestoreDrillPage";

describe("RestoreDrillPage", () => {
  it("shows the steps with their times, and every section under its anchor", () => {
    const { container } = render(<RestoreDrillPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Back up, restore beside it, compare.");
    const steps = screen.getByRole("region", { name: "Steps" });
    const items = within(steps).getAllByRole("listitem");
    expect(items).toHaveLength(DRILL_STEPS.length);
    DRILL_STEPS.forEach((step, index) => {
      expect(items[index]).toHaveAttribute("id", step.id);
      expect(items[index]).toHaveTextContent(`${step.time} UTC`);
    });
    for (const id of DRILL_SECTIONS) expect(container.querySelector(`#${id}`), id).not.toBeNull();
  });

  it("tables each compared object and marks the findings", () => {
    render(<RestoreDrillPage />);

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("rowheader").map((cell) => cell.textContent)).toEqual(COMPARISONS.map((item) => item.object));
    expect(table.querySelectorAll(".drill-finding")).toHaveLength(2);
    const leftOut = screen.getByRole("region", { name: "Left out on purpose" });
    expect(within(leftOut).getAllByRole("term")).toHaveLength(LEFT_OUT.length);
  });

  it("shows both manifests and links its sources without a referrer", () => {
    render(<RestoreDrillPage />);

    const manifests = screen.getByRole("region", { name: "The two requests" });
    expect(within(manifests).getAllByRole("figure")).toHaveLength(2);
    expect(manifests).toHaveTextContent("kind: Restore");
    const outside = screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("https://"));
    expect(outside.length).toBeGreaterThan(0);
    for (const link of outside) expect(link).toHaveAttribute("rel", "noreferrer");
  });
});
