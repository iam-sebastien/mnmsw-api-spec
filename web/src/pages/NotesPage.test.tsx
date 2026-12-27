import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_STORED_CHARS, loadFiles, saveFiles } from "@/content/notes";
import { NotesPage } from "./NotesPage";

const KEY = "interview-notes.v1";

const LINUX = "# Linux\n\n## What is a socket?\nAn endpoint\nfor talking.\n\n## How do I list ports?\n```bash\nss -tlnp\n```\n";

const file = (name: string, content: string) => new File([content], name);

function add(...files: File[]) {
  fireEvent.change(screen.getByLabelText(/Notes files/), { target: { files } });
}

const status = () => screen.getAllByRole("status")[0]!;

beforeEach(() => window.localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("NotesPage", () => {
  it("starts with no notes of its own: the way to add them and how to write them open, in a layout that is already in place", () => {
    const { container } = render(<NotesPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Your interview notes" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Notes files/)).toHaveAttribute("type", "file");
    expect(screen.getByText("How to write the notes").closest("details")).toHaveAttribute("open");
    expect(container.querySelectorAll("details.qa-item")).toHaveLength(0);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it("shows the whole layout before any note is added: zero counts, the view switch, an empty shelf, a filter waiting for notes, and a line where the books go", () => {
    const { container } = render(<NotesPage />);

    expect([...container.querySelectorAll(".qa-stats div")].map((one) => one.textContent)).toEqual(["Notes0", "Books0", "Files0"]);
    expect(screen.getByRole("group", { name: "View" })).toBeInTheDocument();
    expect(container.querySelector(".notes-shelf")).toHaveTextContent("No files yet");
    expect(container.querySelector(".notes-shelf")).toHaveTextContent("Books appear here");
    expect(screen.getByLabelText("Filter the notes")).toBeDisabled();
    expect(screen.getByLabelText("Book")).toBeDisabled();
    expect(screen.getByText(/Your notes are listed here once you add a file, grouped by book\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "List" }));
    expect(container.querySelector(".notes-shelf")).toBeNull();
    expect(screen.getByText(/in one list, each with its book/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Flashcards" }));
    expect(screen.getByText(/one card at a time/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
  });

  it("takes the placeholders away and turns the filter on as soon as there is a note", async () => {
    const { container } = render(<NotesPage />);

    add(file("linux.md", LINUX));
    await screen.findByText("Added 2 notes from linux.md.");

    expect(container.querySelector(".notes-empty")).toBeNull();
    expect(container.querySelector(".notes-shelf")).not.toHaveTextContent("No files yet");
    expect(screen.getByLabelText("Filter the notes")).toBeEnabled();
    expect(screen.getByLabelText("Book")).toBeEnabled();
  });

  it("reads a Markdown file into books and questions, closed until asked, and says what it added", async () => {
    const { container } = render(<NotesPage />);

    add(file("linux.md", LINUX));

    expect(await screen.findByText("Added 2 notes from linux.md.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Linux" })).toBeInTheDocument();
    // Once in the book's heading and once in the row of the file it came from.
    expect(screen.getAllByText("2 notes")).toHaveLength(2);
    expect(screen.getByText("What is a socket?")).toBeInTheDocument();
    expect(container.querySelectorAll("details.qa-item[open]")).toHaveLength(0);
    expect(screen.getByText("How to write the notes").closest("details")).not.toHaveAttribute("open");
    expect(screen.getByRole("list", { name: "Files added" })).toHaveTextContent("linux.md2 notes");
  });

  it("keeps an answer's line breaks and shows a fenced block as code", async () => {
    const { container } = render(<NotesPage />);
    add(file("linux.md", LINUX));
    await screen.findByText("Added 2 notes from linux.md.");

    const [socket, ports] = [...container.querySelectorAll("details.qa-item")] as HTMLDetailsElement[];

    expect(socket!.querySelector("p.notes-text")?.textContent).toBe("An endpoint\nfor talking.");
    expect(ports!.querySelector("pre.notes-code code")?.textContent).toBe("ss -tlnp");
  });

  it("draws a note that looks like markup as the text it is, and never makes an element from it", async () => {
    const { container } = render(<NotesPage />);
    const hostile = '## <img src=x onerror="alert(1)">\n<script>alert(1)</script>\n<b>bold</b> [link](javascript:alert(1))';

    add(file("tricks.md", hostile));
    await screen.findByText(/Added 1 note from tricks\.md/);

    expect(screen.getByText('<img src=x onerror="alert(1)">')).toBeInTheDocument();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(container.querySelector('main img, main script, main b, main a[href^="javascript"]')).toBeNull();
    // The only links are the shelf's own, to the books further down the page.
    expect([...container.querySelectorAll("main a")].every((link) => link.getAttribute("href")?.startsWith("#notes-book-"))).toBe(true);
  });

  it("keeps what was added in this browser and shows it again on the next visit", async () => {
    const first = render(<NotesPage />);
    add(file("linux.md", LINUX));
    await screen.findByText("Added 2 notes from linux.md.");
    first.unmount();

    expect(loadFiles(window.localStorage).map((one) => [one.name, one.notes.length])).toEqual([["linux.md", 2]]);

    render(<NotesPage />);

    expect(screen.getByRole("heading", { level: 2, name: "Linux" })).toBeInTheDocument();
    expect(screen.getByText("What is a socket?")).toBeInTheDocument();
  });

  it("reads JSON, groups by the book each entry names, and counts one note as one note", async () => {
    render(<NotesPage />);

    add(file("mine.json", JSON.stringify([{ book: "Git", question: "What is a rebase?", answer: ["Replays commits.", "Rewrites history."] }, { answer: "no question" }])));

    expect(await screen.findByText("Added 1 note from mine.json. 1 entry without a question left out.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Git" })).toBeInTheDocument();
    expect(screen.getAllByText("1 note")).toHaveLength(2);
  });

  it("adds several files at once, one book each, and replaces a file of the same name instead of doubling it", async () => {
    render(<NotesPage />);

    add(file("linux.md", LINUX), file("git.md", "## What is a commit?\nA snapshot."));
    await screen.findByText("Added 1 note from git.md.");
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual(["Add notes", "Linux", "Git"]);

    add(file("linux.md", "# Linux\n## Only one now\nYes."));
    await screen.findByText("Added 1 note from linux.md.");

    expect(screen.queryByText("What is a socket?")).toBeNull();
    expect(screen.getByText("Only one now")).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Files added" })).getAllByRole("listitem")).toHaveLength(2);
  });

  it("filters by words and by book, opens what matches, and says when nothing does", async () => {
    const { container } = render(<NotesPage />);
    add(file("linux.md", LINUX), file("git.md", "## What is a commit?\nA snapshot of the tree."));
    await screen.findByText("Added 1 note from git.md.");

    fireEvent.change(screen.getByLabelText("Filter the notes"), { target: { value: "snapshot" } });

    expect(screen.queryByText("What is a socket?")).toBeNull();
    expect(screen.getByText("What is a commit?")).toBeInTheDocument();
    expect(container.querySelectorAll("details.qa-item[open]")).toHaveLength(1);
    expect(screen.getAllByRole("status").at(-1)).toHaveTextContent("1 of 3 notes");

    fireEvent.change(screen.getByLabelText("Filter the notes"), { target: { value: "snapshot kernel" } });
    expect(screen.getAllByRole("status").at(-1)).toHaveTextContent("No note has all of “snapshot kernel”.");

    fireEvent.change(screen.getByLabelText("Filter the notes"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Book"), { target: { value: "Linux" } });

    expect(screen.queryByText("What is a commit?")).toBeNull();
    expect(screen.getByText("What is a socket?")).toBeInTheDocument();
  });

  it("removes one file's notes, and leaves nothing in the browser once the last is gone", async () => {
    render(<NotesPage />);
    add(file("linux.md", LINUX), file("git.md", "## What is a commit?\nA snapshot."));
    await screen.findByText("Added 1 note from git.md.");

    fireEvent.click(screen.getByRole("button", { name: "Remove git.md" }));

    expect(status()).toHaveTextContent("Removed git.md.");
    expect(screen.queryByText("What is a commit?")).toBeNull();
    expect(loadFiles(window.localStorage).map((one) => one.name)).toEqual(["linux.md"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove linux.md" }));

    expect(window.localStorage.getItem(KEY)).toBeNull();
    // The layout stays, empty again, with the filter waiting for the next file.
    expect(screen.getByLabelText("Filter the notes")).toBeDisabled();
    expect(screen.getByText(/Your notes are listed here once you add a file/)).toBeInTheDocument();
  });

  it("says why a file was not read, for each file, and still adds the ones that were", async () => {
    render(<NotesPage />);

    add(file("photo.png", "x"), file("empty.md", "no headings here"), file("broken.json", "{nope"), file("linux.md", LINUX), file("huge.md", "x".repeat(500_001)));

    expect(await screen.findByText("Added 2 notes from linux.md.")).toBeInTheDocument();
    const lines = within(status()).getAllByText(/.+/).map((line) => line.textContent);
    expect(lines).toEqual(expect.arrayContaining([
      "photo.png: Only .md, .markdown, .txt, .json and .pdf files can be read.",
      "empty.md: No questions found. Start each question with a ## heading.",
      "broken.json: This is not valid JSON.",
      "huge.md is larger than 500 KB, so it was not added.",
    ]));
    expect(loadFiles(window.localStorage).map((one) => one.name)).toEqual(["linux.md"]);
  });

  it("shows the notes and says so when the browser would not keep them", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<NotesPage />);

    add(file("linux.md", LINUX));

    expect(await screen.findByText("This browser would not keep them, so they will be gone when you leave this page.")).toBeInTheDocument();
    expect(screen.getByText("What is a socket?")).toBeInTheDocument();
  });

  it("adds nothing, and keeps what was there, when the new file would pass the size the browser keeps", async () => {
    const held = [{ name: "held.md", notes: [{ book: "Held", question: "Kept?", answer: [{ kind: "text" as const, text: "x".repeat(MAX_STORED_CHARS - 4_000) }] }] }];
    expect(saveFiles(window.localStorage, held)).toBe("saved");
    render(<NotesPage />);

    add(file("more.md", `## More\n${"y".repeat(10_000)}`));

    expect(await screen.findByText(/Not added: the notes would go over what this browser keeps/)).toBeInTheDocument();
    expect(screen.queryByText("More")).toBeNull();
    expect(screen.getByText("Kept?")).toBeInTheDocument();
    expect(loadFiles(window.localStorage).map((one) => one.name)).toEqual(["held.md"]);
  });

  it("counts the notes, books and files in the header, from zero", async () => {
    const { container } = render(<NotesPage />);
    expect([...container.querySelectorAll(".qa-stats div")].map((one) => one.textContent)).toEqual(["Notes0", "Books0", "Files0"]);

    add(file("linux.md", LINUX), file("git.md", "## What is a commit?\nA snapshot."));
    await screen.findByText("Added 1 note from git.md.");

    const stats = [...container.querySelectorAll(".qa-stats div")].map((one) => one.textContent);
    expect(stats).toEqual(["Notes3", "Books2", "Files2"]);
  });

  it("puts the books on a shelf under a heading for each file, each linking to its list on the page", async () => {
    const { container } = render(<NotesPage />);
    add(file("linux.md", "# Linux\n## A\nx\n# Git\n## B\ny\n## C\nz"), file("kube.md", "## One\nx"));
    await screen.findByText("Added 1 note from kube.md.");

    const shelf = screen.getByRole("navigation", { name: "Books" });
    const groups = within(shelf).getAllByRole("group");
    expect(groups.map((group) => group.querySelector(".qa-group__label")?.textContent)).toEqual(["linux.md", "kube.md"]);
    expect(groups.map((group) => group.querySelector(".qa-group__count")?.textContent)).toEqual(["2 books · 3 notes", "1 book · 1 note"]);
    const git = within(shelf).getByRole("link", { name: /Git/ });
    expect(git).toHaveTextContent("Git2notes");
    expect(within(shelf).getByRole("link", { name: /Kube/ })).toHaveTextContent("Kube1note");
    // Every link has a section to land on.
    for (const link of within(shelf).getAllByRole("link")) expect(container.querySelector(link.getAttribute("href")!)).not.toBeNull();
  });

  it("keeps a book's address when the notes are filtered, so the shelf still lands on it", async () => {
    const { container } = render(<NotesPage />);
    add(file("linux.md", LINUX), file("git.md", "## What is a commit?\nA snapshot."));
    await screen.findByText("Added 1 note from git.md.");
    const before = container.querySelector("section.qa-topic:last-of-type")?.id;

    fireEvent.change(screen.getByLabelText("Book"), { target: { value: "Git" } });

    expect(container.querySelectorAll("section.qa-topic")).toHaveLength(1);
    expect(container.querySelector("section.qa-topic")?.id).toBe(before);
  });

  it("switches between books, a flat list that names each note's book, and flashcards, with the filters kept", async () => {
    const { container } = render(<NotesPage />);
    add(file("linux.md", LINUX), file("git.md", "## What is a commit?\nA snapshot."));
    await screen.findByText("Added 1 note from git.md.");
    const view = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.getByRole("button", { name: "Books" })).toHaveAttribute("aria-pressed", "true");

    view("List");
    expect(screen.queryByRole("navigation", { name: "Books" })).toBeNull();
    expect([...container.querySelectorAll(".qa-tag")].map((tag) => tag.textContent)).toEqual(["Linux", "Linux", "Git"]);

    fireEvent.change(screen.getByLabelText("Book"), { target: { value: "Git" } });
    view("Flashcards");

    expect(screen.getByText("Card 1 of 1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "What is a commit?" })).toBeInTheDocument();
    expect(screen.getByText("A snapshot.")).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show answer" }));
    expect(screen.getByText("A snapshot.")).toBeVisible();

    fireEvent.change(screen.getByLabelText("Book"), { target: { value: "all" } });
    expect(screen.getByText("Card 1 of 3")).toBeInTheDocument();
  });

  it("starts the flashcards over at the first card when the filter changes", async () => {
    render(<NotesPage />);
    add(file("linux.md", LINUX));
    await screen.findByText("Added 2 notes from linux.md.");
    fireEvent.click(screen.getByRole("button", { name: "Flashcards" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Card 2 of 2")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter the notes"), { target: { value: "socket" } });

    expect(screen.getByText("Card 1 of 1")).toBeInTheDocument();
  });
});
