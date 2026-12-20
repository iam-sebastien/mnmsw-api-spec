# Platform Engineering Lab

A production-minded engineering portfolio with a private, live operations dashboard.
Current cluster state comes from read-only Kubernetes, Argo CD, and Prometheus integrations;
when a source is absent or stale, the site says so instead of displaying sample values.

## What this demonstrates

- GitHub Actions pull-request validation and weekly security rescans.
- Jenkins CI with Gitleaks, Trivy, SonarQube, tests, Kaniko, Nexus, CycloneDX and Cosign.
- Build-once, promote-by-digest artifact delivery to a separate CD repository.
- Kubernetes-native execution with ephemeral, bounded Jenkins agent pods.
- Proxmox HA, Kubernetes v1.34, Tailscale, Longhorn, NGINX ingress and observability.

## The application

The browser receives a React/Vite application at `/`. Vite builds into the Python image;
Python WSGI remains the runtime and preserves the machine-readable CI contract. The public
web deployment has no Kubernetes token. A separate API workload performs narrowly scoped
read-only collection for the private operations dashboard.

| Endpoint | Purpose |
|---|---|
| `/` | Public Platform Engineering Lab portfolio |
| `/projects`, `/architecture`, `/security`, `/observability`, `/journal`, `/docs` | React-rendered engineering sections with live aggregate status |
| `/ops` | Operations interface; detailed data is available only on the Tailscale host after Keycloak authorization |
| `/api/version` | Immutable build identity for delivery verification |
| `/api/public/status` | Sanitized `healthy` / `degraded` / `unavailable` state and check time only |
| `/api/config` | Non-secret OIDC issuer and public client ID for the browser |
| `/healthz` | Liveness and readiness |
| `/metrics` | Prometheus-compatible counters |

The private API's `/api/ops/overview` requires a valid Keycloak access token and the
`platform-lab-ops-readonly` group. It is routed only through the Tailscale ingress. Jenkins
remains `unavailable` until a read-only API integration is configured; no credentials are
sent to the browser. The API caches a source snapshot for 10 seconds and limits each bearer
token to 30 private API requests per minute.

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

The platform runs Kubernetes on a high-availability Proxmox foundation with Tailscale
access, Longhorn storage, NGINX ingress, and platform observability. The public site's
interactive architecture map explains the source-verified delivery, runtime, and access
boundaries without publishing node identities, internal addresses, or live resource details.

## Local development

```bash
cd web
npm ci
npm test
npm run build
cd ..
python3 -m unittest discover -s tests -t . -v
docker build --build-arg APP_VERSION=local --build-arg APP_RELEASE_VERSION="$(cat VERSION)" -t platform-engineering-lab .
docker run --rm -p 8080:8080 platform-engineering-lab
```

The Dockerfile repeats the frontend test/build in a pinned Node build stage and copies only
the bundle into the Python runtime image. The final image contains no Node runtime. No
Kubernetes or Keycloak changes are performed by local builds; live integration resources are
managed through reviewed `mnmsw-k8s` GitOps changes.
