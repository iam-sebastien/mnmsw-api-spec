# Platform Engineering Lab

A production-minded engineering portfolio running on a seven-node Kubernetes homelab.
The application is intentionally small; the platform around it demonstrates how I build,
secure, observe and operate software.

## What this demonstrates

- GitHub Actions pull-request validation and weekly security rescans.
- Jenkins CI with Gitleaks, Trivy, SonarQube, tests, Kaniko, Nexus, CycloneDX and Cosign.
- Build-once, promote-by-digest artifact delivery to a separate CD repository.
- Kubernetes-native execution with ephemeral, bounded Jenkins agent pods.
- Proxmox HA, Kubernetes v1.34, Tailscale, Longhorn, NGINX ingress and observability.

## The application

The browser receives the portfolio at `/`. The machine-readable CI contract remains
available at `/api/version`; `/healthz` and `/metrics` support Kubernetes operations.

| Endpoint | Purpose |
|---|---|
| `/` | Public Platform Engineering Lab portfolio |
| `/api/version` | Immutable build identity for delivery verification |
| `/healthz` | Liveness and readiness |
| `/metrics` | Prometheus-compatible counters |

## CI → CD boundary

![CI to CD boundary](docs/ci-to-cd-boundary-preview.svg)

CI produces a scanned, SBOM-backed and Cosign-signed image digest. The separate
[`mnmsw-k8s`](https://github.com/iam-sebastien/mnmsw-k8s) repository owns deployment,
environment promotion, Argo CD synchronization, admission and rollback.

![CD flow](docs/cd-flow.svg)

## Infrastructure where it runs

The platform runs on a seven-node Kubernetes v1.34 cluster hosted on a high-availability
Proxmox VE layer over Dell PowerEdge infrastructure, with Tailscale zero-trust access,
Longhorn storage, NGINX ingress and platform observability.

![Enterprise-grade Proxmox and Kubernetes homelab architecture](docs/cluster-architecture.png)

## Local development

```bash
python3 -m unittest discover -s tests -t . -v
docker build --build-arg APP_VERSION=local --build-arg APP_RELEASE_VERSION="$(cat VERSION)" -t platform-engineering-lab .
docker run --rm -p 8080:8080 platform-engineering-lab
```
