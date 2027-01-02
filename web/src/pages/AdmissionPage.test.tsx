import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_REQUESTS, ADMISSION_SECTIONS } from "@/content/admission";
import { AdmissionPage } from "./AdmissionPage";

describe("AdmissionPage", () => {
  it("shows each request under its own anchor, with its verdict and the cluster's answer", () => {
    const { container } = render(<AdmissionPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("The cluster says no.");
    const requests = screen.getByRole("region", { name: "Requests" });
    expect(within(requests).getAllByRole("listitem")).toHaveLength(ADMISSION_REQUESTS.length);
    for (const request of ADMISSION_REQUESTS) {
      const item = container.querySelector(`#${request.id}`) as HTMLElement;
      expect(requests).toContainElement(item);
      expect(within(item).getByRole("heading", { level: 2 })).toHaveTextContent(request.title);
      expect(item).toHaveTextContent(request.verdict);
      expect(item).toHaveTextContent(request.answer[0]);
      expect(item.classList.contains("is-refused")).toBe(request.verdict === "Refused");
    }
  });

  it("counts the verdicts in the summary", () => {
    render(<AdmissionPage />);

    const summary = screen.getByLabelText("The requests in brief");
    expect(summary).toHaveTextContent("4 dry-runs");
    expect(summary).toHaveTextContent("Refused2");
    expect(summary).toHaveTextContent("1 cleanly, 1 with warnings");
  });

  it("tables every check, marks the ones that deny, and states the limits", () => {
    const { container } = render(<AdmissionPage />);

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("rowheader").map((cell) => cell.textContent))
      .toEqual(ADMISSION_LAYERS.map((layer) => layer.check));
    expect(table.querySelectorAll("tr.is-deny")).toHaveLength(3);
    const limits = screen.getByRole("region", { name: "What this does not prove" });
    expect(within(limits).getAllByRole("heading", { level: 3 })).toHaveLength(ADMISSION_LIMITS.length);
    for (const id of ADMISSION_SECTIONS) expect(container.querySelector(`#${id}`), id).not.toBeNull();
  });

  it("opens outside links without a referrer and keeps links to this site in the same tab", () => {
    render(<AdmissionPage />);

    const links = screen.getAllByRole("link");
    const outside = links.filter((link) => link.getAttribute("href")?.startsWith("https://"));
    expect(outside.length).toBeGreaterThan(4);
    for (const link of outside) expect(link).toHaveAttribute("rel", "noreferrer");
    const inside = links.find((link) => link.getAttribute("href") === "/ci-cd/run");
    expect(inside).not.toHaveAttribute("rel");
  });
});
