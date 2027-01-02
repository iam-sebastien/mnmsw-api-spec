/**
 * The site's name, tagline and author, in one place. Every title, meta tag, header, footer and 404 reads from here, so a rename is
 * an edit to brand.json (see the README: "Renaming the site"). The logo is brand.json's `mark` and `favicon`, in ./assets; the
 * approved drawings are never edited, only used (BrandLogo.tsx, and the Vite plugin that serves the favicon).
 *
 * Two forms of the name. `name` is what a visitor reads, as text, and today is the same word as `slug`, "bashdojo". `slug` is the bare word
 * that stays wherever a dot or a capital cannot go: file names (bashdojo-mark-mono.svg), storage keys
 * ("bashdojo:progress"), the notebook backup's app field. Those are identifiers, not the site's name, and are not renamed with it.
 * The name is only ever text here: nothing in the site links to it, and no host name is configured from it.
 */
import brand from "./brand.json";

/** The name split where the colour changes: "bash" in the text colour, "dojo" in the accent, and what follows the slug (".com") in the text colour again. */
const plain = brand.slug.slice(0, brand.accentFrom);
const accent = brand.slug.slice(brand.accentFrom);
const suffix = brand.name.slice(brand.slug.length);

export const BRAND = {
  name: brand.name,
  slug: brand.slug,
  plain,
  accent,
  suffix,
  tagline: brand.tagline,
  description: brand.description,
  owner: brand.owner,
  authorLine: `Built and run by ${brand.owner}`,
  repo: brand.repo,
  homeTitle: `${brand.name} | ${brand.tagline}`,
} as const;

/** The title of an inner page: its own name, then the site's ("Skills · bashdojo"). The home page keeps the tagline form, BRAND.homeTitle. */
export function pageTitle(page: string): string {
  return `${page} · ${BRAND.name}`;
}
