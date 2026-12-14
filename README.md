# mnmsw-api-spec

A small HTTP service whose job is to be **built, scanned, signed and deployed** by the homelab's CI/CD pipeline
(Jenkins on the [mnmsw-k8s](https://github.com/iam-sebastien/mnmsw-k8s) cluster). The service itself is deliberately
plain: a WSGI application using only the standard library, served by gunicorn.

| Route | What it does |
|---|---|
| `GET /` | service name and version (`APP_VERSION`, set when the image is built) |
| `GET /healthz` | `ok`, for liveness and readiness probes |
| `GET /api/greet?name=Ada` | a greeting; `name` is 1-40 of letters, digits, space, `.`, `_`, `-`, anything else is a 400 |
| `GET /metrics` | request counters in the Prometheus text format |

Every response carries hardening headers (CSP, `nosniff`, `DENY` framing, no caching).

## Run the tests

```bash
python3 -m unittest discover -s tests -t . -v
```

With coverage (what the pipeline hands to SonarQube): `pip install -r requirements-dev.txt`, then
`coverage run -m unittest discover -s tests -t . && coverage xml`.

## Image

```bash
docker build --build-arg APP_VERSION=local --build-arg APP_RELEASE_VERSION="$(cat VERSION)" -t mnmsw-api-spec .
docker run --rm -p 8080:8080 mnmsw-api-spec
```

The base image is pinned by digest and the dependency install checks hashes. The container runs as uid 10001; with a
read-only root filesystem, mount an `emptyDir` at `/tmp` (gunicorn's heartbeat files). The image includes a
`/healthz` Docker healthcheck and Gunicorn shutdown/request timeout settings.

## Versioning and changelog

`VERSION` is the canonical SemVer 2.0.0 version for the next release and is validated by CI. Update it according to
the change's compatibility impact, and update the `[Unreleased]` section in [CHANGELOG.md](./CHANGELOG.md) in the
same change. When a version change reaches `main`, the release job in `.github/workflows/app-ci.yaml` runs after the
test-and-build job succeeds, then creates the `v<version>` Git tag and a GitHub Release with generated notes;
prerelease versions are marked as prereleases. The job only releases changed versions and never moves an existing tag.
The SemVer is stored as the OCI image's
`org.opencontainers.image.version` label; the app's reported `APP_VERSION` remains the unique commit/build identifier
used by the deployment pipeline.

## Pipeline

The `Jenkinsfile` is run by Jenkins on the homelab cluster. The `jenkins/jobs.groovy` file in this repository defines
the application jobs; a seed job in [mnmsw-k8s](https://github.com/iam-sebastien/mnmsw-k8s) loads those definitions.
The Jenkins application jobs are intentionally manual while the cluster's shared disk is being managed; they have no SCM
trigger. The `app-ci` GitHub Actions workflow is the automatic pull-request gate: it runs Gitleaks, Trivy dependency/build
checks, builds and scans the runtime image, and smoke-tests it without publishing. A weekly scheduled run repeats those
checks against the current base image and dependencies. `UP_TO` limits later Jenkins build, scan and signing stages; it does not
skip tests or source checks.

### End-to-end flow

This repository documents the complete boundary between CI and CD. The CI diagram comes
first: it shows how a developer push becomes a validated, scanned and signed artifact.
The CD diagram follows: it shows how the separate deployment repository consumes that
artifact and manages GitOps delivery.

![mnmsw-api-spec CI to CD boundary](docs/ci-to-cd-boundary-preview.svg)

The primary diagram shows the developer push, pull-request validation, Jenkins CI build,
security gates, signed artifact contract and handoff to the separate CD repository.

![mnmsw-api-spec CI/CD companion flow](docs/ci-cd-flow.svg)

## Infrastructure Where This Code Runs

The CI/CD platform runs on a 7-node Kubernetes v1.34 cluster hosted on a high-availability
Proxmox VE layer over Dell PowerEdge infrastructure, with Tailscale zero-trust access,
Longhorn storage, NGINX ingress and platform observability.

![Enterprise-grade Proxmox and Kubernetes homelab architecture](docs/cluster-architecture.png)
