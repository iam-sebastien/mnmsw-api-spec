import { ContactPanel } from "@/components/portfolio/PortfolioSections";
import { TourGrid } from "@/components/TourGrid";
import { TextureButton } from "@/components/ui/texture-button";
import { TOURS } from "@/content/hiring";
import "@/styles/record.css";
import "@/styles/hiring.css";

const SHORT_TOURS = TOURS.filter((tour) => tour.minutes <= 10);

const PUBLIC_RESOURCES = [
  {
    href: "/work",
    label: "Selected work",
    body: "Three projects from the lab, with the decisions, results and source behind each one.",
    action: "Read the case studies",
  },
  {
    href: "/architecture",
    label: "Architecture map",
    body: "A source-verified map of the delivery, runtime and access boundaries.",
    action: "Trace the platform",
  },
  {
    href: "/about#skills",
    label: "Skills and evidence",
    body: "Each skill mapped to a page that explains it and the files that prove it.",
    action: "Check the evidence",
  },
  {
    href: "/kubernetes/inventory",
    label: "Live inventory",
    body: "Everything Argo CD runs, with its sync and health or an explicit unavailable state.",
    action: "Open the inventory",
  },
  {
    href: "/ci-cd/run",
    label: "One pipeline run",
    body: "One commit followed from merge to staging, with the times and what changed.",
    action: "Follow the run",
  },
  {
    href: "/decisions",
    label: "Decisions and limits",
    body: "The choices behind the lab, what each costs and where it stops.",
    action: "Read the decisions",
  },
];

/**
 * A public manager/recruiter view over the same sourced material. The private reviewer view is explained and
 * linked by its same-origin route only: no internal hostname or service link belongs in the public bundle.
 */
export function HiringPage() {
  return (
    <main className="hiring-page">
      <div className="page shell hiring-page__main">
        <section className="page-hero hiring-hero">
          <div>
            <p className="eyebrow">For recruiters &amp; hiring managers</p>
            <h1>The hiring view.</h1>
            <p className="page-lede">
              Start with the public work, the architecture behind it and the evidence that checks each claim. Invited
              reviewers can then open the private operations view and the services their account is allowed to see.
            </p>
            <div className="hero-actions hiring-hero__actions">
              <TextureButton asChild><a href="/work">View selected work <span aria-hidden="true">→</span></a></TextureButton>
              <a className="button button-quiet" href="#tour">Take the short tour <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <aside className="hiring-map" aria-label="How access is divided">
            <p className="eyebrow">Access at a glance</p>
            <ol>
              <li>
                <span className="hiring-map__label">Public</span>
                <div><strong>Portfolio and evidence</strong><p>Work, architecture, live views and source links; no sign-in.</p></div>
              </li>
              <li>
                <span className="hiring-map__label">Invitation</span>
                <div><strong>Private reviewer view</strong><p>Live read-only operations state on the Tailnet after Keycloak sign-in.</p></div>
              </li>
              <li>
                <span className="hiring-map__label">Keycloak</span>
                <div><strong>Homepage directory</strong><p>Opens from the reviewer view&rsquo;s Homepage card; the destination enforces its own gate.</p></div>
              </li>
            </ol>
          </aside>
        </section>

        <section id="resources" className="record-section" aria-labelledby="hiring-resources-title">
          <div className="section-heading hiring-section-head">
            <p className="eyebrow">Public evidence</p>
            <h2 id="hiring-resources-title">The short route through the work.</h2>
            <p className="section-lede">Every link in this section is public. Nothing here requires an account.</p>
          </div>
          <div className="hiring-resource-grid">
            {PUBLIC_RESOURCES.map((resource, index) => (
              <a className="hiring-resource" href={resource.href} key={resource.href}>
                <span className="hiring-resource__index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <h3>{resource.label}</h3>
                <p>{resource.body}</p>
                <span className="hiring-resource__action">{resource.action} <span aria-hidden="true">→</span></span>
              </a>
            ))}
          </div>
        </section>

        <section id="tour" className="record-section" aria-labelledby="hiring-tour-title">
          <div className="section-heading hiring-section-head">
            <p className="eyebrow">The short route</p>
            <h2 id="hiring-tour-title">A tour for the time you have.</h2>
            <p className="section-lede">Start with two minutes, or take ten for the architecture, live inventory, a real pipeline run and one incident.</p>
          </div>
          <TourGrid tours={SHORT_TOURS} />
          <a className="text-link hiring-tour__more" href="/about#tours">See the full 30-minute engineer tour <span aria-hidden="true">→</span></a>
        </section>

        <section id="reviewer-access" className="record-section hiring-private" aria-labelledby="hiring-private-title">
          <div className="hiring-private__grid">
            <div>
              <p className="eyebrow">Private reviewer view / by invitation</p>
              <h2 id="hiring-private-title">Look inside the running platform.</h2>
              <p className="section-lede">
                Invited managers and recruiters can inspect live, read-only operations state and open only the services
                their Keycloak account is allowed to view. No private hostname or service link is published on this page.
              </p>
              <div className="hero-actions">
                <TextureButton asChild><a href="/dashboard">Open reviewer view <span aria-hidden="true">→</span></a></TextureButton>
                <a className="button button-quiet" href="/about#skills">Check skills and evidence <span aria-hidden="true">→</span></a>
              </div>
              <p className="subtle-note">
                The reviewer view works only on the Tailnet-only operations host after Keycloak sign-in. Opening it from
                the public site shows the access boundary.
              </p>
            </div>

            <ol className="hiring-access-steps">
              <li>
                <div>
                  <h3>Use the invited Tailnet address</h3>
                  <p>Open the private reviewer link from the account owner on a device joined to the tailnet. Invitations are not self-service.</p>
                </div>
              </li>
              <li>
                <div>
                  <h3>Sign in with Keycloak</h3>
                  <p>
                    The account owner assigns the read-only reviewer role <code>platform-lab-ops-readonly</code>. Service
                    cards need additional viewer roles: Argo CD (<code>argocd-readonly</code>), Jenkins
                    (<code>jenkins-readonly</code>) or Grafana (<code>grafana-viewers</code>).
                  </p>
                </div>
              </li>
              <li>
                <div>
                  <h3>Open a card under &ldquo;Continue into a service.&rdquo;</h3>
                  <p>The private view shows only the cards your account is allowed to open. Each card opens its destination in a new tab.</p>
                </div>
              </li>
              <li>
                <div>
                  <h3>Click &ldquo;Open Homepage&rdquo; for the platform directory</h3>
                  <p>The Homepage card opens the operator directory in a new tab. That destination has its own Keycloak gate and enforces its own access policy.</p>
                </div>
              </li>
            </ol>
          </div>
          <p className="hiring-private__note">
            The Tailnet break-glass Homepage address is for the account owner only. Reviewers should use the invited
            Keycloak route from the reviewer view.
          </p>
        </section>
      </div>
      <ContactPanel />
    </main>
  );
}
