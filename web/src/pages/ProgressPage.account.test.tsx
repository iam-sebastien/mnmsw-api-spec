import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetAccountsAnswer } from "@/account/enabled";
import { DELAY_MS, resetRunner } from "@/account/runner";
import { fakeFileStore } from "@/test/fakeFileStore";
import { PROGRESS_KEY } from "@/study/progress";
import { ProgressPage } from "./ProgressPage";

vi.mock("@/library/session", () => ({
  hasSignedInBefore: () => true,
  resumeSession: async () => ({ subject: "user-1", name: "ada", token: async () => "tok" }),
  forgetSession: vi.fn(),
  accountSnapshot: () => "in:ada",
  subscribeAccount: () => () => undefined,
  beginSignIn: vi.fn(), beginRegistration: vi.fn(), endSession: vi.fn(),
}));

const CONFIG = { oidc_issuer: "https://keycloak.lab.internal/realms/homelab", oidc_client_id: "platform-lab", visitor_issuer: "https://idp.example/", visitor_client_id: "site-client", accounts: true };
const reply = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));
let server: { version: number; data: unknown; puts: Array<{ progress: Record<string, { updated?: number; revise?: boolean }> }> };

beforeEach(() => {
  window.localStorage.clear();
  resetRunner();
  forgetAccountsAnswer();
  server = { version: 0, data: null, puts: [] };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    if (url === "/api/config") return reply(200, CONFIG);
    if (url !== "/api/account/data") return reply(404, {});
    if (init.method === "PUT") {
      const sent = JSON.parse(init.body as string).data;
      server.puts.push(sent);
      server = { ...server, version: server.version + 1, data: sent };
      return reply(200, { version: server.version });
    }
    return reply(200, { version: server.version, data: server.data });
  }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("your progress for a signed-in visitor", () => {
  it("saves a ticked box to the account shortly after, and keeps it in this browser", async () => {
    render(<ProgressPage store={fakeFileStore()} />);
    await screen.findByText(/Nothing to save yet|Saved to your account at|Checking your sign-in/);
    await waitFor(() => expect(screen.queryByText("Checking your sign-in…")).toBeNull());
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(screen.getByRole("checkbox", { name: "Troubleshoot: Kubernetes" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(DELAY_MS + 50); });
    await waitFor(() => expect(server.puts).toHaveLength(1));
    expect(Object.keys(server.puts[0]!.progress)).toEqual(["kubernetes"]);
    expect(JSON.parse(window.localStorage.getItem(PROGRESS_KEY)!).kubernetes).toMatchObject({ troubleshoot: true });
  });

  it("shows ticks that another device saved", async () => {
    server = { version: 2, data: { notes: [], deleted: {}, progress: { kubernetes: { troubleshoot: true, updated: 5 } } }, puts: [] };
    render(<ProgressPage store={fakeFileStore()} />);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Troubleshoot: Kubernetes" })).toBeChecked());
    expect(screen.getByText(/Kept in this browser, and in your account when you are signed in/)).toBeInTheDocument();
  });
});
