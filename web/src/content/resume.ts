import type { Fact } from "@/content/platform";

/**
 * The owner's resume, as supplied. The wording is theirs and is not edited here.
 * Left out on purpose: the phone number and the email address (the owner chose not to publish either).
 * The address line is the one the owner asked for on 2026-12-21.
 */
export const RESUME_ADDRESS = "46 Lynn, Massachusetts";

export const RESUME_HEAD = {
  name: "Sebastien Atemnkeng,",
  title: "DevSecOps engineer.",
  focus: "DevSecOps | CI/CD & Release Management | Kubernetes & Infrastructure as Code",
} as const;

export const RESUME_SUMMARY =
  "DevSecOps Engineer with 8 years of experience building CI/CD pipelines and running Kubernetes infrastructure. " +
  "Builds secure pipelines in Jenkins, GitHub Actions and Argo CD with SonarQube quality gates, manages Git-based source " +
  "control and promotion between environments, and runs Terraform-managed infrastructure. Built and runs a seven-node " +
  "Kubernetes platform on Proxmox VE with GitOps delivery, PR validation pipelines, SSO, secrets management and " +
  "identity-mapped RBAC. AWS Certified DevOps Engineer – Professional.";

export const RESUME_FIGURES: Fact[] = [
  { value: "8 years", label: "CI/CD and Kubernetes" },
  { value: "3", label: "Certifications" },
  { value: "7 nodes", label: "Own Kubernetes platform" },
];

export interface ResumeRole {
  id: string;
  company: string;
  role: string;
  when: string;
  bullets: string[];
  /** The project entry links to the pages that show the platform itself. */
  follow?: { href: string; label: string };
  technologies?: string;
}

export const RESUME_ROLES: ResumeRole[] = [
  {
    id: "magna",
    company: "Magna New Mobility",
    role: "DevSecOps Engineer",
    when: "May 2024 – Present",
    bullets: [
      "Maintain and secure CI/CD pipelines in Jenkins and GitHub Actions, with SonarQube quality gates that stop builds failing code-quality or security checks before release.",
      "Deliver applications to Kubernetes through Argo CD GitOps workflows, promoting releases from development to staging to production through Git.",
      "Manage infrastructure as code with Terraform and Ansible, and build artifacts in Nexus, keeping environments consistent and auditable.",
      "Partner with development teams on secure deployment practices and resolve pipeline and production issues.",
    ],
  },
  {
    id: "jjtech",
    company: "JjTech Consulting",
    role: "Sr. DevOps Engineer",
    when: "Oct. 2020 – May 2024",
    bullets: [
      "Automated CI/CD pipelines in Jenkins and GitHub Actions, halving deployment time and giving development teams self-service deployments; built reusable workflows for multiple languages that cut new-pipeline setup time by 50%.",
      "Led the move to GitOps delivery with Argo CD, standardizing how applications are promoted between environments.",
      "Designed and ran AWS infrastructure with Terraform and EKS, keeping environments scalable and secure.",
      "Rolled out Prometheus and Grafana monitoring, reducing incident resolution time by 30%.",
      "Advised developers on secure deployment practices and infrastructure performance.",
    ],
  },
  {
    id: "dsg",
    company: "Data Service Group Ltd",
    role: "DevOps Engineer",
    when: "Feb. 2018 – Sep. 2020",
    bullets: [
      "Refactored Terraform into reusable modules, cutting code duplication by 40% and making deployments more consistent.",
      "Configured highly available AWS environments (VPC, EC2, S3) that sustained 99.9% uptime.",
      "Deployed containerized applications with Docker and Kubernetes, improving reliability and resource efficiency.",
      "Implemented centralized EFK logging, speeding up root-cause analysis during incidents.",
      "Led incident response, ran root-cause analyses, and put preventive fixes in place.",
    ],
  },
];

export const RESUME_PROJECT: ResumeRole = {
  id: "platform",
  company: "Enterprise Kubernetes Infrastructure & Secure CI/CD Platform",
  role: "Independent project",
  when: "Ongoing",
  bullets: [
    "Built and maintain a seven-node Kubernetes v1.34 cluster on Proxmox VE, managing 33 Argo CD applications and 16 Helm charts through reviewed pull requests, with manual deployment gates for stateful workloads.",
    "Engineered GitHub Actions PR validation pipelines using Kustomize builds, Helm schema validation, version-pinning checks, and Gitleaks scanning to catch invalid configurations and exposed credentials before deployment.",
    "Deployed Jenkins on Kubernetes using Helm and JCasC, integrating Keycloak OIDC, group-based RBAC, and break-glass access. Replaced runtime plugin downloads with a prebuilt image containing 72 pinned plugins, content-hash tags, and automated CI drift checks.",
    "Implemented secrets and identity controls using Sealed Secrets, cert-manager, trust-manager, Keycloak SSO, and Tailscale identity-mapped RBAC. Remediated a committed credential through revocation, Git history cleanup, and automated secret scanning.",
    "Troubleshot Kubernetes and CI/CD issues, resolved infrastructure problems, and improved deployment reliability across the seven-node cluster.",
  ],
  technologies:
    "Kubernetes, Proxmox VE, Linux, Docker, Git, GitHub Actions, Jenkins, Helm, Kustomize, Argo CD, JCasC, Keycloak, OIDC, RBAC, Gitleaks, Sealed Secrets, cert-manager, trust-manager, Tailscale, etcd.",
  follow: { href: "/architecture", label: "See it on the architecture map" },
};

export const RESUME_SKILLS: { group: string; items: string }[] = [
  { group: "Certifications", items: "AWS Certified DevOps Engineer – Professional, AWS Certified Solutions Architect – Associate, Google Cybersecurity Professional" },
  { group: "CI/CD & Release", items: "Jenkins (JCasC), GitHub Actions, Argo CD (GitOps), Helm, Kustomize, SonarQube, Nexus" },
  { group: "Security & Access", items: "Keycloak (OIDC/SSO), Kubernetes RBAC, Sealed Secrets, cert-manager, Gitleaks, Tailscale, IAM" },
  { group: "Source Control", items: "Git, SVN" },
  { group: "Infrastructure as Code", items: "Terraform, Ansible" },
  { group: "Containers & Orchestration", items: "Kubernetes (EKS, self-managed HA), Docker, ECR, Longhorn, MetalLB, NGINX Ingress" },
  { group: "Virtualization & Networking", items: "Proxmox VE, HAProxy, keepalived, VLANs" },
  { group: "Cloud", items: "AWS (EKS, EC2, IAM, VPC, S3, ALB/NLB)" },
  { group: "Observability", items: "Prometheus, Grafana, EFK Stack, Jaeger" },
  { group: "Scripting & Process", items: "Python, Bash, Agile, SDLC, Jira, Confluence" },
];

export const RESUME_EDUCATION = {
  award: "B.Eng. Electrical and Electronics Engineering",
  school: "University of Buea – Cameroon",
  when: "2014–2017",
} as const;
