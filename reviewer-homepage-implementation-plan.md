# Reviewer Homepage link

**Status:** Approved — implemented and verified locally; not activated in the cluster
**Date:** 2026-12-20

## Goal

Let an authorized hiring manager open the existing operator Homepage ingress at
`https://homepage.lab.internal/` from the private reviewer view's "Continue into a service."
section.

## Decision

- The account owner directed the Homepage card to the existing operator Homepage ingress at
  `https://homepage.lab.internal/`.
- This supersedes the earlier filtered reviewer-copy approach. The separate
  `apps/homepage-reviewers` workload, its Tailscale-only ingress, and its manual-sync Argo
  Application were removed from the Kubernetes changes.
- The Homepage card remains gated by the existing `platform-lab-ops-readonly` Keycloak group.
  The API accepts only the exact `https://homepage.lab.internal/` host for the Homepage entry
  and rejects the retired reviewer-copy hostname.
- The operator Homepage catalog includes destinations without login or with admin-capable
  actions. Linking it is intentional under this decision; each destination still enforces its
  own access policy.

## Acceptance criteria

### AC-008: Operator Homepage link

- **Scenario:** An authorized reviewer opens the private operations view.
- **Action:** The dashboard API builds the response for that identity.
- **Expected:** It includes a Homepage link to `https://homepage.lab.internal/` only for the
  existing private operations group; the link opens in a new tab.
- **Must not:** Return the link from public endpoints or treat the visible link as
  authorization.
- **Verification:** Python API tests for group-gated Homepage projection and exact HTTPS host;
  frontend tests for the allowlisted Homepage ID, label, and new-tab link.

### AC-009: Destination permissions remain authoritative

- **Scenario:** A reviewer opens one of the linked destinations.
- **Action:** The destination authenticates the user.
- **Expected:** Argo CD, Jenkins, Grafana, and the operator Homepage continue to enforce their
  existing access controls.
- **Must not:** Treat a visible link as authorization or add write-capable permissions.
- **Verification:** Config review against existing role mappings; live sign-in/permission
  checks remain an account-owner task after an approved activation.

## Verification and stop condition

- Run Python and frontend tests, production build, and Kustomize renders.
- Stop after local tests/rendering and report prerequisites. Do not apply, sync, deploy, change
  Keycloak/Tailscale ACLs, or create a PR without separate authorization.
