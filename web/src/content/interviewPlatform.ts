import { ADMISSION_LAYERS, ADMISSION_LIMITS, ADMISSION_PATH, ADMISSION_REQUESTS, ADMISSION_SOURCES } from "./admission";
import { DRILL_FACTS, DRILL_PATH } from "./drill";
import { need, slug, type Question, type TopicId } from "./interviewKit";
import { PLATFORM_PAGES, type ContentSection, type PlatformPage } from "./platform";
import { RUN_PATH, RUN_SOURCES, RUN_STEPS } from "./run";

/**
 * The questions about the four platform pages (Kubernetes, CI/CD & GitOps, DevSecOps, Observability), and the ones the
 * admission demo adds to DevSecOps. See interviewKit.ts for the rule: the answers are the pages' own strings.
 */
export const PAGE_TOPIC: Record<PlatformPage["path"], TopicId> = {
  "/kubernetes": "kubernetes",
  "/ci-cd": "ci-cd",
  "/devsecops": "devsecops",
  "/observability": "observability",
};

export function platformPageAt(path: PlatformPage["path"]): PlatformPage {
  return need(PLATFORM_PAGES.find((candidate) => candidate.path === path), `page ${path}`);
}

function section(path: PlatformPage["path"], title: string): ContentSection {
  return need(platformPageAt(path).sections.find((candidate) => candidate.title === title), `section "${title}" on ${path}`);
}

/** A sentence that only makes sense on its own page: "Every component below is declared…" points at what follows it there. */
const POINTS_AT_ITS_PAGE = /\b(below|above)\b/i;

/**
 * What a page is, in its own words: its lede, then its three facts. The lede continues the page's heading, so it starts in
 * lower case; a sentence of it that points at the page's own layout is left out, and the others are kept word for word.
 */
export function overview(path: PlatformPage["path"]): string[] {
  const { lede, facts } = platformPageAt(path);
  const kept = lede.split(/(?<=\.)\s+/).filter((sentence) => !POINTS_AT_ITS_PAGE.test(sentence)).join(" ");
  const factLine = `${facts.map((fact) => `${fact.label}: ${fact.value}`).join(". ")}.`;
  return kept ? [kept.charAt(0).toUpperCase() + kept.slice(1), factLine] : [factLine];
}

/** The section's own text as the answer, with the limit and the files it states. */
function fromSection(path: PlatformPage["path"], title: string, question: string): Question {
  const found = section(path, title);
  return {
    id: `${PAGE_TOPIC[path]}-${slug(title)}`,
    topic: PAGE_TOPIC[path],
    question,
    answer: [found.body],
    ...(found.scope ? { limit: found.scope } : {}),
    sources: found.evidence,
    ...(found.follow ? { follow: found.follow } : {}),
  };
}

function runStep(id: string) {
  const step = need(RUN_STEPS.find((candidate) => candidate.id === id), `run step "${id}"`);
  return { ...step, outcome: need(step.outcome, `outcome of run step "${id}"`) };
}

function overviewQuestion(path: PlatformPage["path"], question: string): Question {
  const page = platformPageAt(path);
  // The page's heading is a sentence; as the text of a link it loses its full stop.
  return { id: `${PAGE_TOPIC[path]}-overview`, topic: PAGE_TOPIC[path], question, answer: overview(path), sources: [], follow: { label: page.title.replace(/\.$/, ""), href: path } };
}

const ADMISSION_QUESTIONS: Record<string, string> = {
  "production-without-qa": "What does the cluster do with the image staging runs when it is sent to production?",
  "dev-signed": "Is a correctly signed image admitted to dev?",
  privileged: "Does a valid signature let a privileged pod in?",
  "public-latest": "What happens to nginx:latest pulled from Docker Hub?",
};

const ADMISSION_FOLLOW = { label: "Four requests, and the cluster's answers", href: ADMISSION_PATH };

export const PLATFORM_QUESTIONS: Question[] = [
  overviewQuestion("/kubernetes", "What is the cluster made of?"),
  fromSection("/kubernetes", "Bootstrap once, then GitOps", "How is the cluster built, and how does it stay in step with Git?"),
  fromSection("/kubernetes", "Traffic stays on the lab network", "How does traffic reach the cluster, and how does remote access work?"),
  fromSection("/kubernetes", "A private certificate authority", "Where do the cluster's certificates come from?"),
  fromSection("/kubernetes", "Block, object and database storage", "What storage does the cluster offer?"),
  fromSection("/kubernetes", "Backups, with their limit written down", "How is the cluster backed up, and what does that not protect against?"),
  {
    id: "kubernetes-restore-drill",
    topic: "kubernetes",
    question: "Has a backup ever been restored?",
    answer: [`${DRILL_FACTS.map((fact) => `${fact.label}: ${fact.value}`).join(". ")}.`],
    sources: section("/kubernetes", "Backups, with their limit written down").evidence,
    follow: { label: "Back up, restore beside it, compare", href: DRILL_PATH },
  },
  fromSection("/kubernetes", "Identity and secrets", "How do people sign in, and where do secrets live?"),
  fromSection("/kubernetes", "Service mesh", "Is there a service mesh?"),

  overviewQuestion("/ci-cd", "What does the delivery path look like at a glance?"),
  fromSection("/ci-cd", "Pull requests are checked, never deployed", "What happens to a pull request?"),
  fromSection("/ci-cd", "One Jenkins run per commit", "What does the pipeline do for each commit?"),
  fromSection("/ci-cd", "Promotion is a pull request", "How does an image get from one environment to the next?"),
  fromSection("/ci-cd", "Production needs QA evidence", "What does production need that staging does not?"),
  fromSection("/ci-cd", "Argo CD applies it; rollback is a revert", "Who applies a change to the cluster, and how is one rolled back?"),
  {
    id: "ci-cd-merge-to-staging",
    topic: "ci-cd",
    question: "How long does a change take from merge to a scanned staging?",
    answer: [runStep("scan").outcome],
    sources: RUN_SOURCES,
    follow: { label: "Follow one real run, from merge to staging", href: RUN_PATH },
  },
  {
    id: "ci-cd-refused-rollout",
    topic: "ci-cd",
    question: "Has the cluster ever refused one of its own rollouts?",
    answer: [runStep("refused").outcome, runStep("fix").outcome],
    sources: RUN_SOURCES,
    follow: { label: "The refused merge, in the run", href: `${RUN_PATH}#refused` },
  },

  overviewQuestion("/devsecops", "Which tools handle signing, SBOMs and admission?"),
  fromSection("/devsecops", "Secrets stay out of the history", "How are leaked secrets caught?"),
  fromSection("/devsecops", "Dependencies, configuration and the image", "What is scanned for vulnerabilities, and when?"),
  fromSection("/devsecops", "Static analysis that sees the coverage", "Where does static analysis run, and why there?"),
  fromSection("/devsecops", "Signed, with the SBOM attested", "How are images signed, and what is attested?"),
  fromSection("/devsecops", "Admission control", "What does the cluster refuse to run?"),
  ...ADMISSION_REQUESTS.map((request): Question => ({
    id: `devsecops-${request.id}`,
    topic: "devsecops",
    question: need(ADMISSION_QUESTIONS[request.id], `question for the admission request "${request.id}"`),
    answer: [`${request.verdict}. ${request.why}`],
    sources: request.evidence,
    follow: ADMISSION_FOLLOW,
  })),
  {
    id: "devsecops-admission-layers",
    topic: "devsecops",
    question: "Which admission checks run on the application namespaces, and which only warn?",
    answer: ADMISSION_LAYERS.map((layer) => `${layer.check}. ${layer.action}. Runs in: ${layer.runs}. Applies to: ${layer.scope}.`),
    // Four of the seven rows run in Kyverno, and the page says what happens to them when it is down.
    limit: need(ADMISSION_LIMITS.find((limit) => limit.title === "Kyverno fails open"), "admission limit 'Kyverno fails open'").body,
    sources: ADMISSION_SOURCES,
    follow: { label: "The checks, layer by layer", href: `${ADMISSION_PATH}#layers` },
  },
  {
    id: "devsecops-admission-limits",
    topic: "devsecops",
    question: "What does admission control not cover?",
    answer: ADMISSION_LIMITS.map((limit) => `${limit.title}. ${limit.body}`),
    sources: ADMISSION_SOURCES,
    follow: ADMISSION_FOLLOW,
  },
  fromSection("/devsecops", "Dynamic scanning in staging", "Is the running application tested, not only its code?"),
  fromSection("/devsecops", "This site's own runtime", "How is this site's own container locked down?"),
  fromSection("/devsecops", "A pinned supply chain", "How are base images and build actions pinned?"),

  overviewQuestion("/observability", "Which tools handle metrics, logs and traces?"),
  fromSection("/observability", "Metrics and alerts", "What provides metrics and alerts?"),
  fromSection("/observability", "Logs that survive a sick control plane", "How are logs collected, and do they survive a control-plane outage?"),
  fromSection("/observability", "One address for telemetry", "Where does an application send its telemetry?"),
  fromSection("/observability", "Bounded metrics in this app", "How does the app keep its metrics from growing without limit?"),
  fromSection("/observability", "Freshness over confidence", "What does the public status say when its source is unreachable?"),
];
