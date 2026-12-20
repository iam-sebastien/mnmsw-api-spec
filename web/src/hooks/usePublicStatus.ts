import { useEffect, useState } from "react";
import { getPublicStatus, isStatusStale, type PublicStatus } from "../api/status";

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
      setStale(isStatusStale(current.checked_at));
      setLoading(false);
    };

    void refresh();
    const interval = window.setInterval(() => { void refresh(); }, 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [enabled]);

  return { ...status, loading, stale };
}
