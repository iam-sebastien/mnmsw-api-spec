import { BRAND } from "./brand";

const escapeAttribute = (value: string) =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/**
 * Fills web/index.html's %BRAND_*% places from brand.json, for visitors and crawlers that never run the script. `base` is
 * where the bundle is served from ("/ui/" in the image, "/" in dev), which is where the favicon is.
 */
export function fillBrand(html: string, base: string): string {
  const values: Record<string, string> = {
    BRAND_NAME: BRAND.name,
    BRAND_TITLE: BRAND.homeTitle,
    BRAND_DESCRIPTION: BRAND.description,
    BRAND_FAVICON: `${base}favicon.svg`,
  };
  return html.replace(/%(BRAND_[A-Z]+)%/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`index.html asks for %${key}%, which brand.json does not give`);
    return escapeAttribute(value);
  });
}

/**
 * Fills web/index.html's %NOSCRIPT_LINKS% with the site's main navigation as a list of links, for the visitor whose browser runs no script
 * (the pages are drawn by script, so without it the shell is otherwise empty). The links are the same ones the header has, taken from
 * content/navigation.ts so the two cannot drift, and each is a path on this site, never an address with a host in it.
 */
export function fillNoscriptLinks(html: string, navigation: readonly (readonly [string, string])[]): string {
  const items = navigation.map(([href, label]) => `<li><a href="${escapeAttribute(href)}">${escapeAttribute(label)}</a></li>`).join("");
  return html.replace("%NOSCRIPT_LINKS%", items);
}
