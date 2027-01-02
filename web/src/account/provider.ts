import { isSnapshot } from "@/snapshot";

/** The visitors' sign-in provider, as the server publishes it at /api/config (`visitor_issuer`, `visitor_client_id`). Both are public. */
export interface Provider {
  issuer: string;
  clientId: string;
}

const CLIENT_ID = /^[A-Za-z0-9._@-]{1,200}$/;

/**
 * The provider when the server says the site offers accounts (`accounts: true`) and names a usable one: an https address with no
 * credentials, query or fragment, and a client id of plain characters. Anything else is "no accounts", never a half-working sign-in.
 * The lab's own sign-in (`oidc_*`, the operations dashboard) is a different thing and is never used for visitors.
 */
export function normalizeProvider(value: unknown): Provider | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const config = value as Record<string, unknown>;
  if (config.accounts !== true || typeof config.visitor_issuer !== "string" || typeof config.visitor_client_id !== "string") return null;
  const issuer = config.visitor_issuer.trim();
  const clientId = config.visitor_client_id.trim();
  if (!CLIENT_ID.test(clientId) || !/^[\x21-\x7e]{1,2048}$/.test(issuer)) return null;
  try {
    const url = new URL(issuer);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return null;
  } catch {
    return null;
  }
  return { issuer, clientId };
}

let known: Promise<Provider | null> | null = null;

/** The provider for this page, asked once: null for a saved copy of the site, a server without accounts, or one that cannot be reached. */
export function visitorProvider(fetcher: typeof fetch = fetch): Promise<Provider | null> {
  known ??= (async () => {
    if (isSnapshot()) return null; // a saved copy of the site has no server to ask
    try {
      const response = await fetcher("/api/config", { headers: { Accept: "application/json" }, cache: "no-store" });
      return response.ok ? normalizeProvider(await response.json()) : null;
    } catch {
      return null;
    }
  })();
  return known;
}

/** Forgets the answer, for tests. */
export function forgetProviderAnswer() {
  known = null;
}
