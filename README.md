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

## CI pipeline

This repository owns CI: GitHub Actions validates pull requests and scheduled rebuilds,
while Jenkins runs the controlled release build. Both paths test the application; the
Jenkins path additionally builds, scans, signs and records the immutable artifact.
Deployment and environment promotion belong to the separate CD repository.

![mnmsw-api-spec CI pipeline](docs/ci-to-cd-boundary-preview.svg)

![mnmsw-k8s CD pipeline](docs/cd-flow.svg)

### CI artifact contract

A successful Jenkins build produces:

- an immutable Nexus image digest and its image tag;
- Trivy scan results and a CycloneDX SBOM;
- Cosign signature and SBOM-attestation verification;
- JUnit, coverage and build evidence artifacts for the CD handoff.

Build once with `UP_TO=build`, then reuse the archived `IMAGE_REF` and `IMAGE_TAG` for
`UP_TO=scan`, `sign` or `deliver`. Later runs never rebuild the image.

The release and recovery procedure is [`docs/runbooks/production-release.md`](docs/runbooks/production-release.md).

### Production prerequisites

Protect Jenkins parameters, replay and trusted pipeline code; keep production secrets
unavailable to untrusted builds; protect the CD repository's production branch; keep the
Job DSL sandbox enabled; and monitor Jenkins, Argo CD and service health. Required Jenkins
credentials are `registry-push`, `cosign-key`, `github-app`,
`sonarqube-mnmsw-sample-app` and `slack-ci-token`.

## Jenkins images and jobs

`images/ci-tools` builds the pinned tools image used by this repository's Jenkins pipelines. The
`ci-tools-image` workflow tests and publishes it to GHCR. Job definitions and seed pipeline live under `jenkins/`;
the Kubernetes deployment and cluster-specific sealed credentials remain in mnmsw-k8s.

## The Jenkins controller image

`images/jenkins-controller` builds the Jenkins controller of the homelab cluster: upstream Jenkins plus every plugin at
an exact version, installed at build time so a Jenkins start downloads nothing. `.github/workflows/jenkins-image.yaml`
builds it on every change and, on `main`, pushes `ghcr.io/iam-sebastien/jenkins-controller:<tag>`. The tag is a hash of the
Dockerfile and `plugins.txt` (`scripts/jenkins-image-tag.sh`), so it is known before the image exists and is never
overwritten. To change a plugin: `scripts/jenkins-plugin-lock.py > images/jenkins-controller/plugins.txt`, merge here and
let the workflow publish, then put the new tag in `platform/jenkins/values.yaml` of mnmsw-k8s by pull request and sync
the `jenkins` Application. `plugins.txt` is exempt from Gitleaks by path (`.gitleaks.toml`), because plugin names such as
`oic-auth` look like credentials; the workflow fails unless every line is a `name:version` pin.
