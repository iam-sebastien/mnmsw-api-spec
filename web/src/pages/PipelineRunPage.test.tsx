import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DIGEST_CHANGES, RUN_CHANGES, RUN_DIGEST, RUN_SECTIONS, RUN_STEPS, RUN_TIMING } from "@/content/run";
import { PipelineRunPage } from "./PipelineRunPage";

describe("PipelineRunPage", () => {
  it("tells the run as a timeline, one anchored step per item, with machine-readable times", () => {
    const { container } = render(<PipelineRunPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("One commit, from merge to staging.");
    const timeline = screen.getByRole("region", { name: "Timeline" });
    expect(within(timeline).getAllByRole("listitem")).toHaveLength(RUN_STEPS.length);
    for (const step of RUN_STEPS) {
      const item = container.querySelector(`#${step.id}`) as HTMLElement;
      expect(timeline).toContainElement(item);
      expect(within(item).getByRole("heading", { level: 2 })).toHaveTextContent(step.title);
      const time = item.querySelector("time");
      if (step.at) expect(time).toHaveAttribute("dateTime", step.at);
      else expect(time).toBeNull();
    }
    expect(container.querySelector("#refused")).toHaveClass("is-refused");
  });

  it("shows each promotion as the one line it changed, removed and added", () => {
    render(<PipelineRunPage />);

    const section = screen.getByRole("region", { name: "The whole deploy is one line" });
    expect(section.querySelectorAll("del")).toHaveLength(DIGEST_CHANGES.length);
    expect(section.querySelectorAll("ins")).toHaveLength(DIGEST_CHANGES.length);
    for (const added of section.querySelectorAll("ins")) expect(added).toHaveTextContent(RUN_DIGEST);
    expect(within(section).getByRole("link", { name: "#149" })).toHaveAttribute("href", DIGEST_CHANGES[0].pullRequest.href);
  });

  it("says how long each part took, that production has no image yet, and what changed since", () => {
    const { container } = render(<PipelineRunPage />);

    const timing = screen.getByRole("region", { name: "How long each part took" });
    expect(within(timing).getAllByRole("term")).toHaveLength(RUN_TIMING.length);
    expect(screen.getByRole("region", { name: "Not yet: production" })).toHaveTextContent("placeholder digest");
    const since = screen.getByRole("region", { name: "What changed since" });
    expect(within(since).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent))
      .toEqual(RUN_CHANGES.map((change) => change.title));
    for (const id of RUN_SECTIONS) expect(container.querySelector(`#${id}`), id).not.toBeNull();
  });

  it("opens every outside link without a referrer", () => {
    render(<PipelineRunPage />);

    const outside = screen.getAllByRole("link").filter((link) => link.getAttribute("href")?.startsWith("https://"));
    expect(outside.length).toBeGreaterThan(10);
    for (const link of outside) expect(link).toHaveAttribute("rel", "noreferrer");
  });
});
