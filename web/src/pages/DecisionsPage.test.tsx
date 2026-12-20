import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DECISIONS, NEXT_STEPS, NOT_THIS, SMALL_DECISIONS } from "@/content/record";
import { DecisionsPage } from "./DecisionsPage";

describe("DecisionsPage", () => {
  it("lists every decision under its own anchor, with what it costs", () => {
    const { container } = render(<DecisionsPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Every choice has a cost.");
    const list = screen.getByRole("region", { name: "Decisions" });
    for (const decision of DECISIONS) {
      const article = container.querySelector(`#${decision.id}`) as HTMLElement;
      expect(list).toContainElement(article);
      expect(within(article).getByRole("heading", { level: 2 })).toHaveTextContent(decision.title);
      expect(within(article).getByText(decision.cost)).toBeInTheDocument();
    }
  });

  it("shows the optional field only where a decision has one", () => {
    render(<DecisionsPage />);
    const withField = DECISIONS.filter((decision) => decision.elsewhere).length;
    expect(withField).toBeGreaterThan(0);
    expect(screen.getAllByText("If it changed")).toHaveLength(withField);
    expect(screen.getAllByText("Cost")).toHaveLength(DECISIONS.length);
  });

  it("says where the lab stops and what comes next, in order", () => {
    render(<DecisionsPage />);

    const limits = screen.getByRole("region", { name: "Where the lab stops" });
    expect(within(limits).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
      .toEqual(NOT_THIS.map((limit) => limit.title));
    const next = screen.getByRole("region", { name: "What comes next, in order" });
    expect(within(next).getAllByRole("listitem")).toHaveLength(NEXT_STEPS.length);
    expect(screen.getByRole("region", { name: "Smaller calls" })).toHaveTextContent(SMALL_DECISIONS[0].decision);
  });

  it("jumps to each section of the page and opens sources without a referrer", () => {
    const { container } = render(<DecisionsPage />);

    const jump = screen.getByRole("navigation", { name: "On this page" });
    for (const link of within(jump).getAllByRole("link")) {
      expect(container.querySelector(link.getAttribute("href") as string)).not.toBeNull();
    }
    for (const link of screen.getAllByRole("link").filter((item) => item.getAttribute("href")?.startsWith("http"))) {
      expect(link).toHaveAttribute("rel", "noreferrer");
    }
  });
});
