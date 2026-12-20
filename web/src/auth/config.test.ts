import { describe, expect, it } from "vitest";
import { isOperationsHost, normalizeOidcConfig } from "./config";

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
  });

  it("only enables the dashboard on the configured Tailscale hostname", () => {
    expect(isOperationsHost("platform-lab-ops.tailnet.ts.net")).toBe(true);
    expect(isOperationsHost("platform-lab-ops")).toBe(true);
    expect(isOperationsHost("sample-dev.lab.internal")).toBe(false);
    expect(isOperationsHost("platform-lab-ops.attacker.example")).toBe(false);
  });
});
