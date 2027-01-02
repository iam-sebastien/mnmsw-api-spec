/*
  The rules of a saved copy's build (scripts/build-snapshot.mjs), kept apart from the file handling so tests can run them.
  Nothing here touches the network or the disk.
*/

/** The private operations dashboard has no API behind it in a saved copy, so it gets no page there. */
const PRIVATE_ROUTES = new Set(["/dashboard", "/ops"]);

/** The browser routes the Python server answers with the application: `_SPA_ROUTES` in app/main.py, read as text. */
export function spaRoutes(mainPy: string): string[] {
  const block = /_SPA_ROUTES = \(([\s\S]*?)\n\)/.exec(mainPy)?.[1] ?? "";
  return [...block.matchAll(/"(\/[^"]*)"/g)].map((match) => match[1] as string);
}

/** The routes a static host must answer with index.html: every browser route except the private ones. */
export function savedRoutes(mainPy: string): string[] {
  return spaRoutes(mainPy).filter((route) => !PRIVATE_ROUTES.has(route));
}

/**
 * The only private-network name the public bundle may carry, on purpose: the one sign-in issuer the page's own sign-in code accepts
 * (src/auth/config.ts). tests/test_app.py holds the same list. The addresses of the four services on Explore environment are not here:
 * the server sends them to a signed-in visitor (app/environment_api.py).
 */
export const ALLOWED_HOSTS: ReadonlySet<string> = new Set(["keycloak.lab.internal"]);

/** Names that must not be in a public copy: other lab hosts, tailnet hosts, node addresses, in-cluster service names. */
export function privateNames(text: string): string[] {
  const found = new Set<string>();
  for (const [host] of text.matchAll(/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.lab\.internal/g)) if (!ALLOWED_HOSTS.has(host)) found.add(host);
  for (const [host] of text.matchAll(/[a-z0-9-]+\.[a-z0-9-]+\.ts\.net/g)) found.add(host);
  for (const [address] of text.matchAll(/\b10\.10\.\d{1,3}\.\d{1,3}\b/g)) found.add(address);
  for (const [name] of text.matchAll(/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.svc(?:\.cluster\.local)?\b/g)) found.add(name);
  return [...found].sort();
}

const STATUSES = new Set(["healthy", "degraded", "unavailable"]);
const SYNC = new Set(["Synced", "OutOfSync", "Unknown"]);
const HEALTH = new Set(["Healthy", "Progressing", "Degraded", "Suspended", "Missing", "Unknown"]);
const KUBERNETES_NAME = /^[a-z0-9]([-a-z0-9.]*[a-z0-9])?$/;

export interface SavedStatus {
  status: string;
  checked_at: string;
  applications: { name: string; project: string | null; namespace: string | null; sync: string; health: string; auto: boolean }[];
}

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
const name = (value: unknown): string | null =>
  typeof value === "string" && value.length <= 253 && KUBERNETES_NAME.test(value) ? value : null;

/**
 * What goes into status.json: the saved copy of /api/public/status, cut down to the approved fields (the page checks the
 * same fields again when it reads them). A field the feed does not promise is left out here, so a public host never serves it.
 * Returns the copy to write, or the reasons the file cannot be used.
 */
export function reduceStatus(text: string): { copy: SavedStatus } | { problems: string[] } {
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return { problems: ["the file is not JSON"] };
  }
  const source = asRecord(payload);
  if (!source) return { problems: ["the file is not a JSON object"] };

  const problems: string[] = [];
  if (typeof source.status !== "string" || !STATUSES.has(source.status) || source.status === "unavailable") {
    problems.push('"status" must be "healthy" or "degraded": a copy of an unavailable feed shows nothing');
  }
  if (typeof source.checked_at !== "string" || !Number.isFinite(Date.parse(source.checked_at))) {
    problems.push('"checked_at" must be a timestamp');
  }
  if (!Array.isArray(source.applications) || source.applications.length === 0) {
    problems.push('"applications" must be a list with at least one application');
  }
  const leaks = privateNames(text);
  if (leaks.length) problems.push(`private names in the file: ${leaks.join(", ")}`);
  if (/\.lab\.internal/.test(text)) problems.push("a lab host name in the file: the copy holds names and states only");
  if (problems.length) return { problems };

  const applications = (source.applications as unknown[]).flatMap((item) => {
    const app = asRecord(item);
    const appName = app ? name(app.name) : null;
    if (!app || !appName) return [];
    return [{
      name: appName,
      project: name(app.project),
      namespace: name(app.namespace),
      sync: typeof app.sync === "string" && SYNC.has(app.sync) ? app.sync : "Unknown",
      health: typeof app.health === "string" && HEALTH.has(app.health) ? app.health : "Unknown",
      auto: app.auto === true,
    }];
  });
  if (applications.length === 0) return { problems: ["no application in the file has a usable name"] };
  return { copy: { status: source.status as string, checked_at: source.checked_at as string, applications } };
}
