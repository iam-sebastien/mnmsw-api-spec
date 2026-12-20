export interface OidcConfig {
  issuer: string;
  clientId: string;
}

export function normalizeOidcConfig(value: unknown): OidcConfig | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const config = value as Record<string, unknown>;
  if (typeof config.oidc_issuer !== "string" || typeof config.oidc_client_id !== "string") return null;
  const issuer = config.oidc_issuer.trim();
  const clientId = config.oidc_client_id.trim();
  if (!/^[A-Za-z0-9._-]{1,100}$/.test(clientId)) return null;

  try {
    const url = new URL(issuer);
    if (url.protocol !== "https:" || url.hostname !== "keycloak.lab.internal" || url.username || url.password
        || url.search || url.hash || !/^\/realms\/[A-Za-z0-9._-]{1,64}$/.test(url.pathname)) return null;
  } catch {
    return null;
  }
  return { issuer, clientId };
}

export function isOperationsHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return host === "platform-lab-ops"
    || (host.startsWith("platform-lab-ops.") && host.endsWith(".ts.net"));
}

export async function fetchOidcConfig(fetcher: typeof fetch = fetch): Promise<OidcConfig | null> {
  try {
    const response = await fetcher("/api/config", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return null;
    return normalizeOidcConfig(await response.json());
  } catch {
    return null;
  }
}
