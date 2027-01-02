import { describe, expect, it } from "vitest";
import { HERO_WORDS } from "../night/content";
import { bookById, bookReadPath } from "./bookshelf";
import { SKILLS_PATH, workSkills } from "./skills";

describe("the skills for each kind of work", () => {
  it("is one section for each word the home page types, in the order it types them", () => {
    expect(SKILLS_PATH).toBe("/skills");
    expect(workSkills().map((entry) => entry.word)).toEqual([...HERO_WORDS]);
    expect(new Set(workSkills().map((entry) => entry.slug)).size).toBe(HERO_WORDS.length);
    expect(workSkills().map((entry) => entry.slug)).toEqual([
      "devops", "devsecops", "ai-devops", "ai-agents", "ai-infrastructure", "platform-engineering", "sre-engineering",
    ]);
  });

  it("gives each kind of work a sentence about it and a handful of skills, none listed twice", () => {
    for (const entry of workSkills()) {
      expect(entry.about, entry.word).toMatch(/^[A-Z].*\.$/);
      expect(entry.skills.length, entry.word).toBeGreaterThanOrEqual(5);
      expect(entry.skills.length, entry.word).toBeLessThanOrEqual(11);
      expect(new Set(entry.skills.map((skill) => skill.name)).size, entry.word).toBe(entry.skills.length);
    }
  });

  it("links each skill to books that are on the shelf, by the title the Books page shows and the address of their reader", () => {
    for (const skill of workSkills().flatMap((entry) => entry.skills)) {
      for (const book of skill.books) {
        expect(bookById(book.id), `${skill.name}: ${book.id}`).toBeDefined();
        expect(book.title).toBe(bookById(book.id)!.book.title);
        expect(book.href).toBe(bookReadPath(book.id));
      }
      expect(new Set(skill.books.map((book) => book.id)).size, skill.name).toBe(skill.books.length);
    }
  });

  it("words a skill, and links its books, the same wherever it is listed", () => {
    const seen = new Map<string, string>();
    for (const skill of workSkills().flatMap((entry) => entry.skills)) {
      const form = JSON.stringify(skill);
      expect(seen.get(skill.name) ?? form, skill.name).toBe(form);
      seen.set(skill.name, form);
    }
    expect(seen.size).toBeLessThan(workSkills().flatMap((entry) => entry.skills).length);
  });

  it("has books for something in every kind of work, and says which skills have none yet rather than linking an unrelated book", () => {
    for (const entry of workSkills()) {
      expect(entry.skills.some((skill) => skill.books.length > 0), entry.word).toBe(true);
    }
    const bare = workSkills().flatMap((entry) => entry.skills).filter((skill) => skill.books.length === 0).map((skill) => skill.name);
    expect(new Set(bare)).toContain("Prometheus");
    expect(new Set(bare)).toContain("vLLM");
    expect(new Set(bare)).toContain("Backstage");
  });

  it("links the DevSecOps skills to the DevSecOps book, which has a chapter for each", () => {
    const devsecops = workSkills().find((entry) => entry.word === "DevSecOps")!;
    for (const skill of devsecops.skills) {
      expect(skill.books.map((book) => book.id), skill.name).toContain("devsecops-zero-to-hero");
    }
  });

  it("starts DevOps with the tools the owner named, each linked to at least one book", () => {
    const devops = workSkills().find((entry) => entry.word === "DevOps")!;

    expect(devops.skills.slice(0, 9).map((skill) => skill.name)).toEqual([
      "Linux", "Git", "Docker", "Jenkins", "Kubernetes", "Ansible", "Terraform", "GitOps", "Argo CD",
    ]);
    for (const skill of devops.skills.slice(0, 9)) expect(skill.books.length, skill.name).toBeGreaterThan(0);
  });

  it("has Kubernetes as one skill, with kubectl and autoscaling inside it and no skill of their own", () => {
    const all = workSkills().flatMap((entry) => entry.skills);
    const names = all.map((skill) => skill.name);

    expect(names.filter((name) => /kube|autoscal/i.test(name)).every((name) => name === "Kubernetes")).toBe(true);
    expect(names).not.toContain("kubectl");
    const kubernetes = all.find((skill) => skill.name === "Kubernetes")!;
    expect(kubernetes.what).toMatch(/kubectl/);
    expect(kubernetes.what).toMatch(/autoscal/i);
    expect(kubernetes.books.map((book) => book.id)).toEqual(expect.arrayContaining(["production-troubleshooting", "kubernetes-autoscaling"]));
  });

  it("lists Python, Bash scripting and Ansible in DevOps, and Python and Ansible wherever platform and reliability work use them", () => {
    const names = (word: string) => workSkills().find((entry) => entry.word === word)!.skills.map((skill) => skill.name);

    expect(names("DevOps")).toEqual(expect.arrayContaining(["Python", "Bash scripting", "Ansible"]));
    for (const word of ["Platform Engineering", "SRE Engineering"]) expect(names(word), word).toEqual(expect.arrayContaining(["Python", "Ansible"]));
    expect(names("SRE Engineering")).toContain("Bash scripting");
  });

  it("links Bash scripting only to the books that teach it, the Linux notes and the Linux handout, and Python to the two Python handouts", () => {
    const all = workSkills().flatMap((entry) => entry.skills);

    expect(all.find((skill) => skill.name === "Bash scripting")!.books.map((book) => book.id)).toEqual(["linux-complete-notes", "linux-handout"]);
    expect(all.find((skill) => skill.name === "Ansible")!.books.map((book) => book.id)).toEqual(["devops-interview-cheat-sheet"]);
    expect(all.find((skill) => skill.name === "Python")!.books.map((book) => book.id)).toEqual(["python-programming-handout", "python-automation-handout"]);
  });

  it("names tools, not courses, and carries no private address", () => {
    const text = JSON.stringify(workSkills());

    expect(text).not.toMatch(/enrol|lesson|course|\bhours?\b/i);
    expect(text).not.toMatch(/\.lab\.internal|\.ts\.net|\.svc|10\.10\.|\/Users\//);
  });
});
