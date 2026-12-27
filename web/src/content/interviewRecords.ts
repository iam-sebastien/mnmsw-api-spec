import { COMPARISONS, DRILL_LIMITS, DRILL_PATH, DRILL_SOURCES, DRILL_STEPS, LEFT_OUT, LESSONS } from "./drill";
import { INVENTORY_LIMITS, INVENTORY_PATH, INVENTORY_SOURCES, PROJECTS, READING } from "./inventory";
import { need, sentence, slug, unique, type Question } from "./interviewKit";
import { PRODUCTION_PATH, RUN_CHANGES, RUN_FACTS, RUN_PATH, RUN_STEPS, RUN_TIMING } from "./run";

/**
 * The questions about the three record pages: the pipeline run (/ci-cd/run), the restore drill (/kubernetes/restore-drill)
 * and the list of Argo CD applications (/kubernetes/inventory). Each answer is the page's own string; the only new words are
 * the questions, chosen by step, object or term, and a missing one fails the build. Same rule as interviewKit.ts.
 */

// ---- One real run -------------------------------------------------------------------------------------------------

const STEP_QUESTIONS: Record<string, string> = {
  merge: "What was merged, and what did it change about the pipeline?",
  build: "What did CI build #24 do?",
  "dev-pull-request": "How did the new image get proposed for dev?",
  refused: "What happened when the dev rollout was merged?",
  fix: "How was the refusal fixed?",
  "staging-pull-request": "How was staging proposed?",
  staging: "Who approved staging?",
  scan: "What checked staging at the end?",
};

const RUN_FOLLOW = (id: string, label: string) => ({ label, href: `${RUN_PATH}#${id}` });

const RUN_QUESTIONS: Question[] = [
  {
    id: "run-facts",
    topic: "run",
    question: "Which commit, build and image does the run follow, and how far did it get?",
    answer: [`${RUN_FACTS.map((fact) => `${fact.label}: ${fact.value}`).join(". ")}.`],
    sources: RUN_FACTS.flatMap((fact) => (fact.href ? [{ label: `${fact.label} ${fact.value}`, href: fact.href }] : [])),
    follow: { label: "The run, in brief", href: RUN_PATH },
  },
  ...RUN_STEPS.map((step): Question => ({
    id: `run-${step.id}`,
    topic: "run",
    question: need(STEP_QUESTIONS[step.id], `question for the run step "${step.id}"`),
    answer: step.outcome ? [step.body, step.outcome] : [step.body],
    sources: step.evidence,
    follow: RUN_FOLLOW(step.id, step.title),
  })),
  {
    id: "run-timing",
    topic: "run",
    question: "Where did the time go?",
    answer: RUN_TIMING.map((timing) => sentence(`${timing.span}: ${timing.took}`)),
    sources: [],
    follow: RUN_FOLLOW("timing", "The timings, on the run page"),
  },
  {
    id: "run-production",
    topic: "run",
    question: "Did this release reach production?",
    answer: [PRODUCTION_PATH.body],
    sources: PRODUCTION_PATH.evidence,
    follow: PRODUCTION_PATH.follow,
  },
  {
    id: "run-since",
    topic: "run",
    question: "What changed because of this run?",
    answer: RUN_CHANGES.map((change) => `${sentence(change.title)} ${change.body}`),
    sources: unique(RUN_CHANGES.flatMap((change) => change.evidence)),
    follow: RUN_FOLLOW("since", "What changed since, on the run page"),
  },
];

// ---- Backup and restore -------------------------------------------------------------------------------------------

const DRILL_STEP_QUESTIONS: Record<string, string> = {
  backup: "What did the first Velero backup take?",
  restore: "Where was it restored, and why there?",
  compare: "How was the restored copy checked?",
  "clean-up": "What was left behind afterwards?",
};

/** The restore's two findings, each with the lesson the page draws from it. */
const FINDING_QUESTIONS: Record<string, { question: string; lesson: string }> = {
  "SealedSecret (registry pull)": { question: "Why could the restored sealed secret not be read?", lesson: "A sealed secret belongs to its namespace" },
  Namespace: { question: "Why did the namespace come back without its Pod Security labels?", lesson: "Objects alone do not bring the namespace back" },
};

const LEFT_OUT_QUESTIONS: Record<string, string> = {
  "Secrets and events, from the backup": "Why were Secrets left out of the backup?",
  "The Ingress and the certificate, from the restore": "Why were the Ingress and the certificate not restored?",
  "ReplicaSets, pods and endpoints, from the restore": "Why were ReplicaSets, pods and endpoints not restored?",
  Volumes: "What about volume data?",
};

const DRILL_FOLLOW = (id: string, label: string) => ({ label, href: `${DRILL_PATH}#${id}` });

const BACKUP_QUESTIONS: Question[] = [
  ...DRILL_STEPS.map((step): Question => ({
    id: `backup-${step.id}`,
    topic: "backup",
    question: need(DRILL_STEP_QUESTIONS[step.id], `question for the drill step "${step.id}"`),
    answer: [step.body],
    sources: [],
    follow: DRILL_FOLLOW("steps", step.title),
  })),
  {
    id: "backup-identical",
    topic: "backup",
    question: "What came back identical?",
    answer: COMPARISONS.filter((comparison) => comparison.outcome === "Identical").map((comparison) => `${sentence(comparison.object)} ${comparison.detail}`),
    sources: [],
    follow: DRILL_FOLLOW("compared", "The comparison, object by object"),
  },
  {
    id: "backup-expected",
    topic: "backup",
    question: "Which difference was expected?",
    answer: COMPARISONS.filter((comparison) => comparison.outcome === "Expected difference").map((comparison) => `${sentence(comparison.object)} ${comparison.detail}`),
    sources: [],
    follow: DRILL_FOLLOW("compared", "The comparison, object by object"),
  },
  ...COMPARISONS.filter((comparison) => comparison.outcome === "Finding").map((comparison): Question => {
    const finding = need(FINDING_QUESTIONS[comparison.object], `question for the finding "${comparison.object}"`);
    return {
      id: `backup-finding-${slug(comparison.object)}`,
      topic: "backup",
      question: finding.question,
      answer: [comparison.detail, need(LESSONS.find((lesson) => lesson.title === finding.lesson), `lesson "${finding.lesson}"`).body],
      sources: [],
      follow: DRILL_FOLLOW("learned", "What the drill taught"),
    };
  }),
  ...LEFT_OUT.map((item): Question => ({
    id: `backup-left-out-${slug(item.what)}`,
    topic: "backup",
    question: need(LEFT_OUT_QUESTIONS[item.what], `question for what the drill left out: "${item.what}"`),
    answer: [item.why],
    sources: [],
    follow: DRILL_FOLLOW("left-out", "What was left out, and why"),
  })),
  {
    id: "backup-limits",
    topic: "backup",
    question: "What does this drill not show?",
    answer: DRILL_LIMITS.map((limit) => `${sentence(limit.title)} ${limit.body}`),
    sources: DRILL_SOURCES,
    follow: DRILL_FOLLOW("limits", "The limits of the drill"),
  },
];

// ---- The application list -----------------------------------------------------------------------------------------

const READING_QUESTIONS: Record<string, string> = {
  Synced: "What does Synced mean?",
  OutOfSync: "What does OutOfSync mean?",
  Healthy: "What does Healthy mean?",
  "Degraded or Progressing": "What do Degraded and Progressing mean?",
  "Automatic or by hand": "What is the difference between automatic and by hand?",
};

const PROJECT_QUESTIONS: Record<string, string> = {
  platform: "What is in the Platform project?",
  workloads: "What is in the Workloads project?",
};

const LIMIT_QUESTIONS: Record<string, string> = {
  "Argo CD's view, not a test": "Does Healthy mean the service answers requests?",
  "As fresh as the last scrape": "How fresh is the list?",
  "Names and states only": "What does the public list leave out?",
};

const INVENTORY_FOLLOW = (id: string, label: string) => ({ label, href: `${INVENTORY_PATH}#${id}` });

const INVENTORY_QUESTIONS: Question[] = [
  ...READING.map((item): Question => ({
    id: `inventory-${slug(item.term)}`,
    topic: "inventory",
    question: need(READING_QUESTIONS[item.term], `question for the term "${item.term}"`),
    answer: [item.body],
    sources: [],
    follow: INVENTORY_FOLLOW("reading", "How to read the list"),
  })),
  ...Object.entries(PROJECTS).map(([key, project]): Question => ({
    id: `inventory-project-${key}`,
    topic: "inventory",
    question: need(PROJECT_QUESTIONS[key], `question for the project "${key}"`),
    answer: [project.body],
    sources: INVENTORY_SOURCES.slice(0, 1),
    follow: INVENTORY_FOLLOW("applications", "Every application, by project"),
  })),
  ...INVENTORY_LIMITS.map((limit): Question => ({
    id: `inventory-${slug(limit.title)}`,
    topic: "inventory",
    question: need(LIMIT_QUESTIONS[limit.title], `question for the inventory limit "${limit.title}"`),
    answer: [limit.body],
    sources: limit.title === "Names and states only" ? INVENTORY_SOURCES.slice(1) : [],
    follow: INVENTORY_FOLLOW("limits", "What the list does not say"),
  })),
];

export const RECORD_QUESTIONS: Question[] = [...RUN_QUESTIONS, ...BACKUP_QUESTIONS, ...INVENTORY_QUESTIONS];
