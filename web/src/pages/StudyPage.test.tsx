import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BRAND } from "@/brand/brand";
import { BOOKS, COMPANIES, TOTALS } from "@/study/books";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import { StudyPage } from "./StudyPage";

beforeEach(() => {
  stubGatedServer();
});
afterEach(() => {
  endGatedServer();
  window.history.replaceState({}, "", "/");
});

const fmt = (n: number) => n.toLocaleString("en-US");

/** The count line under the filters; the file library below has a status line of its own. */
const counted = () => document.querySelector(".cat-count") as HTMLElement;

describe("StudyPage", () => {
  it("sits in the site's container, so its left edge is the header's", () => {
    render(<StudyPage />);
    expect(document.querySelector(".cat")).toHaveClass("shell");
  });

  it("states the totals the data holds, says every question has an answer, and names its author", () => {
    render(<StudyPage />);
    expect(screen.getByRole("heading", { level: 1, name: "DevOps & Cloud Interview Questions" })).toBeInTheDocument();
    const lede = document.querySelector(".cat-lede")?.textContent ?? "";
    expect(lede).toContain(`${fmt(TOTALS.questions)} questions in ${TOTALS.books} books, each with an answer`);
    expect(lede).toContain(`${fmt(TOTALS.diagrams)} answers have a diagram`);
    expect(lede).toContain(`${fmt(TOTALS.tagged)} name the companies`);
    expect(lede).toContain(`${TOTALS.companies} in all`);
    expect(screen.getByText(`By ${BRAND.owner}`)).toBeInTheDocument();
    const stats = Object.fromEntries([...document.querySelectorAll(".cat-stats div")].map((one) => [one.querySelector("dt")?.textContent, one.querySelector("dd")?.textContent]));
    expect(stats).toEqual({ questions: fmt(TOTALS.questions), topics: String(TOTALS.books), diagrams: fmt(TOTALS.diagrams) });
  });

  it("stands the sixteen books on three shelves, each cover opening the book and a link under it listing its questions", () => {
    render(<StudyPage />);
    const shelves = [...document.querySelectorAll<HTMLElement>(".cat-shelf")];
    expect(shelves.map((shelf) => within(shelf).getByRole("heading", { level: 2 }).textContent)).toEqual(["DevOps", "Cloud", "Managerial"]);
    expect(screen.getByText("12 books · 1,801 questions")).toBeInTheDocument();
    expect(screen.getByText("3 books · 509 questions")).toBeInTheDocument();
    expect(screen.getByText("1 book · 220 questions")).toBeInTheDocument();
    for (const book of BOOKS) {
      expect(screen.getByRole("link", { name: `${book.title}: ${fmt(book.count)} questions. Open the book` })).toHaveAttribute("href", `/study/${book.slug}/book`);
      expect(screen.getByRole("link", { name: `Browse ${book.title} questions as a list` })).toHaveAttribute("href", `/study/${book.slug}`);
    }
    expect(document.querySelectorAll(".cat-book-icon img")).toHaveLength(BOOKS.length);
    for (const image of document.querySelectorAll<HTMLImageElement>(".cat-book-icon img")) expect(image.getAttribute("src"), "an icon that did not load").toBeTruthy();
  });

  it("has the visitor's own files below the books, and none of the product claims the old page made that this site cannot back", () => {
    render(<StudyPage />);
    expect(screen.getByRole("heading", { level: 2, name: "Your study files" })).toBeInTheDocument();
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/\bPro\b|members|video|flashcard|lab where|Indian languages|discord|youtube|udemy|escbash|Abhishek|real interviews/i);
    for (const link of document.querySelectorAll("a[href]")) expect(link.getAttribute("href"), "an outside link").not.toMatch(/^https?:/);
  });

  it("offers every company the data names, with its count, and a search through them", () => {
    render(<StudyPage />);
    fireEvent.click(screen.getByRole("button", { name: "Company: All companies" }));
    const list = screen.getByRole("listbox", { name: "Company" });
    expect(within(list).getAllByRole("option")).toHaveLength(COMPANIES.length + 1);
    expect(within(list).getByRole("option", { name: `Amazon ${COMPANIES.find((one) => one.name === "Amazon")?.count}` })).toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search company" }), { target: { value: "capg" } });
    expect(within(list).getAllByRole("option").map((option) => option.textContent)).toEqual([`Capgemini${COMPANIES.find((one) => one.name === "Capgemini")?.count}`]);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search company" }), { target: { value: "zzzz" } });
    expect(within(list).getByText("No match")).toBeInTheDocument();
  });

  it("counts the questions that match a company, keeps only the books that have any, and puts the filter in the address", async () => {
    render(<StudyPage />);
    fireEvent.click(screen.getByRole("button", { name: "Company: All companies" }));
    fireEvent.click(screen.getByRole("option", { name: /^Amazon / }));
    expect(window.location.search).toBe("?company=Amazon");
    const total = COMPANIES.find((one) => one.name === "Amazon")?.count as number;
    await waitFor(() => expect(counted()).toHaveTextContent(new RegExp(`^${total} questions in \\d+ books$`)));
    expect(screen.getByRole("heading", { level: 2, name: "Amazon" })).toBeInTheDocument();

    const covers = screen.getAllByRole("link", { name: /questions? match\. Open the whole book$/ });
    expect(covers.length).toBeGreaterThan(0);
    expect(covers.length).toBeLessThan(BOOKS.length);
    const matched = covers.map((cover) => Number(/: (\d+) of/.exec(cover.getAttribute("aria-label") ?? "")?.[1]));
    expect(matched.reduce((sum, n) => sum + n, 0)).toBe(total);
    expect(screen.getByRole("link", { name: "Browse Kubernetes questions as a list" })).toHaveAttribute("href", "/study/kubernetes?company=Amazon");

    fireEvent.click(screen.getByRole("link", { name: "Clear filters" }));
    expect(window.location.search).toBe("");
    expect(screen.getAllByRole("link", { name: /questions\. Open the book$/ })).toHaveLength(BOOKS.length);
  });

  it("narrows by level too, and says how many questions are left", async () => {
    window.history.replaceState({}, "", "/study?level=advanced");
    render(<StudyPage />);
    expect(screen.getByRole("button", { name: "Level: Advanced" })).toBeInTheDocument();
    await waitFor(() => expect(counted()).toHaveTextContent(/^\d+ questions in \d+ books$/));

    fireEvent.click(screen.getByRole("button", { name: "Company: All companies" }));
    fireEvent.click(screen.getByRole("option", { name: /^Infinite Solutions / }));
    expect(window.location.search).toBe("?company=Infinite+Solutions&level=advanced");
    await waitFor(() => expect(counted()).toHaveTextContent(/^\d+ questions? in \d+ books?$/));
  });

  it("reads the filters from the address, so a link to a filtered shelf works", async () => {
    window.history.replaceState({}, "", "/study?company=Capgemini&level=beginner");
    render(<StudyPage />);
    expect(screen.getByRole("button", { name: "Company: Capgemini" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Level: Beginner" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Capgemini · Beginner" })).toBeInTheDocument();
    await waitFor(() => expect(counted()).toHaveTextContent(/^\d+ questions? in \d+ books?$/));
  });
});
