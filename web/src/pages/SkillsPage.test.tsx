import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { workSkills } from "@/content/skills";
import { HERO_WORDS } from "@/night/content";
import { SkillsPage } from "./SkillsPage";

const sectionOf = (slug: string) => document.getElementById(`skills-${slug}`) as HTMLElement;

describe("SkillsPage", () => {
  it("has one heading, and a section for each kind of work on the home page, in its order", () => {
    const { container } = render(<SkillsPage />);

    expect(screen.getAllByRole("heading", { level: 1 }).map((heading) => heading.textContent)).toEqual(["Skills"]);
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(
      workSkills().map((entry) => `${entry.word} · ${entry.skills.length}`),
    );
    expect(workSkills().map((entry) => entry.word)).toEqual([...HERO_WORDS]);
    expect(container.querySelector("main")).toHaveClass("skills-page");
  });

  it("offers a way to each section from the top, in the same words", () => {
    render(<SkillsPage />);

    const jump = screen.getByRole("navigation", { name: "Kinds of work" });
    const links = within(jump).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([...HERO_WORDS]);
    for (const [at, entry] of workSkills().entries()) {
      expect(links[at]).toHaveAttribute("href", `#skills-${entry.slug}`);
      expect(sectionOf(entry.slug)).toBeInTheDocument();
      expect(sectionOf(entry.slug)).toHaveAccessibleName(`${entry.word} · ${entry.skills.length}`);
    }
  });

  it("gives every skill a card with what it is, and a link to each book that teaches it", () => {
    render(<SkillsPage />);

    for (const entry of workSkills()) {
      const section = within(sectionOf(entry.slug));
      expect(section.getByText(entry.about)).toBeInTheDocument();
      for (const skill of entry.skills) {
        const card = section.getByRole("heading", { level: 3, name: skill.name }).closest("li") as HTMLElement;
        expect(within(card).getByText(skill.what)).toBeInTheDocument();
        expect(card.querySelector(".sk-mono")).toHaveTextContent(skill.name.charAt(0).toUpperCase());
        if (skill.books.length) {
          const books = within(card).getByRole("list", { name: `Books for ${skill.name}`, hidden: true });
          expect(within(books).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual(
            skill.books.map((book) => [book.title, `/books/${book.id}`]),
          );
          expect(within(card).getByText(`${skill.books.length} ${skill.books.length === 1 ? "book" : "books"}`)).toBeInTheDocument();
        } else {
          expect(within(card).queryByRole("list", { hidden: true })).toBeNull();
          expect(card.querySelector("details")).toBeNull();
          expect(within(card).getByText("No book yet")).toBeInTheDocument();
        }
      }
    }
  });

  it("links a shared skill, such as Kubernetes, to the same books in every section that lists it", () => {
    render(<SkillsPage />);

    const lists = screen.getAllByRole("list", { name: "Books for Kubernetes", hidden: true });
    expect(lists.length).toBeGreaterThan(1);
    const forms = lists.map((list) => within(list).getAllByRole("link").map((link) => link.getAttribute("href")).join());
    expect(new Set(forms).size).toBe(1);
    expect(forms[0]).toBe(
      "/books/complete-notes,/books/complete-notes-cloud-devops,/books/container-orchestration,/books/production-troubleshooting,/books/kubernetes-autoscaling,/books/devops-commands-cheat-sheet",
    );
  });

  it("is a grid of cards, one for each skill, built like the reference's: a tile, a small label and a pill, then the name and a line", () => {
    const { container } = render(<SkillsPage />);

    expect(container.querySelectorAll(".sk-card")).toHaveLength(workSkills().reduce((sum, entry) => sum + entry.skills.length, 0));
    for (const card of container.querySelectorAll(".sk-card")) {
      expect(card.querySelector(".sk-top .sk-mono")).not.toBeNull();
      expect(card.querySelector(".sk-top .sk-tag")).toHaveTextContent("Tool");
      expect(card.querySelector(".sk-top .sk-lvl")).not.toBeNull();
      expect(card.querySelector("h3 + .sk-meta")).not.toBeNull();
    }
    expect(container.querySelector(".sk-row, .sk-list, .sk-tile, .sk-pill")).toBeNull();
  });

  it("folds each tool's books under \"Books\", closed, so the cards stay short until one is opened", () => {
    const { container } = render(<SkillsPage />);

    const folds = container.querySelectorAll(".sk-card details.sk-fold");
    expect(folds).toHaveLength(workSkills().reduce((sum, entry) => sum + entry.skills.filter((skill) => skill.books.length).length, 0));
    for (const fold of folds) {
      expect(fold).not.toHaveAttribute("open");
      expect(fold.querySelector(":scope > summary")).toHaveTextContent(/^Books$/);
      expect(fold.querySelectorAll("a").length).toBeGreaterThan(0);
    }
  });

  it("sets each kind of work in two columns: its name, count and meaning on the side, its cards beside them", () => {
    render(<SkillsPage />);

    for (const entry of workSkills()) {
      const section = sectionOf(entry.slug);
      expect(section).toHaveClass("sk-section");
      const side = section.querySelector(":scope > .sk-side") as HTMLElement;
      expect(within(side).getByRole("heading", { level: 2 })).toHaveTextContent(`${entry.word} · ${entry.skills.length}`);
      expect(within(side).getByText(entry.about)).toBeInTheDocument();
      expect(section.querySelectorAll(":scope > .sk-grid > .sk-card")).toHaveLength(entry.skills.length);
    }
  });

  it("opens with the reference's small title and one line, not the display headline", () => {
    const { container } = render(<SkillsPage />);

    expect(container.querySelector(".ph")).toBeNull();
    const head = container.querySelector(".sk-head") as HTMLElement;
    expect(within(head).getByRole("heading", { level: 1 })).toHaveTextContent("Skills");
    expect(head.querySelector(".sk-lede")).toHaveTextContent("Each one links to the books on this site that teach it.");
  });

  it("says nothing of courses, lessons, levels or hours, and has no buttons", () => {
    const { container } = render(<SkillsPage />);

    expect(container.textContent).not.toMatch(/enrol|lesson|course|beginner|intermediate|\bhours?\b/i);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("ends with the way on to the Books section", () => {
    render(<SkillsPage />);

    expect(screen.getByRole("link", { name: /Open the Books section/ })).toHaveAttribute("href", "/books");
  });
});
