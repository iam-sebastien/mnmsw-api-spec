import { BRAND } from "@/brand/brand";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SKILLS, SUMMARY } from "@/content/hiring";
import { AboutPage } from "./AboutPage";

describe("AboutPage", () => {
  it("opens with three one-line chapters taken from the thirty-second summary", () => {
    render(<AboutPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("A homelab run like production.");
    const chapters = within(screen.getByRole("list", { name: "In thirty seconds" })).getAllByRole("listitem");
    expect(chapters).toHaveLength(3);
    chapters.forEach((chapter, index) => expect(SUMMARY[index]).toContain(chapter.querySelector("p")!.textContent));
  });

  it("maps each skill to its source, and to a page where one explains it", () => {
    render(<AboutPage />);

    const skills = screen.getByRole("region", { name: "Skills, and where to check them" });
    const rows = within(skills).getAllByRole("listitem");
    expect(rows).toHaveLength(SKILLS.length);
    rows.forEach((row, index) => {
      const skill = SKILLS[index];
      expect(row).toHaveTextContent(skill.skill);
      if (skill.page) expect(within(row).getByRole("link", { name: skill.page.label })).toHaveAttribute("href", skill.page.href);
      else expect(within(row).getAllByRole("link")).toHaveLength(1);
      const source = within(row).getByRole("link", { name: new RegExp(skill.source.label) });
      expect(source).toHaveAttribute("href", skill.source.href);
      expect(source).toHaveAttribute("rel", "noreferrer");
    });
  });

  it("ends with the ways to reach the owner, before the way on", () => {
    render(<AboutPage />);

    const contact = screen.getByRole("region", { name: "Get in touch" });
    expect(within(contact).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      expect.stringMatching(/^mailto:/),
      "https://www.linkedin.com/in/atemnkeng-sebastien-44900a25a",
    ]);
  });

  it("names who runs the lab without inventing a biography, and goes on to the environment", () => {
    render(<AboutPage />);

    expect(screen.getByText(new RegExp(`${BRAND.authorLine}\\.`))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Explore the environment/ })).toHaveAttribute("href", "/environment");
  });
});
