import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY, backupText, loadNotes, type NoteEntry } from "@/content/notebook";
import { NotebookPage } from "./NotebookPage";

const note = (id: string, over: Partial<NoteEntry> = {}): NoteEntry => ({ id, title: `Note ${id}`, category: "Learning", tags: [], body: `Body ${id}`, updated: 1_700_000_000_000, ...over });
const keep = (...notes: NoteEntry[]) => window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
const counts = () => Object.fromEntries([...document.querySelectorAll(".nb-stat")].map((tile) => [tile.querySelector("span")!.textContent, Number(tile.querySelector("b")!.textContent)]));
const cards = () => [...document.querySelectorAll(".nb-title")].map((title) => title.textContent);
const dialog = () => screen.getByRole("dialog");
const inDialog = () => within(dialog());
const fill = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const press = (key: string, shiftKey = false) => fireEvent.keyDown(document, { key, shiftKey });
const newNote = () => screen.getAllByRole("button", { name: "+ New note" })[0]!;

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("NotebookPage", () => {
  it("starts empty, with every part of the page already in place and nothing stored", () => {
    render(<NotebookPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Your notes." })).toBeInTheDocument();
    expect(screen.getByText("Your DevOps second brain. Saved in this browser, on this device.")).toBeInTheDocument();
    expect(counts()).toEqual({ "Total notes": 0, Learning: 0, Troubleshooting: 0, Production: 0 });
    expect(screen.getByText("No notes yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export" })).toBeDisabled();
    expect(screen.getByLabelText("Search notes")).toBeInTheDocument();
    expect(screen.getByLabelText("Category")).toHaveValue("All categories");
    expect(screen.getByLabelText("Tag")).toHaveValue("All tags");
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("writes a note in the dialog, keeps it in this browser, lists it and counts it", () => {
    render(<NotebookPage />);

    fireEvent.click(newNote());
    expect(inDialog().getByRole("heading", { name: "New note" })).toBeInTheDocument();
    expect(inDialog().getByLabelText("Title")).toHaveFocus();
    fill(inDialog().getByLabelText("Title"), "Network policies");
    fill(inDialog().getByLabelText("Category"), "Production");
    fill(inDialog().getByLabelText(/Tags/), "Kubernetes,  networking, kubernetes");
    fill(inDialog().getByLabelText("Note"), "Default deny first.");
    fireEvent.click(inDialog().getByRole("button", { name: "Save note" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cards()).toEqual(["Network policies"]);
    expect(counts()).toMatchObject({ "Total notes": 1, Production: 1, Learning: 0 });
    expect(screen.getByText("Default deny first.")).toBeInTheDocument();
    expect(screen.queryByText("No notes yet.")).toBeNull();
    expect(loadNotes(window.localStorage)).toMatchObject([{ title: "Network policies", category: "Production", tags: ["kubernetes", "networking"], body: "Default deny first." }]);
    expect(screen.getByRole("option", { name: "networking" })).toBeInTheDocument();
  });

  it("calls a note without a title Untitled note", () => {
    render(<NotebookPage />);

    fireEvent.click(newNote());
    fireEvent.click(inDialog().getByRole("button", { name: "Save note" }));

    expect(cards()).toEqual(["Untitled note"]);
  });

  it("starts from a template: its category, tags, title and headings are filled in", () => {
    render(<NotebookPage />);

    fireEvent.click(screen.getByRole("button", { name: "Templates" }));
    expect(screen.getByRole("button", { name: "Templates" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: /Incident write-up/ }));

    expect(screen.queryByRole("list", { name: "Start from a template" })).toBeNull();
    expect(inDialog().getByLabelText("Title")).toHaveValue("Incident: ");
    expect(inDialog().getByLabelText("Category")).toHaveValue("Production");
    expect(inDialog().getByLabelText(/Tags/)).toHaveValue("incident");
    expect((inDialog().getByLabelText("Note") as HTMLTextAreaElement).value).toMatch(/^What happened\n- \n\nTimeline/);
  });

  it("closes the Templates list on Escape, with focus back on its button, and on a press outside it", () => {
    render(<NotebookPage />);
    const button = screen.getByRole("button", { name: "Templates" });

    fireEvent.click(button);
    expect(screen.getByRole("list", { name: "Start from a template" })).toBeInTheDocument();
    press("Escape");
    expect(screen.queryByRole("list", { name: "Start from a template" })).toBeNull();
    expect(button).toHaveFocus();

    fireEvent.click(button);
    fireEvent.mouseDown(screen.getByLabelText("Search notes"));
    expect(screen.queryByRole("list", { name: "Start from a template" })).toBeNull();
  });

  it("closes the dialog without saving on Escape, Cancel, its close button and a press on the backdrop, and puts focus back where it was", () => {
    render(<NotebookPage />);
    const open = newNote();

    for (const close of [
      () => press("Escape"),
      () => fireEvent.click(inDialog().getByRole("button", { name: "Cancel" })),
      () => fireEvent.click(inDialog().getByRole("button", { name: "Close without saving" })),
      () => fireEvent.mouseDown(dialog().parentElement!),
    ]) {
      open.focus();
      fireEvent.click(open);
      fill(inDialog().getByLabelText("Title"), "Never saved");
      close();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(open).toHaveFocus();
    }
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(cards()).toEqual([]);
    expect(document.body.style.overflow).toBe("");
  });

  it("keeps Tab inside the dialog, round from the last control to the first and back", () => {
    render(<NotebookPage />);

    fireEvent.click(newNote());
    const close = inDialog().getByRole("button", { name: "Close without saving" });
    const save = inDialog().getByRole("button", { name: "Save note" });
    save.focus();
    press("Tab");
    expect(close).toHaveFocus();
    press("Tab", true);
    expect(save).toHaveFocus();
  });

  it("does not scroll the page behind the dialog while it is open", () => {
    render(<NotebookPage />);

    fireEvent.click(newNote());
    expect(document.body.style.overflow).toBe("hidden");
    press("Escape");
    expect(document.body.style.overflow).toBe("");
  });

  it("opens a note from its card, saves the change over it, and lists it first", () => {
    keep(note("a", { updated: 1_700_000_000_000 }), note("b", { updated: 1_600_000_000_000, title: "Older" }));
    render(<NotebookPage />);
    expect(cards()).toEqual(["Note a", "Older"]);

    fireEvent.click(screen.getByRole("button", { name: /Older/ }));
    expect(inDialog().getByRole("heading", { name: "Edit note" })).toBeInTheDocument();
    expect(inDialog().getByLabelText("Title")).toHaveValue("Older");
    fill(inDialog().getByLabelText("Title"), "Edited");
    fireEvent.click(inDialog().getByRole("button", { name: "Save note" }));

    expect(cards()).toEqual(["Edited", "Note a"]);
    expect(loadNotes(window.localStorage)).toHaveLength(2);
  });

  it("asks once in the dialog before it deletes, and Keep it changes nothing", () => {
    keep(note("a"), note("b"));
    render(<NotebookPage />);

    fireEvent.click(screen.getByRole("button", { name: /Note a/ }));
    fireEvent.click(inDialog().getByRole("button", { name: "Delete" }));
    expect(inDialog().getByRole("alert")).toHaveTextContent("Delete this note for good?");
    expect(inDialog().queryByRole("button", { name: "Save note" })).toBeNull();
    fireEvent.click(inDialog().getByRole("button", { name: "Keep it" }));
    expect(inDialog().getByRole("button", { name: "Save note" })).toBeInTheDocument();
    expect(loadNotes(window.localStorage)).toHaveLength(2);

    fireEvent.click(inDialog().getByRole("button", { name: "Delete" }));
    fireEvent.click(inDialog().getByRole("button", { name: "Yes, delete it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cards()).toEqual(["Note b"]);
    expect(loadNotes(window.localStorage).map((one) => one.id)).toEqual(["b"]);
  });

  it("offers no Delete for a note that has not been saved yet", () => {
    render(<NotebookPage />);

    fireEvent.click(newNote());
    expect(inDialog().queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("searches, narrows by category and tag, and says when nothing matches", () => {
    keep(
      note("a", { title: "Pods", body: "restart policy", tags: ["kubernetes"], updated: 3 }),
      note("b", { title: "Outage", category: "Production", body: "pods evicted", tags: ["incident", "kubernetes"], updated: 2 }),
      note("c", { title: "Cheat", category: "Reference", body: "kubectl get pods", tags: ["cli"], updated: 1 }),
    );
    render(<NotebookPage />);
    expect(counts()).toEqual({ "Total notes": 3, Learning: 1, Troubleshooting: 0, Production: 1 });

    fill(screen.getByLabelText("Search notes"), "PODS");
    expect(cards()).toEqual(["Pods", "Outage", "Cheat"]);
    fill(screen.getByLabelText("Category"), "Production");
    expect(cards()).toEqual(["Outage"]);
    fill(screen.getByLabelText("Category"), "All categories");
    fill(screen.getByLabelText("Tag"), "cli");
    expect(cards()).toEqual(["Cheat"]);
    fill(screen.getByLabelText("Search notes"), "zzz");
    expect(screen.getByText("No notes match that search.")).toBeInTheDocument();
    expect(counts()["Total notes"]).toBe(3);
  });

  it("lets go of a tag filter when the last note with that tag is gone", () => {
    keep(note("a", { tags: ["only"] }), note("b"));
    render(<NotebookPage />);

    fill(screen.getByLabelText("Tag"), "only");
    expect(cards()).toEqual(["Note a"]);
    fireEvent.click(screen.getByRole("button", { name: /Note a/ }));
    fireEvent.click(inDialog().getByRole("button", { name: "Delete" }));
    fireEvent.click(inDialog().getByRole("button", { name: "Yes, delete it" }));

    expect(screen.getByLabelText("Tag")).toHaveValue("All tags");
    expect(cards()).toEqual(["Note b"]);
  });

  it("draws a note only as text, never as markup", () => {
    keep(note("a", { title: "<img src=x onerror=alert(1)>", body: "<script>window.hacked = 1</script>", tags: ["<b>"] }));
    const { container } = render(<NotebookPage />);

    expect(container.querySelector(".nb-title")).toHaveTextContent("<img src=x onerror=alert(1)>");
    expect(container.querySelector(".nb-card img, .nb-card script, .nb-card b")).toBeNull();
    expect(container.querySelector(".nb-tags")).toHaveTextContent("<b>");
    expect(container.querySelector("main script")).toBeNull();
  });

  it("exports every note to a file, and says how many", async () => {
    keep(note("a"), note("b"));
    const made: Blob[] = [];
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: vi.fn((blob: Blob) => (made.push(blob), "blob:notes")), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    render(<NotebookPage />);

    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    expect(click).toHaveBeenCalledTimes(1);
    expect(await made[0]!.text()).toBe(backupText(loadNotes(window.localStorage)));
    expect(screen.getByRole("status")).toHaveTextContent("Saved 2 notes to a file.");
  });

  it("imports a backup: adds the new notes, leaves the ones already here as they are, and says which", async () => {
    keep(note("a", { title: "Mine" }));
    render(<NotebookPage />);

    const text = backupText([note("a", { title: "Theirs" }), note("b", { title: "Brought" })]);
    fireEvent.change(screen.getByLabelText("Choose a notes backup file"), { target: { files: [new File([text], "backup.json")] } });

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Added 1 note; 1 already here was left as it is."));
    expect(cards()).toEqual(expect.arrayContaining(["Brought", "Mine"]));
    expect(cards()).toHaveLength(2);
    expect(loadNotes(window.localStorage).find((one) => one.id === "a")?.title).toBe("Mine");
  });

  it("changes nothing for a file that is not a backup, or is too large", async () => {
    keep(note("a"));
    render(<NotebookPage />);
    const pick = screen.getByLabelText("Choose a notes backup file");

    fireEvent.change(pick, { target: { files: [new File(["not json at all"], "notes.json")] } });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("isn't a notes backup from this site, so nothing was changed"));

    const big = new File(["{}"], "big.json");
    Object.defineProperty(big, "size", { value: 3_000_000 });
    fireEvent.change(pick, { target: { files: [big] } });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("big.json is larger than 2 MB"));
    expect(cards()).toEqual(["Note a"]);
  });

  it("says so when the browser will not keep the notes, and still shows them", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    render(<NotebookPage />);

    fireEvent.click(newNote());
    fill(inDialog().getByLabelText("Title"), "Kept for now");
    fireEvent.click(inDialog().getByRole("button", { name: "Save note" }));

    expect(cards()).toEqual(["Kept for now"]);
    expect(screen.getByRole("status")).toHaveTextContent("would not store the notes");
  });

  it("ignores stored text that is not notes", () => {
    window.localStorage.setItem(STORAGE_KEY, "{broken");
    render(<NotebookPage />);

    expect(screen.getByText("No notes yet.")).toBeInTheDocument();
  });
});

describe("the back link", () => {
  it("does not share a class with the note dialog's backdrop, which would lay a dim, click-taking layer over the whole page", () => {
    render(<NotebookPage />);
    const link = screen.getByRole("link", { name: "← Books" });
    expect(link.parentElement).toHaveClass("nb-backlink");
    expect(link.parentElement).not.toHaveClass("nb-back");
  });
});
