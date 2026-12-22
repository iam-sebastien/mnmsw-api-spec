import { LiveCluster } from "@/components/live/LiveCluster";
import { ADMISSION_PATH } from "@/content/admission";
import { DRILL_PATH } from "@/content/drill";
import { RUN_PATH } from "@/content/run";
import "@/styles/live.css";

const WAYS = [
  { href: RUN_PATH, title: "A pipeline run", line: "Merge to staging, step by step" },
  { href: ADMISSION_PATH, title: "A refused deploy", line: "What the cluster says no to" },
  { href: DRILL_PATH, title: "A restore drill", line: "A backup, brought back" },
  { href: "/environment", title: "Explore environment", line: "The real services, by invitation" },
] as const;

export function LivePage() {
  return (
    <main className="page shell live-page">
      <header className="live-page__head">
        <h1>The cluster, <em>live.</em></h1>
        <p className="page-lede">Each point is an application running right now.</p>
      </header>
      <LiveCluster />
      <section className="live-page__ways" aria-labelledby="live-ways-title">
        <h2 id="live-ways-title">Go further</h2>
        <ul>
          {WAYS.map((way) => (
            <li key={way.href}>
              <a href={way.href}>
                <strong>{way.title}</strong>
                <span>{way.line}</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="1.5" /></svg>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
