import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BRAND } from "@/brand/brand";
import { bookBySlug } from "@/study/books";
import { endGatedServer, stubGatedServer } from "@/test/gatedServer";
import { StudyTopicPage } from "./StudyTopicPage";

const book = (slug: string) => bookBySlug(slug) as NonNullable<ReturnType<typeof bookBySlug>> & { shelf: string };

beforeEach(() => {
  stubGatedServer();
});
afterEach(() => {
  endGatedServer();
  window.history.replaceState({}, "", "/");
});

/** The page's own count line; the file library below has a status line of its own. */
const count = () => document.querySelector(".qa-count") as HTMLElement;

describe("StudyTopicPage", () => {
  it("names the book, its place on the shelf, its author and how many questions it has, then loads them", async () => {
    render(<StudyTopicPage book={book("linux")} />);
    expect(screen.getByRole("heading", { level: 1, name: "Linux interview questions" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getByRole("link", { name: "Interview Q&A" })).toHaveAttribute("href", "/study");
    expect(within(crumbs).getByText("DevOps")).toBeInTheDocument();
    expect(count()).toHaveTextContent("Loading the questions…");

    expect(await screen.findByText(/What is the difference between a hard link and a soft link/)).toBeInTheDocument();
    expect(document.querySelectorAll("details.qa-item")).toHaveLength(79);
    expect(screen.queryByRole("button", { name: /^Show/ })).toBeNull();
    const lede = document.querySelector(".qa-lede")?.textContent ?? "";
    expect(lede).toContain("79 questions, each with an answer");
    expect(lede).toContain(`By ${BRAND.owner}`);
  });

  it("offers the book as a book, and opens it at the question when one is read from the list", async () => {
    render(<StudyTopicPage book={book("linux")} />);
    expect(screen.getByRole("link", { name: "Read Linux as a book" })).toHaveAttribute("href", "/study/linux/book");

    const first = (await screen.findByText(/hard link and a soft link/)).closest("details") as HTMLDetailsElement;
    fireEvent.click(first.querySelector("summary") as HTMLElement);
    expect(within(first).getByRole("link", { name: /Read this question in the book/ })).toHaveAttribute("href", "/study/linux/book?q=1");
  });

  it("holds the answers back until a question is opened, then shows the companies and the answer", async () => {
    render(<StudyTopicPage book={book("linux")} />);
    const first = (await screen.findByText(/hard link and a soft link/)).closest("details") as HTMLDetailsElement;
    expect(first.querySelector(".qa-answer")).toBeNull();

    fireEvent.click(first.querySelector("summary") as HTMLElement);

    const answer = within(first.querySelector(".qa-answer") as HTMLElement);
    expect(answer.getByText("Asked at")).toBeInTheDocument();
    for (const company of ["IBM", "Qentelli Solutions", "Morgan Stanley", "Verizon"]) expect(answer.getByText(company)).toBeInTheDocument();
    await waitFor(() => expect(first.querySelector(".study-answer__lead")?.textContent?.trim().length).toBeGreaterThan(20));
    expect(first.querySelector(".study-answer__text")).not.toBeNull();
    expect(document.querySelectorAll(".qa-answer")).toHaveLength(1);
  });

  it("gives the first Kubernetes question its answer and its diagram, and the page pages the rest", async () => {
    render(<StudyTopicPage book={book("kubernetes")} />);
    await screen.findByText("What is the architecture of Kubernetes?");
    expect(document.querySelectorAll("details.qa-item")).toHaveLength(100);

    const first = document.getElementById("q-1") as HTMLElement;
    fireEvent.click(first.querySelector("summary") as HTMLElement);
    expect(await within(first).findByRole("img", { name: "Diagram for: What is the architecture of Kubernetes?" })).toBeInTheDocument();
    await waitFor(() => expect(first.querySelector(".study-answer__lead")?.textContent).toMatch(/^Kubernetes splits a control plane/));
    expect(first.querySelector(".study-answer__text")?.textContent).toMatch(/kubelet/);

    fireEvent.click(screen.getByRole("button", { name: "Show 100 more of 485" }));
    expect(document.querySelectorAll("details.qa-item")).toHaveLength(200);
  });

  it("filters by words, company and level, says how many it found, and clears", async () => {
    render(<StudyTopicPage book={book("linux")} />);
    await screen.findByText(/hard link and a soft link/);

    fireEvent.change(screen.getByLabelText("Filter the questions"), { target: { value: "ibm" } });
    expect(count().textContent).toMatch(/^\d+ of 79 questions$/);
    expect(document.querySelectorAll("details.qa-item").length).toBeLessThan(79);

    fireEvent.change(screen.getByLabelText("Level"), { target: { value: "advanced" } });
    for (const tag of document.querySelectorAll(".qa-tag")) expect(tag.textContent).toBe("Advanced");

    fireEvent.change(screen.getByLabelText("Filter the questions"), { target: { value: "zzzz-nothing" } });
    expect(count()).toHaveTextContent("No question matches these filters.");

    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(document.querySelectorAll("details.qa-item")).toHaveLength(79);
  });

  it("opens the question an address points at, even past the first page, and loads its answer", async () => {
    window.history.replaceState({}, "", "/study/kubernetes#q-250");
    render(<StudyTopicPage book={book("kubernetes")} />);

    await screen.findByText("What is the architecture of Kubernetes?");
    const details = document.getElementById("q-250") as HTMLDetailsElement | null;
    expect(details).not.toBeNull();
    expect(details!.open).toBe(true);
    expect(document.querySelectorAll("details.qa-item").length).toBeGreaterThanOrEqual(250);
    await waitFor(() => expect(details!.querySelector(".study-answer")).not.toBeNull());
  });

  it("has the visitor's own files for this book below the questions", async () => {
    render(<StudyTopicPage book={book("docker")} />);
    expect(await screen.findByRole("heading", { level: 2, name: "Your files for Docker" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Your files for Docker/ })).toHaveAttribute("href", "#study-files");
  });

  it("opens with the company and level the shelves page sent, and lets the visitor take the company off", async () => {
    window.history.replaceState({}, "", "/study/kubernetes?company=Amazon&level=intermediate");
    render(<StudyTopicPage book={book("kubernetes")} />);
    expect(await screen.findByText(/^Asked at/)).toHaveTextContent("Asked at Amazon");
    await waitFor(() => expect(count().textContent).toMatch(/^\d+ of 585 questions$/));
    const shown = document.querySelectorAll("details.qa-item").length;
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(9 + 1);
    expect(screen.getByLabelText("Level")).toHaveValue("intermediate");

    fireEvent.click(screen.getByRole("button", { name: "Remove the Amazon filter" }));
    expect(screen.queryByText(/^Asked at/)).toBeNull();
    await waitFor(() => expect(document.querySelectorAll("details.qa-item").length).toBeGreaterThan(shown));
  });

  it("ignores a company or level in the address that is not in the data", async () => {
    window.history.replaceState({}, "", "/study/linux?company=Nobody%20Inc&level=expert");
    render(<StudyTopicPage book={book("linux")} />);
    await screen.findByText(/hard link and a soft link/);
    expect(screen.queryByText(/^Asked at/)).toBeNull();
    expect(document.querySelectorAll("details.qa-item")).toHaveLength(79);
  });
});
