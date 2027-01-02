# Production release and recovery runbook

This runbook covers the signed-image path from Jenkins to Argo CD. It is intentionally
operator-focused; credentials and private keys must remain in Jenkins or sealed secrets.

## Before starting

Confirm that the following Jenkins credentials exist and are healthy:

- `registry-push`: registry login for pushing and reading image signatures.
- `cosign-key`: signing key, password, and public key.
- `qa-cosign-key`: separate QA attestation key, password, and public key.
- `github-app`: App ID, installation ID, and private key for `mnmsw-k8s`.
- `sonarqube-mnmsw-sample-app`: project analysis token.
- `slack-ci-token`: notification credential.

Confirm that:

1. The CI tools and Jenkins controller image tags referenced by the platform repository
   have already been published to their public GHCR packages.
2. The Jenkins seed job is green and the application and delivery jobs use the current
   `main` branch definitions.
3. Argo CD is healthy and the `app-dev`, `app-staging`, and `app-prod` services answer
   their health endpoints.
4. Kyverno reports both `verify-mnmsw-api-spec-signature` and
   `verify-mnmsw-api-spec-qa-attestation` as ready. Do not promote if either policy is
   missing or not compiled, or if the Kyverno namespace does not contain the sealed
   `registry-pull` secret used to read private image signatures.

## Normal release

1. Run `mnmsw-api-spec` with `UP_TO=deliver` (the default) and `DELIVER_UP_TO=dev` for the
   first controlled rollout. One run does the source checks, tests, build, image scan,
   signature and the hand-over; leave `IMAGE_REF` and `IMAGE_TAG` empty (they are only
   for re-running a step on an image that is already built).
2. Confirm the image digest, Cosign signature, SBOM attestation, and Trivy results in
   the Jenkins build artifacts.
3. The dev promotion PR merges itself once its checks pass: the `promote-dev` workflow in
   mnmsw-k8s approves it only when it is exactly one digest line from the pipeline. If it is
   still open after a few minutes, read why in that workflow's run, then review the digest and
   pipeline URL and merge it, or close it to reject the promotion.
4. Confirm the dev service reports the promoted image tag at `/` and is healthy.
5. Run or continue delivery through staging (`DELIVER_UP_TO=qa`, or `mnmsw-api-spec-deliver`
   by hand with the same `IMAGE_REF` and `IMAGE_TAG` and `UP_TO=qa`). Merge the staging PR
   only after the dev digest and PR checks are correct.
6. Review the OpenAPI-aware ZAP HTML/JSON artifacts, confirm the staging service is
   healthy, and do the QA on staging.
7. Record the QA result: run `mnmsw-api-spec-signoff` with the image's `IMAGE_REF` and
   `IMAGE_TAG`. It refuses unless staging runs exactly that digest (in git and in the
   live service), asks a member of `jenkins-qa-approvers` to confirm in the job page, and stores a signed
    `qa-passed` attestation on the image digest in the registry using the separate QA key. It changes nothing in
   git or in the cluster.
8. Release: run `mnmsw-api-spec-release` with the same `IMAGE_REF` and `IMAGE_TAG`. This
   can be days after QA, even when staging already runs a newer build. It verifies the
   signature, the SBOM attestation and the QA sign-off (and refuses without them), waits
   for an approval in the job page by a member of `jenkins-release-approvers`, then opens
   a production PR; it does not merge that PR. Jenkins also lets any member of
   `jenkins-admins` answer either prompt, so the two approvals are only separate duties
   when the people answering them are not Jenkins admins.
9. Merge the production PR through normal branch protection and required checks.
10. Confirm Argo CD sync, the `/healthz` endpoint, the reported version, and application
    logs/metrics.

## Superseded or stuck delivery

Newer delivery builds abort older waiting delivery builds, and the same holds for the
sign-off and release jobs, each only for its own older runs: starting a release never
aborts a QA walk of a newer build. Before merging an older
promotion PR, check that its digest is still the intended release. The promotion script
closes open pipeline-owned PRs for the same environment when a newer promotion starts.

If a PR remains open after an aborted build:

1. Compare its digest with the current intended build.
2. Close it if it is stale; never merge it solely because Jenkins created it.
3. Start a new delivery from the intended signed image digest.

If an environment wait times out, inspect the PR state, Argo sync status, rollout events,
and the service-reported version before retrying. Do not increase the timeout blindly.

## Rollback

Rollback is a normal GitOps change, not a direct cluster mutation:

1. Identify the last known-good digest from the environment overlay history or Argo CD.
2. Open a PR restoring that digest in the affected overlay under
   `apps/mnmsw-api-spec/overlays/<env>/kustomization.yaml`.
3. Pass the same branch protection and review checks as a forward promotion.
4. After merge, confirm Argo CD sync, `/healthz`, and the reported version.
5. Keep the failed release's Jenkins artifacts and PR links attached to the incident.

## Security incidents and key rotation

- If the build signing key is exposed, stop promotions, rotate the sealed `cosign-key`,
  update the Kyverno public key policy, and verify an old image is rejected before resuming.
- If the QA signing key is exposed, stop releases, rotate `qa-cosign-key`, update the
  release verifier, and require new QA attestations for affected images.
- If the GitHub App key is exposed, revoke the installation credentials, reseal the
  replacement, and confirm old tokens cannot open or merge PRs.
- If the registry credential is exposed, revoke it and verify both image pull and push
  behavior with replacement credentials.
- Never paste credentials, tokens, private keys, or sealed ciphertext into Jenkins logs,
  Slack, PR comments, or this repository.

## Evidence to retain

For every production release retain the Jenkins build URL, image digest and tag, Trivy
results, SBOM, Cosign verification output, ZAP report, the QA sign-off (who confirmed and
which sign-off run, stored on the image), approval identity, dev/staging/production PR
URLs, and the final Argo CD sync result.
