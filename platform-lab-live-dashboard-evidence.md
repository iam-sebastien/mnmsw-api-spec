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
