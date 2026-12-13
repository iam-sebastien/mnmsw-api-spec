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
checks against the current base image and dependencies. `UP_TO` limits later Jenkins image and delivery stages; it does not
skip tests or source checks.

### End-to-end flow

The diagram below shows the two paths through the project: GitHub Actions provides the
automatic pull-request and scheduled checks, while Jenkins performs the manually
controlled signed release. Jenkins never changes the cluster directly; it proposes
GitOps pull requests, Argo CD applies merged changes, and Kyverno verifies the image
signature at admission.

```mermaid
flowchart LR
    DEV[Developer] --> PR[GitHub pull request]

    subgraph GHA[GitHub Actions: app-ci]
        GATE[Gitleaks\nTrivy source checks\nUnit tests + coverage]
        BUILD_TEST[Build runtime image\nSmoke test]
        IMAGE_TEST[Trivy image scan]
        GATE --> BUILD_TEST --> IMAGE_TEST
    end
    PR --> GATE
    IMAGE_TEST -->|pass| MERGE[Merge to main]

    subgraph JENKINS[Jenkins: controlled release]
        SEED[Seed job\nloads jobs.groovy]
        SOURCE[Source gates\nGitleaks + Trivy + SonarQube]
        KANIKO[Kaniko build\nregistry.lab.internal]
        SCAN[Trivy image scan\nCycloneDX SBOM]
        SIGN[Cosign sign + attest\nverify signature + SBOM]
        HANDOFF[Hand off signed\ndigest to delivery job]
        SOURCE --> KANIKO --> SCAN --> SIGN --> HANDOFF
    end
    MERGE -->|manual Jenkins run| SOURCE
    SEED -.-> SOURCE

    subgraph DELIVERY[Jenkins delivery job]
        VERIFY[Verify Cosign signature]
        DEVPR[Open dev GitOps PR]
        DEVWAIT[Wait for dev\nhealth + version]
        STAGEPR[Open staging GitOps PR]
        STAGEWAIT[Wait for staging\nhealth + version]
        ZAP[OWASP ZAP API scan\nusing openapi.yaml]
        APPROVE[Manual production approval]
        PRODPR[Open production GitOps PR]
        VERIFY --> DEVPR --> DEVWAIT --> STAGEPR --> STAGEWAIT --> ZAP --> APPROVE --> PRODPR
    end
    HANDOFF --> VERIFY

    subgraph GITOPS[mnmsw-k8s GitOps]
        DEVGIT[dev overlay]
        STAGEGIT[staging overlay]
        PRODGIT[production overlay]
        ARGO[Argo CD]
        DEVGIT --> ARGO
        STAGEGIT --> ARGO
        PRODGIT --> ARGO
    end
    DEVPR --> DEVGIT
    STAGEPR --> STAGEGIT
    PRODPR --> PRODGIT

    subgraph CLUSTER[Kubernetes cluster]
        APPDEV[dev service]
        APPSTAGE[staging service]
        APPPROD[production service]
        POLICY[Kyverno\nCosign admission policy]
        ARGO --> APPDEV
        ARGO --> APPSTAGE
        ARGO --> APPPROD
        POLICY -. verifies .-> APPDEV
        POLICY -. verifies .-> APPSTAGE
        POLICY -. verifies .-> APPPROD
    end

    classDef gate fill:#fff3cd,stroke:#b58105,color:#111;
    classDef security fill:#f8d7da,stroke:#a71d2a,color:#111;
    class GATE,IMAGE_TEST,SOURCE,SCAN,ZAP gate;
    class SIGN,VERIFY,POLICY security;
```

1. **test**: unit tests with coverage (`coverage.xml` is archived).
2. **build**: Kaniko builds the Dockerfile and pushes it to the registry in Nexus (`registry.lab.internal`), tagged
   `<VERSION>-<12-hex-commit>-<build number>`. If `UP_TO=build`, a missing registry credential permits only a local,
   non-pushed build.
   Requesting scan, sign, or delivery without the credential fails.
3. **scan**: Trivy scans the pushed image by digest, fails on every HIGH/CRITICAL finding (including unfixed findings),
   and writes its SBOM (CycloneDX).
4. **sign**: Cosign signs the image and attests the SBOM with a key held as a sealed secret, then verifies both.

Before the build, Gitleaks, Trivy and SonarQube always check the source.

5. **deliver** (`UP_TO=deliver`): hands the signed image to a second job, `mnmsw-api-spec-deliver`, which runs
   `Jenkinsfile.deliver`: it checks the signature again, opens a pull request in mnmsw-k8s that deploys the image digest
   to dev, waits until dev answers with the new version, does the same for staging (which only takes the digest dev runs),
    scans the documented routes in staging with OWASP ZAP using `openapi.yaml`, waits for a person to approve in Jenkins, then opens the pull request for production
   (which only takes the digest staging runs). Merging those pull requests is what deploys (Argo CD), so the cluster is
   never touched by the pipeline itself. `UP_TO` stops the delivery earlier: `dev`, `staging`, `zap`, `prod`.
   The GitHub App token helper is maintained in this repository (`scripts/github-app-token.sh`) and used by the GitOps wait
   script to refresh credentials during long promotion waits.

See the roadmap in mnmsw-k8s for the order and the reasons.

The operator procedure for releases, rollbacks, stuck promotions, and key rotation is
[`docs/runbooks/production-release.md`](docs/runbooks/production-release.md).

The delivery job verifies the Cosign signature before opening each promotion pull request. The `mnmsw-k8s` Kyverno
`ImageValidatingPolicy` repeats that verification at admission for the three application namespaces, so a later GitOps
change cannot deploy an unsigned `mnmsw-api-spec` digest.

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
