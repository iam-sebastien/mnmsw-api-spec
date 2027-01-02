import { ReviewerAccess } from "@/pages/environment/ReviewerAccess";
import { SolisHero } from "@/pages/environment/SolisHero";
import { isSnapshot } from "@/snapshot";
import "@/styles/record.css";
import "@/styles/hiring.css";
import "@/styles/pages.css";
import "@/styles/record-pages.css";

/**
 * Explore environment: one picture with the four services on it. Each option opens the real service in a new tab, where its
 * own Keycloak sign-in asks for the temporary login. Those four addresses are the only private ones the public bundle
 * carries (see SERVICE_CARDS); the reviewer overview is linked by its same-origin route.
 */
export function EnvironmentPage() {
  return (
    <main className="hiring-page">
      <SolisHero />
      <div className="shell solis-more">
        <details className="fold">
          <summary>How reviewer access works</summary>
          <ReviewerAccess />
          {/* The reviewer overview is the private dashboard, which a saved copy (snapshot.ts) does not have. */}
          {isSnapshot() ? null : (
            <p className="hiring-grant-note">
              <a className="text-link" href="/dashboard">Open the reviewer overview <span aria-hidden="true">→</span></a>
              {" "}for the live read-only operations view, with source health.
            </p>
          )}
        </details>
      </div>
    </main>
  );
}
