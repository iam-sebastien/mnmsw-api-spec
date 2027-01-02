import { BRAND } from "@/brand/brand";
import { BOOKS } from "@/study/books";

/** What the home page says beneath its headline. Nothing here is new. */

/** The first words under the headline: the site's own description of itself (About's description, "A homelab run like production"). */
export const TAGLINE = BRAND.tagline;

/**
 * The headline, in the owner's own words ("I build, ship, run and manage a 7 node kubernetes platform for"), written for a recruiter or
 * hiring manager who reads it for three seconds: what they do, on what, then "for" and a word that is typed out, held, taken away and
 * replaced by the next (TypedWord.tsx), as the landing page's own last word is. The words are the owner's own list, in their order.
 * The paragraph under it carries the rest of what the older headline said (Proxmox, GitOps delivery).
 */
export const HERO_LINES = ["I build, ship, run and manage", "a 7-node Kubernetes platform", "for"] as const;
export const HERO_WORDS = ["DevOps", "DevSecOps", "AI DevOps", "AI Agents", "AI Infrastructure", "Platform Engineering", "SRE Engineering"] as const;
export const HERO_SUMMARY = "On Proxmox, with GitOps delivery, observability and security gates.";

/** Where the button under the headline, and the one that closes the page, go. */
export const EXPLORE = { label: "Explore environment", href: "/environment" };

/** The title on the bar of the window the recorded run plays in (night/RunReel.tsx). */
export const WINDOW_TITLE = `${BRAND.name} / a recorded run`;

/** The strip between the window and the way in: one `$ name` for each of the interview books, in their order. */
export function topics(): string[] {
  return BOOKS.map((book) => book.title.toLowerCase());
}

export const CLOSING = {
  title: "Open the real platform",
  /** The environment page's description, shortened to what it opens. */
  body: "Argo CD, Jenkins and Grafana, with the temporary login recruiters are sent.",
};
