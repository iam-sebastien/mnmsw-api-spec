/**
 * Snapshot mode: a build of the same site for a host with no cluster behind it (`npm run build:snapshot -- <status.json>`).
 * The pages are the same. The numbers come from one saved copy of the public status feed, kept as status.json beside
 * index.html, instead of from /api/public/status, and every page says so. Nothing in this mode calls the cluster, and nothing
 * in it links to an address that only works on the private network. The normal build is not affected: it is chosen by the
 * Vite mode, so the same source builds both.
 */
export function isSnapshot(): boolean {
  return import.meta.env.MODE === "snapshot";
}

/** Where the saved copy is read from: next to the page, so it can be replaced without rebuilding anything. */
export function snapshotStatusUrl(): string {
  return `${import.meta.env.BASE_URL}status.json`;
}

/** "26 Dec 2026", in UTC so the same copy reads the same everywhere. Null when there is no usable time. */
export function snapshotDate(checkedAt: string | null | undefined): string | null {
  if (!checkedAt) return null;
  const time = Date.parse(checkedAt);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
