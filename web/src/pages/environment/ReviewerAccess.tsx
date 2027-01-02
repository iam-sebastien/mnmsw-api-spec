import { Fragment } from "react";

const REVIEWER_DESTINATIONS = [
  {
    id: "overview",
    label: "Reviewer view",
    detail: "Live operations overview",
    groups: ["platform-lab-ops-readonly"],
    opens: "Live read-only cluster, GitOps and resource state with source health.",
  },
  {
    id: "argocd",
    label: "Open Argo CD",
    detail: "Applications",
    groups: ["platform-lab-ops-readonly", "argocd-readonly"],
    opens: "Applications with their sync and health, read-only (role:readonly).",
  },
  {
    id: "jenkins",
    label: "Open Jenkins",
    detail: "Jobs and pipeline builds",
    groups: ["platform-lab-ops-readonly", "jenkins-readonly"],
    opens: "Jobs and pipeline builds (Overall/Read, Job/Read, View/Read); no builds or configuration changes.",
  },
  {
    id: "grafana",
    label: "Open Grafana",
    detail: "Observability dashboards",
    groups: ["platform-lab-ops-readonly", "grafana-viewers"],
    opens: "Dashboards with the Grafana Viewer role.",
  },
  {
    id: "homepage",
    label: "Open Homepage",
    detail: "Platform directory",
    groups: ["platform-lab-ops-readonly"],
    opens: "The operator directory. Its destination has its own Keycloak gate and enforces its own access policy.",
  },
];

const ACCESS_BOUNDARIES = [
  {
    title: "A card opens a destination, not extra access",
    body: "Each linked application enforces its own Keycloak role. The Homepage directory may list destinations with different access rules; opening one does not grant access to it.",
  },
  {
    title: "The Homepage break-glass route is the owner's",
    body: "The direct Tailnet break-glass Homepage address is for the account owner only. Reviewers use the Homepage card from the invited reviewer view.",
  },
  {
    title: "The Jenkins card is a link into Jenkins",
    body: "It opens Jenkins so viewers can read jobs and pipeline builds. The operations dashboard's own Jenkins source-health line remains unavailable until a read-only API integration is configured.",
  },
];

/** The short version of how an invited reviewer gets in, and what each card opens. It sits behind a disclosure on the Hiring view. */
export function ReviewerAccess() {
  return (
    <section id="reviewer-access" className="hiring-private" aria-label="How reviewer access works">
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
                  After sign-in, the reviewer view loads the live read-only operations overview. The account owner
                  assigns the read-only reviewer role <code>platform-lab-ops-readonly</code> and any service viewer
                  roles listed below.
                </p>
              </div>
            </li>
            <li>
              <div>
                <h3>Open a card under &ldquo;Continue into a service.&rdquo;</h3>
                <p>Only cards the account qualifies for are returned. Each card opens its destination in a new tab.</p>
              </div>
            </li>
            <li>
              <div>
                <h3>Click &ldquo;Open Homepage&rdquo; for the platform directory</h3>
                <p>The Homepage card opens the operator directory in a new tab. That destination has its own Keycloak gate and enforces its own access policy.</p>
              </div>
            </li>
          </ol>

      <div className="hiring-access-details">
          <div className="hiring-access-matrix">
            <p className="eyebrow">Access by destination</p>
            <h3 id="hiring-access-matrix-title">What each reviewer card needs.</h3>
            <p className="hiring-access-details__lede">
              Group assignment is manual; there is no self-service enrollment. A card appears only when the account
              has its viewer group and, for Argo CD, Jenkins or Grafana, no elevated role for that service.
            </p>
            <table className="record-table hiring-access-table" aria-labelledby="hiring-access-matrix-title">
              <thead>
                <tr>
                  <th scope="col">Destination</th>
                  <th scope="col">Keycloak groups</th>
                  <th scope="col">What it opens</th>
                </tr>
              </thead>
              <tbody>
                {REVIEWER_DESTINATIONS.map((destination) => (
                  <tr key={destination.id}>
                    <th scope="row">
                      {destination.label}
                      <small>{destination.detail}</small>
                    </th>
                    <td data-label="Groups">
                      <span className="hiring-cell-label" aria-hidden="true">Keycloak groups</span>
                      <span className="hiring-groups">
                        {destination.groups.map((group, index) => (
                          <Fragment key={group}>
                            {index > 0 && <span className="hiring-groups__plus" aria-hidden="true">+</span>}
                            <code>{group}</code>
                          </Fragment>
                        ))}
                      </span>
                    </td>
                    <td data-label="Opens">
                      <span className="hiring-cell-label" aria-hidden="true">What it opens</span>
                      {destination.opens}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hiring-grant-note">
              An elevated role for a service suppresses its card instead of unlocking it: <code>argocd-admins</code>{" "}
              for Argo CD; <code>jenkins-admins</code>, <code>jenkins-seed</code>,{" "}
              <code>jenkins-qa-approvers</code> or <code>jenkins-release-approvers</code> for Jenkins;{" "}
              <code>grafana-admins</code> or <code>grafana-editors</code> for Grafana. The Homepage card needs only the
              reviewer group.
            </p>
          </div>

          <div className="hiring-boundaries">
            <p className="eyebrow">Boundaries</p>
            <h3 id="hiring-boundaries-title">What the cards do not change.</h3>
            <ul className="hiring-boundaries__list" aria-labelledby="hiring-boundaries-title">
              {ACCESS_BOUNDARIES.map((boundary) => (
                <li key={boundary.title}>
                  <h4>{boundary.title}</h4>
                  <p>{boundary.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
  
    </section>
  );
}
