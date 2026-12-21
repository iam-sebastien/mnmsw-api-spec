import { useEffect, useState } from "react";
import { LabIllustration } from "@/components/explore/LabIllustration";
import { EXPLORE_STOPS, type ExploreStopId } from "@/content/explore";
import "@/styles/explore.css";

function stopFromHash(): ExploreStopId {
  const id = window.location.hash.slice(1);
  return EXPLORE_STOPS.find((stop) => stop.id === id)?.id ?? "foundation";
}

export function ExplorePage() {
  const [selected, setSelected] = useState<ExploreStopId>(stopFromHash);
  const stop = EXPLORE_STOPS.find((item) => item.id === selected)!;

  useEffect(() => {
    const syncSelection = () => setSelected(stopFromHash());
    window.addEventListener("hashchange", syncSelection);
    window.addEventListener("popstate", syncSelection);
    return () => {
      window.removeEventListener("hashchange", syncSelection);
      window.removeEventListener("popstate", syncSelection);
    };
  }, []);

  const selectStop = (id: ExploreStopId) => {
    if (window.location.hash !== "#" + id) window.history.pushState(null, "", "#" + id);
    setSelected(id);
  };

  return (
    <main className="explore-page shell">
      <header className="explore-intro">
        <p className="eyebrow">Platform field guide</p>
        <h1>Explore the homelab.</h1>
        <p>Choose an area of the lab to see the work behind it, then follow the evidence into the project.</p>
      </header>
      <section className="explore-view" aria-label="Interactive homelab guide">
        <div className="explore-scene">
          <div className="explore-scene__top"><span>Lab overview</span><span>Illustration</span></div>
          <LabIllustration selected={selected} onSelect={selectStop} />
          <p className="explore-scene__caption">Select an area in the illustration or use the list below.</p>
          <div className="explore-options" role="group" aria-label="Choose a lab area">
            {EXPLORE_STOPS.map((item) => (
              <button key={item.id} type="button" aria-pressed={selected === item.id} onClick={() => selectStop(item.id)}>
                <span>{item.category}</span>{item.name}
              </button>
            ))}
          </div>
        </div>
        <article className="explore-detail" aria-live="polite" aria-atomic="true">
          <p className="explore-detail__index">{stop.name}</p>
          <h2>{stop.title}</h2>
          <p>{stop.description}</p>
          <ul aria-label="Technologies">{stop.tools.map((tool) => <li key={tool}>{tool}</li>)}</ul>
          <a className="button button-primary" href={stop.page}>{stop.action} <span aria-hidden="true">→</span></a>
          <a className="text-link" href={stop.source} rel="noreferrer">{stop.sourceLabel} <span aria-hidden="true">↗</span></a>
        </article>
      </section>
      <section className="explore-next" aria-labelledby="explore-next-title">
        <div>
          <p className="eyebrow">For a quick read</p>
          <h2 id="explore-next-title">Meet the work behind the lab.</h2>
        </div>
        <div className="explore-next__links">
          <a href="/about#skills">Skills and evidence <span aria-hidden="true">→</span></a>
          <a href="/architecture">Architecture map <span aria-hidden="true">→</span></a>
          <a href="/journal">Engineering journal <span aria-hidden="true">→</span></a>
        </div>
      </section>
    </main>
  );
}
