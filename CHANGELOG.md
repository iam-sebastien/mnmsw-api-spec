# Changelog

Notable changes to this project are documented here. This changelog follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and release versions follow
[Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Add a guided platform tour to `/architecture`: ten steps that build one isometric picture of the lab, from the
  machine and the cluster through a request, a change built once and promoted by digest, the admission and secret
  controls, who can sign in, the observability stack and the backups, to the whole platform and its limits. Each step
  says in words what the picture shows, links the files that back it and the page that explains it. The step is kept
  in the address (`?tour=`), the arrow keys move between steps, movement stays under five seconds and stops with
  reduced motion, and phones get numbered markers with a written legend.
- Add the About, Kubernetes, CI/CD & GitOps, DevSecOps, Observability and Engineering Journal pages to the site, with
  copy checked against the public repositories and the running cluster. Journal entries are Markdown files. The
  operations interface moves to `/dashboard`; `/ops`, `/security` and `/portfolio` remain as aliases.
- Add the ShaderGradient hero, the liquid-metal logo (ported from paper-design/liquid-logo under the PolyForm Shield
  License 1.0.0, whose terms ship with it), Tailwind CSS and shadcn/ui components. Each effect has a static fallback.
- Redesign the home page: a 3D orbit of the platform's six layers (foundation, traffic, delivery, security, data,
  signals), each with its facts, page and source; one commit followed through the pipeline; the same digest promoted
  from dev to staging to prod; the four platform pages; what is public and what is private; recent journal entries.
  The orbit is drawn with CSS on small or low-memory devices and without WebGL, and holds still with reduced motion.
- Add a route through the lab for recruiters and hiring managers on `/about`: a thirty-second summary, a map from each
  skill to the page that explains it and the files that prove it, and tours for two, ten and thirty minutes.
- Add `/hiring`, the manager and recruiter view: curated public resources, the two- and ten-minute tours, and the
  invited reviewer path to the live operations view, role-scoped service cards and the Keycloak-gated Homepage card.
  It also lists each destination's required Keycloak groups, the elevated roles that suppress a service card, and
  the Homepage and Jenkins boundaries. It links only the same-origin reviewer route and publishes no internal
  hostnames or service links.
- Add the Decisions page (`/decisions`): eight decisions with what was chosen, what was turned down, why and what it
  costs, the smaller calls, where the lab stops, and what comes next, condensed from the GitOps repository's records.
- Add five incident write-ups to the journal, tagged Incident: etcd on slow disks and the stop line, Argo CD pruning
  its own defaults, load balancers without an address, a credential removed rather than guarded, and the first backup
  stalling the control plane.
- Add `/ci-cd/run`: one real run, CI build #24, followed from its merge to a scanned staging environment with the
  times and pull requests of each step, including the rollout Kyverno refused and its fix, the one-line promotions, how
  long each part took, why production has no image yet, and what changed since. Linked from CI/CD & GitOps, the home
  page's pipeline section and the About page.
- Add `/devsecops/admission`: four pods sent to the cluster as server-side dry-runs, with the cluster's own answers. The
  image staging runs is refused in production for lack of a signed QA attestation and admitted in dev; a privileged pod
  is refused by Pod Security; `nginx:latest` is admitted with five warnings. Also a table of every admission check on
  the application namespaces and what the demo does not prove. Linked from DevSecOps, the run page and the About page.
- Add `/kubernetes/inventory`: every Argo CD application with its live sync and health, grouped by project, with a
  note on states that are expected (production is Degraded until an image passes QA). `/api/public/status` now also
  lists the applications in a live answer, reduced by `app/public_inventory.py` to names and states (no revisions,
  repositories or servers); the internal API and the public process both apply the filter. Both need the new image.
- Add `/kubernetes/restore-drill`: Velero's first backup (app-dev's objects, 18 in 11 s) and its restore into a scratch
  namespace (11 objects in 16 s, Deployments at 0 replicas), with each object compared to the live one, what was left
  out and why, the two findings (a sealed secret cannot be read in another namespace; the namespace came back without
  its Pod Security labels), the manifests and the limits.
- Say that Velero's schedules are still paused where the site described Velero as backing up on its own.
- Share one evidence-link component and the facts, quoted-output and table styles across the record pages.
- Lint the frontend with oxlint in the image build.
- Start the CI job on a push to `main` through GitHub's webhook. Such a run has no person behind it, runs as the
  `mnmsw-ci` account and delivers to dev only; staging stays a person's decision.
- Bundle the GitHub plugin (and its `github-api` dependency) in the Jenkins controller image, so Jenkins can receive
  GitHub's push webhook at `/github-webhook/` and check its signature against a shared secret.
- Publish a GitHub release and `v<version>` tag when a changed SemVer reaches `main`.
- Bundle the Authorize Project plugin so the seed job can run its sandboxed Job DSL as a dedicated non-admin user.
- Add a canonical SemVer version in `VERSION` and expose it in the OCI image metadata.
- Test changes, build the runtime image, and smoke-test it on pull requests and pushes to `main`.
- Escape Prometheus label values in the application version metric.
- Add a portfolio front door: the home page opens with the lab's figures, selected work and a contact panel; `/work`
  lists three case studies (platform, delivery, observability), each on its own page under `/work/`; `/explore` walks
  the lab's four stops. Work, Explore and About lead the header, and the topic pages move into a Lab topics menu.
- Add a Skip to content link on every page, public and private, that moves keyboard focus past the header.

### Fixed

- Keep anchors and keyboard focus clear of the sticky header: one scroll offset on the page replaces the per-section
  offsets, so a jump to a section or Shift+Tab never stops under the header.
- Raise all text under 12px (labels, table headers, card numbers, notes) to 12px, and give header links a 44px hit area
  and evidence links a 24px one, without making the header taller.
- Fix the heading order on `/work` (case study titles are now h2 under the page's h1) and on `/journal` (a hidden
  heading names the entry list, so its titles no longer follow the h1 directly).
- Underline links inside running text (journal entries, the home page's pipeline section). Their gold was about 1.2:1
  against the surrounding text, so colour alone did not mark them as links. The current page in the header is also
  underlined now, not only lighter.
- The liquid-metal logo, in the header and on `/about`, plays for under five seconds and then holds still until pointed
  at or focused, instead of moving for as long as the page is open.
- On phones, running text is at least 16px. The base size there goes from 14px to 16px, and paragraphs, journal prose,
  decision fields, tables and card descriptions that set 12–15px are raised to match. Labels, notes, captions and code
  keep their sizes, and desktop is unchanged. Two 8px labels left over from the earlier pass are now 12px.
- CI Test stage: npm now works in an in-memory `/tmp` (node_modules and its cache never reach a disk), and only
  the built bundle is copied back. On disk it pushed control-plane IO wait from about 18% to 46% (build #27).
  The node container's memory goes from 512Mi to 2Gi to hold it.
- Frontend route test: each page heading may take up to 10 s, the test up to 2 minutes, so a slow CI node
  does not fail it (build #27).
- Site: links to a section of another page (such as `/decisions#limits` or a journal entry) now land on that section;
  the page is drawn by script, so the browser's own jump ran before the section existed.
- Site: on phones, the body of each row on the Kubernetes, CI/CD & GitOps, DevSecOps and Observability pages sat in
  the narrow number column; it now uses the text column.
- Site: the header no longer runs past the right edge between 900 and 1260 pixels wide; there it shows the round mark
  without the wordmark.
- Seed job: an apostrophe in the CI job's description ended its single-quoted Groovy string, so `jenkins/jobs.groovy`
  stopped compiling and no job was updated. Reworded, and a test now fails on any unbalanced single quote there.

### Changed

- CI Trivy scans run in client/server mode against the in-cluster Trivy server (mnmsw-k8s, `platform/trivy-server`),
  which keeps the vulnerability database (2 GB unpacked) in memory and downloads a new one daily. Builds never write it
  to disk: a download during build #22, Longhorn copying the cache volume in build #27, and the nightly refresh that
  replaced it each raised control-plane IO wait above 40% and left etcd unready. The scan pods lose the `trivy-cache`
  volume, keep `/tmp` in memory and authenticate with the `ci/trivy-server-token` secret. `scripts/trivy-db-check.sh`
  reads the server's `/version` and refuses an unreachable server, or a database that is missing, never completely
  downloaded or more than three days old.
- Move the architecture explorer to `/architecture` only, and the private operations link from the header to the
  footer; the header's one button now opens the source repository.
- Describe the ingress as Traefik and the cluster as Proxmox virtual machines; the site and README no longer claim
  NGINX or a high-availability Proxmox setup.
- Run the whole CI pipeline in one Jenkins run, as production CI does: source checks, tests, build, image scan, SBOM, signature,
  then the hand-over to `mnmsw-api-spec-deliver`. `UP_TO=deliver` is now the default, so a run nobody configured (a webhook, or
  Build Now) does all of it. Before, the build stage ran only with `UP_TO=build`, and an image needed three manual runs (build,
  sign, deliver), each repeating the source checks against the newest `main` rather than the image's commit. `IMAGE_REF` and
  `IMAGE_TAG` are now for recovery only, such as signing an image whose signing step failed: such a run reuses the image, builds
  nothing, and skips the source checks and tests, which passed in the run that built it. The job needs the seed job to run once
  for the new parameter order.
- Promote like production does: the build is qualified, signed off, and released as three separate jobs. `mnmsw-api-spec-deliver`
  now stops at QA (`UP_TO=qa`: dev, staging, the ZAP scan; `zap` is still accepted as its old name). The new
  `mnmsw-api-spec-signoff` records that QA passed as a signed `qa-passed` Cosign attestation on the image digest, after checking that
  staging runs exactly that digest. The new `mnmsw-api-spec-release` verifies the signature, the SBOM attestation and the
  sign-off, waits for an approval, then opens the production pull request, so production no longer depends on what staging runs
  at that moment. The build job's `DELIVER_UP_TO` no longer offers `prod`; the new jobs need the seed job to run once, and
  `iam-sebastien/mnmsw-k8s#140` (`promote-image.sh --qa-passed`) must be merged first.
- Send `Permissions-Policy` and the three cross-origin isolation headers (`Cross-Origin-Resource-Policy`,
  `Cross-Origin-Opener-Policy`, `Cross-Origin-Embedder-Policy`) with every response. The OWASP ZAP baseline scan in the
  delivery pipeline warns about each of them when they are missing, and a warning stops the delivery before production.
- Run source security checks on every Jenkins build and fail closed when scan, signing, or delivery prerequisites are
  missing.
- Use Jenkins' global SonarQube installation and project-scoped credential for analysis and quality-gate enforcement.
- Fail delivery on ZAP warnings or findings.
- Start every image tag with the SemVer from `VERSION`: `<VERSION>-<12 hex of the commit>-<build number>` (for example
  `0.1.0-c854ab69546e-11`, was `c854ab69546e-11`), still unique per build. The build's name in Jenkins shows the version
  too, and the delivery job accepts the new shape. The service's reported version is this tag, as before.
- Rename the service from `mnmsw-sample-app` to `mnmsw-api-spec`: the image name, the `service` field of the HTTP
  response, the Kubernetes Service address and the SonarQube project key. Nothing had been published under the old name.

### Fixed

- Fix the blank ShaderGradient: it includes shader chunks that the pinned three.js no longer has, now filled in
  before the first frame.
- Keep liquid-glass panels in their grid cell instead of offset by the library's centring.
- Sign and verify the image in the Cosign container. The first signing run stopped with `script.sh.copy: not found`
  because the scripts began with `#!/bin/sh`, and that image has no `/bin/sh`. The scripts now run with the `sh` that is
  found through PATH, and the signing script turns the shell trace off while it reads the key's password.
- Make the image scan pass without lowering the bar. The first full run failed on 56 HIGH findings (19 CVEs). The 8 that
  have a fix are fixed: the image now applies Debian's published security updates (OpenSSL, glibc, zstd) and no longer
  ships pip, setuptools and wheel (the bundled msgpack, urllib3 and setuptools). The 11 that Debian has not fixed yet
  are listed one by one in `.trivyignore.yaml`, each with a statement and an expiry date, and the image scan reads it.
- Check out this repository in the delivery pipeline. It skipped the checkout, so the stages that open the dev, staging
  and production pull requests could not find `scripts/github-app-token.sh` and failed before opening anything.
- Bundle the SonarQube Scanner plugin (`sonar`) in the Jenkins controller image. It had been installed by hand in the UI,
  and a controller start removes plugins that are not in `plugins.txt`, so the next run of the pipeline would have failed
  at `withSonarQubeEnv`.
- Pass the delivery depth from the build job to the delivery job. The hand-over passed only the image, so the delivery
  job used its own default (dev) and a delivery started by `UP_TO=deliver` never reached staging, the ZAP scan, the
  approval or production. The new build parameter `DELIVER_UP_TO` (default `prod`) sets it.

### Security

- Explicitly run the Jenkins controller image as the non-root `jenkins` user.
- Restrict Jenkins controller image publishing to builds from `main`; pull requests and non-main manual runs only build.
- Separate read-only verification from the job with package publishing permissions.
