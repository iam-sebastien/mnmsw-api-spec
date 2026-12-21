import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SKILLS, SUMMARY, TOURS } from "@/content/hiring";
import { AboutPage } from "./AboutPage";

describe("AboutPage", () => {
  it("opens with the thirty-second summary", () => {
    render(<AboutPage reducedMotion />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A homelab run like production.");
    const summary = screen.getByRole("region", { name: "In thirty seconds" });
    expect(within(summary).getAllByRole("listitem")).toHaveLength(SUMMARY.length);
  });

  it("maps each skill to a page that explains it and to its source", () => {
    render(<AboutPage reducedMotion />);

    const table = screen.getByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(SKILLS.length);
    rows.forEach((row, index) => {
      const skill = SKILLS[index];
      expect(within(row).getByRole("rowheader")).toHaveTextContent(skill.skill);
      expect(within(row).getByRole("link", { name: skill.page.label })).toHaveAttribute("href", skill.page.href);
      const source = within(row).getByRole("link", { name: skill.source.label });
      expect(source).toHaveAttribute("href", skill.source.href);
      expect(source).toHaveAttribute("rel", "noreferrer");
    });
  });

  it("offers a tour for each amount of time, opening only outside links without a referrer", () => {
    render(<AboutPage reducedMotion />);

    const tours = screen.getByRole("region", { name: "A tour for the time you have" });
    for (const tour of TOURS) {
      const article = within(tours).getByRole("article", { name: new RegExp(`^${tour.minutes} minutes`) });
      const links = within(article).getAllByRole("link");
      expect(links.map((link) => link.getAttribute("href"))).toEqual(tour.stops.map((stop) => stop.href));
      for (const link of links) {
        if (link.getAttribute("href")?.startsWith("http")) expect(link).toHaveAttribute("rel", "noreferrer");
        else expect(link).not.toHaveAttribute("rel");
      }
    }
  });

  it("links to the decisions page and names who runs the lab without inventing a biography", () => {
    render(<AboutPage reducedMotion />);

    expect(screen.getByRole("link", { name: "Decisions, and where the lab stops" })).toHaveAttribute("href", "/decisions");
    expect(screen.getByRole("link", { name: /open the hiring view/i })).toHaveAttribute("href", "/hiring");
    expect(screen.getByText("Built and operated by the GitHub user iam-sebastien.")).toBeInTheDocument();
  });
});
