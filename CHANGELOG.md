# Changelog

Notable changes to this project are documented here. This changelog follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and release versions follow
[Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Reorganize the Skills page at the owner's word ("please organize the skill page it looks a mess"; 2027-01-02). Each kind of work is now a section of two
  columns, divided from the next by a hairline: its name, count and meaning on the left (held in view while its cards scroll) and its cards on the right.
  A tool's books are folded under a "Books" row, closed until opened, so a tool with six books no longer makes its card six rows taller than its
  neighbours, and opening one grows only that card. The cards, their wording, the links and the order of the sections are unchanged.
- Add Home to the header bar, ahead of Skills, at the owner's word ("add a home page before the skills"; 2027-01-02). The home page is the same page
  as before (`/`); the bar had only the brand mark to reach it. Home is marked as the current page on `/` and only there, and it is the first way in on a phone's
  Menu, in the "not found" page's list (which no longer adds its own Home) and in the links a browser with no script is shown.
- Add a Flow page (`/flow`, "Flow" in the header next to Architecture), at the owner's word: "if someone wants to understand what's going on, the diagrams will walk them through everything. How the backend is set up, the frontend, and how the user accesses the site from prod. How it flows from user to app and from app back to user."
  - **Four diagrams, the GitOps flow first.** At the owner's next word ("I want the full, complete GitOps flow first"), "From a commit to the cluster": fourteen steps in a loop. A change is a pull request checked by GitHub Actions (tests, image build and scan, weekly rescan); a merge to main sends GitHub's signed push webhook through the one path a Tailscale Funnel publishes; the Jenkins build runs Gitleaks, Trivy, tests, SonarQube, Kaniko, Trivy on the image with its SBOM, and Cosign; the image sits in the registry by digest with its proofs; the delivery job verifies the signature again and opens the dev and then the staging promotion pull request (one digest line; dev merges itself through a workflow that approves only exactly what the pipeline makes, staging and production are merged by a person); Argo CD pulls main (root application, an app-of-apps per environment, automatic sync with self-heal, prune in dev and staging only); Kyverno denies an image without the pipeline's signature and, in production, one without the QA attestation; then the ZAP scan of staging, the QA sign-off (a separate key), the release approval and the production pull request; Slack notices, an Argo CD alert, and rollback as a pull request that puts the old digest back. The admitted gap is stated: nothing yet checks that the ZAP scan passed. Then:
  - **The other three, in the order a visit happens.** "A visit, there and back" (browser, lab DNS, the Tailscale subnet router, Traefik with its cert-manager certificate, the Service, the pod, and the response back the same way); "What the browser is sent" (address, page shell, hashed script and styles, the drawn page, books in byte ranges, notes kept in the browser, the 30-second status request); "What the server does" (gunicorn with one worker and four threads, the Python app, and what it answers: a page, a file, health and counters, the status feed, or a JSON 404 or 405). Laid out by Archify from `web/diagrams/{gitops,visit,frontend,backend}.archify.json`, drawn by the existing `FlowDiagram`.
  - **Only what the files say.** Every note names the file in `mnmsw-api-spec` or `mnmsw-k8s` that says it. The diagrams show the path the manifests set up (a private name in the lab's own domain, reached from an invited device); no manifest gives the site a public address, so none is drawn. Production's image digest in the GitOps repository is still the all-zeros placeholder that cannot start, so the page says, dated, that nothing has been promoted there yet (the route drawn is the one its manifests set up). The read-only status API is drawn as "written, not deployed": its kustomization is marked inert, so in every environment the status request answers "unavailable". No address, host name or key is printed.
  - **A fix it needed.** The small label on a plain or a dashed arrow had no colour in `flow.css` and read dark on the dark ground (the `/devsecops/admission` drawing has one dashed label, so it was affected too); they are now the muted and the blue of their arrows.
  - **Tests.** `content/flow.test.ts` (the route is in `_SPA_ROUTES`; the addresses, six-second limit, one-year cache, 1 KB compression threshold, 301, 405 and 30-second poll the notes quote are in the code; no address or host in the notes), `tests/test_flow_page.py` (the worker and thread counts and the lint, test and build stages are in the Dockerfile; every linked repository file exists; the feed is "unavailable" with no address set), the four drawings added to `diagrams.test.ts`, and the GitOps notes held to the Jenkinsfiles, the workflow and `jobs.groovy` in this repository (stage order, the push trigger, the weekly cron, the sign-off job's own "NOT CHECKED YET"), and /flow in the route, navigation, footer, page-title and server-route tests.
- Draw two flows as interactive diagrams, at the owner's word ("Install Archify and use it to draw amazing interactive diagrams on the site where necessary"). [Archify](https://github.com/tt-a1i/archify) (Apache-2.0) is installed as a user skill (`~/.claude/skills/archify`, copied from the repository's `archify/` folder; its own `doctor` passes, and I read its scripts first: it makes no network request, and its update check is switched off with `ARCHIFY_UPDATE_CHECK_DISABLED=1`). It lays the diagrams out and checks them (validate, deliver, strict check and a real-browser check, all four passing, showcase quality); the site draws them.
  - **Where.** `/ci-cd`: "The route a change takes", five lanes from a merged pull request through one Jenkins run and the dev, staging and production pull requests to the cluster, with the two refusals (no valid signature in dev, no QA attestation in production) in their own lane. `/devsecops/admission`: "Who decides", from Argo CD or kubectl through the API server and Kyverno to admitted or refused. Nothing else got one: the architecture page already has its own map, and the other pages are records with a table or a rail that reads better as it is.
  - **Why not Archify's page.** Its output is an 860 KB page with inline script and a viewer, which the Content-Security-Policy (script-src 'self', no frames, frame-ancestors 'none') would block, and the policy is not loosened. The diagram itself is one SVG: `web/scripts/extract-diagram.mjs` keeps that, drops the inline `<style>`, writes a real description for a screen reader, makes the drawing a group (its steps are buttons) and refuses any script, handler, link or picture. The sources are `web/diagrams/*.archify.json`; the SVGs are `web/src/diagrams/*.svg` and load only on the pages that show them (their own chunks).
  - **Interaction.** `components/diagram/FlowDiagram.tsx`: hover, focus, click, Enter or Space picks a step; its arrows and neighbours stay lit and the rest recedes; Escape lets go. The note for the step (its own words and evidence links, from `content/diagrams.ts`, which reads the `/ci-cd` sections, the recorded run and the admission table, so a step says nothing its page does not) sits above the drawing and stays under the header while any of it is in view. A picked arrow flows toward what it leads to, only while motion is not paused. Styled in the site's palette (`styles/flow.css`): green for the path that works, red for a refusal, blue for the repository, grey for the outside sender; no amber.
  - **Tests.** 19: the ids in each drawing equal the ids of its notes, both ways; every arrow joins two steps; no script, handler, link, picture or style in a drawing; every step is a labelled button; each check on the admission page is in its note; click, keyboard, hover, focus, Escape and a failed load; three mutations of the component were each caught.
  - **What the drawings cannot do.** Their text is Archify's own: the main labels are about 14px at the page width and the secondary ones (the small labels on arrows and under each step) about 9px, below the site's 12px floor for running text. They are diagram labels, and every one is also written in full in the note and in the page's own sections. Under 1100px the drawing scrolls sideways rather than shrink further.
  - **The note holds one height.** First look, in a real browser, showed the pinned note changing height with every pick (112px idle, then 176 to 288px), so the drawing moved 25 to 110px under the pointer on every pick on `/devsecops/admission`, and the longest note (what Kyverno checks) was cut off 37px short. The note is now one height whichever step is picked (272px at 1440 wide; 320px at laptop widths, 340px on a tablet, 280px on a phone, each capped by the window's height), in two columns from 901px wide, and says how to pick a step before one is picked. Measured at 1440, 1280, 1100, 1024, 768 and 390 wide in both diagrams: the drawing moves 0px on any pick and no note is cut off except on a phone, where most notes scroll inside the strip. A test holds the height to the screen.
- Stage B, layout, and the held items, of the premium pass (nothing is committed, pushed or deployed).
  - **Spacing on a 4px grid.** 189 margin, padding and gap declarations in 18 of the pages' own stylesheets moved to the nearest multiple of 4 (ties go up: 10→12 ×52, 14→16 ×43, 18→20 ×34, 6→8 ×23, 22→24 ×16, and the rest). Before, 426 of 914 pixel declarations were off the grid, so DESIGN.md's "8px rhythm" was not true. Measured share of rendered spacing on the grid at 1280: architecture 49→99%, Kubernetes 31→92%, CI/CD 49→91%, live 65→98%, resume 69→90%. Page heights changed by 0 to about 160px (2 to 3%); no page gained horizontal overflow; no heading changed its line count. The catalogue, Skills, Interview Q&A, notes, study, books, Solis and home sheets keep their own spacing. `styles/spacing.test.ts` holds it.
  - **One page frame.** The older `.page` frame (Live, the run, "not found", the error page) now pads by `--space-page` like `.pf`: `/live` starts at y 132 (was 183) and ends 58px above the footer (was 107); `/ci-cd/run` starts at 168 (was 219). The architecture stacks use `--space-section`. Long lines on the restore drill are capped at `--measure` (84 and 100 characters before).
  - **Pause motion (held item 2).** A "Pause motion" / "Play motion" button ends every footer, stops the stars, marquee, caret, run reel, globe, live cluster and flowing lines, persists under the one key `bashdojo.motion`, and is not drawn when the device already asks for reduced motion. Guarded by `hooks/motionPreference.test.tsx` and `styles/motionStill.test.ts`.
  - **Quieter.** At rest the architecture page has no looping animation (five join lines flowed before; they now flow on hover or focus); the scroll entrance rises 16px, not 26, and obeys the pause switch. The stars drift at 13.5px a second for the nearest, measured 12.8 to 13.2 (was 6.6).
  - **A branded "not found" page (held item 1)** in the same frame as every page: the headline, the address asked for (text only), and links to Home and the bar's six pages, read from the bar's list.
  - **Books and the interview index line up with the header.** Their catalog frame set its own 24px sides and a 1,400px cap, so at 1280px the headline and shelves started 24px left of the header's logo (and 16px off at 1920px). The frame now takes the site's container (`shell`), so the left edge matches the header at 1920, 1440, 1024, 860, 768 and 375px, with no horizontal scroll; the catalog's own content is unchanged. Guarded by tests (the frame carries `shell`, and the sheet sets no width, margin or side padding of its own).
  - **The Live cluster's glow is round.** Each app's halo was a 14 by 10 segment sphere, which showed its facets once scaled up around the amber out-of-sync point; it is now 32 by 20.
  - **`/robots.txt` (held item 3):** `User-agent: *` / `Allow: /`, nothing else: no `Sitemap`, no host, no mention of the private dashboard. Documented in `openapi.yaml`, counted in `/metrics`, tested.
  - **Stage C review.** The interview notes page now asks "Remove “name” from this browser?" before it drops a file (the Books page already did), and `touch-action: manipulation` covers every control, not only links and buttons. The two pull-request links in the run page's captions (16 px tall, the smallest targets on the site) get 4 px of vertical padding, which enlarges the hit area to 24 px without moving a line of text (caption and page heights measured the same with and without).
- Move the background stars faster again, at the owner's word ("make the background stars move faster"). `DRIFT` (`night/stars.ts`, the one number that sets it) goes from 6.75 to 13.5 pixels a second for the nearest stars, double; the farther stars keep their depth ratio, so the smallest go from 1.7 to 3.4. Nothing else about the sky changes: the stars' number, size, colour, brightness, twinkle, scroll follow and the 24-frames-a-second idle, and with reduced motion or on a phone it still holds still. The test that called 10 px a second the most a drift could be now allows 20.
- Take the line under the home page's recorded-run window off completely, at the owner's word ("delete this completely"): the sentence "A real run, recorded. Played here in 12 seconds; it took 1 hour 46 minutes." and its link "See every step". The element, its stylesheet rules, `reelCaption` and `RUN_LINK` (`night/content.ts`) and their tests are removed; the window is now the last thing in its section. The run page is still linked from the CI/CD pages, Explore, Live and the menu; the home page no longer links to it directly. Nothing is committed, pushed or deployed.
- Stage B, typeset, of the premium pass: the type system made consistent and measured, inside the existing faces, scale and look. Nothing is committed, pushed or deployed.
  - **Last lines.** Running text is `text-wrap: pretty` (`styles.css`): in a probe of every simple multi-line paragraph on 20 pages, a last line of one word went from 22 / 26 / 18 / 31 (at 1440 / 1280 / 768 / 375 px) to 0 / 0 / 0 / 3.
  - **Reading width.** One token, `--measure` (32.5em, about 70 characters), set on each paragraph's own rule: lesson text, run notes, the architecture notes, ledes. Paragraphs over 76 characters went from 48 / 52 / 29 (1440 / 1280 / 768 px) to 6 / 6 / 6, the rest being the book catalogue's two-line ledes and the centred environment hero copy, left as designed. Widths are in em, because a width in ch (a zero's width) changes when the font arrives.
  - **Roles.** Display, heading, title and figure each have one leading and one tracking (`--lh-*`, `--ls-*`), and the 42 rules that set them now use the tokens (before: tracking from -0.02em to -0.06em and leading from 0.92 to 1.65 for the same role). Display tracking is now -0.04em, the floor, where it had been -0.055em to -0.06em; display leading is 1. Headings that inherited the body's 1.65 when they wrapped now lead at their own role's (wrapped headings with body leading: 3 / 3 / 9 / 4 down to 0). Stray 500 and 560 weights on headings are the site's 520.
  - **The font arriving.** Three metric-matched local fallbacks for Instrument Sans (`styles.css`), tuned for least movement: with the web font blocked and then loaded, the summed shift of every heading, paragraph, list item and button across 8 pages at 1280 and 375 went from 69,743px to 13,882px, and the page-height change from 661px to 155px; the /study layout shift that remained from Stage A went from 0.0093 to 0.0002.
  - **Figures.** `time` elements and the live status line are tabular figures (Instrument Sans has the feature: a 1 is 15px wide and a 0 is 27px at 40px proportional, both 24px tabular).
  - **Guards.** `styles/typeScale.test.ts` gained 8 tests (role tokens and floor, no stylesheet below -0.04em, roles use tokens, heading leading, `text-wrap`, measure and em widths, fallback faces and stack, tabular figures); 10 deliberate breaks were each caught by exactly one failing test.
- Stage A of the premium pass: caching, layout shift, errors, search and social text, and small fixes, each measured with the same method before and after (see the numbers in each line). Nothing is committed, pushed or deployed.
  - **Caching (app/main.py).** A built file whose name carries the build's hash (`/ui/assets/*-<hash>.js|css|woff2`, and only a name that is also in `hashed-assets.json`, which the build writes) is sent `public, max-age=31536000, immutable`; the HTML shell and every page address are `no-cache` with a weak ETag and answer `304` to a matching `If-None-Match`; the favicon, svgs, book files and every other unhashed file are `no-cache` with an ETag and can never be immutable; `/api/*`, errors and metrics stay `no-store`. Every security header is kept, including on a `304`. Measured with real requests through a browser-cache model (5 origins): the second visit to `/architecture` transfers 1,608 B in 2 requests (the shell's 304 and the status call), where it was 263,047 B in 7; the next page, `/resume`, 3,513 B in 2 (was 263,041 B in 7). `tests/test_cache.py` (19 tests).
  - **Layout shift from the loading placeholder.** The one-line "Loading..." of a lazy page (`components/RouteFallback.tsx`) holds the footer back until the page has arrived, and keeps `role="status"` and its words. Layout shift on a cold load in Chrome, at 1280 x 800: `/study` 0.668 to 0.010, `/progress` 0.658 to 0, `/search` 0.177 to 0, `/learn/...` 0.658 to 0; the other routes (`/books`, `/books/notebook`, a book, the reader, `/kubernetes`, `/ci-cd`, `/devsecops`, `/live`) were and are 0 to 0.0002. What is left on `/study` is a 1 px re-wrap of one line when the web font arrives.
  - **Errors.** `RouteBoundary` keeps a fault in one page from blanking the site (see DESIGN.md, Interaction), with 13 tests, one of them a lazy page that throws.
  - **Home headline and the largest paint.** The lines of the headline start at 35% strength instead of nothing (`night/home.css`, `night-rise`), because Chrome counts text fading up from nothing as painted only when the fade ends: the largest contentful paint on the home page, cold, 5 runs each, median: desktop 1,100 ms to 92 ms, phone 996 ms to 92 ms. The look and the timings are otherwise the same.
  - **Search and social text.** Every page has its own description and the text-only social tags (`og:type`, `og:site_name`, `og:title`, `og:description`, `twitter:card`), written into the page the server sends from `route-meta.json` (the table that was `route-titles.json`: 100 addresses, 60 to 150 characters, median 116; each current page's description is its own, and an older address carries the description of the page that replaced it). The `/about` description, which was 56 characters, now says what the page holds. No `og:url`, `og:image` or canonical link, as before. An address with a slash on the end (`/architecture/`) moves to the one without (301, a relative `Location`, the reader's query kept); an address that is not a page is still a 404.
  - **Contrast of the recorded run.** The steps not yet reached are no longer faded to a quarter (their times were 1.7:1, their flag 2.1:1): they show a hollow ring and the muted ink, and every word in the window is at least 7.2:1, measured from the computed colours at 0.7 s to 9 s, on desktop and at 375 px.
  - **HTML put into the page.** An answer's text goes through `safeAnswerHtml` (`study/answers.ts`), a second lock behind the test on the data: a tag that is not on the list of the fourteen a written answer uses, or that has an attribute (but a code block's language), becomes the words of itself. Nothing bundled changes. A test draws twenty hostile answers (script, `onerror`, `javascript:` links, frames, mutation tricks) in both places that draw one and checks nothing runs or loads; another keeps the five places that write HTML to exactly those five, and Mermaid to `securityLevel: "strict"` (also run against ten hostile diagrams in a real browser: nothing ran and no `javascript:` link, handler or script was left). The test on the data also found text copied in with the answers: the start of the next block of the stream they were taken from (`\n3b:T5fe,<p><sp` and the like) after 44 answers, visible as stray characters. Removed; the test now holds every answer to end on its closing tag.
  - **No-script page.** A browser that runs no script is shown the name, one sentence and the six main pages as links (`web/index.html`), at the same 44 px targets.
  - **Small ones.** `translate="no"` on the wordmark and on every code, command and preformatted element (and on the code inside answers); the walkthrough screenshot has its width and height; the reader and the note dialog keep a scroll from carrying on into the page behind (`overscroll-behavior: contain`).
- Show the site's name with ".com" after it on its pages, at the owner's word ("Yes, use it with the .com"), as text only (superseded by the entry on the bare name, under Changed). `brand.json` gets a second field: `name` is now the word with ".com" after it, what a visitor reads, and the new `slug` is the bare word "bashdojo". The slug stays wherever a dot or a capital cannot go and is not renamed: the logo and favicon file names (`bashdojo-mark-mono.svg`), the browser storage keys (`bashdojo:progress`, `bashdojo:reader-prefs`, `bashdojo:book:<slug>`, `bashdojo:pages:<id>`, `bashdojo:study-group`, `bashdojo:notebook.v1`, the `bashdojo-study` database), the notebook backup's `app` field (`bashdojo-notes`), the service name in `openapi.yaml` and the JSON identity (`mnmsw-api-spec`), the repository and image names. What changed: the header, footer and top-of-home wordmark (`bash` in the text colour, `dojo` in the accent as before, `.com` in the text colour: the mark, the colours and the author line are untouched), the link's spoken name ("the name with .com: home"), the title of the recorded-run window, the served home title, every page title and the not-found title, and the name in `README.md`, the Dockerfile's image description label, the `openapi.yaml` description, the two Python docstrings, `PRODUCT.md`, `DESIGN.md` and `.impeccable/design.json` (its title). At 320, 375 and every width to 1440 the header's link stays 44px tall, nothing wraps or clips and the page does not scroll sideways (the wordmark is 142px wide where it was 96px; the shortest gap to the first nav link is 163px at 1024). The name is only ever text: nothing links to it and no canonical URL, `og:url`, sitemap, CORS or CSP origin or cookie domain is set from it, because the owner has not said the address is theirs or pointed it at the site; `tests/test_brand.py` fails if a file makes it an address or `index.html` gains a canonical link or an `og:url`. The drift guard now compares the retired names in any capitals (it missed "PLATFORM LAB" in `PRODUCT.md` because the match was exact-case and the file also said "bashdojo" elsewhere), and `npm run brand:sync` rewrites them the same way; `formerNames` is unchanged. `PRODUCT.md`'s brand line, which still described the old wordmark, the old headline and a status strip the home page no longer has, now says what the home page shows, and `DESIGN.md`'s wordmark-font line no longer presents the old name as the site's.
- Make every control at least 44px in both directions, and give every page its own title, at the owner's word ("Fix the touch targets and page titles", from an audit that found 20px dots and checkboxes, 18 to 25px link rows and a 40px header button, against the 44px the product brief promises).
  - **Touch targets.** One token, `--hit: 44px`, in `:root` of `styles.css`; the 44s that were written out in the stylesheets now use it, and so does the shared button (`min-h-(--hit)`, and the plain link variant no longer caps its height at 24px, which is what made the evidence rows 24px). The drawing stays the size it was where it is small: the box around it grows. Before and after, in CSS px: the live-view dots 20x20 to 44x44 (the 10px dot and its 32px focus ring are unchanged); every checkbox (about 100 on `/progress`, the lesson's, the interview's) 20x20 to a 44x44 input around the same 20px box, with negative side margins so no row widens, and the focus ring on the drawn box; the brand link 140x43 to 140x44; the header's Explore environment button 161x40 to 161x44; the footer links 33, 40 and 39 wide to 44 wide; `/interview` follow-up rows 89x23 and source links 123x18 and page numbers 23 high to 44 high; the sources under an architecture box 18 to 44 high and its nodes 37 to 44 high, chips 43 to 44, the sheet's Close button 36 to 44 and its links 21 to 44; the `/progress` path links (18 to 26 high) and "Show more" (20) to 44; the back links ("← Books" 54x23, "Back to Study", "Search, templates and backup") 17 to 23 high to 44 high; a lesson's summaries 23 to 44; the evidence-link rows 24 to 44; the run page's commit link 22 to 44 (its row keeps its height through a negative margin); the company dropdown's search field 34 and options 38 to 44. Where a row of links or dots had a gap between them, the gap is now 0 because each one is 44px itself (rows of source links, the live dots), and the tilted slabs on `/kubernetes` are 24px apart on wide screens so the one that comes forward, drawn larger, never lies over the next one's hit area. Measured in a browser with `getBoundingClientRect` of every link, button, checkbox, summary, field and `tabindex` element (inline links in running text excluded, hidden content excluded, every disclosure opened), at 375px and 1440px, on every page: nothing under 44px in either direction, no two targets overlapping, no sideways scroll at 375px. Guarded in `styles/touchTargets.test.ts`: jsdom has no layout, so it holds the cause (the token is `44px` and named once, no stylesheet has a 44 of its own, no rule sizes a control under 44px, the checkbox, live dot, button, header button and footer links use the token).
  - **Page titles.** A page's title is now `<Page name> · <name with .com>` (the name read from `brand/brand.json`), was `<Page name> | bashdojo`; the home page keeps the separator it had (the name with .com, a bar, then "A homelab run like production"). Every address has its own, unique title, from the page's headline or nav name; the interview notes page is now "Your interview notes" (it was "Interview notes") to match its headline. An older address has the title of the page it opens (`content/routeAliases.ts`, shared by the router and the titles), and an address that draws the not-found page says "Page not found" in the tab: `/walkthrough`, which drew "not found" under the title "Inside the consoles" while it has no screenshots, and `/dashboard` in a saved copy. **In the HTML the server sends, not only after the script runs**: the build writes `route-titles.json` beside the bundle (`content/routeTitles.ts`, a small `route-titles` plugin in `vite.config.ts` that loads the page code through a throwaway Vite server), and `app/main.py` puts the asked-for address's title, HTML-escaped, into the shell's `<title>` (read again only when the file changes; an address with no entry keeps the shell's own title). No inline script, and the Content-Security-Policy is unchanged. An address the server does not serve (an unknown path, `/walkthrough` for now, a trailing slash) is still answered `404 Not Found` with a JSON body, as before, and never gets the shell. Tests: every page has a title of the form, none repeats, an older address equals its page, the not-found title for an unknown path and for `/walkthrough`, the table's addresses are exactly the server's `_SPA_ROUTES` (`web/src/content/pageMeta.test.ts`), and the HTML the server sends for every route carries the table's title with `&` escaped, older addresses equal their pages, and not-found paths are 404 JSON (`tests/test_brand.py`).
- Change the typed words of the home headline at the owner's word ("Add Platform Engineering and SRE Engineering, and change Deploy Agents to AI Agents"): DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering, SRE Engineering. The new words go at the end of the list. "Platform Engineering" is now the widest, so the room held for the word, and the size it is scaled to on a phone, are worked from it.
- Move the background stars a little faster, at the owner's word. The sideways drift (`DRIFT` in `night/stars.ts`, the one number that sets it) goes from 5 to 6.75 pixels a second for the nearest stars, 35% more; measured in the preview at 1440px, the largest star moved at 4.91 px/s before and 6.62 px/s after. The number, size, colour and brightness of the stars, the twinkle, the scroll follow and the 24-frames-a-second idle are unchanged (22 redraws a second before and after), and with reduced motion or on a phone the sky still holds still.
- Take the block on reading the books off the home page, at the owner's word (they pasted the block: "Learn by reading, right in your browser.", its line on the books, the "Open the books" button and the terminal-style panel). The section, its texts (`LEARN`, `learnBody`, `learnLines`), its styles (`.night-learn`, `.night-terminal` and the cursor animation) and its tests are gone, so the home page ends with the closing area and the globe again. Nothing else was touched: `/books`, the reader and the book files stay, and the Books section is still reached from the header, the foot, the search, the Skills page and every skill's book links.
- Take the status strip and the window of sky off the home page and put the recorded run there, and add a block on reading the books after the globe (taken off again; see the entry above), at the owner's word (they pasted the strip, "See the platform" and the window's caption, and said "remove this area completely", "replace with http://127.0.0.1:61550/", "also add after the glob" and the reference's "Learn by doing" block). The reference's own window is a recorded lab with course text ("500 slides", "a 6-hour crash course") and its block promises a live Linux machine with graded tasks; none of that is true of this site, so the owner was asked what to put in each place and chose this site's recorded pipeline run for the window and "read the books in your browser" for the block. The window plays the run's eight steps on the run's own clock (`night/RunReel.tsx`, 12 seconds for the 1 hour 46 minutes, held 3 seconds, looping; it stops off screen and is still with reduced motion) with the caption "A real run, recorded. Played here in 12 seconds; it took 1 hour 46 minutes." and a link "See every step". The books block says 33 books open in a reader, with nothing to install and no sign-in, and has a decorative terminal-style panel (`$ ls /books`). The sky panel (`sky/SkyPanel.tsx`, its shader and its tests) is no longer on any page and is kept on disk; the home page no longer takes the status feed (the app still fetches it once per visit for the saved-copy notice and the pages that draw it).
- Add Skills at `/skills`, at the owner's word ("also lets add a skills section"), laid out like the escbash page: a title, one line, sections with a capitals heading and a count, cards in a grid (later a plain list: see the end of this entry). The owner then said what the skills are ("Skills should be actual skills required to perform the job task that are mention on the Homepage. and they will be linked to Books in the book section") and named them ("Jenkins, kubernetes, docker, git, linux, ansible, terraform, gitops, argocd, and so on"), so a skill is a named tool and there is one section for each word the home page types (DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering, SRE Engineering). DevOps opens with those nine, in the owner's order; DevSecOps has Gitleaks, Dependabot, SonarQube, Trivy, OWASP ZAP, HashiCorp Vault and Kyverno; Platform Engineering has Helm, Kustomize, Nexus and Backstage; SRE has Prometheus, Grafana, Alertmanager and Loki; the AI sections have Python, LLM APIs, MCP, OpenTelemetry, KServe and vLLM. Each tool links to the books that teach it (`/books/<id>`), checked against the books' text before linking; a tool with no book on the shelf says "No book yet" rather than linking something unrelated (Prometheus, Grafana, Alertmanager, Loki, OpenTelemetry, Backstage and the AI tools; Python had none until the owner attached two Python handouts, which are now on a new Python & Automation shelf and linked from Python, and the automation one from AWS). The reference's cards are courses (lessons, a level, hours, an Enroll button); none of that is true of this site, so none of it is copied. At the owner's word ("Add Python, Bash and Ansible") DevOps also lists Bash scripting and Python after its nine, Platform Engineering and SRE list Python and Ansible, and Bash scripting links the Linux notes and the Linux handout (the commands cheat sheet was taken off it: it has no scripting). Then "also just list the skills" and, asked which way, "the skills in the skill page can be in a list or what do you suggest?": the cards became a list, one row a skill, and then, at the owner's word ("take this skill section http://127.0.0.1:61550/skills", "replace the skill page", "but keep" the row of links to each kind of work, and "take this one" after the first version), cards again, built from the reference's measurements: its small 29px title with one line under it in place of the display headline, mono capitals group headings, and its card (12px radius, a bordered letter tile, a mono "Tool" label, a pill with the number of books or "No book yet", the name in mono, a sentence, the books as green links); the reference's course words (lessons, level, topics, hours, Enroll) are not copied, because none is true of this site. Kubernetes is one skill, at the owner's word ("kubernetes should be just one skill"): kubectl and Kubernetes autoscaling were folded into it, and it links all their books (the three notes, the troubleshooting and autoscaling sheets, the commands cheat sheet). Skills is the second link in the bar, and is in the footer, the site search and the server's routes.
- Use the owner's own wording for the home headline ("what about 'I build, ship, run and manage a 7 node kubernetes platform for'"): "I build, ship, run and manage a 7-node Kubernetes platform for" and the typed word, in place of the wording I had proposed. The seven nodes are in the headline again, so the paragraph under it is back to "On Proxmox, with GitOps delivery, observability and security gates." ("7 node" is written "7-node" and "kubernetes" "Kubernetes".)
- Rewrite the home headline for recruiters and hiring managers, and link the run page from the window's caption, at the owner's word ("link the run page from the sky window caption and change the text to something more catching since this site will be visited by hiring managers and recruiters"). The headline was "I run a seven-node Kubernetes platform for" and a typed word; it is now "I build, ship and run Kubernetes platforms for" and the same typed word ("build and operate" is the owner's own wording from the portfolio intro; "ship" is what the run page shows). The specifics the old line carried are the paragraph under it, as the proof: "The proof is a seven-node cluster on Proxmox that I run myself, with GitOps delivery, observability and security gates." The caption under the sky window, which is the run page's own description, now ends in a "Watch the run" link to `/ci-cd/run`.
- Send the second button under the home headline to Explore environment, and slow the typed word's cursor, at the owner's word ("make the cursor blink slower and [Watch a real run] should be take you to explore environment page"). The button now reads "Explore environment" and opens `/environment`: the page has no run on it, so the old label would not have been true of where it goes. The cursor blinks once every 1.8 seconds instead of every second. The run page stopped being linked from the home page for a moment; the next entry puts the link back, in the caption under the window.
- Type the last word of the home headline, as the escbash landing page does, at the owner's word ("the last word is changing i want that for my site"): "I run a seven-node Kubernetes platform for" then DevOps, DevSecOps, AI DevOps, Deploy Agents and AI Infrastructure, one after another (at 130ms a letter; Cloud was in the list and was taken out at the owner's word), in the gradient with a blinking cursor. The line does not move as it types; a screen reader is given the list once; reduced motion keeps the first word (DevOps) still; a phone gives the word its own centred line. "with GitOps delivery" moved from the headline to the paragraph under it. The words are the owner's list; none of the three AI phrases is shown anywhere else on the site yet.

- Add Books at `/books`, at the owner's word ("rename Study to Interview Q&A then notes to Books", then "i will provide the books", in three batches: 3 PDFs and a picture, then 21 PDFs and 3 pictures, then 3 PDFs). 33 books stand on ten shelves: Kubernetes, Linux, Git, Docker, CI/CD & Builds, Cloud & IaC, Python & Automation, DevOps Basics, Cheatsheets and Interview Prep (the two Python handouts, Programming with Python, 20 pages, and Automation with Python, 11 pages, both TechWorld with Nana, came last, at the owner's word: they were attached with no text, just after Python was shown with no book; the Python skill links both, and AWS links the automation one, which automates EC2 volumes, snapshots and status checks with Boto3). Each book stands on a shelf drawn with the interview catalog's covers and opens at `/books/<id>` in the reader the interview books use (the cover swings open, pages turn on a leaf, the place is kept, `?p=5` opens at page 5), with a link to the file itself in the bar. The first four were Kubernetes Complete Notes (Rakesh Kumar, 13 pages), Kubernetes Complete Notes: Cloud & DevOps (Anas Kadambalath, 15 pages), Container Orchestration with Kubernetes (TechWorld with Nana, 84 pages) and a one-page Kubernetes Production Troubleshooting cheatsheet picture, whose file names no author. The written notes stand on a shelf of their own (a New note cover and one cover for each note, in the same note dialog), with a link on to the full notebook. The reader is `study/reader/PagesReader.tsx` with `PictureSheet.tsx`, `pageSource.ts` (a page count, a shape, a draw at a size, a cache) and `pdfSource.ts` (pdf.js, fetched only with a PDF's reader, asking for the file by byte ranges and drawing each page to a canvas under the unchanged Content-Security-Policy); a portrait book opens as a spread on a wide screen, slides and a picture one page at a time; `PageTurn` and the reader's styles are shared, `pageLayout` sizes a page of any shape, and the server lists `/books/<id>` for each book (a test keeps the list equal to `content/bookshelf.ts`). The list is `content/bookshelf.ts`; the page is `BooksPage`, with `components/books/Shelves.tsx`, `hooks/useNotebook.ts` (the notes state the notebook page and Books now share) and `styles/books.css`. The Python app now serves `.pdf` and `.jpg` from `/assets`, reads a requested byte range from the file instead of cutting it from a copy of all of it, and sends a PDF without `Cross-Origin-Embedder-Policy`, because Chrome's PDF viewer shows a blank page when that header is `require-corp` (the other security headers are unchanged). The books are other people's work, credited on their covers to the person or course the file names (and "No author named" where it names no one); the owner said they may publish them, so the files (about 215 MB) are in the repository and the image, and a test keeps the list's sizes equal to the files. A first version let a visitor add files in their own browser; it was taken out when the owner said they would provide the books. A single page (a slide or a picture) on a wide window has arrows at its sides to click, as a spread does; the pager under the page is for windows under 1100px.

- Lay the home page out like the escbash landing page, at the owner's word ("setup my homepage to be like this http://127.0.0.1:61550/ but keep all this area"), with this site's own facts: the brand lockup, a mono eyebrow, a 41 to 74.5px headline with its middle line in a rainbow gradient, a gradient green button and a quiet one, the status strip, then a window (three dots, a mono title) holding the sky with its CI/CD line and a caption, a strip of the interview books' names as `$ name` and, last, the closing area (Open the real platform, Explore environment, Get in touch) kept as it was. The reference's animated lab demo, its "Learn by doing" closing section, its Discord link and its sign-in are not used, because none of them is true of this site. "Watch a real run" opened `/ci-cd/run` (it had scrolled to a run window that is no longer on the page); see the later entry that sends that button to Explore environment.

- Make the Explore environment page completely still and give it the site's own background, at the owner's word ("remove the animation in the background", then "make the headline and cards static too", then "remove the open animation on that disclosure too. i want only the default background thats currently being used everywhere on the site"). The ring picture, its clip and its vignette, scrim and grain layers are gone, and so are the picture files (`solis-clip.webm`, `solis-clip.mp4`, `solis-still.webp`, 7.8 MB together, deleted from `app/static/assets`), so the page shows the same navy and night sky as every other page. The headline, eyebrow, paragraph and four cards are plain markup in place from the first frame (no letter-by-letter entrance, no slide-in, no delays; the headline is whole words, not one element per letter). The cards keep their small lift on hover. Then, at the owner's word ("centre it like the other pages"), the hero was re-laid in the same centred column as the other pages: the normal header on top (it no longer floats over the hero, and the saved-copy notice is no longer pinned under it), then the eyebrow, the headline at the page-headline size, the paragraph and the four cards in one row (two by two below 900px), lined up with the header's brand and the footer. The fixed 1440 x 810 artboard and its `--u` scaling are gone. Last, at the owner's word ("centre the text too and remove How reviewer access works"), the hero text is centred (eyebrow, headline, paragraph and the text in the cards) and the "How reviewer access works" disclosure is removed, with its component (`ReviewerAccess.tsx`) and the stylesheet only it and the retired hiring view used (`hiring.css`): the page is now the hero alone. That also removes the page's "Open the reviewer overview" link to `/dashboard`; the home page still links to the private operations view. The private dashboard's own gate page linked to `/environment` as "How reviewer access works"; it now says "Explore environment", the page's own name.

- Match the book reader and the Explore environment page to the site's navy, at the owner's word ("even the explore environment pages"). The reader's desk, pages, page edges and code panels are the site's navy and raised navy instead of black and grey-green; its green cover and green ink stay. Explore environment's ground is the site's navy instead of a warm near-black, with its picture blended onto it (`mix-blend-mode: lighten`) so the ring, sparks and smoke are unchanged and there is no seam with the header, the footer or the page below. Every other page already used the site's navy.

- Match the study index's background to the site's. `/study` had a pure black panel under a header and footer on the site's navy night sky; it now has the same navy and sky as every other page, and the planks, filter menus and search field are mixed from that navy. 

- Put Notes in the header bar, right after Study, at the owner's word, so the bar is Architecture, Resume, Study, Notes and Explore environment (the folded menu on phones has the same five).

- Add the notebook at `/notes`, ported from the owner's original notes page: write a note with a title, a category (Learning, Troubleshooting, Production, Reference), comma-separated tags and text, start from one of four templates, search and filter by category and tag, and see counts for the total and for Learning, Troubleshooting and Production. Notes live in this browser's storage, Export saves them to a dated JSON file and Import adds a backup's notes without touching the ones already here. Text only, every field limited on the way in, nothing sent to the server. The Discord link, sign-in and skin switch of the original are not ported. `/notes` used to open the file-based interview notes page, which stays at `/interview-qa`; "Your notes" is in the footer's Pages column.

- Make the book reader open and turn like a book. The book's cover (logo, series, title, question count) swings open onto the first spread when a book opens, and every page turn is a
  leaf that swings over the spine in 3D, lit and shadowed, forward or back; on one page it swings off to the left or in from it. The green lines move: drawings' lines carry a dash to
  their arrow, the rule under each title shimmers and the spine's stitching runs. A "Page turns and lines" choice (Moving or Still) sits in the reader's text settings and is kept
  in the browser; the system's reduced-motion setting wins over it. The leaf is for the eye only (`aria-hidden`), so keys, swipes and the arrows work as before.

- Take About out of the header's ways in, at the owner's word, so the bar is Architecture, Resume, Study and Explore environment. The About page is unchanged and stays in the footer's Pages
  column and behind "Get in touch" on the home page and in the footer.

- Set the study index (`/study`) as the owner's interview catalog: a black page with the "Interview Q&A" hero, the totals, and the sixteen books standing as 3D covers
  on three shelves, each with its technology's logo and a "Browse questions" link to the same book as a list. The **Company** and **Level** dropdowns work: choosing one
  counts each book's matching questions, keeps only the books that have any and puts the choice in the address, and the list opens on the same questions
  (`?company=` and `?level=`, anything not in the data is ignored). Inter and JetBrains Mono (SIL Open Font License, `web/src/styles/fonts/OFL.txt`) are bundled
  and loaded by the study pages only; the reader is set in them too, and its diagrams use Inter. The logos are bundled pictures, so no outside request is made.
  Left out because this site cannot back them: the Pro-plan line, flashcards, labs, "151 real interviews" and the link to the source repository.

- Change the site header to five ways in: Architecture, About, Resume, Study and Explore environment. The Evidence group and the Contact link are gone from the bar,
  at the owner's word, and Study (`/study`, marked as the section on a book's page) takes their place, so the question books are one click from every page; before this
  they were reachable only from the footer. The six proof pages stay in the footer's Evidence column and Get in touch stays in the footer and on the home page, so no page
  lost its link from the site. `EvidenceMenu` stays in the code for the unrouted Eagle masthead and its tests.

- Add the site's brand in one place, `web/src/brand/`: `brand.json` (name bashdojo, tagline, description, author, repository, the two logo files),
  `brand.ts` (the typed values and `pageTitle()`), `BrandLogo.tsx` (the approved mono mark inline, with its underscore cursor in the accent through
  `--brand-accent`, and the name as live monospace text, "bash" plain and "dojo" in the accent) and `brandHtml.ts` plus a Vite plugin that fill
  `index.html`'s title, description and favicon and emit the approved `favicon.svg`. The header now shows the mark and name with "Built and run by
  Sebastien Atemnkeng" as its second line (hidden below 600px, where it does not fit; the footer and the About page still carry it); the footer
  shows the mark and name above it. `npm run brand:sync` rewrites the old name in the files `brand.json` lists, and `tests/test_brand.py` and
  `brand.test.ts` fail if a listed file still has it, if a placeholder reaches the served page, or if the inline mark drifts from the approved file.
  README explains how to rename the site. The entry bundle grew by 4.0 kB (2.4 kB compressed) and the stylesheet by 0.7 kB.

- Make the night sky behind every page move. The stars used to twinkle on the home page only; now on every page they twinkle, drift slowly sideways
  (up to 5px a second) and follow the page's scroll at a fraction of its speed (up to 14%), the larger, nearer stars more and the pinpoints less, so the sky has depth.
  It idles at 24 frames a second and draws every frame only while the page is scrolling; a star that leaves one edge returns by the other, and with no time and no
  scroll every star is exactly where it was. As before, it holds still with reduced motion and on a phone (a frame loop there only costs battery), and it is still one
  canvas that downloads nothing. In a real browser the sky changed over time, idled at 22 frames a second, followed a scroll, and caused no long tasks.

- Add the study pages: `/study` (2,530 interview questions in 16 books, from the question bank the owner supplied, 2,169 of them with the companies
  they were asked at, 85 companies in all), `/study/<book>` for each book (filter by words, a company or level; 100 rows at a time; `#q-N` opens
  and scrolls to a row), `/progress` (sixteen learning paths with four skill boxes and a revise box each, what to study next, recent activity),
  `/search` (the site's pages, the study questions, the platform questions, the architecture map, and the visitor's own notes and study files;
  `?q=` is read and kept in the address) and `/learn/kubernetes-services` (a lesson in eight steps with a diagram that lights the parts each step is about,
  a four-check path for a Service with no endpoints, a lab to run on the reader's own cluster and four questions to answer aloud). `/notes` is a second address
  for the notes page. Everything the visitor adds or ticks is kept in their own browser (localStorage `bashdojo:progress`, IndexedDB `bashdojo-study`);
  nothing is sent anywhere and a new visitor sees zeros and empty lists, not sample numbers. (The answers came later in this branch: see the entry below.) Study files open in place only
  as text or as a picture decoded in a canvas; PDFs and other files are offered as a download, because the Content-Security-Policy has no `frame-src`
  or `blob:` image source and was left alone. The server lists each address in `_SPA_ROUTES` (the 16 book addresses are checked against
  `web/src/study/data/shelves.json` by `tests/test_study.py`). The pages load as one lazy chunk (45.7 kB, 15.1 kB compressed, and 10.7 kB of CSS) and each book as its
  own chunk (the largest, Kubernetes, is 65 kB), so no other page pays for them: the entry bundle grew by 5.3 kB (page titles and the footer
  links) and the entry stylesheet by 33 bytes. The footer's Pages column links Study questions, Your progress and Search. The earlier site's name and logo and its
  Pro, video, diagram-count and lab claims, its sign-in and payment pages and its Discord, YouTube and Udemy links were not ported.

- Add an answer to every study question, drawings for 1,780 of them, and a book reader at `/study/<book>/book`. The answers (and the Mermaid text of the
  drawings) come from the question bank's richer export that the owner supplied; the questions, levels and company tags in it are identical to the ones already
  on the site (checked row by row, all 2,530), and the byline is the owner's name from the brand file, at the owner's word. Sixteen files, `web/src/study/data/answers/<book>.json`
  (3.99 MB raw, about 1.27 MB compressed in all; the largest, Kubernetes, is 935 kB raw, 303 kB compressed), are fetched one book at a time, the first time a row of
  that book is opened or its reader is, so the list pages and the entry bundle do not pay for them (entry JS 559.30 to 560.09 kB; the reader is its own lazy chunk of
  15.5 kB and 10.8 kB of CSS). Before it was committed, each answer was normalised: the read-aloud wrappers and `data-s` markers removed, thirteen example-URL
  links turned into plain `<code>`, and the export's lab titles and lab links left out, because this site has no labs and so says nothing about them. A test holds
  every answer to a short list of tags with no links, scripts or attributes (but a code block's language) and the drawings to the three kinds the page knows, and
  that none names an address of this site or its owner. Drawings need `mermaid`, added as the one new dependency, **11.17.2, not the 11.12.2 the source branch pinned**:
  11.12.2 brings eight HIGH advisories (mermaid's own class-definition HTML injection, `lodash-es` prototype pollution and `_.template`, and the `langium` /
  `chevrotain` chain) that `npm audit` reports and the Jenkinsfile's Trivy stage would fail the build on; 11.17.2 is the version `npm audit` names as the fix and leaves none
  high (two low remain: `katex`, which mermaid uses only for math inside a drawing, and mermaid's range that names it; none of the 1,780 drawings contains math). It is installed with `--ignore-scripts` (only `fsevents` has an install script), loads on the first drawing, runs with
  `securityLevel: "strict"` and needs nothing from the Content-Security-Policy, which is unchanged. The reader is the owner's page-flip reader, with its own look (black desk, green cover and
  spine stitching, neutral paper, the "Question N" label and rule, monospaced chips, drawings in the book's green) rather than the site's navy, and with: two pages from 1100px and one below, keyboard, swipe, contents with a filter, text size and spacing, an
  optional page sound with no audio file, full screen, a remembered place, and a ribbon as its one motion; its icons are inline SVG, it shows no "Practice in a lab"
  badge (no labs here), its smallest text is 12px and its touch targets are 44px. Each list row links to the same question in the book (`?q=<n>`), and the book's Exit returns to that row. The server lists the sixteen reader
  addresses in `_SPA_ROUTES`, and `tests/test_study.py` keeps them equal to the data. The pages now say every question has an answer and how many have a drawing,
  and no longer say "one answer written so far"; the claims of the earlier site that this site cannot back (Pro members, video explanations, a count of real interviews)
  are still not made.

- Add CodeQL code scanning (`.github/workflows/codeql.yml`) for the Python server and the TypeScript front end, on every pull request
  and weekly, with the `security-extended` queries; add the front end (`web/`) to Dependabot, which watched only Python, Docker and
  GitHub Actions; add a `SECURITY.md` that sends reports to GitHub's private vulnerability reporting. Dependabot alerts and security
  updates and private vulnerability reporting were switched on in the repository settings.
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
  email address are left out; the address line is the one the owner asked for, and it was public in the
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

- Let the image build's front-end stage run the tests of the signed-in pages (2027-01-02). The Dockerfile's `web-build` stage copied only `web/` and
  `app/main.py`, but those tests read the interview questions and the Explore environment addresses from `app/study_data` and
  `app/environment_data` (moved out of `web/` when they left the public script), so `npm test` failed there (12 files, 50 tests) and no image could be
  built from `main`. The stage now copies both folders beside `web/`; lint, all 818 tests and the build pass in a sandbox that holds only what the
  stage copies.

- Bring `main`'s front-end install and type check back to green (2027-01-02). `npm ci` refused the repository: `web/package.json` asked for
  `@fontsource/instrument-serif` 5.3.1 while the lockfile (after Dependabot's bump) resolved 6.0.1 and recorded 5.3.1 as its own request; both now
  say 6.0.1, the only file the site imports from it (`400-italic.css`) is in that release, and the build still bundles the italic. Behind it, the
  Mermaid 13 bump had removed the `flowchart.htmlLabels` option the diagram set-up passed, so `tsc` failed; the option is dropped (13 draws
  labels as SVG text only, and a real interview diagram renders with the site's settings). `npm ci`, `tsc`, `oxlint`, 818 tests and the build pass.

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
- Serve the four Explore environment addresses from the server, to a signed-in visitor only, at the owner's word ("Do it here"; 2027-01-02). The cards
  (`SERVICE_CARDS`) no longer carry an address, so the public script names none of the four service hosts (only the `keycloak.lab.internal` sign-in host);
  `GET /api/environment/services` answers `[{id, href}]` from `app/environment_data/services.json`, a file of the image, and the page joins them to the cards
  by id: a card is a link only once its `https` address has arrived, a 401 brings the sign-in wall back, and the saved copy of the site names the services
  without links and asks for nothing. This supersedes the next entry's remark that the addresses stay in the public script. The fetcher shared with the
  interview questions is now `account/gated.ts` (was `study/remote.ts`); the Python test that allow-lists the hosts in the bundle now allows only the sign-in host.
- Open Explore environment only to a signed-in visitor too, at the owner's word ("need to sign it before you can explore the environment"; 2027-01-02). `/environment` (and `/hiring`, and the trailing-slash form) shows the same wall as the Books and the questions, "Sign in to explore the environment", naming the four services (from `SERVICE_CARDS`, so it cannot drift) but linking to none, and Sign in and Create account come straight back to the page. It is a page wall only: the four service names and `lab.internal` addresses remain in the public script, as before, and work only from the invited network with each service's own login. A saved copy of the site still shows the page (services named, not linked, with screenshots), because it has no accounts to sign in with. Where the site takes no sign-ins the page reads "closed for now". Tests: the wall for every address of the page, the signed-in page with its four services, the saved copy, and `sectionOf`.
- Open Books and Interview Q&A only to a signed-in visitor, and send Sign in and Create account straight to the provider, at the owner's word ("only have access to books and interview questions after they sign in ... why is sign in not opening the sign in page immediately and why create account looks the same like a sign in page"; 2027-01-02).
  - **The gate.** `/books`, each book and its reader, `/study`, each of its books and its reader show a wall (Sign in, Create account, what is behind them) in the site's own frame to anyone not signed in; with no provider configured they say "closed for now". The visitor's own notebook and progress and every other page stay open, and a saved copy of the site (`build:snapshot`) shows both parts closed. The library API now answers 401 to every request without a token, a public book means "every signed-in visitor", a private one the owner only, and the files are no longer offered as a link a browser could open without the token (the reader's "open the PDF" link is gone). The interview questions and answers are now sent by the server too (next item), so the wall is real protection for both parts.
  - **The questions and answers leave the page's script.** The 16 books' rows (296 KB) and answers (3.8 MB) moved from `web/src/study/data/{books,answers}` to `app/study_data/` and are served by a new read-only `app/study_api.py` in the library service (`GET /api/study/books`, `/api/study/books/<slug>`, `/api/study/answers/<slug>`, also HEAD): a valid token or 401 before any lookup (the same 401/429/503 as the library), names read only from the folder's own list (`..`, upper case, extra segments and unknown names are 404), gzip, ETag with 304 (after the sign-in check), `Cache-Control: private, no-cache`, `Vary: Authorization`. The page loads a book's rows and answers when it is opened, with the sign-in's token (`study/remote.ts`), and the public bundle no longer contains a single question or answer (checked by grepping the build). A token that stops working mid-page brings the wall back saying the sign-in ended. `STUDY_DATA_DIR` moves the folder; the k8s Ingress needs a `/api/study` path to `books-api` (held, uncommitted in the scratch clone). Tests: 12 server tests (`tests/test_study_api.py`, mutation-checked by removing the sign-in call), the fetcher (`study/remote.test.ts`), the wall (ended, snapshot closed, nothing requested while signed out), and `tests/test_study.py` guards (the page carries only `shelves.json` and `companies.json`, the data folder matches the shelves' slugs and counts, it is not served as a static file).
  - **Straight to the provider.** The bar's and the wall's Sign in and Create account links leave for the provider's form on a plain click, with no page of the site in between, replacing this page in the history so Back does not loop. They remain anchors to `/signin` and `/signup`, which open the provider's form by themselves when reached and keep their button only as the retry after a failure.
  - **Create account is its own page.** It carries three numbered steps under the panel; Sign in keeps the short list of what an account holds. The local stand-in provider's sign-up screen is a two-panel card with a confirmation field and a way over to Sign in, unlike its compact sign-in card.
- Make the bar's links all plain text, at the owner's word ("fix text highlights: I see a line under Home and Explore environment is highlighted"; 2027-01-02). The current page's one-pixel accent
  underline is gone, and Explore environment is no longer a solid green button: it is the last link of the bar like the others (the home page's own Explore environment button is unchanged). The current
  page is still the brighter link, with the soft fill behind it. The bar's Sign in and Create account links follow the same rule.
- Keep the books' files out of git (`.gitignore`: `app/static/assets/book-*`). They are other authors' PDFs and pictures, so they stay on the owner's
  machine and are meant for a private library on the server. `tests/test_study.py` checks the size of each book file that is present and the list always.
- Show the site's name as "bashdojo" and nothing more, at the owner's word ("the site address from which it will be accessed on the browser is [the .com address] but on the website itself use only bashdojo"). `brand.json`'s `name` is "bashdojo" again, the same word as `slug`, and the domain is not put in `formerNames` (that file is bundled into the page, and the domain is written nowhere in the site): `tests/test_brand.py` scans every source, doc and design-notes file for it instead. The wordmark is "bash" and "dojo" with no ending (`BRAND.suffix` is empty), the page titles are `<Page> · bashdojo` and `bashdojo | A homelab run like production`, and the README, PRODUCT, DESIGN, the Dockerfile label, `openapi.yaml`, `app/main.py`, `app/dashboard_api.py` and the design notes say "bashdojo". The domain is written nowhere in the site (a test now holds that) and nothing is set from it: still no link, canonical URL, `og:url`, absolute `og:image`, sitemap host, CORS or CSP origin, cookie domain or hostname config, because the owner has said where the site is reached, not asked for any of those. The two entries below that describe the ".com" name are history.
- Turn the footer globe four times faster, at the owner's word ("make the glob to spin faster"): one turn takes 30 seconds, was 120 (`LOOP_SECONDS` in `globe/globeMath.ts`, the one number that sets it). It is 12 degrees a second, 0.4 of a degree a frame at the 30 frames a second it draws, under two pixels at the edge of the globe. It still loops with no seam, draws only while near the window, and with reduced motion or a paused switch it holds one pose. A test holds a turn between 20 and 60 seconds.

- Rename Study to Interview Q&A and Notes to Books in the header, the footer, the page titles and the search filter, at the owner's word. The page that was called Interview Q&A at `/interview` (questions about this platform) is now Platform Q&A, so two pages with different contents do not share a name; the search filter already called it that. `/notes` now opens Books and the notebook moved to `/books/notebook`, reached from Books (its own page has a link back). The Python app serves `/books` and `/books/notebook` as well as `/notes`.

- Restyle the whole site to a dark navy page with one green accent, taking only the general look (a dark navy ground, one green
  accent, a centred first screen with a solid and a ghost button, a framed live panel, a footer in columns) from a reference the
  owner named; the colours are this site's own and no code, image, logo or wording was taken. The palette is one set of tokens
  (`--bg` #0a1322, `--ink` #eef3fb, `--muted` #a8b5ca, `--accent` #3fd68b) and every pair is held at 4.5:1 or better by
  `styles/palette.test.ts`. Green is the accent and healthy; amber is for warnings only (stale, degraded, not ready), so a warning
  cannot pass for health; blue is information. Buttons are 10px-radius rectangles, not pills; the header ends in a green
  "Explore environment" button; the footer is three columns (Pages, Evidence, Contact) on a plain navy and no longer needs a scrim.
  The globe, the ledger's 3D objects, the topology map and the favicon take the accent too. The `/environment` page keeps its own
  warm palette and is not restyled.
- Make the home page's first screen still and plain: the headline (its middle line in the accent), one paragraph, two buttons and
  the live status strip as a framed panel, all on the first screen at 1280×800 and at 375×812, with nothing moving on scroll. The
  one drawn sky is now a framed panel under it with the CI/CD line on it (`sky/SkyPanel.tsx`): its clouds drift only while it is
  on screen and not with reduced motion or on a phone, and without WebGL it is a blue panel with the same line. Every other page
  stands on the navy and the starfield. First-load size went down (JS 539.7 to 537.4 kB, CSS 127.4 to 125.1 kB, uncompressed).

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

- Remove files the site and its pipeline do not use (2027-01-02): nine planning notes at the top level (`task.md`, `implementation_plan.md`,
  `system_architecture.md`, the `platform-lab-live-dashboard-*` set and three others), nine diagrams in `docs/` that nothing linked to (among them
  a 2.4 MB `cluster-architecture.png.png`), the committed AI-tool state (`.claude-flow/`, `.agents/`, `skills-lock.json`, `opencode.json`) and
  `open-studio`, a link to another repository with no `.gitmodules` entry. The tool folders and files are now in `.gitignore`. Nothing the
  Jenkinsfiles, the workflows, the Dockerfile, `scripts/` or the tests read was touched; `docs/runbooks`, `docs/licenses` and
  `docs/ui-component-attribution.md` stay. The eagle videos stay too: `tests/test_app.py` serves them.
- Remove the home page's sound switch and the wind it played, at the owner's word ("remove the sound"; 2027-01-02): the round Sound button in the bar, `night/SoundSwitch.tsx`, its stylesheet, the
  browser-made wind (`eagle/ambience.ts`) and the Web Audio stand-in only its tests used. The bar keeps its empty place for a page's one tool. The book reader's page-turn click is a different feature and stays.
- Delete eight pages and the Evidence group, at the owner's word ("Deleted from the site completely", "not moved elsewhere", "do not backup"; 2027-01-02):
  The cluster, live (`/live`), Kubernetes (`/kubernetes`), CI/CD & GitOps (`/ci-cd`), DevSecOps (`/devsecops`), Observability (`/observability`), Search
  (`/search`), A restore drill (`/kubernetes/restore-drill`) and the Kubernetes Services lesson (`/learn/kubernetes-services`), with the footer's Evidence column
  (`content/evidence.ts`, `EvidenceMenu`) and Search link. Each address, and the older aliases that led to them (`/security`, `/work/platform`,
  `/work/delivery`, `/work/observability`), is now the branded "not found" page, and the server answers them with a 404 and no page shell (they are out of
  `_SPA_ROUTES`). Deleted with them: their pages, sheets (`live.css`, `drill.css`, `lesson.css`, `evidence.css`, `platform-pages.css`, `morph.css`) and tests; the
  restore-drill record (`content/drill.ts`) and the site search (`study/search.ts`); the lesson (`study/lesson/`); and the code that only they used: the 3D
  cluster (`components/live/`), the cluster morph, the 3D feature objects (`objects/`), the Evidence tiles on the home page's data, and the "Delivery"
  diagram (`diagrams/delivery.svg`, its source and notes), which was only drawn on `/ci-cd`. In the interview questions the "Backup & restore" book and the
  "restore drill" question go, the other books lose their link to a page that is gone, and the platform overviews no longer end in one. Links to the deleted
  pages are taken out of Architecture, Flow, About, Explore, Inventory and the hiring page. No backup was made, as asked.

- Delete the three pages that were kept the first time, and the old home page's code, at the owner's word ("Delete them"; 2027-01-02): one pipeline run
  (`/ci-cd/run`), the admission page (`/devsecops/admission`) and the application list (`/kubernetes/inventory`). Each address is now the branded "not found" page
  and is out of `_SPA_ROUTES`, so the server answers it with a 404 and no page shell. Deleted with them: their pages, the run board (`RunBoard`), the
  inventory record (`content/inventory.ts`), the records book of the interview questions ("One real run", "Argo CD inventory" and the "Records" heading: five books
  are left, in two groups), the admission drawing (`diagrams/admission.svg`, its source and the delivery and admission notes in `content/diagrams.ts`, whose
  `FlowNote` type now lives in `content/flow.ts`), the run's timing, digest and change lists, and the links to the three pages from Architecture, Flow, About and the
  platform text. Also deleted: every source file the running site no longer reaches, about a hundred files with their tests: the unrouted home page (`HomePage`, the layer
  orbit, the pillars, the pipeline walk, the promotion flow, the portfolio sections), the Eagle hero and its status strip, the sky panel, the gradient, the
  liquid-metal logo (and its PolyForm Shield licence file, which travelled with it), the 3D pillar objects, the flashlight, the unused shadcn badge, button and card,
  `content/{home,layers,caseStudies,explore}.ts`, the sheets they used, and the style rules that only they or the deleted pages used. Kept: the text the
  interview answers are built from (`content/platform.ts`, `content/admission.ts` and `content/run.ts`, now without anything only the pages read), the sound
  switch's `eagle/ambience.ts`, and the status feed with the saved-copy notice. Also removed, because nothing imports them now: the packages `@shadergradient/react`,
  `@radix-ui/react-slot` and `class-variance-authority` (and two private dependencies of the second, `@radix-ui/react-compose-refs` and
  `@radix-ui/utils`); nothing else in the lockfile changed. No backup was made, as asked.

- Delete the interview notes page (`/interview-qa`), at the owner's word ("remove even /interview-qa"; 2027-01-02). The address is now the branded
  "not found" page and is out of `_SPA_ROUTES`, so the server answers it with a 404. Deleted with it: the page (`NotesPage`) and its three note components, the
  reader and store of the visitor's notes files (`content/notes.ts`), the PDF notes importer (`content/notesPdf.ts`), the "Interview notes" total and block on
  `/progress`, the add-control rules of `styles/notes.css`, and their tests. Kept: `content/pdfRead.ts`, cut down to the one pdf.js worker the Books reader uses (the
  text reader for notes is gone), pdf.js itself (`pdfjs-dist`), and `getStorage`, which moved to `lib/storage.ts`. Notes a visitor had already added stay in that
  browser's storage (`interview-notes.v1`), unread and unsent; the site does not delete them. No backup was made, as asked.

- Delete three of the four drawings on `/flow`, at the owner's word (the text of "Reaching the site", "What the browser is sent" and "What the server does" pasted
  with "remove"; 2027-01-02): a visit from the browser to the pod and back, what the browser is sent, and what the server does with a request, with the line under them
  ("Every step was read from a file in the public repositories on …"). `/flow` now holds one drawing, "From a commit to the cluster". Deleted: the three sections of
  `FlowPage`, their drawings (`src/diagrams/{visit,frontend,backend}.svg`) and Archify sources (`web/diagrams/{visit,frontend,backend}.archify.json`), their notes
  (`VISIT_NOTES`, `FRONTEND_NOTES`, `BACKEND_NOTES` in `content/flow.ts`), the tests that held those notes to `app/main.py`, the Dockerfile and the status hook, and the
  two Python tests that did the same. The page's description, the server's route list comment, the README, DESIGN.md and the navigation comment now describe one
  drawing, and so does the fact row at the top of the page, which lost "Hops to the pod: 4" (the visit drawing's number) at the owner's word. No backup was made, as asked.

- Delete the Architecture (`/architecture`) and Flow (`/flow`) pages, at the owner's word ("delete the architecture and flow pages"; 2027-01-02). Both addresses,
  and the three older ones that led to Architecture (`/work`, `/projects`, `/docs`), are now the branded "not found" page and are out of `_SPA_ROUTES`, so the
  server answers them with a 404 and no page shell. Deleted with them: the two pages and their tests; the cluster map, its panel and the infrastructure stack
  (`components/architecture/`); the diagram component (`components/diagram/FlowDiagram.tsx`), the last drawing (`src/diagrams/gitops.svg`), its Archify source
  (`web/diagrams/gitops.archify.json`), `scripts/extract-diagram.mjs` and the GitOps notes (`content/flow.ts`); the sheets `architecture.css`, `flow.css` and
  `infrastructure.css`; the bar's and the footer's links to both; and the tests that only they had (`tests/test_flow_page.py`, the diagram, stack and
  flowing-line checks). The bar is now four links (Skills, Interview Q&A, Books, Explore environment). The home page's first button, "See the architecture", went
  with its page, so the hero has one button, Explore environment. Kept: the records the interview answers are built from (`content/architecture.ts`,
  `content/infrastructure.ts`), which the Explore environment cards and the walkthrough also read. The Architecture book of the interview questions loses its link
  to the map's page (`Topic` has no `href`), and the four path answers and the "what is not public" answer, whose only link it was, now have none (the test that
  wants a link on every answer exempts them by name). No backup was made, as asked.

- Remove the Resume page, at the owner's word ("Remove the page", when the design review offered a print button for it): the `/resume` route,
  `ResumePage`, its content (`content/resume.ts`), its sheet (`styles/resume.css`) and their tests, the links to it in the header bar, the
  footer's Pages column, the Eagle home's links and the end of About, and its entries in the page-title table, the search's page list and the
  server's list of routes that serve the application. `/resume` is now the branded "not found" page, and the server answers it with a 404 for
  the address like any other unknown one (both are tested). About now goes on to Explore the environment, where the resume went. The bar is
  five ways in (Architecture, Skills, Interview Q&A, Books and Explore environment), and so is the "not found" page's list, which reads from the
  same list. The page was in the base commit, so it stays in git history and in any build already deployed; this removes it from the tree only.

- Remove three things from the home page, at the owner's word ("remove all this"): the window that plays one pipeline run ("Watch the run"), the live cluster's scroll-pinned cloud, and the "Six pages, each a click from its source" ledger with its 3D objects and its Interview Q&A row. `morph/`, `objects/` and their tests are kept on disk (`RunBoard` is still the board on `/ci-cd/run`); `scrub.css` now times only the closing heading.

- Remove the home page's flight through the cabin window, and with it the cabin wall, the "Scroll" cue, the header's bare-on-the-wall
  state, the scroll-eased sky and the cloud drift tied to the scroll position (`sky/flight.ts`, `sky/useFlight.ts`,
  `sky/flight.css`, `sky/store.ts`, `sky/SkyBackdrop.tsx` and their tests). The plain headline, the live status and the buttons
  now come first and do not wait on a scroll or on graphics. The shader and the painter stay, for the sky panel.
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
