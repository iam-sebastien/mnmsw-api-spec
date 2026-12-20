export type PlatformStatus = "healthy" | "degraded" | "unavailable";

export interface PublicStatus {
  status: PlatformStatus;
  checked_at: string | null;
}

type StatusResponse = {
  ok: boolean;
  json: () => Promise<unknown>;
};

type StatusFetcher = (url: string, init: RequestInit) => Promise<StatusResponse>;

const UNAVAILABLE: PublicStatus = { status: "unavailable", checked_at: null };
const KNOWN_STATUSES = new Set<PlatformStatus>(["healthy", "degraded", "unavailable"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validTimestamp(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && Number.isFinite(Date.parse(value)));
}

export async function getPublicStatus(fetcher?: StatusFetcher): Promise<PublicStatus> {
  try {
    const request = fetcher ?? (typeof fetch === "function" ? fetch.bind(globalThis) : undefined);
    if (!request) return UNAVAILABLE;

    const response = await request("/api/public/status", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return UNAVAILABLE;

    const payload: unknown = await response.json();
    if (!isRecord(payload) || !KNOWN_STATUSES.has(payload.status as PlatformStatus) || !validTimestamp(payload.checked_at)) {
      return UNAVAILABLE;
    }

    return {
      status: payload.status as PlatformStatus,
      checked_at: payload.checked_at,
    };
  } catch {
    return UNAVAILABLE;
  }
}

export function isStatusStale(checkedAt: string | null, now = Date.now(), maxAgeMs = 60_000): boolean {
  if (!checkedAt) return true;
  const timestamp = Date.parse(checkedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + 30_000) return true;
  return now - timestamp >= maxAgeMs;
}
