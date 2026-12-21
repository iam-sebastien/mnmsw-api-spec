import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CASE_STUDIES } from "@/content/caseStudies";
import { CaseStudyPage, WorkPage } from "./WorkPage";

describe("portfolio case studies", () => {
  it("links each selected project to its own case study", () => {
    render(<WorkPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Selected work." })).toBeInTheDocument();
    for (const study of CASE_STUDIES) {
      // One level below the page heading, so the outline has no gap.
      expect(screen.getByRole("heading", { level: 2, name: study.title })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("link", { name: /Read case study:/ }).map((link) => link.getAttribute("href")))
      .toEqual(CASE_STUDIES.map((study) => "/work/" + study.id));
  });

  it("shows the result, scope and evidence for each study", () => {
    for (const study of CASE_STUDIES) {
      const { unmount } = render(<CaseStudyPage study={study} />);
      expect(screen.getByRole("heading", { level: 1, name: study.title })).toBeInTheDocument();
      expect(screen.getByText(study.scope)).toBeInTheDocument();
      const evidence = within(screen.getByRole("region", { name: "Check the work." }));
      expect(evidence.getByRole("link", { name: study.detailLabel })).toHaveAttribute("href", study.detailHref);
      expect(evidence.getByRole("link", { name: study.sourceLabel })).toHaveAttribute("href", study.sourceHref);
      expect(screen.getByRole("heading", { name: "Discuss a role with me." })).toBeInTheDocument();
      unmount();
    }
  });
});
