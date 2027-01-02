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

## Frontend design system

`DESIGN.md` owns the visual direction. The frontend self-hosts Instrument Sans and
uses the pinned `motion` package for shared selection/hover feedback; its layout
features load asynchronously. The adapted 21st.dev-discovered components and their
licenses are recorded in `docs/ui-component-attribution.md`.

`SiteHeader` provides one responsive navigation: readable desktop links and a mobile
disclosure with Escape/focus return. Public pages retain the original route and data
boundaries. The existing six-layer 3D explorer keeps its keyboard, touch and fallback
behavior; redesign work changes its composition and controls, not its source facts.
