import { describe, expect, it, vi } from "vitest";
import { fetchOidcConfig, isOperationsHost, normalizeOidcConfig } from "./config";

describe("operations identity configuration", () => {
  it("accepts only a valid HTTPS issuer and public client id", () => {
    expect(normalizeOidcConfig({
      oidc_issuer: "https://keycloak.lab.internal/realms/homelab",
      oidc_client_id: "platform-lab",
      client_secret: "must-be-ignored",
    })).toEqual({
      issuer: "https://keycloak.lab.internal/realms/homelab",
      clientId: "platform-lab",
    });
  });

  it("fails closed for missing, non-HTTPS, or malformed settings", () => {
    expect(normalizeOidcConfig({})).toBeNull();
    expect(normalizeOidcConfig({ oidc_issuer: "http://keycloak/realms/homelab", oidc_client_id: "ui" })).toBeNull();
    expect(normalizeOidcConfig({ oidc_issuer: "https://user:pass@keycloak/realms/homelab", oidc_client_id: "ui" })).toBeNull();
    expect(normalizeOidcConfig({ oidc_issuer: "https://login.example/realms/homelab", oidc_client_id: "ui" })).toBeNull();
    expect(normalizeOidcConfig({ oidc_issuer: "https://keycloak.lab.internal/realms/homelab?next=1", oidc_client_id: "ui" })).toBeNull();
    expect(normalizeOidcConfig({ oidc_issuer: "https://keycloak.lab.internal/realms/homelab", oidc_client_id: "x".repeat(101) })).toBeNull();
  });

  it("only enables the dashboard on the configured Tailscale hostname", () => {
    expect(isOperationsHost("platform-lab-ops.tailnet.ts.net")).toBe(true);
    expect(isOperationsHost("platform-lab-ops")).toBe(true);
    expect(isOperationsHost("sample-dev.lab.internal")).toBe(false);
    expect(isOperationsHost("platform-lab-ops.attacker.example")).toBe(false);
  });

  it("loads public OIDC settings without exposing or storing a client secret", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ oidc_issuer: "https://keycloak.lab.internal/realms/homelab", oidc_client_id: "platform-lab" }),
    });

    await expect(fetchOidcConfig(fetcher as unknown as typeof fetch)).resolves.toEqual({
      issuer: "https://keycloak.lab.internal/realms/homelab",
      clientId: "platform-lab",
    });
    expect(fetcher).toHaveBeenCalledWith("/api/config", expect.objectContaining({ cache: "no-store" }));
  });

  it("returns no OIDC config on failed network or HTTP responses", async () => {
    const rejected = vi.fn().mockRejectedValue(new Error("offline"));
    const unavailable = vi.fn().mockResolvedValue({ ok: false });
    await expect(fetchOidcConfig(rejected as unknown as typeof fetch)).resolves.toBeNull();
    await expect(fetchOidcConfig(unavailable as unknown as typeof fetch)).resolves.toBeNull();
  });
});
