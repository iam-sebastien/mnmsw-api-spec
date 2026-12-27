import { PORTFOLIO_PROFILE } from "@/content/profile";
import { GITOPS } from "@/content/platform";
import { RUN_PATH } from "@/content/run";

/**
 * Everything the home page says, in one place. Each line is a statement the rest of the site already makes, and the
 * link beside it is the page that backs it up: the seven nodes and the 1h 46m are on /kubernetes and /ci-cd/run
 * (content/caseStudies.ts), and "public Git repository" is the repository the Argo CD applications come from.
 */
export const BRAND = PORTFOLIO_PROFILE.name;
export const ROLE = PORTFOLIO_PROFILE.role;

/** The word behind the bird. */
export const WORDMARK = "PLATFORM LAB";

/**
 * What the owner does, in the first thing a visitor reads. The middle line is the one in italic. "Seven-node", "GitOps
 * delivery" and "Proxmox" are the site's own words (the Kubernetes and CI/CD pages); the gates are the DevSecOps page's.
 */
export const HEADLINE = ["I run a seven-node", "Kubernetes platform", "with GitOps delivery."] as const;

export const SUMMARY = "On Proxmox, with observability and security gates.";

export interface HeroLink {
  label: string;
  href: string;
  /** Leaves the site: opens in the same tab, and is marked for people who cannot see the arrow. */
  external?: boolean;
}

/** Three pages and Contact, then Explore environment as the pill: the same ways in, in the same order, as every other page. */
export const NAV: HeroLink[] = [
  { label: "Architecture", href: "/architecture" },
  { label: "About", href: "/about" },
  { label: "Resume", href: "/resume" },
  { label: "Contact", href: "/about#contact" },
];

export const EXPLORE: HeroLink = { label: "Explore environment", href: "/environment" };

export const PRIMARY_ACTION: HeroLink = { label: "See the architecture", href: "/architecture" };
export const SECONDARY_ACTION: HeroLink = { label: "Explore the environment", href: "/environment" };
export const PROOF: HeroLink = { label: "Run from a public Git repository", href: GITOPS, external: true };

export interface HeroCard {
  preset: "amber" | "canopy";
  label: string;
  image: string;
  headline: string;
  statement: string;
  href: string;
  /** What the link says when read on its own. */
  name: string;
}

export const CARDS: HeroCard[] = [
  {
    preset: "amber",
    label: "Delivery",
    image: "/assets/art-a.webp",
    headline: "Merge to staging validation, build 24",
    statement: "1h 46m",
    href: RUN_PATH,
    name: "Release timeline: build 24 reached staging validation in 1 hour 46 minutes",
  },
  {
    preset: "canopy",
    label: "Platform",
    image: "/assets/art-b.webp",
    headline: "Three control planes and four workers",
    statement: "7 nodes",
    href: "/kubernetes",
    name: "Kubernetes walkthrough: seven nodes, three control planes and four workers",
  },
];
