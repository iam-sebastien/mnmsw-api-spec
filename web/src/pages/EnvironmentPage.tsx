import { SolisHero } from "@/pages/environment/SolisHero";

/**
 * Explore environment: the four services, on the site's own background. Each option opens the real service in a new tab, where its
 * own Keycloak sign-in asks for the temporary login. The four addresses are not in the public bundle: a signed-in visitor's browser
 * asks the server for them (see `useServiceLinks`), and a card is a link only once its address has arrived.
 */
export function EnvironmentPage() {
  return (
    <main>
      <SolisHero />
    </main>
  );
}
