import { isSnapshot, snapshotStatusUrl } from "../snapshot";

export type PlatformStatus = "healthy" | "degraded" | "unavailable";

export type SyncState = "Synced" | "OutOfSync" | "Unknown";
export type HealthState = "Healthy" | "Progressing" | "Degraded" | "Suspended" | "Missing" | "Unknown";

/** One Argo CD application as the public API lists it: app/public_inventory.py decides the fields. */
export interface PublicApplication {
  name: string;
  project: string | null;
  namespace: string | null;
  sync: SyncState;
  health: HealthState;
  auto: boolean;
}

export interface PublicStatus {
  status: PlatformStatus;
  checked_at: string | null;
  /** Present only in a live answer. */
  applications?: PublicApplication[];
}

type StatusResponse = {
  ok: boolean;
  json: () => Promise<unknown>;
};

type StatusFetcher = (url: string, init: RequestInit) => Promise<StatusResponse>;

const UNAVAILABLE: PublicStatus = { status: "unavailable", checked_at: null };
const KNOWN_STATUSES = new Set<PlatformStatus>(["healthy", "degraded", "unavailable"]);
const SYNC_STATES = new Set<string>(["Synced", "OutOfSync", "Unknown"]);
const HEALTH_STATES = new Set<string>(["Healthy", "Progressing", "Degraded", "Suspended", "Missing", "Unknown"]);
const KUBERNETES_NAME = /^[a-z0-9](?:[-a-z0-9]{0,61}[a-z0-9])?$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validTimestamp(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && Number.isFinite(Date.parse(value)));
}

function kubernetesName(value: unknown): string | null {
  return typeof value === "string" && KUBERNETES_NAME.test(value) ? value : null;
}

/** The server filters the list already; the browser checks it again and drops any entry it cannot trust. */
function parseApplications(value: unknown): PublicApplication[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((item): PublicApplication[] => {
    if (!isRecord(item)) return [];
    const name = kubernetesName(item.name);
    if (!name) return [];
    return [{
      name,
      project: kubernetesName(item.project),
      namespace: kubernetesName(item.namespace),
      sync: (typeof item.sync === "string" && SYNC_STATES.has(item.sync) ? item.sync : "Unknown") as SyncState,
      health: (typeof item.health === "string" && HEALTH_STATES.has(item.health) ? item.health : "Unknown") as HealthState,
      auto: item.auto === true,
    }];
  });
}

export async function getPublicStatus(fetcher?: StatusFetcher): Promise<PublicStatus> {
  try {
    const request = fetcher ?? (typeof fetch === "function" ? fetch.bind(globalThis) : undefined);
    if (!request) return UNAVAILABLE;

    // A snapshot build reads its saved copy, which has the same shape and goes through the same checks below.
    const response = await request(isSnapshot() ? snapshotStatusUrl() : "/api/public/status", {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return UNAVAILABLE;

    const payload: unknown = await response.json();
    if (!isRecord(payload) || !KNOWN_STATUSES.has(payload.status as PlatformStatus) || !validTimestamp(payload.checked_at)) {
      return UNAVAILABLE;
    }

    const applications = payload.status === "unavailable" ? undefined : parseApplications(payload.applications);
    return {
      status: payload.status as PlatformStatus,
      checked_at: payload.checked_at,
      ...(applications ? { applications } : {}),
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
