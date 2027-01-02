import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeFileStore, studyFile } from "@/test/fakeFileStore";
import { PROGRESS_KEY } from "@/study/progress";
import { ProgressPage } from "./ProgressPage";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

const totals = () => Object.fromEntries([...screen.getByRole("list", { name: "Totals" }).querySelectorAll("li")].map((li) => [li.querySelector("span")?.textContent, li.querySelector("b")?.textContent]));

describe("ProgressPage", () => {
  it("shows zeros and empty lists to a new visitor, never sample numbers", async () => {
    render(<ProgressPage store={fakeFileStore()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your progress.");
    expect(totals()).toEqual({ "Paths started": "0 of 16", "Paths fully ticked": "0", "Marked for revision": "0", "Study files": "0" });
    expect(screen.getByText(/Nothing yet\. Tick a box below/)).toBeInTheDocument();
    expect(await screen.findByText("No files added yet.")).toBeInTheDocument();
    const next = within(screen.getByRole("region", { name: "What to study next" })).getAllByRole("link");
    expect(next.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["Linux and operating systems", "/study/linux"], ["Networking", "/study/networking"]]);
  });

  it("lists sixteen paths with four skills and a revise box each, every box named by its path", () => {
    render(<ProgressPage store={fakeFileStore()} />);
    expect(screen.getAllByRole("checkbox")).toHaveLength(16 * 5);
    expect(screen.getByRole("checkbox", { name: "Troubleshoot: Kubernetes" })).not.toBeChecked();
    expect(screen.getByRole("link", { name: "Kubernetes" })).toHaveAttribute("href", "/study/kubernetes");
    expect(screen.queryByRole("link", { name: "Helm" })).toBeNull();
    expect(screen.getByText("Helm")).toBeInTheDocument();
  });

  it("keeps each tick in this browser, counts it, and lists it as activity", () => {
    render(<ProgressPage store={fakeFileStore()} />);

    fireEvent.click(screen.getByRole("checkbox", { name: "Understand: Docker and containers" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Revise: Helm" }));

    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY) as string)).toMatchObject({ docker: { understand: true }, helm: { revise: true } });
    expect(totals()["Paths started"]).toBe("1 of 16");
    expect(totals()["Marked for revision"]).toBe("1");
    expect(screen.getByRole("img", { name: "1 of 4 skills ticked" })).toBeInTheDocument();
    const activity = within(screen.getByRole("region", { name: "Recent activity" }));
    expect(activity.getByText("Updated progress on Helm")).toBeInTheDocument();
    expect(activity.getByText("Updated progress on Docker and containers")).toBeInTheDocument();
    // Revision comes first in what to study next.
    expect(within(screen.getByRole("region", { name: "What to study next" })).getAllByRole("listitem")[0]).toHaveTextContent("HelmMarked for revision");
  });

  it("reads earlier ticks back when the page opens again", () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ git: { understand: true, explain: true, implement: true, troubleshoot: true, updated: 5 } }));
    render(<ProgressPage store={fakeFileStore()} />);
    expect(totals()["Paths fully ticked"]).toBe("1");
    expect(screen.getByRole("checkbox", { name: "Implement: Git and version control" })).toBeChecked();
  });

  it("says so when the browser would not keep the ticks", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    render(<ProgressPage store={fakeFileStore()} />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Explain: Networking" }));
    expect(screen.getByRole("alert")).toHaveTextContent("would not keep your ticks");
  });

  it("counts the study files from the library", async () => {
    render(<ProgressPage store={fakeFileStore([studyFile({ filename: "old.pdf", added: 1_000 }), studyFile({ filename: "new.md", added: 2_000 })])} />);

    expect(await screen.findByRole("link", { name: "new" })).toHaveAttribute("href", "/study#study-files");
    expect(totals()["Study files"]).toBe("2");
    const activity = within(screen.getByRole("region", { name: "Recent activity" })).getAllByRole("listitem");
    expect(activity[0]).toHaveTextContent("Added study file “new”");
  });
});
