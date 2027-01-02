/** The sixteen learning paths on the progress page. `book` is the study book that covers the path, where there is one. */
export interface LearningPath {
  id: string;
  title: string;
  book: string | null;
}

export const PATHS: LearningPath[] = [
  { id: "linux", title: "Linux and operating systems", book: "linux" },
  { id: "networking", title: "Networking", book: "networking" },
  { id: "git", title: "Git and version control", book: "git" },
  { id: "bash", title: "Bash and automation", book: "scripting" },
  { id: "python", title: "Python for DevOps", book: null },
  { id: "docker", title: "Docker and containers", book: "docker" },
  { id: "kubernetes", title: "Kubernetes", book: "kubernetes" },
  { id: "helm", title: "Helm", book: null },
  { id: "terraform", title: "Terraform and infrastructure as code", book: "terraform" },
  { id: "cicd", title: "CI/CD", book: "ci-cd" },
  { id: "gitops", title: "GitOps and Argo CD", book: null },
  { id: "aws", title: "AWS and cloud infrastructure", book: "aws" },
  { id: "devsecops", title: "DevSecOps and security", book: "security" },
  { id: "observability", title: "Observability", book: "observability-sre" },
  { id: "sre", title: "Site reliability engineering", book: "observability-sre" },
  { id: "platform", title: "Platform engineering", book: null },
];

export const SKILLS = [
  { key: "understand", label: "Understand" },
  { key: "explain", label: "Explain" },
  { key: "implement", label: "Implement" },
  { key: "troubleshoot", label: "Troubleshoot" },
] as const;

export type SkillKey = (typeof SKILLS)[number]["key"];
