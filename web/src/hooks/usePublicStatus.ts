import { useEffect, useState } from "react";
import { getPublicStatus, isStatusStale, type PublicStatus } from "../api/status";
import { isSnapshot } from "../snapshot";

export function usePublicStatus(enabled = true) {
  const [status, setStatus] = useState<PublicStatus>({ status: "unavailable", checked_at: null });
  const [loading, setLoading] = useState(enabled);
  const [stale, setStale] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    let active = true;
    const refresh = async () => {
      const current = await getPublicStatus();
      if (!active) return;
      setStatus(current);
      // A saved copy is old by design and says so on the page: it is not "out of date" in the sense of a live feed gone quiet.
      setStale(isSnapshot() ? false : isStatusStale(current.checked_at));
      setLoading(false);
    };

    void refresh();
    // A saved copy does not change while the page is open.
    const interval = isSnapshot() ? undefined : window.setInterval(() => { void refresh(); }, 30_000);
    return () => {
      active = false;
      if (interval !== undefined) window.clearInterval(interval);
    };
  }, [enabled]);

  return { ...status, loading, stale };
}
