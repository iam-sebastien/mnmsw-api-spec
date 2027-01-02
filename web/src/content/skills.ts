import { HERO_WORDS } from "../night/content";
import { bookById, bookReadPath } from "./bookshelf";

/**
 * The Skills page (/skills): for each kind of work the home page names (the typed words, in their order), the tools that work is
 * done with, and the books on the Books page that teach each one. A skill is a named tool (Jenkins, Terraform, Argo CD), as the owner
 * asked ("Jenkins, kubernetes, docker, git, linux, ansible, terraform, gitops, argocd, and so on"). It is listed once here and named
 * by each kind of work that uses it, so its wording cannot differ from one section to the next. A book is linked only where its
 * contents cover the tool (checked against the files, not the titles alone). A tool with no book on the shelf says so (`books: []`);
 * adding a book id to it is all it takes to link it. Keyed by the home page's words, so a new word there cannot be left without tools.
 */
export const SKILLS_PATH = "/skills";

interface SkillDef {
  name: string;
  /** What the tool is for, in a sentence. */
  what: string;
  /** Ids of books in content/bookshelf.ts that teach it. */
  books: readonly string[];
}

const CATALOG = {
  linux: { name: "Linux", what: "The system most servers run. Work on it from the command line: files, users, permissions, processes and services.", books: ["linux-complete-notes", "linux-server-administration", "linux-handout", "devops-commands-cheat-sheet"] },
  bash: { name: "Bash scripting", what: "Automate repeated work with shell scripts and one-line commands.", books: ["linux-complete-notes", "linux-handout"] },
  git: { name: "Git", what: "Version control: branches, commits, merges and pull requests.", books: ["git-complete-notes", "git-handout"] },
  docker: { name: "Docker", what: "Build images, run containers, and connect them with volumes, networks and Compose.", books: ["docker-study-notes", "docker-notes", "docker-handout"] },
  jenkins: { name: "Jenkins", what: "A CI/CD server: build, test and release on every change, with the pipeline written as code.", books: ["jenkins-complete-notes", "jenkins-handout"] },
  kubernetes: {
    name: "Kubernetes",
    what: "Runs containers in a cluster: pods, deployments, services, ingress, configuration and storage. Operated with kubectl, scaled with HPA, VPA and the Cluster Autoscaler.",
    books: ["complete-notes", "complete-notes-cloud-devops", "container-orchestration", "production-troubleshooting", "kubernetes-autoscaling", "devops-commands-cheat-sheet"],
  },
  ansible: { name: "Ansible", what: "Configures servers from YAML playbooks over SSH, with no agent installed on them.", books: ["devops-interview-cheat-sheet"] },
  terraform: { name: "Terraform", what: "Creates cloud and server resources from reviewed code, and records what it made in a state file.", books: ["terraform-zero-to-hero", "terraform-interview-questions"] },
  gitops: { name: "GitOps", what: "Keep the desired state of a system in Git, and let a controller make the cluster match it.", books: ["argo-cd-pipeline"] },
  argocd: { name: "Argo CD", what: "A GitOps controller for Kubernetes: it syncs a cluster to a Git repository and shows where it has drifted.", books: ["argo-cd-pipeline"] },
  helm: { name: "Helm", what: "The package manager for Kubernetes: install an application from a chart, with your own values.", books: ["devops-commands-cheat-sheet", "container-orchestration"] },
  kustomize: { name: "Kustomize", what: "Change Kubernetes manifests for each environment with overlays, without copying files.", books: ["kustomize-zero-to-hero"] },
  nexus: { name: "Nexus", what: "A repository for build artifacts and container images: store, version and proxy them.", books: ["nexus-handout"] },
  "build-tools": { name: "Maven and Gradle", what: "Java build tools that compile, test and package an application and fetch its dependencies.", books: ["build-tools-handout"] },
  "github-actions": { name: "GitHub Actions", what: "CI/CD workflows that run in GitHub when code changes.", books: ["devsecops-zero-to-hero", "argo-cd-pipeline"] },
  aws: { name: "AWS", what: "Compute, networking, storage and access on Amazon's cloud: EC2, VPC, S3 and IAM.", books: ["aws-devops-zero-to-hero", "cloud-iaas-handout", "python-automation-handout"] },
  gitleaks: { name: "Gitleaks", what: "Finds passwords and keys in a repository and its history, and can block a commit that adds one.", books: ["devsecops-zero-to-hero"] },
  dependabot: { name: "Dependabot", what: "Opens pull requests to update dependencies that have known vulnerabilities.", books: ["devsecops-zero-to-hero"] },
  sonarqube: { name: "SonarQube", what: "Analyses source code for bugs, vulnerabilities and code smells before it is merged.", books: ["devsecops-zero-to-hero"] },
  trivy: { name: "Trivy", what: "Scans container images and dependencies for known vulnerabilities.", books: ["devsecops-zero-to-hero"] },
  zap: { name: "OWASP ZAP", what: "Tests a running web application for vulnerabilities.", books: ["devsecops-zero-to-hero"] },
  vault: { name: "HashiCorp Vault", what: "Stores secrets and hands them to people and workloads under access rules.", books: ["devsecops-zero-to-hero", "terraform-zero-to-hero"] },
  kyverno: { name: "Kyverno", what: "A policy engine for Kubernetes: allow, change or refuse resources by rule.", books: ["devsecops-zero-to-hero"] },
  prometheus: { name: "Prometheus", what: "Collects metrics from services and stores them as time series, with a query language.", books: [] },
  grafana: { name: "Grafana", what: "Dashboards for metrics, logs and traces from many sources.", books: [] },
  alertmanager: { name: "Alertmanager", what: "Groups Prometheus alerts and routes them to the people or tools that handle them.", books: [] },
  loki: { name: "Loki", what: "Stores and searches logs, indexed by labels.", books: [] },
  opentelemetry: { name: "OpenTelemetry", what: "A standard way to collect traces, metrics and logs from an application.", books: [] },
  databases: { name: "Databases", what: "How a service stores and reads its data, and how developers and test environments get a database.", books: ["databases-handout"] },
  backstage: { name: "Backstage", what: "A developer portal that brings services, documentation and templates into one place.", books: [] },
  python: { name: "Python", what: "The language most automation, data and AI tooling is written in.", books: ["python-programming-handout", "python-automation-handout"] },
  "ai-assistants": { name: "AI coding assistants", what: "Tools such as Claude Code or GitHub Copilot that write and review code, with a person and tests checking the result.", books: [] },
  "llm-apis": { name: "LLM APIs", what: "Call a hosted language model from code, and work within its limits: context size, cost and rate limits.", books: [] },
  mcp: { name: "Model Context Protocol", what: "An open protocol for giving a model access to tools and data through small servers.", books: [] },
  "gpu-operator": { name: "NVIDIA GPU Operator", what: "Installs and manages the GPU drivers and plugins that Kubernetes nodes need.", books: [] },
  kserve: { name: "KServe", what: "Serves machine-learning models on Kubernetes behind a standard inference API.", books: [] },
  vllm: { name: "vLLM", what: "A fast inference server for large language models.", books: [] },
} satisfies Record<string, SkillDef>;

type SkillId = keyof typeof CATALOG;
type Word = (typeof HERO_WORDS)[number];

const WORK: Record<Word, { about: string; needs: readonly SkillId[] }> = {
  DevOps: {
    about: "Taking a change from a commit to a running service, in a way that can be repeated.",
    needs: ["linux", "git", "docker", "jenkins", "kubernetes", "ansible", "terraform", "gitops", "argocd", "bash", "python"],
  },
  DevSecOps: {
    about: "DevOps with security checks built into every step, not added at the end.",
    needs: ["gitleaks", "dependabot", "sonarqube", "trivy", "zap", "vault", "kyverno"],
  },
  "AI DevOps": {
    about: "Using AI tools inside the DevOps workflow, and checking what they produce.",
    needs: ["git", "github-actions", "terraform", "python", "ai-assistants", "llm-apis"],
  },
  "AI Agents": {
    about: "Building software agents that use tools, and running them safely in production.",
    needs: ["python", "llm-apis", "mcp", "docker", "kubernetes", "opentelemetry"],
  },
  "AI Infrastructure": {
    about: "The compute, storage and network that models and AI workloads run on.",
    needs: ["kubernetes", "terraform", "aws", "gpu-operator", "kserve", "vllm"],
  },
  "Platform Engineering": {
    about: "Building the internal platform that other engineers deploy and run their services on.",
    needs: ["kubernetes", "helm", "kustomize", "argocd", "terraform", "nexus", "build-tools", "backstage", "ansible", "python"],
  },
  "SRE Engineering": {
    about: "Keeping services reliable: measuring them, alerting on them and learning from failures.",
    needs: ["linux", "bash", "kubernetes", "prometheus", "grafana", "alertmanager", "loki", "databases", "python", "ansible"],
  },
};

/** A book a skill links to, with the address of its reader on the Books page. */
export interface SkillBook {
  id: string;
  title: string;
  href: string;
}

export interface SkillEntry {
  name: string;
  what: string;
  books: SkillBook[];
}

export interface WorkSkills {
  /** The word on the home page, such as "AI Agents". */
  word: string;
  /** For an address and an anchor: "ai-agents". */
  slug: string;
  about: string;
  skills: SkillEntry[];
}

const slugOf = (word: string) => word.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function bookFor(id: string): SkillBook {
  const found = bookById(id);
  if (!found) throw new Error(`content/skills.ts names a book that is not on the shelf: ${id}`);
  return { id, title: found.book.title, href: bookReadPath(id) };
}

/** Each kind of work on the home page, in the order the home page types them, with the tools it uses. */
export function workSkills(): WorkSkills[] {
  return HERO_WORDS.map((word) => ({
    word,
    slug: slugOf(word),
    about: WORK[word].about,
    skills: WORK[word].needs.map((id) => ({ name: CATALOG[id].name, what: CATALOG[id].what, books: CATALOG[id].books.map(bookFor) })),
  }));
}
