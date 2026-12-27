import { isSnapshot, snapshotDate } from "@/snapshot";
import "@/styles/snapshot.css";

/**
 * One line under the header of every page in a saved copy (snapshot.ts): the numbers on the page are from a copy of the
 * public status, taken on a date, and the platform itself is private. It renders nothing in the normal build.
 */
export function SnapshotNotice({ checkedAt, loading }: { checkedAt: string | null; loading: boolean }) {
  if (!isSnapshot()) return null;
  const date = snapshotDate(checkedAt);
  const copy = date
    ? `A saved copy of the cluster's public status, taken ${date}.`
    : loading
      ? "A saved copy of the cluster's public status."
      : "This copy has no cluster data.";
  return (
    <div className="snapshot-notice" role="note">
      <p className="shell">{copy} The platform itself is private.</p>
    </div>
  );
}
