# Reviewer-safe Homepage copy

**Status:** Approved — implemented and verified locally; not activated in the cluster
**Date:** 2026-12-20

## Goal

Let an authorized hiring manager open a separate Homepage-style directory that contains only the verified Argo CD, Jenkins, and Grafana viewer destinations, without exposing the operator Homepage catalog.

## Scope

### In scope

- Add a separate, minimal Homepage deployment and config; leave the operator `homepage` instance and its catalog unchanged.
- Include only Argo CD, Jenkins, and Grafana links. Do not enable Kubernetes discovery, widgets, service-account token mounting, API credentials, or Homepage's operator catalog.
- Expose the reviewer copy only through a Tailscale Ingress with its own stable hostname. Do not add a Traefik/public ingress.
- Add a `Homepage` card to the authenticated private operations response/UI, gated by the existing `platform-lab-ops-readonly` check and pointing to the filtered copy.
- Keep each destination's own Keycloak viewer role as the enforcement point for app access.
- Add the reviewer Homepage Application as manual-sync GitOps configuration only. No `kubectl apply`, Argo sync, Keycloak change, Tailscale ACL change, or live role assignment.

### Out of scope

- Replacing or editing the operator Homepage catalog.
- Adding Homepage tiles for services beyond the verified Argo CD, Jenkins, and Grafana allowlist.
- Adding an OAuth proxy or Keycloak login to the Homepage copy itself; the copy contains only links and is reachable through the invite-only tailnet. Tailscale ACL ownership remains external to this code change.
- Activating the reviewer Homepage or dashboard API in the cluster.

## Discovered facts

- The live operator Homepage has broad Kubernetes read permissions and an unfiltered catalog containing admin-capable and no-login destinations. It must remain separate.
- The current Homepage deployment mounts a Kubernetes service-account token and uses cluster mode; the reviewer copy must not inherit either behavior.
- Live ingress discovery on context `homelab-ts` verified `argocd.lab.internal`, `jenkins.lab.internal`, and `grafana.lab.internal`. Jenkins' Tailscale ingress is for GitHub webhooks, not its UI; Grafana has no Tailscale UI ingress.
- The private operations API and `platform-lab-ops` Ingress are not present in the live cluster. The inert API Deployment currently uses a placeholder image digest.
- The existing app/repo worktrees have local uncommitted changes; the Kubernetes branch is eight commits behind `origin/main`.

## Assumptions

- The directory is safe to show to invited tailnet members because it contains only links, while application data/actions remain protected by destination-specific Keycloak roles.
- The Homepage copy can use a stable Tailscale hostname such as `reviewer-homepage.taila775f0.ts.net`; the link will be configurable so the operator can adjust it if the Tailscale controller reports another hostname.
- `platform-lab-ops-readonly` is the appropriate gate for the Homepage card in the private operations response.

## Acceptance criteria

### AC-008: Homepage card opens the reviewer-safe copy

- **Scenario:** A user passes private Keycloak authorization for the operations view.
- **Action:** The private API response is built for that user's groups.
- **Expected:** It includes a `Homepage` link to the configured reviewer-copy host; the browser opens it in a new tab.
- **Must not:** Return the Homepage URL from public status, expose the operator Homepage URL/catalog, or return the card to an unauthenticated/unauthorized request.
- **Verification:** Python API tests for group-gated projection and URL validation; frontend tests for parsing/rendering the new service ID and new-tab link; built-bundle privacy test.
- **Priority:** Required.

### AC-009: Reviewer Homepage contains only safe links and no cluster access

- **Scenario:** The reviewer Homepage component is rendered from its Kustomize overlay.
- **Action:** Render its manifests and inspect the generated config and workload permissions.
- **Expected:** The catalog contains only the three approved application links; the workload has no Kubernetes API token/RBAC, Kubernetes discovery, sensitive widgets, or secrets; only a Tailscale Ingress exposes it.
- **Must not:** Change the operator Homepage, expose an HTTP/Traefik/public ingress, or include admin/no-login tiles.
- **Verification:** `kubectl kustomize` render of the reviewer component and parent Application list; static checks for exact service catalog, no token mount/RBAC, and Tailscale-only ingress.
- **Environment/safety:** Local manifest rendering only; no apply or sync.
- **Priority:** Required.

### AC-010: Destination permissions remain authoritative

- **Scenario:** A reviewer opens one of the three application links.
- **Action:** The destination authenticates the user.
- **Expected:** Argo CD, Jenkins, and Grafana continue to enforce their documented viewer groups; the Homepage copy does not proxy or grant application access.
- **Must not:** Treat a visible link as authorization or add write-capable permissions.
- **Verification:** Config review against the existing Argo CD/Jenkins/Grafana role mappings; live sign-in/permission checks remain an account-owner task after an approved GitOps activation.
- **Priority:** Required.

## Planned file changes

### `mnmsw-api-spec`

- `[MODIFY]` `app/dashboard_api.py` — add a group-gated Homepage link using a configured, validated Tailscale origin.
- `[MODIFY]` `web/src/api/ops.ts`, `web/src/OperationsDashboard.tsx`, and tests — allowlist/render the new Homepage entry.
- `[MODIFY]` README and live-dashboard evidence — document the filtered copy and its non-authorizing role.

### `mnmsw-k8s`

- `[NEW]` `apps/homepage-reviewers/` — separate pinned Homepage workload, minimal config, ClusterIP Service, and Tailscale-only ingress; no service account token, RBAC, or credentials.
- `[NEW]` `clusters/homelab/apps/reviewer-homepage.yaml` and `[MODIFY]` `clusters/homelab/apps/kustomization.yaml` — register a manual-sync Argo Application.
- `[MODIFY]` inert dashboard API Deployment env — configure the reviewer Homepage URL.

## Verification and stop condition

- RED/GREEN tests for API group gating and frontend allowlist/rendering.
- `npm test -- ops.test.ts OperationsDashboard.test.tsx`, full frontend coverage/build, and Python API tests.
- `kubectl kustomize apps/homepage-reviewers/overlays/prod` and `kubectl kustomize clusters/homelab/apps`.
- Stop after local tests/rendering and report prerequisites. Do not apply, sync, deploy, change Keycloak/Tailscale ACLs, or create a PR without separate authorization.
