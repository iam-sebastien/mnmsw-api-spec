# Platform Engineering Lab

A production-minded engineering portfolio with a private, live operations dashboard.
Current cluster state comes from read-only Kubernetes, Argo CD, and Prometheus integrations;
when a source is absent or stale, the site says so instead of displaying sample values.

## What this demonstrates

- GitHub Actions pull-request validation and weekly security rescans.
- Jenkins CI with Gitleaks, Trivy, SonarQube, tests, Kaniko, Nexus, CycloneDX and Cosign.
- Build-once, promote-by-digest artifact delivery to a separate CD repository.
- Kubernetes-native execution with ephemeral, bounded Jenkins agent pods.
- Kubernetes v1.34 on Proxmox virtual machines, Traefik ingress, Tailscale, Longhorn, and
  Prometheus, Loki, Tempo and OpenTelemetry for observability.

## The application

The browser receives a React/Vite application at `/`. Vite builds into the Python image;
Python WSGI remains the runtime and preserves the machine-readable CI contract. The public
web deployment has no Kubernetes token. A separate API workload performs narrowly scoped
read-only collection for the private operations dashboard.

| Endpoint | Purpose |
|---|---|
| `/` | Public Platform Engineering Lab portfolio with live aggregate status |
| `/architecture`, `/about`, `/resume`, `/environment`, `/live`, `/kubernetes`, `/kubernetes/inventory`, `/kubernetes/restore-drill`, `/ci-cd`, `/ci-cd/run`, `/devsecops`, `/devsecops/admission`, `/observability`, `/interview` | Public engineering pages; `/about` is the evidence route for recruiters and hiring managers, `/environment` (older address `/hiring`) puts the four reviewer services on one picture, each opening the real service behind its own Keycloak login (those four addresses are the only private ones in the public bundle), `/architecture` draws the whole cluster as one map, `/ci-cd/run` follows one real pipeline run from merge to staging, `/devsecops/admission` shows what the cluster's admission checks refused or warned about, `/kubernetes/inventory` lists every Argo CD application with its live sync and health, `/kubernetes/restore-drill` records Velero's first backup and restore, `/interview` asks the questions an interviewer would ask about the platform and answers each in the words of the page that already says it, with its sources, `/decisions` holds the decisions and the lab's limits; `/projects` and `/docs` remain as secondary pages |
| `/dashboard` | Operations interface; detailed data is available only on the Tailscale host after Keycloak authorization |
| `/portfolio`, `/security`, `/ops`, `/work`, `/projects`, `/docs`, `/hiring` | Aliases for `/`, `/devsecops`, `/dashboard`, `/architecture` (three) and `/environment` |
| `/api/version` | Immutable build identity for delivery verification |
| `/api/public/status` | Sanitized `healthy` / `degraded` / `unavailable` state and check time; in a live answer also each Argo CD application's name, project, namespace, sync and health states and sync setting, filtered by `app/public_inventory.py` in both the internal API and the public process |
| `/api/config` | Non-secret OIDC issuer and public client ID for the browser |
| `/healthz` | Liveness and readiness |
| `/metrics` | Prometheus-compatible counters |

The private API's `/api/ops/overview` requires a valid Keycloak access token and the
`platform-lab-ops-readonly` group. It is routed only through the Tailscale ingress. Jenkins
remains `unavailable` until a read-only API integration is configured; no credentials are
sent to the browser. The API caches a source snapshot for 10 seconds and limits each bearer
token to 30 private API requests per minute.

Inside the private reviewer view, Argo CD, Jenkins, and Grafana links are returned only when
Keycloak user-info includes their documented viewer groups (`argocd-readonly`,
`jenkins-readonly`, or `grafana-viewers`) and no elevated role for that service. The
Homepage card points to the operator Homepage ingress at `https://homepage.lab.internal/`
for `platform-lab-ops-readonly` users; its catalog includes destinations without login or
with write/admin actions. The account owner must invite reviewers to the tailnet and assign
`platform-lab-ops-readonly` plus any required service viewer groups; each destination still
enforces its own access policy. The public `/environment` view (older address `/hiring`) puts the four services on one picture, each opening the real service (which asks for its own Keycloak login), and explains the click path and role assignment, including the
destination-to-Keycloak-group matrix, elevated roles that suppress service cards, and the
Homepage and Jenkins boundaries, without publishing private hostnames or service links.

Before enabling private access, an account owner must configure the Keycloak `platform-lab`
public OIDC client with Authorization Code + PKCE (`S256`), disable direct access grants,
and add a `groups` user-info mapper. Add only approved users to
`platform-lab-ops-readonly`. Use the Tailscale-generated `platform-lab-ops` URL as the
redirect/web origin; no client secret is needed or accepted by the browser. The existing
`KeycloakRealmImport` does not reconcile changes to the already-created realm, so do not
assume an import edit configures the live client. The API denies access until the issuer,
client, group, and user assignment are present.

## Microservice boundaries

- **Web service:** serves the React bundle and the existing public/machine routes. It stays
  tokenless and returns only the approved public status summary.
- **Operations API:** a separate WSGI entry point, Kubernetes Deployment, and ClusterIP
  Service. It owns OIDC authorization, read-only data collection, its own health/resource
  limits, and the private Tailscale route. Kubernetes RBAC grants only read access to Node
  objects, and the collector exposes only node name, readiness, and kubelet version. Argo,
  workload, and pod state is read from Prometheus metrics, avoiding pod/deployment spec reads.
- The services share one signed image digest in this first slice to preserve the established
  CI→CD artifact contract, but run and scale separately. Splitting them into independently
  built/promoted images is a later microservice milestone once the release pipeline supports
  multiple artifacts.
- No shared database or mutable state is introduced; the API keeps only a short in-process
  snapshot cache.

## CI → CD boundary

![CI to CD boundary](docs/ci-to-cd-boundary-preview.svg)

CI produces a scanned, SBOM-backed and Cosign-signed image digest. The separate
[`mnmsw-k8s`](https://github.com/iam-sebastien/mnmsw-k8s) repository owns deployment,
environment promotion, Argo CD synchronization, admission and rollback.

![CD flow](docs/cd-flow.svg)

## Infrastructure where it runs

The platform runs Kubernetes on Proxmox virtual machines (three control-plane and four
worker nodes) with Tailscale access, Longhorn storage, Traefik ingress, and platform
observability. The public site's
Kubernetes, CI/CD, DevSecOps and Observability pages explain the source-verified delivery, runtime, and access
boundaries without publishing node identities, internal addresses, or live resource details.

## Local development

Run the site with hot reload on http://localhost:5173 (every route, served from `/`):

```bash
cd web
npm ci
npm run dev
```

The dev server proxies `/api/*` to the Python app on port 8080. Without it the live panels
say "unavailable"; they never show sample data. To run it, from the repository root:
`gunicorn --bind 127.0.0.1:8080 app.main:app`.

Check and build everything, then the image:

```bash
cd web
npm run lint
npm run typecheck
npm test
npm run build
cd ..
python3 -m unittest discover -s tests -t . -v
docker build --build-arg APP_VERSION=local --build-arg APP_RELEASE_VERSION="$(cat VERSION)" -t platform-engineering-lab .
docker run --rm -p 8080:8080 platform-engineering-lab
```

The Dockerfile repeats the frontend lint/test/build in a pinned Node build stage and copies only
the bundle into the Python runtime image. The final image contains no Node runtime. No
Kubernetes or Keycloak changes are performed by local builds; live integration resources are
managed through reviewed `mnmsw-k8s` GitOps changes.

## Frontend

React 19 with Vite, Tailwind CSS v4 (utilities only, no preflight) and shadcn/ui components
in `web/src/components/ui`. The visual effects are decorative and optional:

| Effect | Library | Where |
|---|---|---|
| Layer orbit | `@react-three/fiber` and `three` | Home hero |
| Gradient | `@shadergradient/react` | Home, closing section |
| Glass panels | `liquid-glass-react` | Status, fact and layer panels |
| Liquid-metal logo | Shader ported from [paper-design/liquid-logo](https://github.com/paper-design/liquid-logo) | Header and `/about` |

With reduced motion every effect holds still, and without WebGL each one falls back to plain
CSS or SVG. The gradient, glass and 3D views also stay static on small or low-memory devices,
and the layer orbit is drawn with CSS there. The orbit turns with its arrows, the layer names,
the arrow keys, a drag or swipe, and a sideways trackpad scroll.
The 3D code loads lazily and runs only while it is on screen, and nothing is fetched from
another host.

- **Liquid logo license:** the port is under the PolyForm Shield License 1.0.0, not this
  repository's license. Its terms ship with the code in
  `web/src/effects/liquid-logo/LICENSE`, and each ported file names its source commit.
- **ShaderGradient and three.js:** ShaderGradient 2.4.20 includes shader chunks that the
  pinned three.js no longer has, which left the gradient blank.
  `web/src/effects/shaderChunkCompat.ts` fills them in before the first frame.
- **Content:** the platform pages read `web/src/content/platform.ts`. Every statement there
  links to a file in the public repositories or was checked read-only against the cluster on
  the date in `VERIFIED_ON`. Tests fail if public
  content contains an internal hostname, an address or a node name.
