# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three audiences, confirmed with the owner:
- **Recruiters**, screening: deciding within a few minutes whether to put a platform engineer forward for a role.
- **Hiring managers**, judging how the cluster is set up and whether the owner would be a strong hire.
- **Platform engineers (peers)**, who check the sources, the repositories and the limits written down.

Some of them are invited to explore the live environment with a temporary Keycloak login the owner shares on request.

## Product Purpose

A production-minded engineering portfolio for Sebastien, a platform engineer, with a private, live operations dashboard. It shows how a real seven-node Kubernetes cluster on Proxmox is set up, built and delivered, so that a visitor can judge the work from evidence rather than from a description. Success is a reader who can verify what the site claims and, if invited, open the real services themselves.

## Positioning

The cluster is real and running, not a diagram or a demo. Public proof comes first (every claim links to a public repository file and shows the date it was checked); live access to the real services is by invitation. A neighbouring portfolio could copy the pages but not the environment behind them.

## Operating Context

- **Public site** (React/Vite served by a Python WSGI app) at `/`, with pages for the skills the work uses, the interview questions and books, an About page and an Explore environment page.
- **Private operations dashboard** at `/dashboard`: tailnet-only behind Keycloak, read-only, role-filtered. The public host never serves private routes or metrics.
- **Explore environment:** four options (Argo CD, Jenkins, Grafana, Homepage) open the real services, each behind its own Keycloak login. A visitor needs both the temporary login and a device on the invited tailnet.
- **Delivery:** commits go through Jenkins CI, and a separate GitOps repository promoted by Argo CD owns each environment. Deployment of the site goes through that existing pipeline.

## Capabilities and Constraints

- The public bundle names one lab host, the `keycloak.lab.internal` sign-in host. The four service addresses (argocd, jenkins, grafana and homepage on `.lab.internal`) are not in it: the server sends them to a signed-in visitor, for the Explore environment links. It shows no other hostname, node name, IP address, `.ts.net` hostname, `.svc` name or metrics or admin URL; a Python test enforces this.
- Only facts the site already publishes, or that were checked read-only against the cluster and repositories, may appear as claims. Unavailable data stays unavailable; samples are labelled.
- The live status feed is shown only when the real source answers; the local stand-in used for visual checks must never be published.
- **Contact:** the owner published an email address and a LinkedIn profile on 2026-12-21 (`content/profile.ts`); the phone number stays off the site. A booking link is not set yet. Access to the live environment is requested by email ("Ask for one" on Explore environment).
- **Undecided or missing:** no biography yet; the owner will paste the About text. There is no Resume page: it was removed at the owner's word (2027-01-01), and `/resume` is the "not found" page.

## Brand Commitments

The name is "Sebastien", role "Platform engineer", GitHub user `iam-sebastien`. The site is named bashdojo, and the pages call it only that; the owner has said it is reached at its own domain, which no page names or links to, and no host name is configured from it (the bare word `bashdojo` also stays in file names, browser storage keys and other identifiers). The wordmark in the header, the footer and the top of the home page reads "bashdojo", with "dojo" in the accent, and the author line reads "Built and run by Sebastien Atemnkeng". The home headline reads "I build, ship, run and manage a 7-node Kubernetes platform for" followed by a word that is typed out and replaced (DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering, SRE Engineering), over a window that replays one recorded pipeline run; its two buttons are "See the architecture" and "Explore environment". Every page has its own title, written "<Page> · bashdojo" (the home page: "bashdojo | A homelab run like production"). The visual system itself lives in DESIGN.md.

## Evidence on Hand

- Public repositories: the application at github.com/iam-sebastien/mnmsw-api-spec and the cluster's GitOps repository at github.com/iam-sebastien/mnmsw-k8s.
- Authored records in `web/src/content/`: `architecture.ts` (30 boxes and 37 lines read from the manifests), `infrastructure.ts` (the machines-and-network stack and the group-to-role table, read from the running cluster and the tailnet on 2026-12-21), `platform.ts`, `run.ts` (one pipeline run), `drill.ts` (a restore drill), `admission.ts` (four admission dry-runs) and `inventory.ts`.
- Not on hand, so never to be invented: testimonials, case studies, press, a biography, a booking link and any benchmark that the cluster has not produced.

## Product Principles

1. **A claim is a click from its source.** Link the public file behind each statement and show when it was checked.
2. **Public proof first, live access by invitation.** The public pages stand on their own; the real services are the deeper step.
3. **Unavailable stays unavailable.** Never fill a gap with a sample, a guess or a number the site does not publish.
4. **One point per page.** Little writing and few options, so a reviewer is not confused.
5. **The private stays private.** Nothing internal reaches the public bundle beyond the agreed allow-list.

## Accessibility & Inclusion

WCAG 2.2 AA. The site already provides visible keyboard focus, 44px minimum targets, a skip link, status shown with words as well as colour, and reduced-motion handling; lint enforces the `jsx-a11y` rules.
