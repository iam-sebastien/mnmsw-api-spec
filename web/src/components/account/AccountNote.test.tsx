import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SyncStatus } from "@/account/runner";
import { AccountNote } from "./AccountNote";

const mocks = vi.hoisted(() => ({
  enabled: { value: true },
  snapshot: { value: "out" },
  status: { value: { phase: "off" } as SyncStatus },
  startAccountSync: vi.fn(), deleteSavedCopy: vi.fn(), resumeSaving: vi.fn(),
}));
vi.mock("@/account/enabled", () => ({ useAccountsEnabled: () => mocks.enabled.value }));
vi.mock("@/account/runner", () => ({
  useSyncStatus: () => mocks.status.value,
  startAccountSync: mocks.startAccountSync, deleteSavedCopy: mocks.deleteSavedCopy, resumeSaving: mocks.resumeSaving,
}));
vi.mock("@/library/session", () => ({ accountSnapshot: () => mocks.snapshot.value, subscribeAccount: () => () => undefined }));

beforeEach(() => {
  mocks.enabled.value = true;
  mocks.snapshot.value = "in:ada";
  mocks.status.value = { phase: "synced", at: new Date(2027, 0, 2, 12, 3).getTime() };
  for (const fn of [mocks.startAccountSync, mocks.deleteSavedCopy, mocks.resumeSaving]) fn.mockReset().mockResolvedValue(undefined);
  mocks.deleteSavedCopy.mockResolvedValue(null);
});

describe("the line about saving to an account", () => {
  it("is not there, and starts nothing, where the site offers no accounts", () => {
    mocks.enabled.value = false;
    const { container } = render(<AccountNote what="notes" />);
    expect(container).toBeEmptyDOMElement();
    expect(mocks.startAccountSync).not.toHaveBeenCalled();
  });

  it("tells a visitor who has not signed in that the notes stay in this browser, and links to the pages to sign in or make an account, coming back here", () => {
    mocks.snapshot.value = "out";
    window.history.replaceState(null, "", "/books/notebook");
    render(<AccountNote what="notes" />);
    expect(screen.getByText(/Your notes are kept in this browser only/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/signin?next=%2Fbooks%2Fnotebook");
    expect(screen.getByRole("link", { name: "Create account" })).toHaveAttribute("href", "/signup?next=%2Fbooks%2Fnotebook");
  });

  it("says when it was saved, and what stays only in this browser", () => {
    render(<AccountNote what="notes" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saved to your account at 12:03");
    expect(screen.getByRole("status")).toHaveTextContent("study files and your place in a book stay in this browser only");
    expect(mocks.startAccountSync).toHaveBeenCalledTimes(1);
  });

  it("says it is saving or checking before it has saved anything", () => {
    mocks.status.value = { phase: "syncing" };
    const saving = render(<AccountNote what="notes" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saving to your account…");
    saving.unmount();
    mocks.status.value = { phase: "off" };
    render(<AccountNote what="progress" />);
    expect(screen.getByRole("status")).toHaveTextContent("Checking your sign-in…");
    expect(screen.queryByRole("button", { name: "Delete saved copy" })).toBeNull();
  });

  it("shows what went wrong as an alert", () => {
    mocks.status.value = { phase: "failed", message: "Your account could not be reached, so nothing was saved there." };
    render(<AccountNote what="notes" />);
    expect(screen.getByRole("alert")).toHaveTextContent("could not be reached");
  });

  it("deletes the saved copy only after the person agrees, and says plainly what it does", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<AccountNote what="notes" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete saved copy" }));
    expect(confirm.mock.calls[0]![0]).toMatch(/What is in this browser stays/);
    expect(confirm.mock.calls[0]![0]).toMatch(/Another device signed in to this account may save its copy again/);
    expect(mocks.deleteSavedCopy).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("button", { name: "Delete saved copy" }));
    await waitFor(() => expect(mocks.deleteSavedCopy).toHaveBeenCalledTimes(1));
    confirm.mockRestore();
  });

  it("shows why a delete did not happen", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    mocks.deleteSavedCopy.mockResolvedValue("Your account could not be reached, so nothing was deleted.");
    render(<AccountNote what="notes" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete saved copy" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("nothing was deleted");
    vi.restoreAllMocks();
  });

  it("says saving is off after a delete, and switches it on again on request", async () => {
    mocks.status.value = { phase: "paused" };
    render(<AccountNote what="notes" />);
    expect(screen.getByText(/Saving your notes to your account is off\. They stay in this browser\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save to my account again" }));
    await waitFor(() => expect(mocks.resumeSaving).toHaveBeenCalledTimes(1));
  });

  it("says so when saving could not be switched back on, and clears it on the next try", async () => {
    mocks.status.value = { phase: "paused" };
    mocks.resumeSaving.mockRejectedValueOnce(new Error("offline"));
    render(<AccountNote what="notes" />);
    fireEvent.click(screen.getByRole("button", { name: "Save to my account again" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Saving could not start");
    fireEvent.click(screen.getByRole("button", { name: "Save to my account again" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
});
