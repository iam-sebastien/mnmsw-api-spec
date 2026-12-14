# mnmsw-api-spec

## A production-minded DevSecOps reference implementation

A small WSGI service deliberately built to demonstrate the engineering around a modern
CI system: reproducible images, automated security gates, SBOMs, cryptographic signing,
artifact handoff, and Kubernetes-ready delivery.

The application is intentionally simple. The pipeline is the product.

| Route | Purpose |
|---|---|
| `GET /` | Service name and immutable build version |
| `GET /healthz` | Liveness and readiness probe |
| `GET /api/greet?name=Ada` | Validated example API endpoint |
| `GET /metrics` | Prometheus-compatible counters |

## Why this repository is interesting

- **Security is continuous:** Gitleaks, Trivy SCA, SonarQube SAST, image scanning, SBOM generation, Cosign signing and verification.
- **Build once, reuse the digest:** later scan, sign and handoff runs never rebuild the image.
- **Evidence-driven delivery:** JUnit, coverage, Trivy, CycloneDX and Cosign artifacts are retained.
- **Production boundaries are explicit:** this repository owns CI; the separate CD repository owns deployment and promotion.
- **Kubernetes-native execution:** Jenkins runs bounded, short-lived, non-root agent pods on the homelab cluster.
- **Reproducible infrastructure:** pinned base images, tool images, dependencies, plugins and registry digests.

## Architecture

### CI → CD boundary

![CI to CD boundary](docs/ci-to-cd-boundary-preview.svg)

A developer push opens a pull request, GitHub Actions validates it, Jenkins produces a
signed immutable artifact, and the artifact contract is handed to the separate CD
repository.

### Jenkins on the homelab cluster

![Jenkins architecture](docs/jenkins-architecture-preview.svg)

The Jenkins controller runs in the `ci` namespace on a **7-node homelab Kubernetes
cluster**. The Kubernetes plugin schedules short-lived agent pods across the worker
pool; the controller does not execute build workloads itself.
The controller schedules ephemeral agent pods; the agents run the actual CI tools. The
controller image contains the pinned Jenkins plugin set, and Job DSL is loaded from this
repository by the seed job.

### CD companion

![CD flow](docs/cd-flow-preview.svg)

The CD repository consumes the signed digest and owns GitOps state, Argo CD
synchronization, environment health, admission and rollback.

## CI flow

### GitHub Actions: automatic validation

Pull requests, pushes to `main`, and the weekly scheduled run execute:

1. Gitleaks secret-history scanning.
2. Trivy source SCA for vulnerabilities, Dockerfile misconfiguration and licences.
3. Python unit tests, coverage and JUnit XML.
4. Runtime image build and smoke tests for `/healthz`, `/` and `/api/greet`.
5. Trivy runtime-image scanning.
6. SemVer GitHub Release creation when `VERSION` changes on `main`.

### Jenkins: controlled artifact production

The Jenkins job is manually parameterized so the shared homelab disk is not overloaded:

1. Source gates: Gitleaks, Trivy and tests.
2. SonarQube SAST and quality gate.
3. `UP_TO=build`: Kaniko builds and pushes one immutable Nexus image.
4. `UP_TO=scan`: reuses `IMAGE_REF` and `IMAGE_TAG`, then scans that exact digest and creates a CycloneDX SBOM.
5. `UP_TO=sign`: reuses the same digest, signs and attests it with Cosign.
6. `UP_TO=deliver`: verifies the existing signature and hands the artifact contract to CD.

The build run archives `image-ref.txt` and `image-tag.txt`. Copy those exact values into
later Jenkins runs. No later stage rebuilds the image.

## Artifact contract

The CI handoff contains:

- immutable Nexus image digest;
- image tag and source build identity;
- Trivy source/image reports;
- CycloneDX SBOM;
- Cosign signature and SBOM-attestation verification;
- JUnit and coverage results;
- Jenkins and Slack build references.

## Local development

```bash
python3 -m unittest discover -s tests -t . -v
```

Run the service image locally:

```bash
docker build   --build-arg APP_VERSION=local   --build-arg APP_RELEASE_VERSION="$(cat VERSION)"   -t mnmsw-api-spec .
docker run --rm -p 8080:8080 mnmsw-api-spec
```

## Repository map

- `app/` — WSGI service implementation.
- `tests/` — unit and version validation tests.
- `Jenkinsfile` — CI artifact build, scan and signing pipeline.
- `Jenkinsfile.deliver` — transition-era delivery handoff path.
- `jenkins/` — Job DSL and seed pipeline.
- `.github/workflows/` — GitHub Actions validation and image workflows.
- `images/` — reproducible Jenkins controller and CI tools images.
- `scripts/` — image tags, GitHub App token and plugin-lock helpers.
- `openapi.yaml` — API contract used by the CD-side ZAP scan.

Operational recovery guidance is in [`docs/runbooks/production-release.md`](docs/runbooks/production-release.md).
The deployment repository is [`mnmsw-k8s`](https://github.com/iam-sebastien/mnmsw-k8s).
