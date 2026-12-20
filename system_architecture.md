# CI/CD architecture

The repository has two separate execution paths:

1. GitHub Actions validates pull requests and performs scheduled rebuild/scans without
   publishing the application image.
2. Jenkins performs the manually controlled release path: source gates, Kaniko build,
   digest-based Trivy scan, SBOM, Cosign signing, and asynchronous delivery.

Delivery is GitOps-only and is three separate jobs, so QA and production can be days
apart. `Jenkinsfile.deliver` verifies the signed digest, then uses the GitHub App through
`mnmsw-k8s/scripts/promote-image.sh` to open the dev and staging pull requests and runs
the ZAP scan. `Jenkinsfile.signoff` records that QA passed as a signed Cosign attestation
on the digest. `Jenkinsfile.release` verifies that attestation and opens the production
pull request. Argo CD applies only merged overlay changes. Kyverno's
`ImageValidatingPolicy` verifies the Cosign signature again at pod admission.

The Trivy cache is a disposable `ReadWriteOnce` PVC in the `ci` namespace. The source and
image scan stages run serially because the main Jenkins build disables concurrency.

Production changes must preserve these boundaries: Jenkins must not mutate the cluster,
promotion must remain digest-pinned, and signing/admission must use the platform Cosign
key. Changes to image build inputs require publishing the newly computed immutable tag
before updating the platform repository reference.

The reviewer Homepage card opens the existing operator Homepage ingress at
`https://homepage.lab.internal/`; it does not use a separate filtered copy. The operator
Homepage catalog includes admin-capable and unauthenticated destinations, so that link is
visible only after the private operations Keycloak group check and each destination still
enforces its own viewer role.
