import { describe, expect, it, vi } from "vitest";
import { getPublicStatus, isStatusStale } from "./status";

describe("public live status client", () => {
  it("keeps only the approved aggregate fields from the API", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: "healthy",
        checked_at: "2026-12-19T12:00:00Z",
        nodes: [{ name: "must-not-be-rendered" }],
        metrics: { cpu: 17 },
      }),
    });

    await expect(getPublicStatus(fetcher)).resolves.toEqual({
      status: "healthy",
      checked_at: "2026-12-19T12:00:00Z",
    });
    expect(fetcher).toHaveBeenCalledWith("/api/public/status", expect.objectContaining({ cache: "no-store" }));
  });

  it("returns unavailable rather than sample data on HTTP or network failure", async () => {
    const failedResponse = vi.fn().mockResolvedValue({ ok: false });
    const failedNetwork = vi.fn().mockRejectedValue(new Error("offline"));

    await expect(getPublicStatus(failedResponse)).resolves.toEqual({ status: "unavailable", checked_at: null });
    await expect(getPublicStatus(failedNetwork)).resolves.toEqual({ status: "unavailable", checked_at: null });
  });

  it("rejects malformed or unknown status values", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "excellent", checked_at: "not-a-date" }),
    });

    await expect(getPublicStatus(fetcher)).resolves.toEqual({ status: "unavailable", checked_at: null });
  });

  it("marks absent, invalid, and expired timestamps as stale", () => {
    const now = Date.parse("2026-12-19T12:01:00Z");
    expect(isStatusStale(null, now)).toBe(true);
    expect(isStatusStale("not-a-date", now)).toBe(true);
    expect(isStatusStale("2026-12-19T12:00:00Z", now)).toBe(true);
    expect(isStatusStale("2026-12-19T12:00:45Z", now)).toBe(false);
  });
});
