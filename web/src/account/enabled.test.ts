import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accountsEnabled, forgetAccountsAnswer } from "./enabled";

const snapshot = vi.hoisted(() => ({ isSnapshot: vi.fn().mockReturnValue(false) }));
vi.mock("@/snapshot", () => snapshot);

const answer = (body: unknown, ok = true) => vi.fn().mockResolvedValue({ ok, json: async () => body });
const CONFIG = { oidc_issuer: "https://keycloak.lab.internal/realms/homelab", oidc_client_id: "platform-lab" }; // the lab's own, never the visitors'
const VISITORS = { visitor_issuer: "https://idp.example/", visitor_client_id: "site-client" };

beforeEach(() => {
  forgetAccountsAnswer();
  snapshot.isSnapshot.mockReturnValue(false);
});
afterEach(() => vi.unstubAllGlobals());

describe("whether the site offers visitor accounts", () => {
  it("is yes only when the server says accounts are on and names a sign-in provider for visitors", async () => {
    const fetcher = answer({ ...CONFIG, ...VISITORS, accounts: true });
    expect(await accountsEnabled(fetcher as unknown as typeof fetch)).toBe(true);
    expect(fetcher).toHaveBeenCalledWith("/api/config", expect.objectContaining({ cache: "no-store" }));
  });

  it("is no for everything else: off, not exactly true, no sign-in, a bad answer, or no answer", async () => {
    const cases: unknown[] = [{ ...VISITORS, accounts: false }, { ...VISITORS, accounts: "true" }, { ...VISITORS }, { accounts: true },
      { ...CONFIG, accounts: true }, // the lab's sign-in is not a visitors' provider
      { accounts: true, visitor_issuer: "http://idp.example/", visitor_client_id: "c" }, null, "x", []];
    for (const body of cases) {
      forgetAccountsAnswer();
      expect(await accountsEnabled(answer(body) as unknown as typeof fetch), JSON.stringify(body)).toBe(false);
    }
    forgetAccountsAnswer();
    expect(await accountsEnabled(answer({ ...VISITORS, accounts: true }, false) as unknown as typeof fetch)).toBe(false);
    forgetAccountsAnswer();
    expect(await accountsEnabled(vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch)).toBe(false);
  });

  it("asks once for each page", async () => {
    const fetcher = answer({ ...VISITORS, accounts: true });
    await Promise.all([accountsEnabled(fetcher as unknown as typeof fetch), accountsEnabled(fetcher as unknown as typeof fetch)]);
    await accountsEnabled(fetcher as unknown as typeof fetch);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("asks nothing of a saved copy of the site, which has no server", async () => {
    snapshot.isSnapshot.mockReturnValue(true);
    const fetcher = answer({ ...VISITORS, accounts: true });
    expect(await accountsEnabled(fetcher as unknown as typeof fetch)).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
