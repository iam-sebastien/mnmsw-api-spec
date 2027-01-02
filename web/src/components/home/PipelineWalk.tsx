import { useEffect, useRef, useState } from "react";
import { PIPELINE_STAGES } from "@/content/home";
import { useMediaQuery } from "@/hooks/useMediaQuery";

/**
 * The CI stages as a walk: on wide screens the section pins while scrolling down moves the stages sideways, and a
 * token (the image digest) travels along the rail. Narrow screens and reduced motion get a row that scrolls and snaps
 * natively instead; the content and its order are the same either way.
 */
export function PipelineWalk({ reducedMotion }: { reducedMotion: boolean }) {
  const wide = useMediaQuery("(min-width: 900px)");
  const pinned = wide && !reducedMotion;
  const outer = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const section = outer.current;
    const frameElement = viewport.current;
    const list = track.current;
    if (!pinned || !section || !frameElement || !list) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const header = document.querySelector(".site-header")?.getBoundingClientRect().height ?? 0;
      const distance = Math.max(0, list.scrollWidth - frameElement.clientWidth);
      const height = `${Math.round(window.innerHeight - header + distance)}px`;
      if (section.style.height !== height) section.style.height = height;
      const progress = distance > 0 ? Math.min(1, Math.max(0, (header - section.getBoundingClientRect().top) / distance)) : 0;
      list.style.transform = `translate3d(${(-progress * distance).toFixed(1)}px, 0, 0)`;
      section.style.setProperty("--walk-progress", progress.toFixed(4));
      setActive(Math.round(progress * (PIPELINE_STAGES.length - 1)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      section.style.removeProperty("height");
      section.style.removeProperty("--walk-progress");
      list.style.removeProperty("transform");
    };
  }, [pinned]);

  return (
    <section ref={outer} className={`pipeline-walk${pinned ? " is-pinned" : ""}`} aria-labelledby="pipeline-walk-title">
      <div className="pipeline-walk__sticky">
        <div className="pipeline-walk__head shell">
          <h2 id="pipeline-walk-title">One commit, followed through the pipeline.</h2>
          <p>
            One Jenkins run per commit, in short-lived agent pods, takes a change from source to a promotion pull request.{" "}
            <a className="text-link" href="/ci-cd">How delivery works →</a>{" "}
            <a className="text-link" href="/ci-cd/run">Follow a real run →</a>
          </p>
        </div>
        <div ref={viewport} className="pipeline-walk__viewport">
          <ol ref={track} className="pipeline-walk__track">
            {PIPELINE_STAGES.map((stage, index) => (
              <li key={stage.title} className={`pipeline-stage${pinned && index === active ? " is-active" : ""}`}>
                <p className="pipeline-stage__tools">{stage.tools.join(" · ")}</p>
                <h3>{stage.title}</h3>
                <p>{stage.body}</p>
                <p className="pipeline-stage__leaves"><span>Leaves</span>{stage.leaves}</p>
              </li>
            ))}
          </ol>
          {pinned && <div className="pipeline-walk__rail" aria-hidden="true"><span className="pipeline-walk__token" /></div>}
        </div>
      </div>
    </section>
  );
}
