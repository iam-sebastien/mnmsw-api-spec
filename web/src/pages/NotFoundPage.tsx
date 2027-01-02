import { NAVIGATION } from "@/content/navigation";
import "@/styles/pages.css";

/** Where to go from an address the site does not serve: every page the top bar reaches, Home first, read from the bar's own list so the two cannot drift apart. */
export const NOT_FOUND_WAYS = NAVIGATION;

/**
 * Any address the site does not serve. It says so in the same frame as every other page, names the address that was asked for (so a
 * mistyped or stale link is easy to see), and lists the way to each page the bar reaches. It claims nothing about why the address is
 * missing, and the words "not part of the lab" stay because the tab's description says them (content/pageMeta.ts).
 */
export function NotFoundPage({ path }: { path?: string }) {
  return (
    <main className="pf shell not-found">
      <header className="ph">
        <h1>This route is <em>not part of the lab.</em></h1>
        <p>
          {path ? <>Nothing is served at <span className="not-found__path">{path}</span>.</> : "Nothing is served at this address."}{" "}
          These are the places that are.
        </p>
      </header>
      <nav className="not-found__ways" aria-label="Pages">
        <ul>
          {NOT_FOUND_WAYS.map(([href, label]) => (
            <li key={href}><a href={href}><strong>{label}</strong><i aria-hidden="true">→</i></a></li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
