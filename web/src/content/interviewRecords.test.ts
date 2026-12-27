import { describe, expect, it } from "vitest";
import { COMPARISONS, DRILL_LIMITS, DRILL_SOURCES, DRILL_STEPS, LEFT_OUT, LESSONS } from "./drill";
import { questionsFor } from "./interview";
import { INVENTORY_LIMITS, INVENTORY_SOURCES, PROJECTS, READING } from "./inventory";
import { PRODUCTION_PATH, RUN_CHANGES, RUN_FACTS, RUN_STEPS, RUN_TIMING } from "./run";

const find = (topic: "run" | "backup" | "inventory", id: string) => {
  const found = questionsFor(topic).find((question) => question.id === id);
  if (!found) throw new Error(`No question ${id}`);
  return found;
};

describe("the run book", () => {
  it("asks about each step of the run, once, in order, and answers with the step's text and outcome, its files and its place on the page", () => {
    const steps = questionsFor("run").filter((question) => RUN_STEPS.some((step) => question.id === `run-${step.id}`));

    expect(steps.map((question) => question.id)).toEqual(RUN_STEPS.map((step) => `run-${step.id}`));
    for (const step of RUN_STEPS) {
      const question = find("run", `run-${step.id}`);

      expect(question.answer, step.id).toEqual(step.outcome ? [step.body, step.outcome] : [step.body]);
      expect(question.sources, step.id).toEqual(step.evidence);
      expect(question.follow?.href, step.id).toBe(`/ci-cd/run#${step.id}`);
    }
  });

  it("answers the figures from the run: the facts row, every timing, production and what changed since", () => {
    const facts = find("run", "run-facts");
    for (const fact of RUN_FACTS) expect(facts.answer[0]).toContain(`${fact.label}: ${fact.value}`);
    expect(facts.answer[0]).toContain("not production yet");
    expect(facts.sources.map((source) => source.href)).toEqual(RUN_FACTS.flatMap((fact) => (fact.href ? [fact.href] : [])));

    const timing = find("run", "run-timing");
    expect(timing.answer).toHaveLength(RUN_TIMING.length);
    for (const row of RUN_TIMING) expect(timing.answer.join(" ")).toContain(row.took.replace(/\.$/, ""));
    expect(timing.answer.join(" ")).toContain("1 hour 46 minutes");
    expect(timing.answer.every((line) => line.endsWith(".") && !line.endsWith(".."))).toBe(true);

    const production = find("run", "run-production");
    expect(production.answer).toEqual([PRODUCTION_PATH.body]);
    expect(production.sources).toEqual(PRODUCTION_PATH.evidence);
    expect(production.follow).toEqual(PRODUCTION_PATH.follow);

    const since = find("run", "run-since");
    expect(since.answer).toHaveLength(RUN_CHANGES.length);
    RUN_CHANGES.forEach((change, index) => expect(since.answer[index]).toContain(change.body));
    for (const change of RUN_CHANGES) for (const link of change.evidence) expect(since.sources).toContainEqual(link);
  });
});

describe("the backup book", () => {
  it("asks about each step of the drill, once, and answers with the step's own text", () => {
    for (const step of DRILL_STEPS) expect(find("backup", `backup-${step.id}`).answer).toEqual([step.body]);
  });

  it("answers what came back identical, what was only expected and what was found, each in the page's words", () => {
    const identical = find("backup", "backup-identical");
    const wanted = COMPARISONS.filter((comparison) => comparison.outcome === "Identical");
    expect(identical.answer).toHaveLength(wanted.length);
    wanted.forEach((comparison, index) => expect(identical.answer[index]).toContain(comparison.detail));

    const expected = find("backup", "backup-expected");
    expect(expected.answer).toHaveLength(1);
    expect(expected.answer[0]).toContain("kube-root-ca.crt");
    expect(expected.answer[0]).toContain(COMPARISONS.find((comparison) => comparison.outcome === "Expected difference")!.detail);
  });

  it("answers each of the two findings with what the cluster reported, then the lesson the page draws from it", () => {
    const findings = COMPARISONS.filter((comparison) => comparison.outcome === "Finding");

    expect(findings).toHaveLength(2);
    const secret = find("backup", "backup-finding-sealedsecret-registry-pull");
    expect(secret.answer).toEqual([findings[0].detail, LESSONS.find((lesson) => lesson.title === "A sealed secret belongs to its namespace")!.body]);
    const namespace = find("backup", "backup-finding-namespace");
    expect(namespace.answer).toEqual([findings[1].detail, LESSONS.find((lesson) => lesson.title === "Objects alone do not bring the namespace back")!.body]);
  });

  it("answers what was left out, one question each, with the reason the page gives", () => {
    const left = questionsFor("backup").filter((question) => question.id.startsWith("backup-left-out-"));

    expect(left.map((question) => question.answer)).toEqual(LEFT_OUT.map((item) => [item.why]));
  });

  it("says what the drill does not show: every limit, and the files behind the plan", () => {
    const limits = find("backup", "backup-limits");

    expect(limits.answer).toHaveLength(DRILL_LIMITS.length);
    DRILL_LIMITS.forEach((limit, index) => expect(limits.answer[index]).toContain(limit.body));
    expect(limits.answer.join(" ")).toContain("says nothing about losing the host");
    expect(limits.sources).toEqual(DRILL_SOURCES);
  });
});

describe("the inventory book", () => {
  it("answers each state word with the page's own definition, in order", () => {
    const terms = questionsFor("inventory").slice(0, READING.length);

    expect(terms.map((question) => question.answer)).toEqual(READING.map((item) => [item.body]));
  });

  it("answers the two projects and the three limits of the list in the page's words", () => {
    for (const [key, project] of Object.entries(PROJECTS)) expect(find("inventory", `inventory-project-${key}`).answer).toEqual([project.body]);
    const limits = questionsFor("inventory").slice(READING.length + Object.keys(PROJECTS).length);

    expect(limits.map((question) => question.answer)).toEqual(INVENTORY_LIMITS.map((limit) => [limit.body]));
    expect(limits.at(-1)?.sources).toEqual(INVENTORY_SOURCES.slice(1));
  });

  it("does not repeat a note that is true only while an application is in some state", () => {
    const text = JSON.stringify(questionsFor("inventory"));

    expect(text).not.toMatch(/placeholder digest|Expected for now/);
  });
});
