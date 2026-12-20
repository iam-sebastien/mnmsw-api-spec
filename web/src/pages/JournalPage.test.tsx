import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JOURNAL_ENTRIES, type JournalEntry } from "@/content/journal";
import { JournalPage } from "./JournalPage";

const ENTRIES: JournalEntry[] = [
  {
    slug: "first",
    title: "First entry",
    date: "2026-12-02",
    summary: "What happened first.",
    tags: ["CI"],
    body: "See [the PR](https://github.com/iam-sebastien/mnmsw-api-spec/pull/1) and [the other entry](#second).",
  },
  { slug: "second", title: "Second entry", date: "2026-12-01", summary: "Then this.", tags: [], body: "Plain text." },
];

describe("JournalPage", () => {
  it("indexes each entry and links to its anchor", () => {
    render(<JournalPage entries={ENTRIES} />);

    const index = screen.getByRole("navigation", { name: "Journal entries" });
    expect(within(index).getByRole("link", { name: "First entry" })).toHaveAttribute("href", "#first");
    expect(within(index).getByText("December 2, 2026")).toBeInTheDocument();
    expect(within(index).getByText("CI")).toBeInTheDocument();
  });

  it("renders each body from Markdown under its own heading", () => {
    const { container } = render(<JournalPage entries={ENTRIES} />);

    expect(container.querySelector("article#first")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Second entry" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "the PR" })).toHaveAttribute("rel", "noreferrer");
    expect(screen.getByRole("link", { name: "the other entry" })).not.toHaveAttribute("rel");
  });

  it("publishes the bundled entries by default", () => {
    const { container } = render(<JournalPage />);

    expect(container.querySelectorAll("article")).toHaveLength(JOURNAL_ENTRIES.length);
  });
});
