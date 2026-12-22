import { Component, lazy, Suspense, useMemo, useRef, useState, type ReactNode } from "react";
import { INVENTORY_PATH } from "@/content/inventory";
import { useReducedMotion, webglAvailable } from "@/hooks/useMotion";
import { usePublicStatus } from "@/hooks/usePublicStatus";
import { layoutCluster, summarise, toneOf } from "./clusterLayout";
import "@/styles/live.css";

const Scene = lazy(() => import("./LiveClusterScene"));

/** If the 3D scene cannot start, the ledger of dots under it is the whole view. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function checkedAt(value: string | null): string {
  const time = value ? new Date(value) : null;
  return time && Number.isFinite(time.getTime()) ? `${time.toISOString().slice(11, 19)} UTC` : "";
}

/**
 * Every application Argo CD runs, as a point you can turn and read. It draws only what the public status feed returns,
 * and says so when the feed cannot be reached: it never falls back to made-up points.
 */
export function LiveCluster() {
  const status = usePublicStatus(true);
  const reduced = useReducedMotion();
  const supports3d = useMemo(() => webglAvailable(), []);
  const applications = useMemo(() => status.applications ?? [], [status.applications]);
  const layout = useMemo(() => layoutCluster(applications), [applications]);
  const summary = summarise(applications);
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const active = hover ?? pinned;
  const point = active != null ? layout.points[active] : undefined;
  const live = applications.length > 0;

  return (
    <div className="live">
      <div className="live__stage" data-3d={supports3d && live ? "" : undefined}>
        {supports3d && live ? (
          <SceneBoundary>
            <Suspense fallback={null}>
              <Scene layout={layout} active={active} onHover={setHover} onSelect={(i) => setPinned((now) => (now === i ? null : i))} reduced={reduced} labels={labels} />
            </Suspense>
          </SceneBoundary>
        ) : null}
        <div className="live__labels" aria-hidden="true">
          {layout.groups.map((group, i) => (
            <span key={group.project} className="live__label" ref={(element) => { labels.current[i] = element; }}>{group.project}</span>
          ))}
        </div>
        <p className="live__readout" role="status">
          {point ? (
            <>
              <strong>{point.name}</strong>
              <span>{point.project} · {point.sync} · {point.health}</span>
            </>
          ) : live ? (
            <>
              <strong>{summary.total} applications</strong>
              <span>{summary.healthy} healthy · {summary.synced} synced{checkedAt(status.checked_at) ? ` · ${checkedAt(status.checked_at)}` : ""}</span>
            </>
          ) : status.loading ? (
            <strong>Reading the live feed…</strong>
          ) : (
            <>
              <strong>The live feed is not reachable.</strong>
              <span>Nothing is drawn rather than made up.</span>
            </>
          )}
        </p>
        {supports3d && live ? <p className="live__hint" aria-hidden="true">Drag to turn · hover to read</p> : null}
      </div>

      {live ? (
        <ul className="live__ledger" aria-label="Applications by project">
          {layout.groups.map((group) => (
            <li key={group.project}>
              <span className="live__project">{group.project}<small>{group.members.length}</small></span>
              <span className="live__dots">
                {group.members.map((index) => {
                  const entry = layout.points[index];
                  if (!entry) return null;
                  return (
                    <button
                      key={entry.name}
                      type="button"
                      className="live__dot"
                      data-tone={toneOf(entry.health)}
                      data-sync={entry.sync}
                      data-active={active === index ? "" : undefined}
                      aria-label={`${entry.name}: ${entry.sync}, ${entry.health}`}
                      aria-pressed={pinned === index}
                      onMouseEnter={() => setHover(index)}
                      onMouseLeave={() => setHover(null)}
                      onFocus={() => setHover(index)}
                      onBlur={() => setHover(null)}
                      onClick={() => setPinned((now) => (now === index ? null : index))}
                    />
                  );
                })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <a className="live__more" href={INVENTORY_PATH}>All applications, with their states <span aria-hidden="true">→</span></a>
    </div>
  );
}
