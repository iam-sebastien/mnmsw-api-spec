# Changelog

Notable changes to this project are documented here. This changelog follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and release versions follow
[Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Add a small lit 3D object beside each row of the home page's ledger, each built from the numbers on its own row: a ship's wheel
  with one spoke and knob for each of the 7 nodes (3 control planes in brass, 4 workers in steel), a stopwatch at 1 hour 46 minutes,
  a plate with four locks of which 2 are red for refused, a tower for each of the 3 signals, the wire globe for the live cluster
  and two stacks of discs for the restore drill (the original in steel, the restored copy in brass). Moving over a row turns its
  object to follow the pointer and keeps it slowly turning; leaving lets it come home by the short way round. Tab turns it too,
  so keyboard focus is not left out. One graphics context serves all six, only rows on screen are drawn, and nothing is drawn once
  every object is at rest. The objects are decoration (`aria-hidden`), the words and links are unchanged, and the objects are off
  on a phone (700px and under), on a slow connection or low memory, with no WebGL and after a lost context: the rows are then
  exactly the plain ledger. With reduced motion the object is one composed pose that does not turn. They load as a separate
  3.6 kB (gzip) chunk after the page is up and share the 3D library with the cluster scene.
- Add a small "Scroll" and a chevron at the foot of the home page's first screen, there until the first scroll and gone with it (and
  not drawn at all without the flight: reduced motion, no graphics). It arrives a moment after the headline and its chevron bobs
  slowly, both only for motion that was not turned down.
- Add a one-line note under the cluster that says what the translucent pane is, "The pane marks where solid points become wire."
  It is there while the pane is, and in the still pose with reduced motion.
- Add a footer scrim and a test that holds it: the footer's text stays above 4.5:1 over even a white sky.
- Add a short arrival to the home page headline: its three lines come in one after another, each rising a little and fading in
  110 ms after the one above. It is the same single heading to a screen reader, it only fades on a narrow screen, and with reduced
  motion it is simply there.
- Add a fade between pages. Every link is a full page load, so this uses the browser's own cross-document view transitions, with
  no script: the page being left fades out over 170 ms and the new page's content fades in over 260 ms. A browser without view
  transitions, and anyone who asked for reduced motion, loads the page as before. The opt-in is inline in the HTML head on
  purpose: in the stylesheet the browser decided before it had been applied, dropped the transition and logged an uncaught
  error on every page change. Checked in a browser against the real app with its real security headers: the transition runs and
  the console stays empty.
- Add a turning globe at the foot of the home page, under the closing call to action: latitude and longitude lines in champagne,
  dots where they cross, turning once in 120 seconds and looping without a seam (the angle is a pure function of time, so there is
  nothing to cut or rewind). A 2D canvas, so it downloads nothing and adds no graphics context; it draws only while on screen and
  while the tab shows, and with reduced motion it is one still pose. It shows no place and claims nothing.
- Add a sound switch to the home page, off until pressed: the quiet wind the site already makes in the browser, with no audio file.
- Add a cursor ring for a mouse that can hover: a thin ring that trails the pointer and swells over links and buttons, inverted by
  what is under it so it reads on the cream wall and on the sky. It sits beside the real cursor, is not drawn for touch, reduced
  motion or forced colours, and asks for frames only while it is catching up.
- Add a cluster section to the home page, after the run window: the live cluster's cloud, solid and then wire, as the page scrolls.
  The cloud is the live page's own (every application Argo CD runs, coloured by health) drawn from the status feed the page
  already holds. A pinned stage moves one front across it: on the far side each application is a shaded sphere, behind it the same
  point is wire (the application's mesh and a dot at its centre, three crossed rings round each project, and a faint line from
  each application to its project), with a thin bright sheet on the front and the cloud turning as it crosses. The caption swaps
  from "12 applications, 11 healthy" to "12 applications in 4 projects", both counted from the feed, and a short note says that
  where a point stands means nothing but its project. With no feed it says "The live feed is not reachable" and draws nothing.
  The scene is a lazily loaded react-three-fiber canvas that draws only when the page scrolls, is mounted within about a screen
  and a half of the window and gives its graphics context back after, and is replaced by a list (one row for each project, one dot
  for each application) on a phone, with Save-Data or a slow connection, without WebGL, or if the context is lost; with reduced
  motion it holds one pose, half solid and half wire. Measured: title and live line 19.4:1 against the sky's own pixels, the gold
  line and link 11.6:1, the note 10.7:1; in the preview pane, 148 scroll frames through the morph averaged 6.9 ms and none took
  longer than 8 ms (not a phone: phones get the list). The idea of a solid form that becomes a wireframe came from a design brief
  the owner supplied, which used a plane; the owner chose the cluster instead, and the shaders, geometry and layout are this
  site's own.
- Add `/interview-qa`, a page for the owner's own interview notes: Markdown, text or JSON files are read in the browser, grouped
  into books (a `##` heading is a question, a `#` heading names the book, fences stay code) and kept in that browser's storage,
  laid out like `/interview`: counts, Books / List / Flashcards, a shelf with a heading for each file, a filter, and a Remove for each
  file. The flashcard deck is now shared by both pages. Nothing is sent to the server and the site holds no notes; a note is drawn as text
  only, never as markup. The page is a separate, empty tool: it has none of another site's questions, answers or layout.
- Read PDF notes on `/interview-qa`: a PDF (up to 10 MB) is read in the browser with pdf.js (new dependency `pdfjs-dist` 6.5.438,
  Apache-2.0, pinned and locked; it has no install scripts). A line that ends with `?` is a question, the lines under it are its
  answer, monospaced lines stay a code block, and a short line in larger type names the book. pdf.js and its worker load only when a
  PDF is chosen, from the site's own files, so the first load and the content security policy are unchanged.
- Add `/interview`: the questions an interviewer would ask about this platform, laid out as eight books on a shelf under three headings
  (Platform: Kubernetes, Architecture, Observability; Delivery: CI/CD & GitOps, DevSecOps; Records: One real run, Backup & restore,
  Argo CD inventory), a filter, and a list of questions that open onto their answers. The same questions can be read three ways,
  chosen with a switch: as the books, as one flat list that names each question's book, or as flashcards (one question at a time,
  the answer hidden until asked for, Next going round from the last card to the first). Three filters narrow all three views: words
  (every word must match), one book, and "only questions that state a limit". Flashcards have no addresses, so a link to a
  question takes the page back to the books. The layout
  follows a learning site's interview page; none of that site's questions, answers, diagrams or counts are used. The questions are
  the only new words. Each answer is a string imported from the content file of the page it comes from (`platform.ts`,
  `architecture.ts`, `infrastructure.ts`, `run.ts`, `admission.ts`, `drill.ts`, `inventory.ts`), with that page's own limit, the public files that back it and a link to the page
  that shows it, so an answer cannot say more than its page does and a changed page changes its answer. The counts on the
  page (110 questions, 8 topics, 107 sources) are counted from the content. A link such as `/interview#devsecops-privileged`
  opens and scrolls to that question, also when the address changes while the page is open. It is linked from the footer
  and from the line under the tiles on the home page, has its own title, and is in the server's page list.
- Add a "Watch the run" control to the departures board on `/ci-cd/run`. It plays the run back on its own clock, about 1
  hour 46 minutes in 12 seconds: each step lights when the clock reaches the time the page already gives for it (CI build
  #24, which has no time of its own, lights with the pull request that follows it), the refused rollout is picked out, and
  the clock, a progress line and the steps still to come show where the run is. Nothing is added to the run: no step, time
  or figure. The board is whole until someone presses the button, so reading it needs no waiting; with reduced motion there
  is no button. The clock and line move by their own style, and the page re-renders only when a step lights. The idea came
  from a learning site that lets you watch a recorded lab; the code, wording and look are this site's own.
- Put the proof pages in the navigation. Both headers (the home bar and the inner pages') gain an "Evidence" group between
  Architecture and About, with six links: Kubernetes, CI/CD & GitOps, DevSecOps, Observability, The cluster live and A restore
  drill. They were all reachable before, but one or two clicks deep. On a wide screen it is a disclosure button with a panel
  under it (Escape, an outside click and tabbing away close it; the section is marked by an underline, not colour alone). On a
  phone there is no second toggle: the links sit in the folded menu under an "Evidence" heading. The home bar shows the Sound
  button as an icon between 1200 and 1360px so the extra link does not wrap the "Explore environment" pill. This ends
  the "five ways in, and no more" rule that `SiteHeader.tsx` used to state.
- Give the home page a plain headline and live numbers. "Watch from altitude" is replaced by "I run a seven-node Kubernetes
  platform with GitOps delivery." and a one-line summary, over a strip of three figures counted from `/api/public/status`:
  the platform state, how many applications are synced and how many are healthy, each "N of M". The strip links to
  `/kubernetes/inventory`, where the list is. A feed that is unavailable, errored or older than 60 seconds shows one muted line
  and no number. The public feed has no node readiness and no last-deploy time, so the strip does not show them; adding either
  would be a server change to what the public site exposes. The eagle stays. The home page now asks for the status feed (it
  made no request before).
- Add a saved-copy build for a host with no cluster behind it: `npm run build:snapshot -- <status.json> [outDir]`
  (`web/scripts/build-snapshot.mjs`, Vite mode `snapshot`). It writes a folder and uploads nothing. The numbers come from one
  saved copy of the public status, reduced to the approved fields and refused if it holds a tailnet name, a node address, an
  in-cluster name or any lab host. Each page says so ("A saved copy ... taken 26 Dec 2026"), the home strip gives the date and
  never says live, the four service cards on Explore environment are named but not linked, the private dashboard is "not
  found", and nothing calls an API. The folder has a page for every browser route in `_SPA_ROUTES` (minus the dashboard), a
  `404.html`, and the clips copied in, and is scanned for private names before it is reported done. It must be served from the
  root of its host. The normal build is unchanged.
- Add a walkthrough page, `/walkthrough` ("Inside the consoles"), for visitors who have no login: screenshots of the Argo CD,
  Jenkins and Grafana consoles, each with a caption and the date it was taken. It is dormant: until an approved image is added
  under `web/src/walkthrough/`, the address is "not found" and nothing links to it. Adding an image fails the tests until its
  caption, alt text and date are filled in and `/walkthrough` is added to `_SPA_ROUTES`. No screenshot has been taken.
- Make the eagle look at the pointer. Its head and eyes follow the mouse through a small WebGL2 warp of one picture (a
  single texture, no model), and the whole bird drifts a little against the sky. The head stays a still picture for
  reduced motion, on phones, on devices that report 4 GB of memory or less, and where WebGL2 is missing; touch input
  does not move either effect.
- Add an optional ambient sound to the home page: a synthesised wind (Web Audio, no file), off until the visitor presses
  the Sound button, quiet (about -38 dB), fading in and out, and switched off when the tab is hidden. The button is hidden where
  `AudioContext` is missing.
- Give every page its own title and description (`content/pageMeta.ts`), set as the visitor moves between pages, and add a
  Contact link to both headers.
- Leave the large clips out on phones, with Save-Data on, or on a slow connection: the still shows and the words arrive at
  once.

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

- Ease the home page's flight and the cluster's front for a mouse or trackpad. Both are drawn from the scroll position, and a wheel
  moves that position in steps, so the camera and the front stepped with each notch. The position is now eased (exponential, about
  a tenth of a second to cover most of the distance, no frame asked for once it has arrived) before the sky, the words, the header's
  switch and the front are drawn from it, so they all glide together. The page still scrolls natively, so keys, anchors, find in page
  and a screen reader are untouched; a touch screen, which has its own momentum, is left direct, as is reduced motion. The words on
  the wall now also come toward the glass as the camera goes at them (a perspective push of up to 240px), and the line in the sky
  arrives from the same distance, where before the words only slid left and the line rose 24px.
- Carry the scroll feel below the flight. The clouds now keep streaming toward the viewer as the page is scrolled after the flight
  (about a cloud's width for each screen; none during the flight, so the sky under the line is the one its contrast was measured on),
  and the run window, the ledger's rows and the closing heading come into place by scroll position (a CSS scroll-driven animation:
  opacity and transform only, backwards with the page, no script), where before they were simply there. Browsers that cannot tie
  an animation to the scroll, and visitors who asked for less motion, see the sections whole. The ledger panel clips with
  `overflow: clip` instead of `hidden` so its rows are timed against the page. Taken from a study of a copied site's scroll
  behaviour as ideas only: the code, layout, words and look are this site's own.
- Make the first scroll on the home page land sooner. The window needed about 1000px of scrolling at 1440×900 before the sky was
  open, and its first 200px looked almost still, because the camera's growth started slowly and ran over 62% of the flight. It now
  grows over the first 45% (starting gently, then quickening, a power of 1.5) and its middle reaches the centre of the screen by 34%,
  so at 1440×900 200px of scrolling shows the window almost twice its size on the wall, 450px has it filling the screen with its
  frame at the edges and 700px is open sky. The header turns into the site's bar at 10% of the flight instead of 16%, as the window's top
  edge passes it, and the camera and the header use the same two figures (`sky/flight.ts`) as the shader, held by a test. The line
  in the sky, the words' timings, the 280svh stage, the cue and every fallback are as they were; from 62% of the flight the picture
  is the same as before. Where the line comes to rest it is 4.98:1 or better at its worst pixel and 6.9:1 on average at 1440×900.
  What was taken from the study of a copied site's scroll (a window that fills the screen within a few hundred pixels) is the
  timing only: the shader, the layout, the words and the code are this site's own.
- Set the whole site in one type scale. There were over 400 font-size declarations and about a hundred one-off sizes: card and
  step titles came in six sizes between 21 and 40px, labels from 9 to 13px, running text from 13.5 to 19px, and the CI/CD run
  page used 14 sizes on one page. They now come from ten named steps (label 12, meta 13, small 14, body-small 15, body 16, lede
  17 to 20, title 20 to 24, heading 26 to 36, figure 30 to 44, display 46 to 92px) and `styles/typeScale.test.ts` holds it: nothing
  under 12px, every card, step and row title on one step, every page headline on one step. Nothing on the site is under 12px now
  (it was 9px in places). The inner-page headline is capped at 92px, down from 115px at 1440 wide, and the questions page uses a
  36 to 72px step so its first question stays on the first screen. Paragraphs of prose that were 14px are 15px.
- Close up the wide spaces. The foot of an inner page stacked four paddings (the row's own, the frame's, the footer's margin and
  the footer's top), which left 270 to 290px between the last row and the footer. They now come from three shared steps
  (`--space-page`, `--space-section`, `--space-block`) and the gap is about 140px. Gaps between sections of a record page, the
  "Checked against" line, the chapters on About and the rail on the restore drill use the same steps.
- Move the home page's sound switch out of the corner of the page and into the site's bar, as a round icon button beside Menu.
  The fixed pill covered the first letters of "See the architecture" on 375 and 390 px phones (a tap at the button's left edge
  switched the sound on), overlapped it on a tablet, and hid the start of the cluster caption on a laptop. The bar leaves one empty
  place at its end for a page's one tool; the switch renders into it, so the keyboard order is the visual order.
- Shorten the home page's flight from 340svh to 280svh and bring the line in the sky forward to 52-70% of it (it was 62-82%): the
  run's figure is read within a screen and a half of scrolling instead of three, and the frame has left by then.
- Turn the home page's six tiles into a ledger on the run window's own dark panel: one row for each page of evidence with its
  figure first (as the departures board puts its time first), then the page and what it counts, then the way in; Interview Q&A is
  one row of the same kind under it. The six equal cards were the page's one generic moment.
- Keep the departures board's "by" out of the flaps: "by 23:32" had seven flaps where every other time has five, so its title
  started 78 px to the right of the others. The word now stands in the margin; the times and titles line up on every row, and
  a screen reader still hears "by 23:32".
- Rename the status strip's "Apps synced" to "Apps synced to Git", so it is not read as a second word for Healthy.
- Make the home page's smallest type larger: labels that were 12px are 13px, and the notes under the run board and the cluster, and
  the footer's links, are 14px.
- Make the footer globe smaller (300px, 220px on a phone) and trim the closing section's bottom padding, which left about 700 px
  of globe and footer after the last call to action.
- Send the site's text files (script, style, SVG and JSON) gzip-compressed when the browser allows it, from the app itself. The
  main script goes from 527 KB to 170 KB and the 3D scene's chunk from 916 KB to 237 KB; images, fonts and video are sent as they
  are. Measured against the real app with its real headers, through a throttle that shares one pipe between all requests: on slow 3G
  (400 kbps, 400 ms) a phone's first paint goes from 14.2 s to 5.0 s and the page from 709 KB to 239 KB; at 1.6 Mbps, 150 ms the
  first paint goes from 4.0 s to 1.6 s and the 3D scene appears in 2.0 s instead of 6.3 s. Range requests and files under 1 KB are
  left alone, the compressed copy is made once per file, and the security headers are unchanged. `Cache-Control: no-store` is
  unchanged too, so every visit is still a cold load; whether the hashed files may be cached is left to the owner, because the delivery pipeline's security scan reads these headers.
- Replace the starfield with a sky that is drawn, not downloaded, and turn the home page's first screen into a flight through a
  window. One fixed WebGL canvas (`web/src/sky/`) sits behind every public page: a deep-blue dome over a cloud deck seen from
  above, pulled down to a deeper blue on pages that are read rather than watched, so white type keeps its contrast. The home
  page opens in a cabin: a warm-white wall and an oval window with a frame and a shade, and the same headline, summary and live
  strip as before, in ink on the wall. Scrolling is the camera. The shade rises, the words slide away, the camera goes through
  the glass, the frame leaves, and one line is read in open sky ("Merge to a scanned staging in 1 hour 46 minutes", the CI/CD
  tile's own figure, built from the same field and checked by a test). Then the sky settles for reading under the run window,
  the tiles and the way in. The flight is the scroll position of a 340svh pinned stage, so it plays backwards and can be stopped
  anywhere. It is one shader (about 7 KB of source): no image, clip or frame sequence, and the page's content-security policy is
  unchanged. The header is bare ink on the wall and becomes the site's own dark bar once the window has grown under it (a switch
  with a 220 ms transition, not a fade). With reduced motion, with no WebGL, or if the graphics context is lost, there is no
  flight: the home page is an ordinary page over the still sky, or over the old starfield where nothing can be drawn. Clouds drift
  at about 30 frames a second on the home page while it is being watched, not on a phone or with reduced motion; a phone still
  redraws as the page scrolls. The tagline "A homelab run like production" moves from a label above the headline into the first
  words of the summary. On the wall the headline's gold line is a deeper champagne (4.9 to 6.1:1; the dusk champagne would be
  1.3 to 1.6:1 on cream). Measured on the shader's own pixels, white type on the line in the sky is at least 5.2:1 at 1440×900,
  1280×720 and 375×812. In the preview pane, 61 scroll frames through the flight averaged 6.9 ms and none took longer than
  9 ms; that is not a phone. Not yet checked: real phones, Safari and Firefox, a screen reader. The idea of a window that
  becomes open sky came from a design brief the owner supplied; the shader, layout and code are this site's own, and no other
  site was copied.
- Replace the home page, and the photograph behind every page, with a night sky. The home page is now an ordinary page in
  the site's frame (header, sections, footer) and no longer the full-window Eagle hero: the same headline and live strip, then
  a window with the real pipeline run in it (the "Watch the run" control from `/ci-cd/run`, with its step links pointing
  into that page), one tile for each of the six Evidence pages with the one figure that page already publishes (read from
  the same source file, and checked by a test), and the way in for a recruiter. Every public page now sits on one starfield,
  a canvas drawn from a fixed seed behind the content, in place of the eagle photograph that used to fade in at the top; it
  twinkles on the home page only, about 24 frames a second, and stays still with reduced motion or on a phone (a slow
  connection does not stop it: it downloads nothing). This supersedes the eagle's intro, eye-following, wind sound and the
  bar's Sound button described above: that code stays in `web/src/eagle/`, no longer routed, so the Eagle home can be put
  back by routing it again. The status feed is asked for once per visit, by the app, and handed to the strip. The idea of
  a framed live demo under a plain opening came from a learning site; the code, wording and look are this site's own.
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
