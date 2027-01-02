import { beforeEach, describe, expect, it, vi } from "vitest";
import { forgetProviderAnswer, normalizeProvider, visitorProvider } from "./provider";

const snapshot = vi.hoisted(() => ({ isSnapshot: vi.fn().mockReturnValue(false) }));
vi.mock("@/snapshot", () => snapshot);

const GOOD = { accounts: true, visitor_issuer: "https://idp.example/", visitor_client_id: "site-client" };

beforeEach(() => {
  forgetProviderAnswer();
  snapshot.isSnapshot.mockReturnValue(false);
});

describe("the visitors' sign-in provider", () => {
  it("is what the server names, when accounts are on", () => {
    expect(normalizeProvider(GOOD)).toEqual({ issuer: "https://idp.example/", clientId: "site-client" });
    expect(normalizeProvider({ ...GOOD, visitor_issuer: "https://idp.example/realms/visitors", visitor_client_id: "a.b_c-d@e" })).not.toBeNull();
  });

  it("is nothing unless accounts are on and the provider is named properly", () => {
    const bad: unknown[] = [null, "x", [], {}, { ...GOOD, accounts: false }, { ...GOOD, accounts: "true" }, { ...GOOD, visitor_issuer: undefined },
      { ...GOOD, visitor_client_id: undefined }, { ...GOOD, visitor_issuer: "http://idp.example/" }, { ...GOOD, visitor_issuer: "https://u:p@idp.example/" },
      { ...GOOD, visitor_issuer: "https://idp.example/?x=1" }, { ...GOOD, visitor_issuer: "https://idp.example/#x" }, { ...GOOD, visitor_issuer: "https://idp .example/" },
      { ...GOOD, visitor_issuer: "not a url" }, { ...GOOD, visitor_client_id: "has space" }, { ...GOOD, visitor_client_id: "" },
      // the lab's own sign-in is never a visitors' provider
      { accounts: true, oidc_issuer: "https://keycloak.lab.internal/realms/homelab", oidc_client_id: "platform-lab" }];
    for (const value of bad) expect(normalizeProvider(value), JSON.stringify(value)).toBeNull();
  });

  it("is asked of the server once for each page, and never of a saved copy of the site", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => GOOD }) as unknown as typeof fetch;
    await Promise.all([visitorProvider(fetcher), visitorProvider(fetcher)]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith("/api/config", expect.objectContaining({ cache: "no-store" }));
    forgetProviderAnswer();
    snapshot.isSnapshot.mockReturnValue(true);
    expect(await visitorProvider(fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("is nothing when the server cannot be reached or answers badly", async () => {
    expect(await visitorProvider(vi.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch)).toBeNull();
    forgetProviderAnswer();
    expect(await visitorProvider(vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch)).toBeNull();
    forgetProviderAnswer();
    expect(await visitorProvider(vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new Error("not json"); } }) as unknown as typeof fetch)).toBeNull();
  });
});
