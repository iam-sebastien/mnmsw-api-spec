import { describe, expect, it } from "vitest";
import { ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_REQUESTS, ADMISSION_SOURCES } from "./admission";
import { DRILL_FACTS } from "./drill";
import { EVIDENCE } from "./evidence";
import { GROUPS, INTERVIEW_PATH, NO_FILTERS, QUESTIONS, TOPICS, filtered, interviewStats, matching, overview, questionsFor, topicOf } from "./interview";
import { PLATFORM_PAGES } from "./platform";
import { RUN_PATH, RUN_STEPS, RUN_TIMING } from "./run";

describe("the questions", () => {
  it("are asked in eight books, in the shelf's order, and each platform page's book carries that page's name and address", () => {
    expect(TOPICS.map((topic) => topic.href)).toEqual([
      "/kubernetes", "/architecture", "/observability", "/ci-cd", "/devsecops", "/ci-cd/run", "/kubernetes/restore-drill", "/kubernetes/inventory",
    ]);
    for (const page of PLATFORM_PAGES) expect(TOPICS.find((topic) => topic.href === page.path)?.label).toBe(page.navLabel);
    expect(EVIDENCE.slice(0, 4).map((link) => link.href).sort()).toEqual(PLATFORM_PAGES.map((page) => page.path).sort());
    expect(new Set(TOPICS.map((topic) => topic.id)).size).toBe(TOPICS.length);
    for (const topic of TOPICS) expect(questionsFor(topic.id).length, topic.label).toBeGreaterThan(5);
    expect(TOPICS.flatMap((topic) => questionsFor(topic.id))).toHaveLength(QUESTIONS.length);
  });

  it("name the link at the foot of each book for what it leads to", () => {
    expect(TOPICS.map((topic) => topic.page)).toEqual([
      "The Kubernetes page", "The architecture map", "The Observability page", "The CI/CD & GitOps page",
      "The DevSecOps page", "The pipeline run", "The restore drill", "The application list",
    ]);
  });

  it("are shelved under three headings, each book under exactly one, and are listed in that order", () => {
    expect(GROUPS.map((group) => group.label)).toEqual(["Platform", "Delivery", "Records"]);
    expect(GROUPS.map((group) => group.topics)).toEqual([["kubernetes", "architecture", "observability"], ["ci-cd", "devsecops"], ["run", "backup", "inventory"]]);
    expect(GROUPS.flatMap((group) => group.topics)).toEqual(TOPICS.map((topic) => topic.id));
    for (const group of GROUPS) expect(group.line.length, group.id).toBeGreaterThan(10);
    // Every question follows the shelf: its book's questions together, books in order.
    const books = QUESTIONS.map((question) => question.topic).filter((topic, index, all) => topic !== all[index - 1]);
    expect(books).toEqual(TOPICS.map((topic) => topic.id));
  });

  it("each have their own address in the page, and read as questions", () => {
    const ids = QUESTIONS.map((question) => question.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const question of QUESTIONS) {
      expect(question.id, question.question).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(question.question, question.id).toMatch(/^[A-Z].*\?$/);
      expect(question.answer.length, question.id).toBeGreaterThan(0);
      for (const paragraph of question.answer) expect(paragraph.trim().length, question.id).toBeGreaterThan(0);
    }
  });

  it("ask about every section of the four platform pages, once, and answer with that section's own text", () => {
    for (const page of PLATFORM_PAGES) {
      for (const section of page.sections) {
        const asked = QUESTIONS.filter((question) => question.answer.includes(section.body));
        expect(asked, `${page.path}: ${section.title}`).toHaveLength(1);
        expect(asked[0].sources).toEqual(section.evidence);
        // A limit the page states travels with the answer, and an answer has no limit the page does not state.
        expect(asked[0].limit, section.title).toBe(section.scope);
        expect(asked[0].follow, section.title).toEqual(section.follow);
      }
    }
  });

  it("open each topic with what the page itself says it is: its lede, word for word, and its facts", () => {
    for (const page of PLATFORM_PAGES) {
      const [lede, facts] = overview(page.path);
      const sentences = page.lede.split(/(?<=\.)\s+/);
      const kept = sentences.filter((sentence) => lede.toLowerCase().includes(sentence.toLowerCase()));

      // Every sentence of the answer is a sentence of the page's lede, and the first one only changes its first letter.
      expect(kept.length, page.path).toBeGreaterThan(0);
      expect(lede.slice(1), page.path).toBe(kept.join(" ").slice(1));
      expect(lede.charAt(0)).toBe(kept.join(" ").charAt(0).toUpperCase());
      for (const fact of page.facts) expect(facts).toContain(`${fact.label}: ${fact.value}`);
      const first = questionsFor(TOPICS.find((topic) => topic.href === page.path)!.id)[0];
      expect(first.answer).toEqual([lede, facts]);
      expect(first.follow?.href).toBe(page.path);
      expect(first.follow?.label, page.path).toBe(page.title.replace(/\.$/, ""));
    }
  });

  it("leave out only a sentence that points at its own page, so no answer says 'below' or 'above' about nothing", () => {
    const left = PLATFORM_PAGES.flatMap((page) => page.lede.split(/(?<=\.)\s+/).filter((sentence) => /\b(below|above)\b/i.test(sentence)));

    expect(left).toEqual(["Every component below is declared in the public GitOps repository."]);
    for (const question of QUESTIONS) {
      for (const text of [...question.answer, question.limit ?? ""]) expect(text, question.id).not.toMatch(/\b(below|above)\b/i);
    }
    expect(overview("/kubernetes")[0]).toBe("Kubeadm on Proxmox virtual machines, managed through Argo CD.");
  });

  it("answer the four admission requests with the cluster's verdict and the page's reason, and say what admission does not cover", () => {
    for (const request of ADMISSION_REQUESTS) {
      const asked = QUESTIONS.filter((question) => question.answer[0] === `${request.verdict}. ${request.why}`);
      expect(asked, request.id).toHaveLength(1);
      expect(asked[0].sources).toEqual(request.evidence);
      expect(asked[0].follow?.href).toBe("/devsecops/admission");
    }
    const layers = QUESTIONS.find((question) => question.id === "devsecops-admission-layers")!;
    expect(layers.answer).toHaveLength(ADMISSION_LAYERS.length);
    for (const layer of ADMISSION_LAYERS) expect(layers.answer).toContain(`${layer.check}. ${layer.action}. Runs in: ${layer.runs}. Applies to: ${layer.scope}.`);
    expect(layers.limit).toBe(ADMISSION_LIMITS.find((limit) => limit.title === "Kyverno fails open")!.body);
    expect(layers.sources).toEqual(ADMISSION_SOURCES);
    expect(layers.follow?.href).toBe("/devsecops/admission#layers");
    const limits = QUESTIONS.find((question) => question.id === "devsecops-admission-limits")!;
    expect(limits.answer).toHaveLength(ADMISSION_LIMITS.length);
    for (const limit of ADMISSION_LIMITS) expect(limits.answer.join(" ")).toContain(limit.body);
  });

  it("take the run's figures from the run and the restore drill's from the drill", () => {
    const merge = QUESTIONS.find((question) => question.id === "ci-cd-merge-to-staging")!;
    const refused = QUESTIONS.find((question) => question.id === "ci-cd-refused-rollout")!;
    const restore = QUESTIONS.find((question) => question.id === "kubernetes-restore-drill")!;

    expect(merge.answer[0]).toContain(RUN_TIMING.find((timing) => timing.span === "Merge to a scanned staging")!.took);
    expect(merge.answer[0]).toBe(RUN_STEPS.find((step) => step.id === "scan")!.outcome);
    expect(refused.answer).toEqual([RUN_STEPS.find((step) => step.id === "refused")!.outcome, RUN_STEPS.find((step) => step.id === "fix")!.outcome]);
    expect(refused.follow?.href).toBe(`${RUN_PATH}#refused`);
    for (const fact of DRILL_FACTS) expect(restore.answer[0]).toContain(`${fact.label}: ${fact.value}`);
    expect(restore.answer[0]).toContain("11 objects in 16 s");
  });

  it("each link somewhere that backs them, and only to the public repositories or to this site", () => {
    for (const question of QUESTIONS) {
      const links = [...question.sources, ...(question.follow ? [question.follow] : [])];
      expect(links.length, question.id).toBeGreaterThan(0);
      for (const link of links) {
        expect(link.href, question.id).toMatch(/^(https:\/\/github\.com\/iam-sebastien\/[\w.-]+\/(blob|tree|pull|commit)\/|\/[a-z])/);
        expect(link.label.length, question.id).toBeGreaterThan(0);
      }
    }
  });

  it("name no internal host, address, private route, email or phone", () => {
    const text = JSON.stringify(QUESTIONS);

    expect(text).not.toMatch(/\.ts\.net|\.svc\b|10\.10\.|\/metrics|\/dashboard|mailto:|tel:|@gmail|\/Users\/|lab\.internal/);
  });
});

describe("matching", () => {
  it("returns every question for an empty or blank search", () => {
    expect(matching("")).toHaveLength(QUESTIONS.length);
    expect(matching("   ")).toHaveLength(QUESTIONS.length);
  });

  it("finds a word in the question, the answer or the limit, in any case", () => {
    const kyverno = matching("KYVERNO");

    expect(kyverno.length).toBeGreaterThan(2);
    expect(kyverno.every((question) => [question.question, ...question.answer, question.limit ?? ""].join(" ").toLowerCase().includes("kyverno"))).toBe(true);
    expect(matching("mesh").map((question) => question.id)).toContain("kubernetes-service-mesh");
    // The limit of the service mesh is not in its answer. The map says it too, so both books find it.
    expect(matching("application namespaces are not meshed").map((question) => question.id)).toEqual(["kubernetes-service-mesh", "architecture-mesh-demo"]);
  });

  it("needs every word, and finds nothing for words that are not there", () => {
    expect(matching("kyverno cosign").length).toBeLessThan(matching("kyverno").length);
    expect(matching("zxqv")).toEqual([]);
    expect(matching("kyverno zxqv")).toEqual([]);
  });

  it("searches only the list it is given", () => {
    const some = questionsFor("observability");

    expect(matching("loki", some).every((question) => question.topic === "observability")).toBe(true);
  });
});

describe("filtered", () => {
  it("is every question when nothing narrows it, in the shelf's order", () => {
    expect(filtered(NO_FILTERS)).toEqual(QUESTIONS);
  });

  it("narrows to one book, to the questions that state a limit, or to both, on top of the words", () => {
    const kyverno = filtered({ ...NO_FILTERS, search: "kyverno" });
    const inBook = filtered({ ...NO_FILTERS, topic: "devsecops" });

    expect(inBook).toEqual(questionsFor("devsecops"));
    expect(filtered({ ...NO_FILTERS, search: "kyverno", topic: "devsecops" })).toEqual(kyverno.filter((question) => question.topic === "devsecops"));
    const withLimit = filtered({ ...NO_FILTERS, limitOnly: true });
    expect(withLimit.length).toBeGreaterThan(5);
    expect(withLimit.length).toBeLessThan(QUESTIONS.length);
    expect(withLimit.every((question) => question.limit !== undefined)).toBe(true);
    expect(withLimit).toEqual(QUESTIONS.filter((question) => question.limit));
    expect(filtered({ search: "kyverno", topic: "all", limitOnly: true }).every((question) => question.limit && matching("kyverno", [question]).length === 1)).toBe(true);
    expect(filtered({ search: "", topic: "run", limitOnly: true })).toEqual([]);
  });

  it("looks up the book of a question", () => {
    for (const question of QUESTIONS) expect(topicOf(question).id).toBe(question.topic);
  });
});

describe("the figures the page shows", () => {
  it("count the questions, the topics and the different files and pages linked", () => {
    const stats = interviewStats();
    const links = new Set(QUESTIONS.flatMap((question) => [...question.sources, ...(question.follow ? [question.follow] : [])].map((link) => link.href)));

    expect(stats).toEqual({ questions: QUESTIONS.length, topics: 8, sources: links.size });
    expect(stats.sources).toBeGreaterThan(50);
  });

  it("have an address of their own", () => {
    expect(INTERVIEW_PATH).toBe("/interview");
  });
});
