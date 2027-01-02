import { SERVICE_CARDS } from "@/content/architecture";
import { mailtoHref } from "@/content/profile";
import { WALKTHROUGH_PATH, walkthroughSteps } from "@/content/walkthrough";
import { isSnapshot } from "@/snapshot";
import { useServiceLinks } from "./links";
import "@fontsource/instrument-serif/400-italic.css";
import "@/styles/solis.css";

/*
  The Explore environment hero: a headline and the four services, in the same centred column as every other page (`shell`, under
  the normal header). It has no background of its own, so the page shows the same navy and night sky as every other page, and
  nothing on it moves: the "Solis" product-hero template's ring picture, its clip and its letter-by-letter entrance are not used.
  Every word and figure is this site's own, taken from pages that already say it.
*/

/* The headline read aloud; the markup below breaks it the way it is set. */
const LABEL = "Explore the running platform.";

export function SolisHero() {
  // In a saved copy (see snapshot.ts) the services are named but not linked: their addresses only work on the private network.
  const saved = isSnapshot();
  const withScreenshots = saved ? new Set(walkthroughSteps().map((step) => step.service)) : new Set<string>();
  // The services' addresses are the server's to send, to a signed-in visitor (pages/environment/links.ts): a card is a link once its address is here.
  const { links, failed } = useServiceLinks(!saved);

  return (
    <section className="solis shell" aria-label="Explore environment">
      <div className="solis__ui">
        <p className="solis__eyebrow">
          <span aria-hidden="true" />For recruiters &amp; hiring managers
        </p>

        <h1 className="solis__h1" aria-label={LABEL}>
          <span aria-hidden="true">
            Explore the <br />
            <span className="solis__em">running</span> <span className="solis__em">platform</span>.
          </span>
        </h1>

        <p className="solis__copy">
          {saved
            ? "Each is a real service on a private network, and opens only for an invited reviewer with a temporary Keycloak login. No login? "
            : "Each opens the real service and asks for the temporary Keycloak login you were sent, from a device on the invited tailnet. No login? "}
          <a href={mailtoHref("Access to the live environment")}>Ask for one</a>.
        </p>

        <ul className="solis__options" aria-label={saved ? "Services behind the sign-in" : "Services you can open after signing in"}>
          {SERVICE_CARDS.map((service) => (
            <li key={service.id}>
              {saved ? (
                // A saved copy is hosted outside the private network, so these addresses lead nowhere from here. A service with
                // screenshots links to them instead (content/walkthrough.ts); the others are named, not linked.
                withScreenshots.has(service.id) ? (
                  <a href={`${WALKTHROUGH_PATH}#${service.id}`}>
                    <strong>{service.name}<span className="sr-only">: see the screenshots</span></strong>
                    <span aria-hidden="true">{service.tag}</span>
                  </a>
                ) : (
                  <div>
                    <strong>{service.name}</strong>
                    <span aria-hidden="true">{service.tag}</span>
                  </div>
                )
              ) : links?.[service.id] === undefined ? (
                // Its address has not come yet, or could not be had: the service is named, not linked.
                <div>
                  <strong>{service.name}</strong>
                  <span aria-hidden="true">{service.tag}</span>
                </div>
              ) : (
                <a href={links[service.id]} target="_blank" rel="noopener noreferrer">
                  <strong>{service.name}<span className="sr-only"> (opens in a new tab)</span></strong>
                  <span aria-hidden="true">{service.tag}</span>
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">
                    <path d="M2 11L11 2M11 2H4.5M11 2v6.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                  </svg>
                </a>
              )}
            </li>
          ))}
        </ul>
        {failed && <p className="solis__note" role="status">The addresses could not be loaded just now. Reload the page to try again.</p>}
      </div>
    </section>
  );
}
