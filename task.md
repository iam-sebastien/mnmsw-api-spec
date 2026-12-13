# Production-readiness execution checklist

- [x] Reconcile and inspect dirty changes in both repositories
- [x] Harden Jenkins build and delivery lifecycle
- [x] Harden GitHub workflows, image reproducibility, and dependency updates
- [x] Add and validate operational rollback/runbook guidance
- [x] Validate Kubernetes cache and signature-admission policy statically
- [x] Run focused tests, manifest checks, and tag consistency checks
- [x] Record live-validation limitations and remaining release actions

## Live validation status

- Static Kubernetes server-side dry-runs passed for the Trivy cache PVC and Kyverno policies.
- The live cluster does not yet contain `ci/trivy-cache` or `verify-mnmsw-api-spec-signature`; they require the GitOps changes to be merged and synchronized.
- A full Jenkins build/delivery/rollback run remains a release-gate action because Jenkins requires authenticated access and no local Docker daemon is available.
- The newly computed CI image tags must be published by GitHub Actions before the platform tag references are synchronized.
