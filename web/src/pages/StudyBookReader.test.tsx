import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import StudyBookReader from "./StudyBookReader";

/** jsdom has no layout, so every question is one page; the reader then moves from question to question, which is what these follow. */
const key = (name: string, init: KeyboardEventInit = {}) => act(() => { fireEvent.keyDown(window, { key: name, ...init }); });
const heading = () => screen.getByRole("heading", { level: 2 });
const bar = () => document.querySelector(".rdr-bar") as HTMLElement;

beforeEach(() => {
  window.localStorage.clear();
  stubGatedServer();
});
afterEach(() => {
  endGatedServer();
  window.history.replaceState({}, "", "/");
});

describe("StudyBookReader", () => {
  it("opens a book on its first question, with the book named and its place counted", async () => {
    render(<StudyBookReader slug="git" />);
    expect(screen.getByRole("status")).toHaveTextContent("Opening Git…");

    expect(await screen.findByRole("main", { name: "Git questions, as a book" })).toBeInTheDocument();
    expect(heading()).toHaveTextContent(/difference between git fetch and git pull/);
    expect(bar()).toHaveTextContent("Question 1 of 51");
    expect(screen.getByRole("link", { name: "Exit to the Git list" })).toHaveAttribute("href", "/study/git#q-1");
    expect(document.querySelector(".rdr-lead")?.textContent?.trim().length).toBeGreaterThan(20);
    expect(document.querySelector(".rdr-asked")).toHaveTextContent("Asked at");
    expect(screen.getByRole("img", { name: /^Diagram for: / })).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("turns pages with the arrow keys, Home and End, and Exit follows the question being read", async () => {
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");

    key("ArrowRight");
    expect(bar()).toHaveTextContent("Question 2 of 51");
    expect(screen.getByRole("link", { name: "Exit to the Git list" })).toHaveAttribute("href", "/study/git#q-2");
    key(" ");
    expect(bar()).toHaveTextContent("Question 3 of 51");
    key("ArrowLeft");
    key("ArrowLeft");
    key("ArrowLeft");
    expect(bar()).toHaveTextContent("Question 1 of 51");
    key("End");
    expect(bar()).toHaveTextContent("Question 51 of 51");
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
    key("Home");
    expect(bar()).toHaveTextContent("Question 1 of 51");
    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(bar()).toHaveTextContent("Question 2 of 51");
  });

  it("keeps the place in this browser, and an address that names a question wins over it", async () => {
    const first = render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    key("ArrowRight");
    key("ArrowRight");
    expect(window.localStorage.getItem("bashdojo:book:git")).toBe('{"index":2,"start":0}');
    first.unmount();
    expect(document.body.style.overflow).toBe("");

    const again = render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    expect(bar()).toHaveTextContent("Question 3 of 51");
    again.unmount();

    window.history.replaceState({}, "", "/study/git/book?q=7");
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    expect(bar()).toHaveTextContent("Question 7 of 51");
  });

  it("lists the questions in a contents list that can be searched, and opens the one chosen", async () => {
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");

    fireEvent.click(screen.getByRole("button", { name: "Contents" }));
    const contents = screen.getByRole("navigation", { name: "Contents" });
    expect(within(contents).getAllByRole("button")).toHaveLength(51);
    expect(within(contents).getByRole("button", { current: "page" })).toHaveTextContent("01");

    fireEvent.change(within(contents).getByLabelText("Find a question in Git"), { target: { value: "rebase" } });
    const found = within(contents).getAllByRole("button");
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThan(51);
    fireEvent.change(within(contents).getByLabelText("Find a question in Git"), { target: { value: "zzzz-nothing" } });
    expect(within(contents).getByText(/No question matches/)).toBeInTheDocument();

    fireEvent.change(within(contents).getByLabelText("Find a question in Git"), { target: { value: "rebase" } });
    fireEvent.click(within(contents).getAllByRole("button")[0]!);
    expect(screen.queryByRole("navigation", { name: "Contents" })).toBeNull();
    expect(heading().textContent).toMatch(/rebase/i);
    expect(bar().textContent).not.toContain("Question 1 of");
  });

  it("changes the text size and keeps the choice", async () => {
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    const root = screen.getByRole("main");
    expect(root.style.getPropertyValue("--rdr-fs")).toBe("18px");

    fireEvent.click(screen.getByRole("button", { name: "Text settings" }));
    const group = screen.getByRole("group", { name: "Text settings" });
    fireEvent.click(within(group).getByRole("button", { name: "Large" }));
    fireEvent.click(within(group).getByRole("button", { name: "Compact" }));
    expect(root.style.getPropertyValue("--rdr-fs")).toBe("21px");
    expect(JSON.parse(window.localStorage.getItem("bashdojo:reader-prefs")!)).toEqual({ size: "large", spacing: "compact", motion: "animated" });
  });

  it("closes the contents with Escape rather than leaving the book, and a sound switch is off until pressed", async () => {
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    expect(screen.getByRole("button", { name: "Page sound" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "Contents" }));
    key("Escape");
    await waitFor(() => expect(screen.queryByRole("navigation", { name: "Contents" })).toBeNull());
    expect(screen.getByRole("main")).toBeInTheDocument();
  });

  it("says plainly when there is no such book", () => {
    render(<StudyBookReader slug="nope" />);
    expect(screen.getByText("There is no such book.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the study questions" })).toHaveAttribute("href", "/study");
  });
});

/** jsdom draws nothing, so these follow the leaf as elements: which one is on, what it carries, and that it is taken away once it has landed. */
describe("StudyBookReader page turns", () => {
  const screens = (reduced: boolean) => vi.stubGlobal("matchMedia", (query: string) => ({
    // Wide enough for two pages; motion allowed unless the system asks for less.
    matches: query.includes("min-width") ? true : query.includes("reduced-motion") ? reduced : false,
    media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
  const gone = () => waitFor(() => expect(document.querySelector(".rdr-turns")).toBeNull(), { timeout: 3000 });
  const leaf = () => document.querySelector(".rdr-leaf");
  afterEach(() => vi.unstubAllGlobals());

  it("opens with the book's cover, which swings open onto the first spread and is then taken away", async () => {
    screens(false);
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");

    expect(leaf()).toHaveClass("rdr-leaf--next");
    expect(document.querySelector(".rdr-leaf__front .rdr-cover")).toHaveTextContent(/Interview Q&A\s*Git\s*51 questions/);
    expect(document.querySelector(".rdr-leaf__back")).toHaveTextContent("Question 1");
    // It is for the eye only: the reader's own heading is still the one heading, and the leaf is hidden from a screen reader.
    expect(document.querySelector(".rdr-turns")).toHaveAttribute("aria-hidden", "true");
    expect(heading()).toHaveTextContent(/difference between git fetch and git pull/);
    await gone();
    expect(screen.getByRole("main")).not.toHaveClass("rdr--turning");
  });

  it("turns a leaf forward and back, carrying the old page away and the new one round", async () => {
    screens(false);
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    await gone();

    key("ArrowRight");
    expect(bar()).toHaveTextContent("Question 2 of 51");
    expect(leaf()).toHaveClass("rdr-leaf--next");
    expect(document.querySelector(".rdr-under")).toHaveTextContent("Question 1");
    expect(document.querySelector(".rdr-leaf__back")).toHaveTextContent("Question 2");
    expect(screen.getByRole("main")).toHaveClass("rdr--turning");
    await gone();

    key("ArrowLeft");
    expect(bar()).toHaveTextContent("Question 1 of 51");
    expect(leaf()).toHaveClass("rdr-leaf--prev");
    expect(document.querySelector(".rdr-leaf__front")).toHaveTextContent("Question 2");
    await gone();
  });

  it("does not turn a leaf when the visitor chose Still, and keeps that choice", async () => {
    screens(false);
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    await gone();

    fireEvent.click(screen.getByRole("button", { name: "Text settings" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Text settings" })).getByRole("button", { name: "Still" }));
    expect(screen.getByRole("main")).toHaveClass("rdr--still");
    key("ArrowRight");
    expect(bar()).toHaveTextContent("Question 2 of 51");
    expect(document.querySelector(".rdr-turns")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem("bashdojo:reader-prefs")!)).toMatchObject({ motion: "still" });
  });

  it("stays still when the system asks for less motion, whatever the reader's setting says", async () => {
    screens(true);
    render(<StudyBookReader slug="git" />);
    await screen.findByRole("main");
    expect(document.querySelector(".rdr-turns")).toBeNull();
    expect(screen.getByRole("main")).toHaveClass("rdr--still");
    key("ArrowRight");
    expect(bar()).toHaveTextContent("Question 2 of 51");
    expect(document.querySelector(".rdr-turns")).toBeNull();
  });
});
