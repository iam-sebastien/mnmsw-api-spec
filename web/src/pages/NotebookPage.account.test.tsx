import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetAccountsAnswer } from "@/account/enabled";
import { DELAY_MS, resetRunner } from "@/account/runner";
import { loadNotes, STORAGE_KEY, type NoteEntry } from "@/content/notebook";
import { NotebookPage } from "./NotebookPage";

/* A signed-in visitor, a fake account service that keeps one file, and the real page, saving code and merge rules between them. */
const session = vi.hoisted(() => ({
  signedIn: { value: true },
  subject: "user-1",
}));
vi.mock("@/library/session", () => ({
  hasSignedInBefore: () => session.signedIn.value,
  resumeSession: async () => (session.signedIn.value ? { subject: session.subject, name: "ada", token: async () => "tok" } : null),
  forgetSession: vi.fn(),
  accountSnapshot: () => (session.signedIn.value ? "in:ada" : "out"),
  subscribeAccount: () => () => undefined,
  beginSignIn: vi.fn(), beginRegistration: vi.fn(), endSession: vi.fn(),
}));

const CONFIG = { oidc_issuer: "https://keycloak.lab.internal/realms/homelab", oidc_client_id: "platform-lab", visitor_issuer: "https://idp.example/", visitor_client_id: "site-client", accounts: true };
const note = (id: string, over: Partial<NoteEntry> = {}): NoteEntry => ({ id, title: `Note ${id}`, category: "Learning", tags: [], body: `Body ${id}`, updated: 1_700_000_000_000, ...over });

let server: { version: number; data: unknown; puts: unknown[] };
const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  window.localStorage.clear();
  resetRunner();
  forgetAccountsAnswer();
  session.signedIn.value = true;
  session.subject = "user-1";
  server = { version: 0, data: null, puts: [] };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    if (url === "/api/config") return reply(200, CONFIG);
    if (url !== "/api/account/data") return reply(404, {});
    if (init.method === "PUT") {
      const sent = JSON.parse(init.body as string).data;
      server.puts.push(sent);
      server = { ...server, version: server.version + 1, data: sent };
      return reply(200, { version: server.version });
    }
    return reply(200, { version: server.version, data: server.data });
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const fill = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
const titles = () => [...document.querySelectorAll(".nb-title")].map((title) => title.textContent);

describe("the notebook for a signed-in visitor", () => {
  it("puts the notes already in this browser into the account the first time", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([note("a"), note("b", { updated: 1_700_000_000_500 })]));
    render(<NotebookPage />);
    expect(await screen.findByText(/Saved to your account at/)).toBeInTheDocument();
    expect((server.data as { notes: NoteEntry[] }).notes.map((n) => n.id)).toEqual(["b", "a"]);
    expect(screen.getByText(/Saved in this browser, and in your account when you are signed in/)).toBeInTheDocument();
  });

  it("shows notes that arrive from the account, and keeps them in this browser", async () => {
    server = { version: 3, data: { notes: [note("laptop", { title: "Written on the laptop" })], deleted: {}, progress: {} }, puts: [] };
    render(<NotebookPage />);
    await waitFor(() => expect(titles()).toEqual(["Written on the laptop"]));
    expect(loadNotes(window.localStorage).map((n) => n.id)).toEqual(["laptop"]);
    expect(server.puts).toEqual([]);
  });

  it("saves a new note to the account shortly after it is written, once", async () => {
    render(<NotebookPage />);
    await screen.findByText(/Saved to your account at|Checking your sign-in/);
    await waitFor(() => expect(screen.queryByText("Checking your sign-in…")).toBeNull());
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getAllByRole("button", { name: "+ New note" })[0]!);
    const dialog = within(screen.getByRole("dialog"));
    fill(dialog.getByLabelText("Title"), "Network policies");
    fill(dialog.getByLabelText("Note"), "Default deny first.");
    fireEvent.click(dialog.getByRole("button", { name: "Save note" }));
    expect(server.puts).toEqual([]);
    await act(async () => { await vi.advanceTimersByTimeAsync(DELAY_MS + 50); });
    await waitFor(() => expect(server.puts).toHaveLength(1));
    expect((server.puts[0] as { notes: NoteEntry[] }).notes.map((n) => n.title)).toEqual(["Network policies"]);
  });

  it("saves a deletion to the account, so the note does not come back from another device", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([note("keep"), note("drop", { title: "Note to drop" })]));
    render(<NotebookPage />);
    await screen.findByText(/Saved to your account at/);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole("button", { name: /Note to drop/ }));
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    fireEvent.click(dialog.getByRole("button", { name: "Yes, delete it" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(DELAY_MS + 50); });
    await waitFor(() => expect(server.puts).toHaveLength(2));
    const saved = server.puts.at(-1) as { notes: NoteEntry[]; deleted: Record<string, number> };
    expect(saved.notes.map((n) => n.id)).toEqual(["keep"]);
    expect(Object.keys(saved.deleted)).toEqual(["drop"]);
  });

  it("does not put one person's notes into another person's account on a shared browser", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([note("first-persons", { title: "First person's note" })]));
    window.localStorage.setItem("bashdojo:account.sync.v1", JSON.stringify({ subject: "user-1", version: 2 }));
    session.subject = "user-2";
    server = { version: 1, data: { notes: [note("second-persons", { title: "Second person's note" })], deleted: {}, progress: {} }, puts: [] };
    render(<NotebookPage />);
    await waitFor(() => expect(titles()).toEqual(["Second person's note"]));
    expect(server.puts).toEqual([]);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toContain("First person");
  });
});

describe("the notebook for a visitor who has not signed in", () => {
  it("asks the account service nothing, keeps the notes here and says so, offering to sign in", async () => {
    session.signedIn.value = false;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([note("a")]));
    render(<NotebookPage />);
    expect(await screen.findByText(/Your notes are kept in this browser only/)).toBeInTheDocument();
    const asked = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0]);
    expect(asked).not.toContain("/api/account/data");
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });

  it("says nothing about accounts where the site does not offer them", async () => {
    (fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(async (url: string) => (url === "/api/config" ? reply(200, { ...CONFIG, accounts: false }) : reply(404, {})));
    render(<NotebookPage />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.getByText("Your DevOps second brain. Saved in this browser, on this device.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
});
