# Platform Lab live dashboard execution checklist

Plan: [platform-lab-live-dashboard-plan.md](platform-lab-live-dashboard-plan.md)

- [x] Preserve the existing production-readiness `implementation_plan.md` and `task.md`.
- [x] Define source-bound dashboard API contracts and frontend routes from the approved plan.
- [x] Apply the supplied cinematic/editorial reference to Platform Lab content, without borrowing Astraea's fictional brand/content or adding fabricated imagery/data.
- [x] Add Python/API tests first for public status allowlisting, source failures, OIDC denial, and least-privilege reads.
- [x] Run targeted tests and record the intended RED result before production changes.
- [x] Add React/Vite UI tests first for live/loading/stale/unavailable states and accessible no-WebGL/reduced-motion fallback.
- [x] Install pinned frontend dependencies with a lockfile; adapt the liquid-logo demo treatment without importing its private Next.js app.
- [x] Implement isolated read-only dashboard API with caching/rate limits and a React client; keep public WSGI deployment tokenless.
- [x] Draft `mnmsw-k8s` manifests for a separate API workload, minimal RBAC, and Tailscale-only dev route. The dashboard component is intentionally not referenced by the active dev overlay until a signed image containing the API exists; do not apply or sync.
- [x] Integrate frontend build and tests with the existing Docker, GitHub Actions, and Jenkins gates without changing CI/CD ownership.
- [x] Run Python tests/coverage, frontend tests/coverage/build, local browser sanity checks, and GitOps renders/validation.
- [ ] Run the final image smoke test and Gitleaks/Trivy gates in CI; the local Docker daemon/buildx plugin is unavailable.
- [x] Record actual RED/GREEN evidence, coverage, and environment blockers in [platform-lab-live-dashboard-evidence.md](platform-lab-live-dashboard-evidence.md).

## Recruiter-facing public explorer follow-up

- [x] Add failing React/WSGI tests for the public architecture map, interactions, privacy allowlist, and removal of the detailed image from the public asset route.
- [x] Implement a source-verified interactive 3D architecture/CI-CD map on the public home and `/architecture` route, with keyboard/mobile/reduced-motion/no-WebGL fallbacks and GitHub evidence links.
- [x] Rebuild and verify Python/frontend tests, coverage, responsive/accessibility behavior, and ensure the private live dashboard remains gated and unchanged.
