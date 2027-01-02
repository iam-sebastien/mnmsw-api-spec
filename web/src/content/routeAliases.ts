/** Older addresses keep working: the Python app still serves them, and they render the page that replaced them. */
export const ROUTE_ALIASES: Record<string, string> = {
  "/portfolio": "/",
  "/ops": "/dashboard",
  "/hiring": "/environment",
  // Notes became Books; the old address still opens the page the notebook now lives on.
  "/notes": "/books",
};

/** The page an address shows: a trailing slash is ignored and an older address is swapped for the page that replaced it. */
export function resolveRoute(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ROUTE_ALIASES[path] ?? path;
}
