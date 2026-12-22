# Changelog

Notable changes to this project are documented here. This changelog follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and release versions follow
[Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Add the machines and the network to `/architecture`. A stack at the top of the page runs from the invited device down to the
  one Dell PowerEdge R740 (outside, ways in, API front door, Kubernetes, Proxmox, hardware), joined by one flowing line, and its
  Kubernetes band links each capability to its row on the services map below. A "Who can do what" table gives the four
  Tailscale groups and their Kubernetes roles, as in the repository's `docs/rbac.md`. The rows were read from the running
  cluster and the tailnet on 2026-12-21, with no names or addresses. The HAProxy and Keepalived pair is the one row the public
  repositories do not document, and the page says so. That both machines are virtual machines, and that everything runs on
  one R740 (the model only, no specs), is the owner's word, and the page says that too. The map's old "Underneath" row is
  folded into the stack.
- Add a way to reach the owner. `content/profile.ts` now publishes the LinkedIn profile and an email address (the owner chose
  both on 2026-12-21; the phone number stays off the site, and a test fails if one appears). A "Get in touch" block ends
  `/about` (a booking row appears there when a link is added to `booking`), every page's footer links to it, and the
  Explore environment copy ends "No login? Ask for one", a mailto with the subject "Access to the live environment". The
  email address is now in the public bundle and will be scraped; use a dedicated address if that matters.
- Add `/resume`: the owner's resume as supplied, laid out in the site's page frame (a gold-tailed headline, a figures row,
  the summary, the three roles and the platform project as a ledger, skills by group, education). The phone number and the
  email address are left out; the address line reads "46 Lynn, Massachusetts" as the owner asked, and it is public in the
  bundle. The platform project links to the architecture map, About now goes on to the resume, and the resume goes on to
  Explore environment. The home page's own navigation gains the same link. Its wording is not checked against the cluster:
  the project's counts (33 Argo CD applications, 16 Helm charts, 72 pinned plugins) are the owner's.
- Add `/architecture`: the whole cluster drawn as one map, in seven layers (outside the cluster, build and deliver,
  ways in, trust and identity and policy, what runs, signals, state and recovery) over the Proxmox nodes. Four paths
  light up their lines (a commit's path, how a reviewer gets in, where signals go, where backups go); picking a box shows
  what it does, what it talks to, a limit where it has one (Vault has no consumers yet, the backup bucket shares the
  host, only the Linkerd demo namespace is meshed) and the file in the public repositories behind it. Each box carries a
  health dot from the public status feed, and none are drawn when the feed is down. On a phone the details come up as a
  sheet. Every box and line was read from the manifests, and the page says on which date.
- Add `/live`: a 3D view of the cluster drawn from the public status feed. Each application is a point, grouped by
  project, coloured by health and breathing when out of sync; drag to turn it, hover or focus to read a point. The
  same list is available as labelled buttons (the fallback where WebGL is missing, and the view on phones). If the feed
  cannot be reached it says so and draws nothing, not sample points. A "Go further" list links to the pipeline run, the
  refused deploy, the restore drill and the reviewer view, which stays tailnet-only behind Keycloak. The home page shows
  the same view above a link to this page.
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

- Stop the SonarQube stage failing with HTTP 401 (builds #29 to #31, 2026-12-22). The scanner's token lived in Jenkins'
  credential store, which only the SYSTEM identity can read, while a build looks a credential up as the job's identity,
  `mnmsw-ci` since the build-identity fallback of 2026-12-21. The scan pod now reads the token itself, as `SONAR_TOKEN`, from
  the Secret `jenkins-credentials` (key `sonarqube-token`) in the `ci` namespace, the way the Trivy stages read their server
  token. The Jenkins installation `SonarQube` still gives the scanner the server address. If the Secret is missing the scan
  pod does not start, instead of the scan failing late with 401.
- Stop the frontend tests failing in the Jenkins Test stage (build #28, 2026-12-22). Every page is code-split, so a test that
  renders one waits for its chunk, and on the stage's half-CPU pod that took longer than Testing Library's 1 s default wait:
  `src/App.test.tsx` and `src/main.test.tsx` found an empty page. The wait is now 10 s (`src/test/setup.ts`) and a test may
  run 30 s (`vite.config.ts`). A passing query still returns at once, so nothing gets slower when the page loads quickly.
- Serve `/hiring` from the Python app. It was in the React router and the navigation but not in the server's route
  list, so opening it directly or following the link returned 404.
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

- Final retouch after a page-by-page walk at desktop and phone size. The foot of every page now ends in a dusk horizon
  glow (the page's sky, turned over) above one line of text; blocks on the inner pages settle into place as they scroll
  into view (CSS view timelines, so browsers without them, and anyone who asks for less motion, simply see the block);
  the CI/CD belt's first card lines up with the page's text column instead of the window edge; the phone menu stacks its
  three links in one column; the last way on from `/live` is Explore environment instead of the reviewer overview.
  `/projects` and `/docs`, two short stub pages nothing linked to, now open the architecture map like `/work` does
  (`EditorialPage` is gone; `NotFoundPage` stays). The ScrollTide MCP tools were not connected in this session, so its
  public pages (sections, components) were used for pattern ideas only; nothing was copied from its paid prompts.
- Replace the home page with the Eagle hero and the platform's own sections under it. The hero is a six-second flight
  clip that freezes into its own last frame, a wordmark behind the bird, and two stepped cards, over the template's
  photographic scene; once the still shows, the pointer moves each layer a different distance and tips the scene a
  couple of degrees (not on touch, not with reduced motion). The words are this site's own and say only what other
  pages publish: the seven-node platform, 1 h 46 m from merge to staging for build 24, and a link beside each to the
  page that shows it. The navigation, both buttons, the proof line and both cards are real links. Below 1200 pixels the
  picture becomes a band above the text and the page scrolls, with the links behind a Menu button, so browser zoom
  works. The copy is light ink on a feathered dusk scrim; measured against a rebuilt copy of the finished frame, the
  headline is 3.8:1 or better (it is large text) and the paragraph 7.5:1 or better at 1200, 1280, 1440 and 1920 pixels
  wide. Nothing sits under the hero: the page ends where the picture does (an earlier version carried the six platform
  layers, the live cluster, a closing link and the footer below it; they were removed on request). The previous home page composition is still in the repository but no longer
  routed. The app now serves `.webm` and `.mp4` from `/assets/`, answers byte-range requests (Safari will not play
  video without them), and allows same-origin media in its Content-Security-Policy. The three fonts are served from
  the site, not from Google Fonts.
- Move every page onto one slate-dusk palette taken from the hero photograph (the near-black neutrals become slate;
  champagne gold stays the single accent), give inner pages the home page's brand lockup in the header and the same
  sky fading into the page behind the top of each one, and reduce the copy on the pages the home links to.
- Rebuild `/work` as three stacked panels that pin as you scroll, each with one large figure, and add a departures
  board of the run's stages (their times on split-flap tiles) to the top of `/ci-cd/run`. The board only restates the
  run's own steps; the refused step is flagged.
- Cut the navigation to four links (Architecture, About, Resume, Explore environment) and the footer to a name, the
  environment link and the source. Every page you reach from a link now has its own layout, sharing one headline,
  one idea and one link on: Kubernetes is a stack of slabs in depth, CI/CD a belt of steps that scrolls sideways,
  DevSecOps a line of gates, Observability a ring of what is healthy now over the five things that watch it, the
  inventory a wall of tiles by project, the restore drill four steps on a rail, the refused-deploy page four cards that
  dock or stop short, About three numbered lines. The long text of each stays on the page, behind a "+" that opens when
  the address points into it (so `#production-without-qa` still lands on its request). `/work` now shows the
  architecture map, and `/work/platform`, `/work/delivery` and `/work/observability` show the page that replaced each
  case study.
- Rebuild the reviewer entry as `/environment` ("Explore environment"; `/hiring` still works) from a "forged ring"
  product-hero template: a clip that plays once and settles into its last frame, a letter-by-letter headline, and the
  four services a reviewer can open (Argo CD, Jenkins, Grafana, Homepage) laid on the picture. Each opens the real
  service in a new tab, and the service asks for its own temporary Keycloak login; the page says the login is temporary
  and that the services load only from a device on the invited tailnet. The four addresses are the only private ones in
  the public bundle, which the public repositories already document; the Python suite now allows exactly those four and
  the sign-in host, and still refuses any other lab host, tailnet name or numeric address. The read-only reviewer
  overview (`/dashboard`) is linked inside the access disclosure. The template's product copy and figures are not used. The
  reviewer roles and boundaries stay on the page behind one disclosure. Below 900 pixels it stacks, with the picture as
  a band; with reduced motion it shows the still. The copy sits on a dark scrim on the left and bottom of the picture:
  behind the text, the 95th-percentile pixel of the final frame gives 11:1 or better, with single sparks excepted.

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

### Removed

- Remove the guided ten-step platform tour from `/architecture` (added in #97), with its scene, steps, styles and tests. The
  page now opens with the machines-and-network stack above the services map.
- Remove the Explore (`/explore`), Architecture (`/architecture`), Decisions (`/decisions`) and Engineering Journal
  (`/journal`) pages, the three case-study pages, the 3D architecture explorer, the journal entries and their Markdown
  renderer (`react-markdown`), and the two-, ten- and thirty-minute tours. The server now answers those four addresses
  with 404. Their write-ups remain in the public repositories (for example `docs/interview-decisions.md` in
  mnmsw-k8s). On the About page, the skills that pointed at them now point to the Kubernetes and CI/CD pages, or only
  to their files where no page of this site fits (incident analysis).

### Security

- Explicitly run the Jenkins controller image as the non-root `jenkins` user.
- Restrict Jenkins controller image publishing to builds from `main`; pull requests and non-main manual runs only build.
- Separate read-only verification from the job with package publishing permissions.
