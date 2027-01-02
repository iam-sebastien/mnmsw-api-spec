import { SolisHero } from "@/pages/environment/SolisHero";

/**
 * Explore environment: the four services, on the site's own background. Each option opens the real service in a new tab, where its
 * own Keycloak sign-in asks for the temporary login. Those four addresses are the only private ones the public bundle
 * carries (see SERVICE_CARDS); the page links to nothing else private.
 */
export function EnvironmentPage() {
  return (
    <main>
      <SolisHero />
    </main>
  );
}
