import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GROUPS, QUESTIONS, TOPICS, interviewStats, questionsFor } from "@/content/interview";
import { InterviewPage } from "./InterviewPage";

beforeEach(() => {
  window.history.replaceState({}, "", "/interview");
});

afterEach(() => {
  window.history.replaceState({}, "", "/");
});

function item(question: string) {
  const found = screen.getByText(question).closest("details");
  if (!found) throw new Error(`No details around "${question}"`);
  return found;
}

describe("the interview page", () => {
  it("opens with one h1, what the page is, and three counts that come from the questions themselves", () => {
    render(<InterviewPage />);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Questions an interviewer would ask about this platform");
    expect(screen.getByText("Interview Q&A")).toBeInTheDocument();
    const stats = interviewStats();
    const row = (label: string) => screen.getByText(label).closest("div");
    expect(row("Questions")).toHaveTextContent(`Questions${stats.questions}`);
    expect(row("Topics")).toHaveTextContent(`Topics${stats.topics}`);
    expect(row("Sources linked")).toHaveTextContent(`Sources linked${stats.sources}`);
  });

  it("puts the eight topics on a shelf, each linking to its list with its own count", () => {
    render(<InterviewPage />);

    const shelf = within(screen.getByRole("navigation", { name: "Topics" }));
    const links = shelf.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(TOPICS.map((topic) => `#topic-${topic.id}`));
    TOPICS.forEach((topic, index) => {
      expect(links[index]).toHaveTextContent(`${topic.label}${questionsFor(topic.id).length}questions`);
      expect(document.getElementById(`topic-${topic.id}`)).not.toBeNull();
    });
  });

  it("lists every question under its topic, closed, in the order of the content, and links each topic to its page", () => {
    render(<InterviewPage />);

    for (const topic of TOPICS) {
      const section = screen.getByRole("region", { name: topic.label });
      const asked = within(section).getAllByRole("listitem").filter((entry) => entry.querySelector(":scope > details"));

      expect(asked.map((entry) => entry.querySelector("summary")?.textContent)).toEqual(questionsFor(topic.id).map((question) => question.question));
      // Answers link to pages too (the map's, for one), so the link at the foot of the book is the one after the list.
      const foot = section.querySelector(":scope > a.qa-page");
      expect(foot).toHaveTextContent(new RegExp(`^${topic.page}`));
      expect(foot).toHaveAttribute("href", topic.href);
    }
    expect(document.querySelectorAll("details")).toHaveLength(QUESTIONS.length);
    expect(document.querySelectorAll("details[open]")).toHaveLength(0);
    expect(document.querySelectorAll("[id]").length).toBeGreaterThan(QUESTIONS.length);
    for (const question of QUESTIONS) expect(document.getElementById(question.id)?.tagName, question.id).toBe("DETAILS");
  });

  it("shows an answer with its limit, its sources and the page that shows it, and links outward safely", () => {
    render(<InterviewPage />);
    const mesh = QUESTIONS.find((question) => question.id === "kubernetes-service-mesh")!;
    const answer = within(item(mesh.question));

    expect(answer.getByText(mesh.answer[0])).toBeInTheDocument();
    expect(answer.getByText(mesh.limit!, { exact: false })).toBeInTheDocument();
    expect(answer.getByText("Limit.")).toBeInTheDocument();
    const sources = within(answer.getByRole("list", { name: "Sources" })).getAllByRole("link");
    expect(sources.map((link) => link.getAttribute("href"))).toEqual(mesh.sources.map((source) => source.href));
    for (const link of sources) expect(link).toHaveAttribute("rel", "noreferrer");
    expect(sources[0]).toHaveTextContent(/\(external site\)$/);

    const run = QUESTIONS.find((question) => question.id === "ci-cd-merge-to-staging")!;
    expect(within(item(run.question)).getByRole("link", { name: /^Follow one real run, from merge to staging/ })).toHaveAttribute("href", "/ci-cd/run");
  });

  it("says no limit where the page states none, and never adds one", () => {
    render(<InterviewPage />);
    const count = QUESTIONS.filter((question) => question.limit).length;

    expect(screen.getAllByText("Limit.")).toHaveLength(count);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(QUESTIONS.length);
  });

  it("filters by words from the question, the answer or the limit, opens what it finds, and says how many", () => {
    render(<InterviewPage />);
    const box = screen.getByRole("searchbox", { name: "Filter the questions" });
    expect(screen.getByRole("status")).toHaveTextContent("");

    fireEvent.change(box, { target: { value: "Cosign" } });

    const found = QUESTIONS.filter((question) => [question.question, ...question.answer, question.limit ?? ""].join(" ").toLowerCase().includes("cosign"));
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThan(QUESTIONS.length);
    expect(screen.getByRole("status")).toHaveTextContent(`${found.length} of ${QUESTIONS.length} questions`);
    expect(document.querySelectorAll("details")).toHaveLength(found.length);
    expect(document.querySelectorAll("details[open]")).toHaveLength(found.length);
    // A topic with nothing left disappears; one with something shows "n of m".
    for (const topic of TOPICS) {
      const here = found.filter((question) => question.topic === topic.id).length;
      expect(screen.queryByRole("region", { name: topic.label }) !== null, topic.label).toBe(here > 0);
      if (here > 0) expect(within(screen.getByRole("region", { name: topic.label })).getByText(`${here} of ${questionsFor(topic.id).length}`)).toBeInTheDocument();
    }
  });

  it("needs every word, and says so when nothing has them all, and brings everything back when cleared", () => {
    render(<InterviewPage />);
    const box = screen.getByRole("searchbox", { name: "Filter the questions" });

    fireEvent.change(box, { target: { value: "  kyverno zxqv " } });
    expect(screen.getByRole("status")).toHaveTextContent("No question has all of “kyverno zxqv”.");
    expect(document.querySelectorAll("details")).toHaveLength(0);
    expect(screen.queryAllByRole("region")).toHaveLength(0);
    // The shelf stays, so there is still a way back into the topics.
    expect(screen.getByRole("navigation", { name: "Topics" })).toBeInTheDocument();

    fireEvent.change(box, { target: { value: "" } });
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(document.querySelectorAll("details")).toHaveLength(QUESTIONS.length);
    expect(document.querySelectorAll("details[open]")).toHaveLength(0);
  });

  it("opens the question an address points at, and no other", () => {
    window.history.replaceState({}, "", "/interview#devsecops-privileged");
    render(<InterviewPage />);

    const open = [...document.querySelectorAll("details[open]")].map((element) => element.id);
    expect(open).toEqual(["devsecops-privileged"]);
  });

  it("follows the address when it changes while the page is open, brings back a question a filter was hiding, and scrolls to it", () => {
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, writable: true, value: scroll });
    try {
      render(<InterviewPage />);
      fireEvent.change(screen.getByRole("searchbox", { name: "Filter the questions" }), { target: { value: "cosign" } });
      expect(document.getElementById("devsecops-privileged")).toBeNull();
      scroll.mockClear();

      act(() => {
        window.history.replaceState({}, "", "/interview#devsecops-privileged");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      });

      expect(screen.getByRole("searchbox", { name: "Filter the questions" })).toHaveValue("");
      expect([...document.querySelectorAll("details[open]")].map((element) => element.id)).toEqual(["devsecops-privileged"]);
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll.mock.contexts[0]).toBe(document.getElementById("devsecops-privileged"));
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it("leaves the filter and the scroll alone when the address names a topic or nothing", () => {
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, writable: true, value: scroll });
    try {
      render(<InterviewPage />);
      fireEvent.change(screen.getByRole("searchbox", { name: "Filter the questions" }), { target: { value: "cosign" } });

      for (const hash of ["#topic-devsecops", "#nothing-here", ""]) {
        act(() => {
          window.history.replaceState({}, "", `/interview${hash}`);
          window.dispatchEvent(new HashChangeEvent("hashchange"));
        });
      }

      expect(screen.getByRole("searchbox", { name: "Filter the questions" })).toHaveValue("cosign");
      expect(scroll).not.toHaveBeenCalled();
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it("stops listening for address changes when it goes away", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<InterviewPage />);

    unmount();

    expect(remove).toHaveBeenCalledWith("hashchange", expect.any(Function));
    remove.mockRestore();
  });

  it("survives an address that is not a question, or not valid text", () => {
    for (const hash of ["#nothing-here", "#%", "#%E0%A4%A", "#"]) {
      window.history.replaceState({}, "", `/interview${hash}`);
      const { unmount } = render(<InterviewPage />);

      expect(document.querySelectorAll("details")).toHaveLength(QUESTIONS.length);
      expect(document.querySelectorAll("details[open]"), hash).toHaveLength(0);
      unmount();
    }
  });

  it("names no internal host, address or private route", () => {
    const { container } = render(<InterviewPage />);

    expect(container.innerHTML).not.toMatch(/\.ts\.net|\.svc\b|10\.10\.|\/metrics|\/dashboard|mailto:|tel:|@gmail|\/Users\/|lab\.internal/);
  });
});

function view(name: "Books" | "List" | "Flashcards") {
  fireEvent.click(screen.getByRole("button", { name }));
}

function choose(topic: string) {
  fireEvent.change(screen.getByRole("combobox", { name: "Book" }), { target: { value: topic } });
}

const LIMITED = QUESTIONS.filter((question) => question.limit);

describe("the shelf's headings", () => {
  it("puts the books under three headings, each with how many books and questions it holds", () => {
    render(<InterviewPage />);

    const groups = within(screen.getByRole("navigation", { name: "Topics" })).getAllByRole("group");
    expect(groups.map((group) => within(group).getByText(/^(Platform|Delivery|Records)$/).textContent)).toEqual(GROUPS.map((group) => group.label));
    groups.forEach((group, index) => {
      const books = GROUPS[index].topics.map((id) => TOPICS.find((topic) => topic.id === id)!);
      const total = books.reduce((sum, book) => sum + questionsFor(book.id).length, 0);

      expect(group).toHaveAccessibleName(GROUPS[index].label);
      expect(within(group).getByText(GROUPS[index].line)).toBeInTheDocument();
      expect(within(group).getByText(`${books.length} books · ${total} questions`)).toBeInTheDocument();
      expect(within(group).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(books.map((book) => `#topic-${book.id}`));
    });
  });
});

describe("the three views", () => {
  it("start on the books, with the shelf, and say which one is showing", () => {
    render(<InterviewPage />);

    const buttons = within(screen.getByRole("group", { name: "View" })).getAllByRole("button");
    expect(buttons.map((button) => [button.textContent, button.getAttribute("aria-pressed")])).toEqual([["Books", "true"], ["List", "false"], ["Flashcards", "false"]]);
    expect(screen.getByRole("navigation", { name: "Topics" })).toBeInTheDocument();
    expect(screen.getAllByRole("region")).toHaveLength(TOPICS.length);
  });

  it("show the list as one flat run of every question in the shelf's order, each naming its book, and no shelf", () => {
    render(<InterviewPage />);

    view("List");

    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("navigation", { name: "Topics" })).toBeNull();
    const all = within(screen.getByRole("region", { name: "All questions" }));
    const summaries = [...document.querySelectorAll("summary")];
    expect(summaries).toHaveLength(QUESTIONS.length);
    expect(summaries.map((summary) => summary.firstElementChild?.textContent)).toEqual(QUESTIONS.map((question) => question.question));
    expect(summaries.map((summary) => summary.querySelector(".qa-tag")?.textContent)).toEqual(QUESTIONS.map((question) => TOPICS.find((topic) => topic.id === question.topic)!.label));
    expect(all.getAllByRole("listitem").length).toBeGreaterThanOrEqual(QUESTIONS.length);
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    for (const question of QUESTIONS) expect(document.getElementById(question.id)?.tagName, question.id).toBe("DETAILS");
  });

  it("go back to the books with the shelf, and keep what was typed or chosen across all three", () => {
    render(<InterviewPage />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Filter the questions" }), { target: { value: "kyverno" } });
    choose("devsecops");
    const expected = QUESTIONS.filter((question) => question.topic === "devsecops" && [question.question, ...question.answer, question.limit ?? ""].join(" ").toLowerCase().includes("kyverno"));

    view("List");
    expect(document.querySelectorAll("details")).toHaveLength(expected.length);
    view("Flashcards");
    expect(screen.getByText(`Card 1 of ${expected.length}`)).toBeInTheDocument();
    view("Books");

    expect(screen.getByRole("navigation", { name: "Topics" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Filter the questions" })).toHaveValue("kyverno");
    expect(screen.getByRole("combobox", { name: "Book" })).toHaveValue("devsecops");
    expect(document.querySelectorAll("details")).toHaveLength(expected.length);
  });

  it("show a message and no list when the filters leave nothing", () => {
    render(<InterviewPage />);
    view("List");

    fireEvent.change(screen.getByRole("searchbox", { name: "Filter the questions" }), { target: { value: "zxqv" } });

    expect(screen.getByRole("status")).toHaveTextContent("No question has all of “zxqv”.");
    expect(screen.queryByRole("region", { name: "All questions" })).toBeNull();
    view("Flashcards");
    expect(screen.queryByRole("region", { name: "Flashcards" })).toBeNull();
  });

  it("leave the flashcards for the books when an address points at a question, and open it there", () => {
    const scroll = vi.fn();
    Object.defineProperty(Element.prototype, "scrollIntoView", { configurable: true, writable: true, value: scroll });
    try {
      render(<InterviewPage />);
      view("Flashcards");
      expect(document.querySelectorAll("details")).toHaveLength(0);

      act(() => {
        window.history.replaceState({}, "", "/interview#devsecops-privileged");
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      });

      expect(screen.getByRole("button", { name: "Books" })).toHaveAttribute("aria-pressed", "true");
      expect([...document.querySelectorAll("details[open]")].map((element) => element.id)).toEqual(["devsecops-privileged"]);
      expect(scroll.mock.contexts.at(-1)).toBe(document.getElementById("devsecops-privileged"));
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it("stay in the list when an address points at a question, and clear the filters that hid it", () => {
    render(<InterviewPage />);
    view("List");
    choose("run");

    act(() => {
      window.history.replaceState({}, "", "/interview#devsecops-privileged");
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });

    expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("combobox", { name: "Book" })).toHaveValue("all");
    expect([...document.querySelectorAll("details[open]")].map((element) => element.id)).toEqual(["devsecops-privileged"]);
  });
});

describe("the filters beyond the words", () => {
  it("offer every book and narrow the books view to the one chosen, saying how many are left", () => {
    render(<InterviewPage />);
    const select = screen.getByRole("combobox", { name: "Book" });
    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual(["All books", ...TOPICS.map((topic) => topic.label)]);

    choose("backup");

    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Backup & restore" })).toBeInTheDocument();
    const count = questionsFor("backup").length;
    expect(within(screen.getByRole("region", { name: "Backup & restore" })).getByText(`${count} of ${count}`)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(`${count} of ${QUESTIONS.length} questions`);
    expect(document.querySelectorAll("details[open]")).toHaveLength(0);
  });

  it("keep only the questions whose page states a limit, and show a limit in every one", () => {
    render(<InterviewPage />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Only questions that state a limit" }));

    expect(document.querySelectorAll("details")).toHaveLength(LIMITED.length);
    expect([...document.querySelectorAll("details")].map((element) => element.id)).toEqual(LIMITED.map((question) => question.id));
    expect(screen.getByRole("status")).toHaveTextContent(`${LIMITED.length} of ${QUESTIONS.length} questions`);
    expect(screen.getAllByText("Limit.")).toHaveLength(LIMITED.length);
  });

  it("combine, say so when nothing is left, and are cleared together", () => {
    render(<InterviewPage />);
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();

    choose("run");
    fireEvent.click(screen.getByRole("checkbox", { name: "Only questions that state a limit" }));
    expect(screen.getByRole("status")).toHaveTextContent("No question matches these filters.");

    fireEvent.change(screen.getByRole("searchbox", { name: "Filter the questions" }), { target: { value: "zxqv" } });
    expect(screen.getByRole("status")).toHaveTextContent("No question has all of “zxqv” with these filters.");

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(screen.getByRole("searchbox", { name: "Filter the questions" })).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Book" })).toHaveValue("all");
    expect(screen.getByRole("checkbox", { name: "Only questions that state a limit" })).not.toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent("");
    expect(document.querySelectorAll("details")).toHaveLength(QUESTIONS.length);
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });
});

describe("the flashcards", () => {
  it("start on the first question of the shelf with its answer hidden, and show the answer only when asked", () => {
    render(<InterviewPage />);

    view("Flashcards");

    const cards = within(screen.getByRole("region", { name: "Flashcards" }));
    expect(cards.getByText(`Card 1 of ${QUESTIONS.length}`)).toBeInTheDocument();
    expect(cards.getByRole("heading", { level: 2 })).toHaveTextContent(QUESTIONS[0].question);
    expect(cards.getByText(TOPICS[0].label)).toBeInTheDocument();
    expect(cards.getByText(QUESTIONS[0].answer[0])).not.toBeVisible();
    expect(cards.getByRole("button", { name: "Show answer" })).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(cards.getByRole("button", { name: "Show answer" }));

    expect(cards.getByText(QUESTIONS[0].answer[0])).toBeVisible();
    expect(cards.getByRole("button", { name: "Hide answer" })).toHaveAttribute("aria-expanded", "true");
  });

  it("deal the filtered questions only, and start again from the first when the filters change", () => {
    render(<InterviewPage />);
    view("Flashcards");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText(`Card 2 of ${QUESTIONS.length}`)).toBeInTheDocument();

    choose("inventory");

    const deck = questionsFor("inventory");
    expect(screen.getByText(`Card 1 of ${deck.length}`)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(deck[0].question);
  });
});
