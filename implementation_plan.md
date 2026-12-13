# Production-readiness implementation plan

## Scope

Make the `mnmsw-api-spec` CI/CD path production-ready across this repository and its
GitOps platform repository, without weakening security gates or silently changing
deployment policy. Existing uncommitted changes in either repository must be preserved
and reviewed before integration.

## Acceptance criteria

- A clean full pipeline can build, scan, sign, deliver, and promote one image through
  dev and staging, pass the OpenAPI-aware ZAP scan, receive approval, and open the
  production pull request.
- A deliberately unsigned image is rejected by cluster admission before deployment.
- A deliberately vulnerable image fails the image gate.
- A failed promotion and a superseded delivery produce actionable notifications and do
  not leave an ambiguous deployment state.
- A rollback to the previous digest is tested and documented operationally.
- Jenkins, GitHub Actions, Kyverno, Argo CD, credentials, and registry assumptions are
  validated against the live cluster rather than only static source.
- Repository tests, workflow YAML, Dockerfiles, Kubernetes manifests, Kyverno policies,
  and image-tag references pass their focused validation checks.

## Planned changes

### `[MODIFY]` `Jenkinsfile`

- Keep immutable image references and security-context hardening.
- Publish and retain machine-readable test, coverage, SBOM, and scan artifacts.
- Make handoff status explicit and correlate the build with the delivery build.
- Add bounded retries only around transient registry/cluster operations.

### `[MODIFY]` `Jenkinsfile.deliver`

- Make delivery state and supersession safe: identify the active image, prevent stale
  promotion, and cleanly report or close superseded promotion pull requests.
- Add explicit failure/timeout handling for each environment and ZAP.
- Keep approval, signature verification, and promotion evidence attached to the build.

### `[MODIFY]` `jenkins/jobs.groovy` and `[MODIFY]` `jenkins/seed.Jenkinsfile`

- Make job trigger policy, permissions, retention, and concurrency explicit.
- Ensure the seed job is reproducible and cannot silently remove a live job without a
  visible review signal.

### `[MODIFY]` `.github/workflows/*.yaml` and `[NEW]` `.github/dependabot.yml`

- Keep pull-request gates and scheduled security rebuilds reliable.
- Verify action pinning, permissions, concurrency, artifact retention, and release
  behavior.

### `[MODIFY]` `images/*/Dockerfile`, `requirements-dev.txt`, and image metadata

- Keep base images, packages, Python dependencies, and tools reproducible.
- Ensure newly computed immutable tags are published before platform references change.

### `[MODIFY]` `README.md` and `[NEW]` operational runbook

- Document credentials, approvals, alerts, rollback, stuck promotions, key rotation,
  cache recovery, and the required order for publishing image tags and syncing Argo CD.

### `mnmsw-k8s` platform repository

- Validate and enable the Trivy cache PVC.
- Validate the Kyverno `ImageValidatingPolicy` against the installed Kyverno CRDs and
  live Cosign key.
- Add or verify production alerting for failed/stuck Jenkins delivery, Argo sync failure,
  admission denial, and application health.
- Test rollback and confirm application overlays remain digest-pinned.

## Verification sequence

1. Review the current dirty diffs in both repositories and reconcile conflicting edits.
2. Run focused local tests and static validation.
3. Build/publish the new immutable CI images.
4. Validate Jenkins seed and job configuration.
5. Execute a controlled dev-only delivery.
6. Execute staging promotion and ZAP validation.
7. Test unsigned-image admission denial.
8. Execute approval and production PR flow.
9. Perform and record rollback.
10. Review evidence and only then declare production readiness.

## Explicit limitation

The final acceptance criteria require access to the live Jenkins, registry, Argo CD,
Kyverno, and application environments. Static changes alone cannot prove production
readiness.
