import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RESUME_ADDRESS, RESUME_ROLES, RESUME_PROJECT, RESUME_SKILLS, RESUME_SUMMARY } from "@/content/resume";
import { ResumePage } from "./ResumePage";

describe("ResumePage", () => {
  it("opens with the name, the address the owner asked for, the GitHub link and the summary", () => {
    render(<ResumePage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Sebastien Atemnkeng, DevSecOps engineer.");
    expect(screen.getByText(RESUME_ADDRESS)).toBeInTheDocument();
    expect(RESUME_ADDRESS).toBe("46 Lynn, Massachusetts");
    expect(screen.getByRole("link", { name: /github\.com\/iam-sebastien/ })).toHaveAttribute("href", "https://github.com/iam-sebastien");
    expect(screen.getByText(RESUME_SUMMARY)).toBeInTheDocument();
  });

  it("lists every role with its dates and every line as supplied, then the project, skills and education", () => {
    render(<ResumePage />);

    for (const entry of [...RESUME_ROLES, RESUME_PROJECT]) {
      expect(screen.getByText(entry.company)).toBeInTheDocument();
      expect(screen.getByText(entry.when)).toBeInTheDocument();
      for (const line of entry.bullets) expect(screen.getByText(line)).toBeInTheDocument();
    }
    expect(RESUME_ROLES.map((entry) => entry.company)).toEqual(["Magna New Mobility", "JjTech Consulting", "Data Service Group Ltd"]);
    const skills = screen.getByRole("region", { name: /Technical skills/i }) ?? document.body;
    for (const skill of RESUME_SKILLS) expect(within(skills).getByText(skill.group)).toBeInTheDocument();
    expect(screen.getByText(/University of Buea/)).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent))
      .toEqual(["Experience", "Platform engineering project", "Technical skills", "Education"]);
  });

  it("publishes neither a phone number nor an email address, and only the one address line", () => {
    const { container } = render(<ResumePage />);
    const text = container.textContent ?? "";

    expect(text).not.toMatch(/@/);
    expect(text).not.toMatch(/\+?\d[\d\s().-]{8,}\d/);
    expect(text).not.toMatch(/\bOH\b|\b\d{5}\b/);
    expect(container.querySelector('a[href^="mailto:"], a[href^="tel:"]')).toBeNull();
  });

  it("links the project to the architecture map and goes on to the environment", () => {
    render(<ResumePage />);

    expect(screen.getByRole("link", { name: /See it on the architecture map/ })).toHaveAttribute("href", "/architecture");
    expect(screen.getByRole("link", { name: /Explore the environment/ })).toHaveAttribute("href", "/environment");
  });
});
