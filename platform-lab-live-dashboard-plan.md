# Platform Lab live dashboard and React integration

**Status:** Approved — implementation in progress
**Revision:** 7
**Prepared:** 2026-12-20

## Goal

Replace the static-only portfolio iteration in PR #75 with a React experience that renders current cluster data from explicit live APIs, while preserving the existing Python service contract and keeping detailed operations data private.

## Scope

### In scope

- Convert the current page-only UI into a React/Vite application, built into the existing Python image; retain the WSGI service as the runtime and keep Node out of the runtime image.
- Install and use the compatible visual ecosystem with pinned dependencies and a lockfile:
  - `liquid-glass-react` for selected interface surfaces.
  - `@react-three/fiber` and its Three.js peers for a live topology visualization.
  - Adapt the liquid-logo visual from `paper-design/liquid-logo`; that repository is a private Next.js demo, not an installable component package. Use its relevant source/design and the compatible Paper shader package, not the whole demo app.
- **Revision 4:** the `@shadergradient/react` canvas rendered blank and raised a Three.js shader-chunk error in the actual browser. Replace its canvas with standard React Three Fiber `Canvas` and the existing CSS radial background; keep the Paper shader treatment in the liquid logo. The interactive 3D scenes remain required.
- Make current cluster/deployment information API-backed. Surface only a minimal, sanitized live summary publicly; put node/workload details behind Tailscale and Keycloak authorization.
- Add a public, interactive 3D architecture explorer for recruiters and hiring managers. It describes source-verified system components and CI/CD flows; it is an architecture reference, not a live resource inventory.
- Add a private reviewer service directory to the authenticated operations view. Return Argo CD, Jenkins, and Grafana links only when the signed-in user has the corresponding documented viewer group; add a group-gated Homepage card pointing to the existing operator Homepage ingress at `https://homepage.lab.internal/`. The account owner chose the operator Homepage link and removed the separate filtered Homepage copy; its catalog includes destinations without login or with admin-capable actions.
- Keep the public web deployment without Kubernetes credentials. Run live-data access as a separate read-only API microservice with its own Deployment, Service, health checks, resource limits, HTTP contract, and narrowly scoped RBAC.
- For this first slice, build both service processes into the existing signed image and release them at the same digest. Keep runtime/service boundaries independent; defer separate images and independent promotion to a follow-up learning milestone.
- Grant the API read-only `get`/`list` access to Node objects and expose only node name/readiness/kubelet version from the collector. Read Argo CD, deployment, pod, and metrics state through Prometheus/kube-state-metrics; this avoids granting access to pod/deployment/Application specs. Jenkins data remains unavailable until a read-only credential/integration is configured; never invent it.
- Cache source snapshots briefly and rate-limit private API access per bearer token so browser polling does not multiply Kubernetes, Prometheus, or Keycloak requests.
- Keep all Kubernetes changes in `mnmsw-k8s` GitOps manifests. Do not apply, sync, restart, or otherwise mutate the live cluster as part of implementation.

## Visual direction adapted from the supplied reference

- Borrow the cinematic, editorial, premium restraint: near-black/midnight surfaces, pearl text, sparse champagne accents, generous negative space, large typography, and deliberate transitions.
- Keep the identity and subject matter Platform Engineering Lab. The public 3D explorer maps the real architecture and delivery flow without node/pod inventory; the private operations hero is a separate navigable view of real cluster data sourced from the live API.
- Use liquid glass and shader color as accents, not as the whole interface. Avoid neon/cyberpunk styling, excess glow, card grids, and generic SaaS dashboard patterns.
- The public explorer supports pointer and keyboard selection. On mobile, reduced-motion, low-memory, or no-WebGL devices, provide an accessible component map/list with the same explanations.
- Respect `prefers-reduced-motion`, provide semantic controls and a no-WebGL fallback, and use only source-verified components/flows. Public map links may point to safe source evidence and the sanitized CI/CD diagrams; detailed internal architecture imagery is not served or linked publicly.

### Out of scope

- Replacing Python WSGI with a Node/Next.js runtime.
- Splitting the API into an independently signed image and promotion stream in this first slice.
- Installing the four source repositories as git submodules or shipping their demo applications.
- Public exposure of raw node, pod, namespace, internal URL, alert, or metric details; public access to Kubernetes, Jenkins, Argo CD, Grafana, Loki, or Tempo administration.
- Direct changes to live Keycloak, Kubernetes, DNS, ingress, or existing workloads.
- Production deployment or public DNS changes until the host/domain and the required identity configuration are approved.

## Context

### Discovered facts

- `app/main.py` is a standard-library WSGI app that currently serves authored HTML pages and preserves `/api/version`, `/healthz`, `/api/greet`, and `/metrics`.
- `Dockerfile` currently builds a Python-only image; CI validates Python and container behavior. Jenkins builds the same Dockerfile through the existing digest-based CI/CD path.
- The deployed public app has `automountServiceAccountToken: false`; preserve that boundary.
- PR #75 is open and contains static content pages. It should not be merged as the final implementation; replace that UI iteration on its existing branch after plan approval.
- `paper-design/liquid-logo` is a Next.js demo and marks its package private. The other links map to npm packages; ShaderGradient requires the React Three Fiber/Three.js runtime peers.
- The existing Keycloak realm import documents that it only creates a realm and does not reconcile changes to the already-existing realm. A new dashboard OIDC client/group cannot be assumed to appear by editing that import alone.
- Current ingress examples use internal `.lab.internal` names and Tailscale ingress; no public domain has been supplied.

### User requirements carried forward

- Public engineering portfolio and private operations dashboard.
- Private access protected by Tailscale, Keycloak, and RBAC.
- No fabricated live data or infrastructure claims; failed/unavailable sources must be explicit.
- No public Kubernetes, Jenkins, Argo CD, or Grafana administration.
- Narrow read-only integrations and no direct cluster mutation.
- Preserve CI artifact production and separate GitOps CD/promotion ownership.

### Assumptions to confirm

- The public site may show an aggregate `healthy / degraded / unavailable` state and freshness timestamp, plus a static, source-verified architecture reference. No internal hostnames/addresses, node/pod identifiers, raw alerts, resource-level health, or raw metrics are public.
- Private reviewer access is invite-only through Tailscale and Keycloak. App-specific links require their own viewer groups; `platform-lab-ops-readonly` alone must not grant an app's view.
- The approved Keycloak authorization boundary is `platform-lab-ops-readonly`; assignment of users is performed by the account owner, not by this code change.
- The first slice keeps a shared image/release contract but separate runtime services. The API can become independently built and promoted later without changing the public UI contract.
- The React app is a client-rendered SPA whose live panels fetch same-origin APIs. Editorial descriptions may remain authored content, but any claim about current cluster state must be fetched live.
- Until a public domain is supplied, changes target existing development/internal hosts only.

## Risk review

| Area | Risk | Required handling |
|---|---|---|
| Security/privacy | Read-only cluster data could still expose internal topology or health details | Separate API workload; explicit response allowlist; no Secret or write/exec permissions; private API checks signed OIDC token and allowed group; deny by default; 10-second source cache and 30 requests/minute per token |
| Compatibility | Existing machine callers rely on WSGI routes and response shapes | Preserve `/api/version`, `/healthz`, `/api/greet`, and `/metrics`; add regression tests |
| Supply chain | New React/WebGL dependency tree expands the image build inputs | Pin dependencies in `package-lock.json`; build with `npm ci`; scan source and final image; Node only in a pinned build stage |
| Performance/accessibility | Multiple WebGL effects may be expensive or unavailable | Lazy-load effects; allow at most one active 3D canvas per view; honor reduced-motion; render an accessible CSS/SVG fallback |
| Identity | The existing Keycloak realm import does not reconcile day-2 changes | Do not assume a manifest edit configures the live client; require owner-managed client/group setup before private access is enabled |
| External effects | GitOps sync changes running workloads | Produce reviewed manifests/PR only; no direct `kubectl apply`, Argo sync, rollout, or production deployment |

## Acceptance criteria

### AC-001: React UI and requested visual libraries

- **Scenario:** The built application is served by the current Python container.
- **Action:** Open the portfolio and dashboard routes in a supported browser.
- **Expected:** React routes render in the adapted cinematic/editorial style; liquid-glass and Paper liquid-logo treatments are restrained; CSS gradients provide the scene background; the R3F public architecture map and private live topology remain interactive.
- **Must not:** Require an external CDN, run Node in the production container, or make the dashboard dependent on WebGL availability.
- **Verification:** `npm ci`, frontend tests/build, container build/smoke test, and manual browser review including no-WebGL and reduced-motion cases.
- **Priority:** Required.

### AC-002: Live cluster state and failure behavior

- **Scenario:** The live-data API is reachable, stale, or unavailable.
- **Action:** Load or refresh a dashboard panel.
- **Expected:** Values are sourced from Kubernetes/Argo/Prometheus responses and show their source/fetch time; stale or failed data is labelled stale/unavailable instead of replaced with demo values.
- **Must not:** Render hard-coded sample metrics or claim healthy/current when the source has failed.
- **Verification:** API/client tests with successful, empty, stale, timeout, and error responses; dev-only integration check after GitOps review/sync.
- **Priority:** Required.

### AC-003: Public/private data separation

- **Scenario:** An anonymous request and an authenticated tailnet user access the app.
- **Action:** Request public status and detailed operations endpoints.
- **Expected:** Public response contains only the approved aggregate status and freshness fields; detailed data requires Tailscale access, valid Keycloak OIDC token, and the configured read-only group/role.
- **Must not:** Expose node/pod names, internal IPs/URLs, raw metrics, secrets, or admin UI links publicly; authorize a missing/invalid token or missing role.
- **Verification:** Automated allowlist and 401/403 tests; RBAC review; safe dev-only authorization check. Keycloak account assignment is a human-operated prerequisite.
- **Priority:** Required.

### AC-004: Least-privilege cluster integration

- **Scenario:** The dedicated live-data API runs with its service account.
- **Action:** Query the Kubernetes API and attempt prohibited access.
- **Expected:** Kubernetes RBAC grants only `get/list` on Nodes; the collector returns only node name/readiness/version. Workload, pod, and Argo status comes through read-only Prometheus queries limited to approved application namespaces.
- **Must not:** Read Pods, Deployments, Argo Application specs, or Secrets through the Kubernetes API; create/update/delete resources; exec into pods; or restart workloads. The public web deployment continues to mount no Kubernetes token.
- **Verification:** Manifest rendering/review plus `kubectl auth can-i` read-only checks in dev after explicit GitOps synchronization; no writes or destructive probes.
- **Priority:** Required.

### AC-005: Existing service contract and delivery gates

- **Scenario:** The new frontend and API are built by CI and the existing Jenkins pipeline.
- **Action:** Run current test/build/smoke and security gates.
- **Expected:** Existing machine endpoints retain their status codes and payloads; Python and frontend tests pass; the final image contains built frontend assets and no Node runtime.
- **Must not:** Change the CI/CD ownership boundary, deploy from the frontend build, or bypass signature/SBOM/scan gates.
- **Verification:** Python unit tests, frontend tests/build, Docker build/smoke, existing Gitleaks/Trivy checks, and rendered GitOps manifest validation.
- **Priority:** Required.

### AC-006: Public recruiter architecture explorer

- **Scenario:** An anonymous recruiter or hiring manager opens the public home page or `/architecture` on desktop or mobile.
- **Action:** Select a component in the public architecture explorer and follow its evidence link.
- **Expected:** The page shows an interactive, source-verified map of the app, CI/release artifact boundary, GitOps/Argo CD, Kubernetes platform, access controls, and observability path, with a concise explanation and public evidence links for the selected component.
- **Must not:** Require sign-in; present architecture as live resource health; expose node/pod names, internal IPs/hostnames, raw metrics, secrets, or admin URLs; or send requests to the private operations API.
- **Verification:** React tests for public-route availability, component selection, evidence links, and forbidden-field absence; Python test that the detailed cluster PNG is not served from the public asset route; manual browser review with 3D and fallback modes.
- **Priority:** Required.

### AC-007: Private reviewer service directory

- **Scenario:** An invited reviewer reaches the private operations view with a valid Keycloak token.
- **Action:** The dashboard API builds the response for that identity.
- **Expected:** It includes only HTTPS links configured for Argo CD, Jenkins, or Grafana when the user has that app's documented viewer group.
- **Must not:** Include the unfiltered operator Homepage catalog in the API response, return direct links to admin/no-login services, show a link to a service when the user has an elevated role instead of viewer-only access, or return internal links on public endpoints.
- **Verification:** Python API tests for group-gated link projection and URL validation; frontend tests for allowlisted link parsing and private-only display; Kustomize render of the inert API component. No live Keycloak changes or sync.
- **Environment/safety:** Link destinations are configured in the inert private API Deployment; user/group assignment and Tailscale ACLs remain human-managed.
- **Priority:** Required.

### AC-008: Operator Homepage link

- **Scenario:** An authorized reviewer opens the private operations view.
- **Action:** The dashboard API builds the response for that identity.
- **Expected:** It includes a Homepage link to the existing operator Homepage ingress at `https://homepage.lab.internal/` only for the existing private operations group; the link opens in a new tab.
- **Must not:** Return the link from public endpoints or treat the visible link as authorization. Each destination continues to enforce its own role.
- **Verification:** Python API tests for group-gated Homepage projection and exact HTTPS host (`homepage.lab.internal`, rejecting the retired reviewer-copy host); frontend tests for the allowlisted Homepage ID, label, and new-tab link; Kustomize render of the inert API Deployment.
- **Environment/safety:** The Homepage link uses the existing operator ingress; no separate reviewer copy is deployed. All checks are local renders/tests; no apply, Argo sync, Keycloak change, or Tailscale ACL change.
- **Priority:** Required.

## Planned file changes

### `mnmsw-api-spec`

- `[NEW]` `web/` — React/Vite/TypeScript source, route components, data client, visual components, tests, `package.json`, and lockfile.
- `[NEW]` `app/dashboard_api.py` (or equivalent isolated WSGI entry point) — read-only data/API logic and OIDC authorization; run only in the separate API Deployment, never in the public web process.
- `[MODIFY]` `app/main.py` — serve the React entry/assets and preserve machine routes; add only the sanitized public-status behavior if that boundary is approved.
- `[MODIFY]` `Dockerfile` — pinned Node build stage; copy compiled assets into Python runtime image.
- `[MODIFY]` `.github/workflows/app-ci.yaml`, `Jenkinsfile`, and test dependencies — run frontend tests/build without weakening existing checks.
- `[MODIFY]` `tests/test_app.py`, `openapi.yaml`, and `README.md`; `[NEW]` API authorization/data tests.
- `[NEW]` Public architecture model/explorer and tests; `[MODIFY]` public home and `/architecture` route to expose it. Stop serving the detailed internal cluster diagram from the public asset path.
- `[MODIFY]` `app/dashboard_api.py` and `web/src/OperationsDashboard.tsx` to expose a per-user viewer-link allowlist, including the group-gated `https://homepage.lab.internal/` Homepage link; `[MODIFY]` inert `mnmsw-k8s` API Deployment with private service URLs. The API returns only the exact-host Homepage link, not its catalog.
- `[MODIFY]` inert `mnmsw-k8s` API Deployment with `DASHBOARD_REVIEW_HOMEPAGE_URL=https://homepage.lab.internal/`; the API returns only the exact-host Homepage link after the group check, not its catalog.
- `[MODIFY]` CSP/security headers only as required by a local-bundle and OIDC/WebGL source audit; no broad third-party origins.

### `mnmsw-k8s`

- `[NEW]` `apps/mnmsw-api-spec/overlays/dev/dashboard-api/` — an inert component containing the separate API Deployment/Service and Tailscale route. It is deliberately not referenced by the active dev overlay until a signed image digest containing the API exists.
- `[NEW/MODIFY]` `platform/rbac/` and `platform/namespaces/ns-app-dev.yaml` — narrowly scoped read-only grants and private-CA trust for the API; no Secrets or write/exec permissions.
- `[MODIFY]` dev overlay activation patch — public API proxy and OIDC browser settings; do not activate until the image and Keycloak prerequisites are ready.
- `[MODIFY]` Argo environment definitions only as required to include the new resources.
- Keycloak public OIDC client and `platform-lab-ops-readonly` group setup is a human-approved prerequisite. Do not delete/recreate the existing realm or claim the current import will update it.

## Verification plan

| Criterion | Evidence | Environment/safety |
|---|---|---|
| AC-001 | Frontend test/build; local container; browser review and fallback checks | Local preview only |
| AC-002 | Mocked API tests; then data freshness/source check | No synthetic production values; live read-only check in dev only |
| AC-003 | Public-field allowlist; unauthenticated/unauthorized denial tests | Test tokens only; do not capture real tokens |
| AC-004 | Kustomize render, RBAC inspection, `auth can-i` | Dev only, read-only; no cluster writes |
| AC-005 | Python tests, Node tests/build, Docker smoke, Gitleaks/Trivy, existing CI | Existing CI; preserve all release gates |
| AC-008 | API/frontend tests; Kustomize renders of the reviewer copy, parent Application list, and inert API component | Local renders/tests only; no apply or sync |

## Activation prerequisites before enabling live access

1. The approved public allowlist is aggregate status plus `checked_at` only; no resource names, internal addresses, alerts, or raw metrics are exposed.
2. The approved group name is `platform-lab-ops-readonly`; the account owner must configure the public PKCE client/group mapper and assign authorized users. No user is granted access by this code.
3. A public hostname is still unsupplied, so public DNS/ingress remains unchanged. The Tailscale private host must be confirmed from the operator-generated name before registering the Keycloak redirect URI.
4. The inert dev API component can be activated only after a signed image digest containing the dashboard API exists and the reviewed RBAC/trust bundle changes are synchronized in the intended order.

Approval of this plan authorizes local code and reviewed GitOps-manifest work only. It does not authorize applying/syncing those manifests, changing live Keycloak, or deploying to production. The dashboard API component remains inert until its signed image is promoted; no cluster state has been changed.
