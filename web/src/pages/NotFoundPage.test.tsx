import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { pageMeta } from "@/content/pageMeta";
import { NOT_FOUND_WAYS, NotFoundPage } from "./NotFoundPage";

describe("the not-found page", () => {
  it("says so, names the address that was asked for, and is in the same frame as every other page", () => {
    const { container } = render(<NotFoundPage path="/restore-drill" />);
    expect(screen.getByRole("heading", { level: 1, name: /not part of the lab/i })).toBeInTheDocument();
    expect(container.querySelector("main")).toHaveClass("pf", "shell");
    expect(container.querySelector("main")).not.toHaveClass("page");
    expect(container.querySelector(".not-found__path")?.textContent).toBe("/restore-drill");
  });

  it("shows an address as text, never as markup", () => {
    const { container } = render(<NotFoundPage path={'/<img src=x onerror="alert(1)">'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".not-found__path")?.textContent).toBe('/<img src=x onerror="alert(1)">');
  });

  it("names no address when it was not given one, and claims nothing about why", () => {
    render(<NotFoundPage />);
    expect(screen.getByText(/Nothing is served at this address/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/moved|deleted|removed|renamed|temporar/i);
  });

  it("links to home and every page the bar reaches, and each of those is a page that exists", () => {
    render(<NotFoundPage path="/x" />);
    const links = within(screen.getByRole("navigation", { name: "Pages" })).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(NOT_FOUND_WAYS.map(([href]) => href));
    for (const [href] of NOT_FOUND_WAYS) expect(pageMeta(href).title, href).not.toMatch(/^Page not found/);
  });
});
