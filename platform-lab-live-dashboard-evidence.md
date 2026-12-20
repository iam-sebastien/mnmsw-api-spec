# Platform Lab live dashboard verification evidence

Date: 2026-12-19

Scope: local app worktree `feat/platform-lab-content-pages` and the separate local
`mnmsw-k8s` worktree `feat/platform-lab-live-dashboard`. No push, merge, apply, Argo
sync, production deploy, or live Keycloak change was performed.

## TDD evidence

- The implementation history contains test-first checkpoints, including `7492605`
  (private API boundary tests before `3a4b728`), `72a653c` (live source tests before
  `7feb9f5`), and the UI/accessibility fallback tests before their implementations.
- RED replay: checked out test-only commit `7492605` in a temporary detached worktree
  and ran `python3 -m unittest tests.test_dashboard_api`. It failed at import as
  expected because `app.dashboard_api` did not exist yet (`ImportError: cannot import
  name 'dashboard_api' from 'app'`). This demonstrates the pre-implementation RED
  state; the test methods could not run until the module was implemented.
- GREEN: the current implementation passes all 58 Python tests and all 37 frontend
  tests. The temporary RED worktree was removed after the replay.

## Local checks

| Check | Result |
|---|---|
| `npm ci` | Passed; 138 packages installed, npm reported 0 vulnerabilities. npm noted the `fsevents` install script was not approved; install completed successfully. |
| `python3 -m coverage run --branch --source=app -m unittest discover -s tests -t .` | Passed: 58 tests. |
| Python branch coverage | Passed: 88% total; `dashboard_api.py` 88%, `live_sources.py` 87%, `main.py` 89%. |
| `npm run test:coverage` | Passed: 10 files, 37 tests; statements 88.33%, branches 81.89%, functions 93.50%, lines 96.44%. |
| `npm run build` | Passed, including `tsc --noEmit`; Vite 8.4.4 produced the bundle. |
| `python3 -m compileall -q app` | Passed. |
| Workflow/OpenAPI YAML parse and `git diff --check` | Passed. |
| Kustomize renders | Passed for the active dev overlay, inert dashboard API component, RBAC, and namespaces. The active dev overlay still does not include the dashboard API component. |
| Targeted source scan | No matches for common API-key/PEM private-key patterns or frontend `console.log`/`debug`/`info` calls; this does not replace the pending Gitleaks gate. |

The rendered `platform-lab-api-node-reader` ClusterRole grants only `get` and `list`
on `nodes`; it has no pod/deployment/secret permissions or write verbs. The dashboard
component uses the separate API service and Tailscale ingress, and its image digest is
still a placeholder. It remains inert and was not applied or synced.

The Python/frontend suites cover public status allowlisting, private API auth and group
authorization, unavailable/stale states, reduced-motion/no-WebGL/mobile fallbacks,
keyboard and pointer/trackpad topology controls, and the public-process 404 boundary for
the private API route. A prior local browser preview of `/`, `/projects`, and the
public-host `/ops` gate reported no console errors; the later lazy-load adjustment was
verified by the current frontend tests and build.

## Outstanding gates and blockers

- A local image build/smoke test was not possible: Docker has no running daemon and the
  buildx plugin is unavailable. The image smoke test and Gitleaks/Trivy gates remain
  pending the existing CI pipeline; no CI result is claimed here.
- Jenkins was not run because its read-only integration credential is not configured.
- Vite reports the lazy `TopologyCanvas` chunk at 1,157.08 kB minified (287.23 kB gzip),
  above its 500 kB advisory threshold. It is loaded only for the private topology when
  WebGL is available and reduced motion is off; public pages and fallback paths do not
  load it.
- Private live access still requires a signed image containing `app.dashboard_api`,
  reviewed GitOps synchronization, and account-owner Keycloak client/group/user setup.
  No public hostname was supplied; DNS/ingress remains unchanged.

**Conclusion:** local tests, coverage, build, and manifest rendering pass. This is ready
for human review, not for private API activation or release until the outstanding CI,
identity, artifact, and GitOps prerequisites are satisfied.

## Follow-up: public recruiter architecture explorer

Date: 2026-12-20

### TDD and browser evidence

- RED: the new React route/component tests initially failed because the public explorer did
  not exist. The WSGI privacy test also failed with `200 OK` for
  `/assets/cluster-architecture.png`, confirming the detailed image was publicly served.
- RED: browser preview showed a blank ShaderGradient scene and repeated
  `THREE.WebGLProgram: Can not resolve #include <cube_uv_reflection_fragment>` errors.
- GREEN: the public map now uses standard React Three Fiber `Canvas` with CSS gradient
  background. The incompatible ShaderGradient package was removed; the Paper shader logo
  remains. Browser preview of `/architecture` returned 200, displayed the 3D delivery/runtime
  network, had no console errors, and component-picker selection updated the details panel.
- Privacy: the detailed architecture PNG was removed from the public asset bundle and docs;
  `/assets/cluster-architecture.png` now returns 404. The public map contains no node/pod
  identifiers, internal addresses, raw metrics, or private API calls.

### Verification

| Check | Result |
|---|---|
| `npm ci` | Passed; 137 packages installed, 0 audit vulnerabilities. Optional `fsevents` install-script warning remains. |
| `npm run build` | Passed, including `tsc --noEmit`. |
| `npm run test:coverage` | Passed: 13 files, 44 tests; statements 87.92%, branches 81.51%, functions 92.30%, lines 94.98%. |
| Python tests/coverage | Passed: 59 tests; overall app coverage remains 88%. |
| Manual browser review | `/` and `/architecture` expose the public explorer; component selection works; no WebGL console errors. `/ops` remains private-host/Keycloak gated. |

The production bundle still has an advisory chunk of 916 kB minified (241 kB gzip),
deferred until the architecture map approaches the viewport; reduced-motion, mobile,
low-memory, and no-WebGL paths retain the accessible diagram/component-picker fallback. GitHub evidence
links use public repository paths; this local branch has not been pushed, so those links
will show the current implementation only after it is published.

## Follow-up: invite-only reviewer service directory

Date: 2026-12-20

### Scope and TDD evidence

- The authenticated private API now returns only Argo CD, Jenkins, or Grafana links when the
  matching Keycloak viewer group is present and the user has no configured elevated group
  for that service. The API validates the exact HTTPS host for each ID; the client accepts
  only known service IDs and HTTPS links. The operator Homepage catalog is not exposed.
- RED: the API test for a mismatched `.lab.internal` service host returned the configured
  wrong-host Argo CD link instead of `[]`. The frontend parser test also returned a mismatched
  same-domain link and inherited `toString` ID as a reviewer link.
- GREEN: targeted Python viewer-group/host tests passed (4 tests); frontend API and dashboard
  tests passed (8 tests). The public-status test now includes a synthetic reviewer link and
  proves the public projection still returns only aggregate status and freshness.

### Verification

| Check | Result |
|---|---|
| `python3 -m coverage run --branch --source=app -m unittest discover -s tests -t .` | Passed on current `origin/main`: 80 tests. Total application coverage 88%; `dashboard_api.py` 88%, `live_sources.py` 87%, `main.py` 89%, `public_inventory.py` 100%. |
| `npm run test:coverage` | Passed: 46 files, 280 tests; statements 96.04%, branches 89.07%, functions 96.84%, lines 98.26%. |
| `npm run build` / `npm run lint` | Passed, including `tsc --noEmit` and `oxlint --deny-warnings`. Vite retains the existing chunk-size advisory (~742 kB minified / 187 kB gzip Three.js chunk). |
| `kubectl kustomize apps/mnmsw-api-spec/overlays/dev/dashboard-api` | Passed. The rendered private Tailscale ingress and exact service URL variables remain in the inert component; no apply or sync was run. |
| `git diff --check` | Passed in both worktrees. |
| Public response and bundle privacy | Passed: public status drops reviewer links; built frontend assets contain no Argo CD, Jenkins, Grafana, or Homepage internal service hostnames. |
| Local browser smoke | WSGI preview returned 200 for `/` and `/ops`; the public `/ops` view displayed the Tailscale-only host gate, emitted no private API request, and had no console errors or failed network responses. At 1440, 768, and 375 px, the browser reported no document-width overflow. Keyboard Tab reached the home link with a visible browser focus outline. |

The reviewer directory itself was not tested against a live Tailscale/Keycloak identity;
its authenticated link rendering is covered by React tests. No axe-core runner or committed
visual baseline is available, so automated accessibility and visual-diff results are not
claimed. The same local browser review exposed a separate existing mobile issue: the public
landing hero is visibly clipped at 375 px despite no document-width overflow. It is outside
this reviewer-directory change and remains a follow-up.

The `mnmsw-k8s` manifest changes are reviewed through a separate pull request against
`origin/main`. Service viewer-group assignment, Tailscale invitations/ACLs, Keycloak
configuration, signed-image promotion, and the destination applications' live role
enforcement remain account-owner/deployment prerequisites.

## Follow-up: filtered reviewer Homepage copy

Date: 2026-12-20

### TDD evidence

- RED: the new Python API test expected a `homepage` reviewer link for
  `platform-lab-ops-readonly`, but the response returned `reviewer_links: []`. The React
  dashboard test could not find the `Open Homepage` link, and the parser test dropped the
  new `homepage` service ID.
- GREEN: the API now returns the Homepage link only for the required operations group and
  only when `DASHBOARD_REVIEW_HOMEPAGE_URL` is an HTTPS origin on the exact
  `reviewer-homepage.taila775f0.ts.net` host. The client recognizes the allowlisted
  `homepage` ID and renders it as a new-tab card labeled as the curated reviewer directory.

### Verification

| Check | Result |
|---|---|
| `python3 -m coverage run --branch --source=app -m unittest discover -s tests -t .` | Passed on current `origin/main`: 80 tests. Total application coverage 88%; `dashboard_api.py` 88%, `live_sources.py` 87%, `main.py` 89%, `public_inventory.py` 100%. |
| `npm run test:coverage` | Passed: 46 files, 280 tests; statements 96.04%, branches 89.07%, functions 96.84%, lines 98.26%. |
| `npm run build` / `npm run lint` | Passed, including `tsc --noEmit` and `oxlint --deny-warnings`; Vite retained the existing chunk-size advisory (~742 kB minified / 187 kB gzip Three.js chunk). |
| `kubectl kustomize apps/homepage-reviewers/overlays/prod` | Passed. The rendered workload has no ServiceAccount, RBAC, secret reference, Kubernetes discovery config, or widgets; it sets `automountServiceAccountToken: false`, mounts only the three link config files, and is exposed only through the Tailscale Ingress. The image digest matches the operator Homepage's pinned digest. |
| `kubectl kustomize clusters/homelab/apps` | Passed. Both the operator `homepage` Application and the manual-sync `reviewer-homepage` Application render; the operator component is unchanged. |
| `kubectl kustomize apps/mnmsw-api-spec/overlays/dev/dashboard-api` | Passed. The inert API Deployment includes the reviewer Homepage URL alongside the three service URLs and retains its placeholder digest. |
| `git diff --check` | Passed in both worktrees. |

### Safety and remaining prerequisites

The reviewer Homepage has only the three approved links and is reachable only over
Tailscale; it is deliberately not behind Keycloak, so destination applications remain the
authorization boundary for viewer access. No manifest was applied, no Argo Application was
synced, and no Keycloak, Tailscale, or live role configuration was changed. Live sign-in
and permission enforcement at each destination remain account-owner/deployment tasks, and
Jenkins/Grafana still lack Tailscale UI ingresses for access outside the LAN. The inert
dashboard API and its RBAC/trust changes remain pending a signed image, Keycloak setup,
review, and approved synchronization.
