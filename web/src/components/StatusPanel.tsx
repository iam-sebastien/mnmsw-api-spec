import type { PublicStatus } from "../api/status";
import { GlassSurface } from "./GlassSurface";

interface StatusPanelProps {
  status: PublicStatus["status"];
  checkedAt: string | null;
  stale: boolean;
}

const LABELS: Record<PublicStatus["status"], string> = {
  healthy: "Healthy",
  degraded: "Degraded",
  unavailable: "Unavailable",
};

export function StatusPanel({ status, checkedAt, stale }: StatusPanelProps) {
  const checkedLabel = checkedAt ? new Date(checkedAt).toLocaleString() : null;

  return (
    <GlassSurface className={`status-panel status-${status}`}>
      <section role="status" aria-live="polite" aria-atomic="true">
        <p className="eyebrow">LIVE PLATFORM SIGNAL</p>
        <div className="status-panel__value">
          <span className={`status-indicator status-indicator--${status}`} aria-hidden="true" />
          <strong>{LABELS[status]}</strong>
          {stale && status !== "unavailable" && <span className="status-panel__stale">Stale</span>}
        </div>
        {checkedLabel ? (
          <p className="status-panel__time"><time dateTime={checkedAt ?? undefined}>Checked {checkedLabel}</time></p>
        ) : (
          <p className="status-panel__time">No live status source is currently reachable.</p>
        )}
      </section>
    </GlassSurface>
  );
}
