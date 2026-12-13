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

The diagram below shows this repository's CI boundary: GitHub Actions provides the
automatic pull-request and scheduled checks, while Jenkins performs the manually
controlled build, security gates, SBOM generation and Cosign signing. The output is a
verified, immutable image digest and evidence bundle for the separate CD repository.
Environment deployment, promotion, Argo CD and admission belong to that CD system and
are intentionally not shown here.
controlled signed release. Jenkins never changes the cluster directly; it proposes
GitOps pull requests, Argo CD applies merged changes, and Kyverno verifies the image
signature at admission.

![mnmsw-api-spec production CI/CD flow](docs/ci-cd-flow.svg)

The diagram shows the developer push, pull-request validation, Jenkins CI build,
security gates, signed artifact contract and handoff to the separate CD repository.

![mnmsw-api-spec CI/CD flow](docs/ci-cd-flow.svg)

The broader flow is retained below as a companion reference while the CD repository is
being separated from this CI repository.

The source for this diagram is [`docs/ci-cd-flow.svg`](docs/ci-cd-flow.svg), so it can
be reviewed and updated alongside the pipeline.

1. **test**: unit tests with coverage (`coverage.xml` is archived).
2. **build**: Kaniko builds the Dockerfile and pushes it to the registry in Nexus (`registry.lab.internal`), tagged
   `<VERSION>-<12-hex-commit>-<build number>`. If `UP_TO=build`, a missing registry credential permits only a local,
   non-pushed build.
   A pushed build archives `image-ref.txt` and `image-tag.txt`; these are the immutable artifact coordinates for every
   later run. Requesting scan, sign, or delivery without the credential fails.
3. **scan**: Run again with the archived `IMAGE_REF` and `IMAGE_TAG`; Trivy scans that exact pushed image by digest,
   never rebuilding it. It fails on every HIGH/CRITICAL finding (including unfixed findings),
   and writes its SBOM (CycloneDX).
4. **sign**: Run with the same `IMAGE_REF` and `IMAGE_TAG`; Cosign signs that exact image and attests the SBOM with a key
   held as a sealed secret, then verifies both. A later `deliver` run only verifies the existing signature.

Before the build, Gitleaks, Trivy and SonarQube always check the source.

5. **handoff**: the CI contract is the signed image digest, image tag, CycloneDX SBOM,
   scan reports, test results and Cosign verification evidence. A separate CD repository
   will consume this contract for environment promotion and deployment. The existing
   `Jenkinsfile.deliver` path is a transition-era implementation and is intentionally
   outside the target CI diagram; it will be retired when the CD pipeline is ready.

The future CD repository owns environment promotion, deployment order, Argo CD and
cluster admission. This repository owns the CI artifact contract only.

The operator procedure for releases, rollbacks, stuck promotions, and key rotation is
[`docs/runbooks/production-release.md`](docs/runbooks/production-release.md).

The signed digest and Cosign evidence are handed to the CD system, which is responsible
for verifying the signature again before deployment and enforcing admission policy.

### Production deployment prerequisites

This repository cannot enforce Jenkins controller or cluster policy. Before using it for production, configure Jenkins
so only trusted, authorized users can change pipeline parameters, replay builds, or modify trusted pipeline code; keep
production secrets unavailable to untrusted pull-request builds; and protect the deployment repository's production
branch with required reviews and status checks. Keep the Job DSL sandbox enabled and run the seed job as a dedicated,
non-admin Jenkins identity. Back up the Jenkins controller and its credential configuration, and
monitor pipeline failures and deployed service health. Create the following Jenkins credentials before running the full
pipeline: `registry-push`, `cosign-key`, `github-app`, `sonarqube-mnmsw-sample-app`, and `slack-ci-token`; the first three
are sealed in `mnmsw-k8s`, while the latter two are Jenkins global credentials. The delivery job's approval and
pull-request flow do not replace those controller, branch-protection, backup, monitoring, or admission controls.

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
