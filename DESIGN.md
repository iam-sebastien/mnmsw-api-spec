---
name: bashdojo
description: A dark navy portfolio with one green accent that shows a real Kubernetes platform, each claim a click from its source.
colors:
  navy: "#0a1322"
  navy-raised: "#111d33"
  ink: "#eef3fb"
  mist: "#a8b5ca"
  accent: "#3fd68b"
  accent-hover: "#6ee7a8"
  on-accent: "#05140d"
  signal-amber: "#e3b062"
  signal-blue: "#7fb0e6"
  signal-rose: "#c98787"
  hairline: "rgba(172, 194, 230, 0.17)"
typography:
  display:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 6.2vw, 5rem)"
    fontWeight: 600
    lineHeight: 1.04
    letterSpacing: "-0.035em"
  headline:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.875rem, 6vw + 0.35rem, 5.75rem)"
    fontWeight: 520
    lineHeight: 0.92
    letterSpacing: "-0.055em"
  title:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.25rem, 0.5vw + 1.1rem, 1.5rem)"
    fontWeight: 500
    letterSpacing: "-0.03em"
  figure:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(1.875rem, 1.4vw + 1.5rem, 2.75rem)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.65
  lede:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    letterSpacing: "0.1em"
  eyebrow:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    letterSpacing: "0.12em"
rounded:
  control: "10px"
  node: "10px"
  card: "16px"
  panel: "18px"
  belt: "24px"
  pill: "999px"
spacing:
  unit: "8px"
  touch-target: "44px"
  gutter: "48px"
  gutter-narrow: "20px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-ghost:
    backgroundColor: "rgba(17, 29, 51, 0.86)"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "48px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.mist}"
    rounded: "{rounded.pill}"
    padding: "9px 16px"
  chip-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
  node:
    backgroundColor: "rgba(17, 29, 51, 0.92)"
    textColor: "{colors.ink}"
    rounded: "{rounded.node}"
    padding: "9px 14px"
  panel:
    backgroundColor: "rgba(17, 29, 51, 0.86)"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "22px"
  nav-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
    height: "44px"
---

# Design System: bashdojo

## Overview

**Creative North Star: "The Observation Deck"**

The site is a calm, high view over real systems. Every page stands on one dark navy with a field of stars, the type is large and quiet, one green accent does all the pointing, and every claim is a click from the public file it came from. It is an engineering portfolio for recruiters, hiring managers and platform engineers, not a product being sold: make the engineering legible at a glance and the evidence easy to inspect.

The home page is laid out like the escbash landing page the owner pointed to, with this site's own facts in it. It opens on a still, centred first screen: the brand lockup (the mark and the name), a one-line eyebrow in mono capitals ("A homelab run like production"), the headline in Inter 700 at 41 to 74.5px, line-height 1.04, tracking -0.03em, with its middle line in a rainbow gradient (orange, gold, green, blue) as the one coloured phrase, one paragraph that leads with the site's own description of itself, a solid gradient button (green to teal, 46px, 10px radius, a soft green glow) and a quiet one (black at 50% with a 1px white-at-18% border, "Explore environment", which opens `/environment`, as the header's pill and the closing section do). The live status strip that used to stand under the buttons was taken off at the owner's word. All of it is there at once, on a 1280×800 screen and on a 375×812 phone, and none of it moves with the scroll. Under it is a window (max 1056px, 12px radius, near-black, a 41px bar with three dots and a mono title, and the page's one shadow) in which the recorded run plays by itself (`night/RunReel.tsx`, under the eyebrow "See a run in action"): the run's own eight steps as a list in mono, a UTC clock and a thin progress line above them, each step lit when the run's clock reaches it (`lib/runPlayback.ts`: 12 seconds for the 1 hour 46 minutes), the latest in the accent, the refused step in a muted red, the rest not yet reached shown at full strength with a hollow ring where a reached step has a filled dot and the muted ink where a reached step has the full ink (never faded: a quarter-strength row left the times at 1.7:1 and the flag at 2.1:1, and every word here is now at least 7:1), held for 3 seconds at the end and then again. It stops while it is off screen, and with reduced motion nothing moves and every step stands lit. Nothing sits under it: the one-line caption ("A real run, recorded. Played here in 12 seconds; it took 1 hour 46 minutes.") and its "See every step" link to the run's own page were taken off at the owner's word ("delete this completely"). The window is the owner's "recorded pipeline run" in the place the reference gives to its recorded lab; nothing is added to the run. Under the window runs one strip (`.night-marquee`, 60 seconds a lap, `aria-hidden`, still with reduced motion) of the names of the interview books as `$ name`, in mono. Last comes the closing area (Open the real platform, Explore environment, Get in touch, and the looping globe), where the page ends. A block on reading the books in the browser ("Learn by reading, right in your browser.", an "Open the books" button and a terminal-style panel) followed the globe for a while and was taken out at the owner's word; the Books section is reached from the header and the foot. The run window, the live cluster's cloud and the ledger of one row for each page of evidence were on this page before and were taken out at the owner's word; the cluster morph and `objects/` were deleted on 2027-01-02, at the owner's word, and later that day so were the run's own page (`/ci-cd/run`), the admission page, the application list and the rest of the old home page (its layer orbit, pillars, pipeline walk, promotion flow, gradient, liquid-metal logo and the Eagle hero), all without a backup. The first screen used to be a flight through a cabin window, driven by the scroll; it was taken out so the plain facts come first and nothing waits on a scroll or on graphics. Each inner page then has its own signature section (a list of tools, a shelf of books), but the frame around it never changes: one big headline with an accent tail, one figures row, one signature section, one link on.

Below the first screen only the closing heading comes into place by the scroll position, not by a timer (`web/src/night/scrub.css`): it comes up and in as its top edge enters the screen. It is a CSS scroll-driven animation (`animation-timeline: view()`), so it plays backwards with the page, runs off the main thread and needs no script; only opacity and transform; fill `backwards`. Browsers that cannot tie an animation to a scroll position, and visitors who asked for less motion, see it whole. Nothing on the home page is pinned.

It rejects the look of a software company's marketing site, scrolling text marquees (the one strip of book names under the home page's window is the exception, and it is decoration), invented counters, automatic carousels, walls of text and pages that offer many options. A page makes one point.

**Key Characteristics:**
- One navy palette, one accent (green), status colours only where a status exists.
- Big, tightly tracked headlines; small, quiet supporting text.
- Thin hairline borders and tonal layers instead of shadows; frames with a 10 to 14px radius, not pills.
- Motion that settles things into place, never decoration on live data.
- Every figure and claim traceable to a public source, with the check date shown.

## Colors

A deep navy with one green accent. Amber, blue and rose are for meaning only; none of them decorates.

### Primary
- **Accent** (#3fd68b, 9.9:1 on Navy): the only accent. The tail of every headline, links, the selected chip, the focus ring, the primary button, the arrow on "next" links and the "+" on folds. Hover moves it to **Accent Hover** (#6ee7a8). Text on it is **On Accent** (#05140d, 10.1:1).

### Secondary
- **Healthy** is the accent itself (`--ok`), and always with a text label beside it.
- **Signal Amber** (#e3b062, 9.4:1): a warning only: stale, degraded, not ready, progressing. Never green, so a warning cannot pass for health.
- **Signal Blue** (#7fb0e6, 8.2:1): information and the second line of a figure.
- **Signal Rose** (#c98787): refused, and always with a text label beside it.

### Neutral
- **Navy** (#0a1322): page background, with a faint blue glow at the top of every page.
- **Navy Raised** (#111d33): panels, nodes and cards sit one step above the page.
- **Ink** (#eef3fb, 16.7:1): primary text.
- **Mist** (#a8b5ca, 9.0:1 on Navy, 8.1:1 on Navy Raised): secondary text, labels, captions.
- **Hairline** (rgba(172, 194, 230, 0.17)): every border and divider.

`styles/palette.test.ts` holds these pairs: ink and mist on the page and on a raised panel, the accent, amber and blue as text, and the label of a solid accent button at rest and hovered, all at 4.5:1 or better.

### Named Rules
**The One Accent Rule.** Green is the only accent. Amber, blue and rose mean a state and never decorate; no second accent colour is introduced.

**The Text Beside Colour Rule.** A status is never shown by colour alone: the dot always has its words (healthy, out of sync, refused) next to it.

**The Exception Rule.** The `/environment` page keeps its own warm accents (champagne #e8c08a, copper #b9773a, paper #f6efe6) for the gold italic words of the headline, the eyebrow and the paper-cream cards, but nothing else: it has no picture and no ground of its own, so it shows the same default background as every other page (the site's navy, `--bg`, with the night sky behind it). Its layout is the other pages' frame with the text centred: the normal header on top, then the eyebrow (with a short rule either side, dropped on a phone), the headline (at the page-headline size, `--fs-display`), the paragraph and the four service cards in one row (two by two below 900px, at most 1040px wide), all on the centre line of the `shell` column, and then the footer. There is nothing below the cards: the page has no disclosure or other section (the reviewer-access disclosure was removed). The page is entirely still: no background clip, no letter-by-letter headline, no entrance for anything; everything is in place from the first frame, for every visitor. The cards keep only their small lift on hover (and not even that for a visitor who asked for less motion).

## Typography

**Display Font:** Instrument Serif (Georgia fallback), only for the italic emphasis on `/environment`.
**Body Font:** Instrument Sans Variable, self-hosted through Fontsource, for everything else. Until it arrives the text is set in a local Arial (or Liberation Sans) stretched to its measure by three `@font-face` fallbacks, "Instrument Sans Fallback" (`size-adjust`, `ascent-override`, `descent-override`, one per weight band), then the system sans.
**Wordmark Font:** none. The wordmark is live text in the site's monospace (`.wordmark`, `--mono`), so no wordmark face is loaded. Marko One belonged to an older, all-capitals wordmark on the Eagle hero, which has been deleted.

Instrument Sans carries the site. Headings are weight 520 with tight tracking and balanced line breaks (`text-wrap: balance`); there is no italic face, and font synthesis is off, so the green headline tail renders upright.

### Hierarchy
- **Home display** (Instrument Sans 600, 2.5rem to 5rem, line-height 1.04, tracking -0.035em, centred): the home headline, "I build, ship, run and manage a 7-node Kubernetes platform for" (the owner's own wording) and a last word that is typed out, held, taken away and replaced: DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering, SRE Engineering (the owner's list, in their order; `night/TypedWord.tsx`). The word is the one phrase in colour (orange, yellow, green and blue) with a accent cursor that blinks once every 1.8 seconds; it types at 130ms a letter, goes at 65ms, holds 2.2 seconds, and the widest word's room is reserved so nothing moves. It is drawn from `data-text`, so a screen reader gets the whole list once instead of a changing word; with reduced motion it stays on "DevOps" with no cursor, and it waits while the tab is hidden. On a phone it takes its own centred line, scaled to fit. The paragraph under it is "On Proxmox, with GitOps delivery, observability and security gates."
One scale serves every page. It is ten named steps in `:root` (`--fs-label` to `--fs-display`), and a stylesheet picks a step, never a size of its own. `styles/typeScale.test.ts` holds it: ten steps, nothing set under 12px, every card and step title on one step, every page headline on the display step.
- **Display** `--fs-display` (520, 46 to 92px, line-height 1, tracking -0.04em, max 13.5em): each inner page's one h1, its last words in the accent. The questions page, an index whose way in must stay on the first screen, takes `--fs-display-sm` (36 to 72px). 92px is the ceiling; no headline goes above 6rem.
- **Figure** `--fs-figure` (500, 30 to 44px, line-height 1, tracking -0.03em): the numbers in a page's figures row, and the one large number on a ring.
- **Heading** `--fs-heading` (520, 26 to 36px, line-height 1.1, tracking -0.03em): a section's own heading, such as the record heading, a group heading and the "next page" link text.
- **Title** `--fs-title` (520, 20 to 24px, line-height 1.2, tracking -0.02em): every card, step, row and panel title. One size, so a block on the Progress page reads as the same kind of thing as a card anywhere else.
- **Lede** `--fs-lede` (17 to 20px, Mist, max 31em): the one sentence under a headline, and a question in the interview shelf.
- **Body** `--fs-body` (16px, line-height 1.65): running text and a fold's summary. **Body small** `--fs-body-sm` (15px): a paragraph inside a card, a step or a table.
- **Small** `--fs-small` (14px): buttons, table cells, secondary text. **Meta** `--fs-meta` (13px): captions, timestamps, notes, code.
- **Label** `--fs-label` (12px, tracking 0.1em, uppercase, Mist): captions under figures, lane names, status words. 12px is the floor for anything on the site; there is no 9, 10 or 11px.
- **Eyebrow** (12px, 600, tracking 0.12em, uppercase, accent): the small line above a headline, on the pages that still carry one.
- **Brand name** (15px, 600, tracking 0.14em, uppercase): "SEBASTIEN" in the header.

### Named Rules
**The Measure Rule.** Running prose is one reading width, `--measure` (32.5em, about 70 characters a line), set on the rule that owns the paragraph; a card narrower than that is left alone. Widths are in `em`, never `ch`: a ch is the width of a zero, 0.68em in Instrument Sans and 0.56em in the fallback shown first, so a width in ch moves every line when the font arrives. The book catalogue (Inter) and the environment page's centred hero copy keep their own widths.
**The Role Rule.** Display, heading, title and figure each carry one leading and one tracking (`--lh-*`, `--ls-*` in the root) and a rule sets them by those names, never a number of its own; tracking never goes below -0.04em, and a heading that wraps never falls back to the body's 1.65. `styles/typeScale.test.ts` holds it.
**The Last Line Rule.** Running text is `text-wrap: pretty` (no last line of one word) and headings stay `balance`. Times and the live status line are tabular figures (`time`, `.tnum`), so a ticking value does not jitter.
**The Accent Tail Rule.** A headline has at most one coloured run, at its end, in the accent. The home headline's coloured run is its middle line.

## Layout

A single centred column on a 1320px canvas, with the header fixed to the top and a footer in columns at the foot.

The shared width is `min(1320px, 100% - 96px)`, a 48px gutter each side, which becomes `min(100% - 40px, 720px)` at 900px and below and `100% - 36px` at 600px and below (the Books and interview-index frame, `.cat`, takes the same container through the `shell` class and sets no sides of its own, so its left edge is the header's at every width). The inner-page frame pads its top and bottom by `--space-page` (32 to 56px), for the older `.page` frame (Live, the run, "not found" and the error page) as much as for `.pf`, so every page starts and ends the same distance from the bars; the long lines on the restore drill are capped at `--measure`; there is no extra padding at the foot, so the last row of a page sits about 140px above the footer text at 1440 wide, where it was 270 to 290px. Spacing sits on a 4px grid: every margin, padding and gap written in pixels in the pages' own stylesheets is a multiple of 4, and `web/src/styles/spacing.test.ts` fails when one is not (189 declarations were snapped when this was measured: 10→12, 14→16, 18→20, 6→8 and so on; values inside `clamp()`, `min()`, `calc()` and `var()` and the 1 to 3px hairline offsets are left alone). The sheets that keep the reference's or the owner's own spacing are outside it on purpose: the catalogue, Skills, Interview Q&A, notes, study, books and Solis sheets, the home page (`night/`) and the cursor. Three steps in `:root` set the larger gaps so no page picks its own: `--space-page` (32 to 56px, the frame's top and bottom), `--space-section` (36 to 60px, between two sections of a page) and `--space-block` (24 to 36px, between a head and its figures, and before the footer). The sticky header is 80px tall; anchors clear it with 96px of scroll padding (124px at 900px and below). Every interactive target is at least 44px tall. The breakpoints in use are 1100, 900, 700 and 600px, the most common being 900px.

**Touch targets.** The smallest hit area is one token, `--hit: 44px` in `:root` (`spacing.touch-target` above is the same number), and a stylesheet asks for it with `min-height: var(--hit)`, never with a 44 of its own; the shared button uses `min-h-(--hit)`. Every standalone control reaches it: buttons, summaries, fields, the links in a row or a list, the nav, the footer links, the back links. The drawing is not made bigger for it: the box grows (`min-height`, padding, a `min-width` for a short word) or the control is a 44px box around a small drawing. A checkbox is a 44px input (`appearance: none`, with 12px of negative side margin so the row does not widen) around a 20px drawn box and a tick, with the focus ring drawn on the box, not the 44px square; a dot on the live page is a 44px button around a 10px dot, its ring a 32px circle; the drawn parts are pseudo-elements, so a 20px `::before` is not a small target. A link inside running text is the one exemption, and is not padded. Neighbouring targets sit edge to edge or apart, never over each other. Vitest's jsdom cannot measure layout, so `styles/touchTargets.test.ts` holds the cause: the token is `44px` and named once, no stylesheet has a 44 of its own, and no rule sizes a link, button, summary, checkbox or field under 44px; the measurement itself is `getBoundingClientRect` of every control on every page at 375px and at desktop width, in a browser.

**Page titles.** Each address has its own title, `<Page name> · bashdojo` (the name read from `brand.json`; `pageTitle()` in `brand/brand.ts`), where the page name is the page's own headline or its nav name (the home page keeps `bashdojo | A homelab run like production`). `content/pageMeta.ts` gives every page its title and description and the client sets them on each change of page (`usePageMeta`); an older address (`/work`, `/security`, `/ops`, `/hiring`, `/notes`, `/work/*`) has the title of the page that replaced it (`content/routeAliases.ts`), and an address that draws "not found" (an unknown path, `/walkthrough` before it has screenshots, `/dashboard` in a saved copy) says so. That page is in the same frame as the others: the headline "This route is not part of the lab.", one line naming the address that was asked for (as text, never as markup) and saying nothing about why it is missing, and a list of links to Home and every page the top bar reaches, read from the bar's own list (`content/navigation.ts`) so the two cannot drift. The script-less reader sees the same title, description and social tags because the build writes `route-meta.json` beside the bundle (`content/routeMeta.ts`, the `route-meta` plugin in `vite.config.ts`: each address's title and its description from `pageMeta.ts`, every description unique) and `app/main.py` puts the address's own into the `<title>`, `<meta name="description">`, `og:title` and `og:description` of the page it sends, escaped; the Content-Security-Policy allows no inline script, so none of it can wait for one. The social tags are text only (`og:type` website, `og:site_name`, `og:title`, `og:description`, `twitter:card` summary): no `og:url`, `og:image` or canonical link is written until the owner asks for them (the owner has said the site is reached at its own domain, and has asked the pages to call it only "bashdojo"), and a test holds the page to exactly those tags. A browser that runs no script is shown `<noscript>` in the shell: the name, one sentence (the pages are drawn by script) and the main pages as links on this site, taken from `content/navigation.ts` so they match the header. An address the server does not serve gets a 404 in JSON, not the shell.

On phones the pages stay one column, and the header becomes a Menu disclosure with the links stacked in one column.

## Elevation & Depth

Flat, layered by tone. Depth comes from raising a surface one step (Navy to Navy Raised) and outlining it with a Hairline, not from shadows.

There is one shadow, a soft drop (`0 30px 80px rgba(5, 10, 15, 0.45)`) under the recorded-run window on the home page. Blur is limited to the sticky header (16px over 92% Navy), the hero's chips and ghost button (10px), and the live cluster's readout (10px). The foot of each page is a Hairline above a slightly darker navy, with no glow or scrim (see Footer).

### Named Rules
**The Flat Rule.** Surfaces are flat at rest. Apart from the two shadows above, no drop shadow on a card, node or panel.

## Shapes

Soft but not round. Buttons and controls take a 10px radius, cards 16px, panels 18px and the home page's run window 12px; chips are pills (999px); status dots and the brand mark are circles.

## Components

### Buttons
Two forms, both 48px tall with a 10px radius. **Primary** is solid Accent with On Accent text (600, 16px), padding 0 24px, moving to Accent Hover on hover. **Ghost** is Navy Raised at 86% with a 1px Hairline border and Ink text (600), the border brightening on hover. Focus is a 2px accent outline with 3px offset (5px elsewhere on the site).

### Navigation
Calm and short: the brand lockup (the mark, the name "bashdojo" as live monospace text with "dojo" in the accent, and a second line, "Built and run by Sebastien Atemnkeng", dropped below 600px where there is no room for it), then the links (Home, Skills, Interview Q&A, Books, Explore environment) in Mist at 13px, all of one kind: plain text, brighter (Ink) on the current page and under the pointer, with a soft fill behind the current one that the pointer also carries from link to link. No link is underlined and none is a solid button (44px tall, like every other target; Explore environment is the last link of the folded menu too). Explore environment is the home page's own button below the headline, not the bar's. Interview Q&A is the question books at `/study`; it is marked as the section on a book's page under it. Books, right after it, is the visitor's own files on shelves at `/books`, with their notebook on a shelf of its own (`/notes` still opens it). The bar has no About, no Evidence group and no Contact link (About is the footer's Pages column and the page Get in touch opens): the six proof pages that an Evidence group used to hold (Kubernetes, CI/CD & GitOps, DevSecOps, Observability, The cluster live, A restore drill) were deleted on 2027-01-02, at the owner's word, with the group, and Get in touch, in the footer and at the foot of the home page, opens the contact rows at the end of About (label above a 19–34px address, an accent arrow). The current page is Ink with a 1px accent underline offset 6px, never colour alone, and a shared pill slides behind the hovered link. At 980px and below the links collapse behind a bordered 44px Menu button (8px radius) into a one-column dropdown; Escape closes it and returns focus to the button.

### Footer
On every page, on a slightly darker navy with a Hairline above it: who this is (the name and the site's one-line description) on the left, and two columns on the right: Pages (Skills, About, Platform Q&A, Interview Q&A, Your progress, Books) and Contact (Get in touch, Explore environment, and the source on GitHub). There is no Evidence column and no Search. Links are Mist, 44px tall, brightening to Ink; under 900px the identity stacks above the columns and under 600px the columns become two. Text is Mist on a plain navy, 9:1, so the footer needs no scrim.

### The brand: name, mark, wordmark
The site is called bashdojo, and its pages use only that word: the owner has said it is reached at its own domain, which no page names or links to, and no canonical URL, `og:url`, host or origin is set from it (`tests/test_brand.py` holds that). The name, its bare slug `bashdojo` (kept in file names, storage keys and other identifiers, which are not renamed with it), tagline, description, author and logo files are in `web/src/brand/` (`brand.json`, `assets/`) and nowhere else in the code. The mark is the approved drawing, used as supplied and never redrawn, recoloured or given effects: a brush-stroke ring holding a `>_` prompt, inline from `BrandLogo.tsx` (tested against `bashdojo-mark-mono.svg`). The ring and the prompt take the text colour; only the underscore cursor takes the accent, through `--brand-accent`. The name beside it is live text, never part of the picture: the site's monospace stack at weight 500, "bash" in Ink and "dojo" in Accent. The accent on Ink is a 4.1:1 pair only in the light version of the mark's own palette, so the green is kept to the wordmark's second half, the cursor and large type, never small body text. The favicon is the approved `favicon.svg` with its own dark tile, emitted by the build. There is no PNG touch icon, because the image build has no rasteriser.

### Chips
Pill-shaped filters: a 1px Hairline border, Mist text at 14px, padding 9px 16px. The chosen one fills with the accent and takes On Accent text (`aria-pressed`).

### Cards
Each of the three cards is a calm gradient panel with a Hairline border and no shadow.
- **Way-on card** (live page): 16px radius, 168px minimum height, a diagonal gradient from rgba(24, 42, 71, 0.7) to rgba(9, 17, 31, 0.9), a 22px title, and an accent arrow that moves on hover as the card lifts 2px.
- **Belt card** (CI/CD): 24px radius, up to 380px wide, a radial gradient from #26394a to #131f2a, an outlined 64–96px step number, and the belt scrolls sideways with its first card aligned to the text column.
- **Option card** (`/environment`): the paper-cream cards on the site's own night sky, four across the centred column (two by two below 900px), their text centred.

### Folds
Details open in place: a top Hairline, a 56px summary row at 17px, and an accent "+" that becomes "–" when open. They also open when the URL hash names them.

### Interview shelf and questions
`/interview` opens with a **view switch** (a pressed-button group: Books, List, Flashcards; 44px buttons, the pressed one in accent wash; full width on a phone). The Books view is a shelf of five **books** under two **headings** (Platform, Delivery: the heading, one line, and "n books · m questions" in the small mono caps; up to four to a row on a desktop, two by two on a phone: a 4px-left-radius card with an accent spine, the topic's name, its count in 32px and "questions" in the small mono caps), a **filter row** (a 48px search field, a Book select and a checkbox "Only questions that state a limit"; every word has to match, matches open by themselves, a line says "n of 74 questions" and a text button clears all three) and, under each topic's heading, a list of **folds**: the question is the summary, the answer, its limit (an accent rule), its sources and a link to the page that shows it are inside. The books are anchors to their lists, a question can be linked as `/interview#<id>`, and the page follows the address when it changes while it is open. The List view is the same folds in one run, each with its book's name at the right in the small mono caps (under the question on a phone). **Flashcards** are one card at a time: the controls (Previous, Show answer, Next, and "Card n of m") sit above the card so they do not move when the answer opens; the card is the book's spine, its name, the question as a heading and, once asked for, the same answer block as a fold. The answer slides in 6px over 200ms unless motion is reduced; the arrow keys move between cards from the three buttons. The answers are never written for this page: see `content/interview.ts`, which puts the lists in `interviewPlatform.ts` and `interviewArchitecture.ts` on the shelf.

`/books/notebook` is the visitor's notebook, a page they write in (reached from the Books page; `/notes` now opens Books; `NotebookPage`, `content/notebook.ts`, `notebook.css`). It has a link back to Books, the page head, a tool row (Templates, Export, Import and the solid + New note), four count tiles (Total notes, then Learning in green, Troubleshooting in amber and Production in soft red, each with a bar in its colour and its name on it; Reference notes count in the total), a search field with a Category and a Tag filter, and a grid of note cards, newest first, each with its title, a category chip, the start of the text, its tags and the date. A card and + New note open the same dialog (title, category, comma-separated tags, text; Escape, Cancel and the backdrop close it without saving; Tab stays inside; Delete asks once in the dialog). Templates start a note from four headings (Learning note, Incident write-up, Debugging log, Command cheat sheet). Notes are kept in this browser's storage (`bashdojo:notebook.v1`); Export writes them to a dated JSON file and Import adds a backup's notes, leaving any already here as they are. Notes are only ever drawn as text, every field is cut to a limit on the way in, and nothing is sent to the server. It reuses the site's fields (`.qa-field`), buttons (`.study-button`) and head; it carries no Discord link, sign-in or skin switch.

**Skills** (`/skills`, `SkillsPage`, `styles/skills.css`, `content/skills.ts`) is built like the escbash skills page the owner pointed to, measured from it: a small title (29px, 700, -0.01em; the one page that does not open with the display headline, at the owner's word: "take this one http://127.0.0.1:61550/skills") with one 16px line under it, then the row of links to each kind of work, then sections, each a row of two columns, told apart from the next by a hairline and 40px of space: on the left the kind of work (title size, 650) with its count in mono and what it means, held in view (sticky, 96px from the top) while the cards pass; on the right the cards, as many 260px-wide columns as fit (14px gap, each card as tall as it needs to be). Under 1100px the heading sits over the cards and is no longer sticky; under 640px the cards are one column. It was cards, then a list ("also just list the skills", then "the skills in the skill page can be in a list or what do you suggest?"), and is cards again at the owner's word ("take this skill section http://127.0.0.1:61550/skills", then "replace the skill page", keeping the row of links to each kind of work). The card is the reference's Skills card (12px radius, 1px line border, white at 2% fill, padding 16px 18px, no hover): a 34px tile with the first letter (8px radius, green at 10% fill and a green border), a small mono label ("Tool"), a pill at the right (4px radius, mono capitals, green: the number of books, or muted: "No book yet"), the name in mono 700, a sentence in the muted 13px, and under it the books folded under a 44px "Books" row with a chevron, closed until opened, as a ruled list of green links (where the reference has "topics 22 ≈13 hours" and an Enroll button, which are courses and are not true of this site). Sizes are the site's tokens, so the reference's 9.5 to 11px labels are 12px here (the floor of the type scale); the sentence keeps three lines of room so closed cards are as tall as each other, and opening one grows only that card, not its neighbours. A skill is a named tool, as the owner asked ("Jenkins, kubernetes, docker, git, linux, ansible, terraform, gitops, argocd, and so on"): Jenkins, Terraform, Argo CD, Prometheus, not "CI/CD" or "observability". The sections are the words the home page types (DevOps, DevSecOps, AI DevOps, AI Agents, AI Infrastructure, Platform Engineering, SRE Engineering), in that order and keyed by them, so a new word there cannot be left without tools; a row of links at the top jumps to each. DevOps opens with the owner's own nine, then Bash scripting and Python, which are listed again wherever that work uses them (Python and Ansible under Platform Engineering and SRE). A card is the tool's name, a sentence on what it is for, a pill with how many books teach it, and links to the books on the Books page that teach it (`/books/<id>`, read in the same reader). A tool is defined once and listed in each section that uses it, so its wording and books are the same wherever it appears. A book is linked only where its contents cover the tool (checked against the PDF text, and the pictures by eye, not by title alone): Ansible links the interview cheat sheet, which has its questions, Trivy the DevSecOps book, which names it in its pipeline, and Python the two TechWorld with Nana Python handouts (Programming with Python; Automation with Python, which AWS links too, as it automates EC2 with Boto3). A tool with no book on the shelf says "No book yet" in its pill instead of linking something unrelated; adding a book id to it in `content/skills.ts` is all it takes to link it. There are no lessons, levels, hours or enrol button, because none of them is true of this site. Skills is the second link in the bar, after Home, and is in the footer's Pages column.

**Books** (`/books`, `BooksPage`, `styles/books.css`) is the owner's shelf of books to read and revise from: PDFs and cheatsheet pictures, each a book on a shelf, drawn with the interview catalog's own covers (`study-catalog.css`: the `.cat-shelf` plank, the 3D cover with its spine, thicker for a bigger file; a little larger here, 158×206px, so a kind of file, a page count and a long title fit). The list is `content/bookshelf.ts` (title, author, kind, pages, size, file), one shelf for each subject (Kubernetes, Linux, Git, Docker, CI/CD & Builds, Cloud & IaC, Python & Automation, DevOps Basics, Cheatsheets, Interview Prep), in the shelf's green or cyan; 33 books in all, 29 PDFs and 4 pictures. A title of more than 48 characters is set at 12px so it stays inside the cover (`bk-title--long`). A cover shows the shelf's name, the kind of file as a badge (PDF, JPG), the title, the page count and size, and a round arrow; under the plank stands the author's name, or "No author named" where the file names no one. The books are other people's work: each is credited to the person its cover names, the page says every book is the work of the person named under it, and it makes no claim of permission. A cover is a link to the book's **reader** at `/books/<id>` (`bookReadPath`; `BooksReaderPage`, a page of its own with no site header, footer or sky, like `/study/<book>/book`), which is the interview books' reader and not a copy of it: the cover swings open, pages turn on a leaf (`PageTurn`), the bar, the arrows, the progress line, the keys (arrows, Page Up and Down, Space, Home, End, Escape) and the kept place are the same. What differs is the page. `study/reader/PagesReader.tsx` turns a **picture of each page**: `PictureSheet` draws it to a canvas on the same paper, from a `PageSource` (`pageSource.ts`: page count, shape, a draw at a size, a small cache that shares a draw already under way; a cheatsheet is `openImage`, a PDF is `pdfSource.ts`, which with `content/pdfRead.ts` are the only files that touch pdf.js). pdf.js (`pdfjs-dist`, Apache-2.0) is fetched only with a PDF's reader and runs on one shared worker file that the site serves itself, as the Content-Security-Policy needs, with no WebAssembly, no worker fetch and no system fonts (the policy is unchanged), asks for the file a chunk at a time (`disableAutoFetch`, 256 KB ranges, so the 31 MB handout shows its first page without coming down whole), and draws on the main thread at the screen's own sharpness (at most 2×), stepping the size by 32px so a resize does not redraw every page. A portrait book opens as a spread on a wide screen; slides (landscape, a 16:9 page) and a picture are read one page at a time, at up to 1500px wide. The page after and the page before are drawn ahead. The place (`bashdojo:pages:<id>`) is kept in the browser and `?p=5` opens at page 5. The bar has an Exit to `/books`, a link to the file itself (PDF or Picture, in a tab of its own with `rel="noopener"`), the page sound switch, a Page turns (Moving or Still) setting and Full screen; the Text settings and the contents list of the question books are left out, because a picture has no text to set and a scanned page no headings to list. The Python app serves the files from `app/static/assets` at `/assets/<file>` with byte ranges read from the file, and sends a PDF without `Cross-Origin-Embedder-Policy` (with `require-corp` Chrome's PDF viewer shows a blank page; it was the one header of the set that did it, and the link to the file itself relies on it). The files are in the repository (`app/static/assets/book-*`, about 215 MB together; the owner said they may publish them) and so in the image; the list's sizes are checked against the files by a test. A page title is the book's title, cut at a word with an ellipsis where it would pass 60 characters. The notebook is the last shelf, in amber: a New note cover and one cover for each written note, opening the same note dialog as the notebook page, and a link on to the full notebook for search, templates and backup. Notes are kept in this browser's storage and nothing is sent to the server. There is no upload: a visitor cannot add a book. A book of slides or a picture is read one page at a time; from 1100px wide it has the round arrows at the sides of the page, as a spread does (the layout leaves them 256px), and below that the pager sits under the page.

### Study and progress

**The study index** (`/study`) is the owner's interview catalog, not a Read page: a page in the site's own navy with the night sky behind it, like every other page and with no panel of its own, a hero with the
"Interview Q&A" label, the title, the **Company** and **Level** dropdowns, the lede, a green-ruled line, the byline and three totals (questions, topics, diagrams),
then the books on three shelves (DevOps in green, Cloud in cyan, Managerial in gold). A book is a 3D cover standing on a plank, its page edge as thick as its
question count says (`spineOf`), wearing its technology's logo (`study/icons/`, bundled, shown as pictures), with a "Browse questions" link under it to the same
book as a list; the cover opens the book to read. The filters are real: choosing a company (85, searchable, each with its count) or a level loads the rows once,
counts each book's matches, keeps only the books that have any, and puts the choice in the address (`?company=Amazon&level=intermediate`), which the list's
link carries so the list opens on the same questions, with a Remove button for the company. Colours are `--cat-*` on `.cat`, set in Inter and JetBrains Mono
(`styles/study-fonts.css`, bundled with `fonts/OFL.txt`, loaded only by the study index and the reader). Left out of the owner's version because the site cannot back
them: the Pro-plan line, flashcards, labs, "151 real interviews" and the link to the source repository; in the line's place, what is true here (open to read,
no sign-in, the place and the files kept in this browser). The 12px floor holds, so the cover's small capitals are 12px.

`/study/<book>` and `/progress` are Read pages that borrow the interview page's head, shelf, filters and
question rows (`qa-*`) and the study library's file rows (`notes.css`); `styles/study.css` adds only what is new. A book's
row opens onto the companies it was asked at as plain pills, a one-line takeaway in the larger body weight, a drawing where the question has one (1,780 of the 2,530
do), the rest of the answer, and a link to the same question in the book. The answers are separate files on the server (`app/study_data/answers/<book>.json`, an array in the order
of the book's rows) fetched the first time any row of that book is opened, so the list stays as light as before; the pages never type a count of answers, they
read the data. An answer is a short list of tags (p, code, pre, ul, ol, li, strong, em and table parts), no links and no attributes but a code block's language, and a
test holds the files to that. A drawing is Mermaid text in the same file, drawn in the visitor's browser by `mermaid` (a lazy import that loads on the first drawing)
with `securityLevel: "strict"`, the site's own colours and Instrument Sans, and the page's Content-Security-Policy unchanged; a drawing that fails shows its source
as text. The progress page keeps the visitor's ticks in their own browser, shows zeros to a new visitor and says so when the browser would not keep a tick. The diagrams are live SVG text that scrolls sideways inside its own box
on a phone (the page itself never scrolls sideways at 375px); the answer column is `minmax(0, 1fr)` so a wide drawing cannot widen it.

**The book reader** (`/study/<book>/book`, `?q=<n>` opens question n) is a page of its own with no header, footer or sky: the book fills the window. Two pages
side by side from 1100px, one page below with a pager. A question flows through CSS columns, so a long answer runs on to the next page and the next question
starts on a fresh one; pages turn with the arrow keys, PageUp/Down, Space, Home and End, by swiping, or by the side arrows. The book opens and turns like a book
(`study/reader/PageTurn.tsx`, `styles/study-reader-turn.css`): on opening, the shelf's cover (logo, series, title, count) swings open from the right-hand page onto the first
spread, and every page turn is a leaf with a front and a back that swings over the spine in 3D (780ms, lit darker as it turns edge-on, with a soft shadow on the page it
lands on); backward turns swing the left page to the right, and on one page the leaf swings off to the left or in from it. The state moves to the new pages at once and the leaf
is drawn over them for the length of the turn (`aria-hidden`, no clicks), so keyboard, swipe and the side arrows work as before and a turn can be interrupted by the next.
The green lines move too: the lines of a drawing carry a dash along to their arrow, the rule under each title shimmers and the stitching
at the head and foot of the spine runs. Text settings carry a "Page turns and lines" choice, Moving or Still (`bashdojo:reader-prefs`); the system's reduced-motion
setting wins over it, and with either the reader has no leaf, no cover opening and solid lines, and the ribbon does not drop. The reader keeps the look of the
owner's book, on the site's colours: a desk in the site's navy (`--bg`), pages in its raised navy (`--bg-raised`) with a fine dot grain, a green cover with stitching at the head and foot of the spine,
a page-edge stack on the right, a "Question N" label in tracked green capitals above each title with a short green rule under it, the level and the companies as
small monospaced chips, a small diamond at the end of an answer, and drawings on a darker navy in the book's green (`MermaidDiagram` takes a `tone`: the list pages
keep the site's colours). Its greens and inks are `--rdr-*` on `.rdr`; its desk, pages, page edges and code panels are taken from the site's tokens. The one thing from the owner's version it leaves out is the "Practice in a lab"
badge, because this site has no labs; the text is set in Inter and JetBrains Mono, as in the owner's version. The bar holds Exit (back to the list at the question
being read), Contents (every question of the book with a filter), page sound (off until pressed; a short click made with WebAudio, no file), text settings (size,
spacing and the motion choice) and full screen. The reader remembers the place and the text settings in the visitor's browser only (`bashdojo:book:<slug>`, `bashdojo:reader-prefs`);
an address that names a question wins over the remembered place. Its touch targets are 44px and its text never drops below 12px.

### The stars
Every page stands on one dark navy with a faint blue glow at the top and a fixed field of stars (`night/Starfield`, a 2D canvas: nothing is downloaded and there is no graphics context for it). The stars twinkle, drift slowly sideways (`DRIFT` in `night/stars.ts`, 13.5px a second for the nearest stars; the one number that sets how fast the sky moves) and follow the page's scroll at a fraction of its speed (the larger, nearer stars more, so the sky has depth) on every page; the sky idles at 24 frames a second and draws every frame only while the page scrolls. It holds still with reduced motion, with the visitor's "Pause motion" and on a phone. Measured in a headless Chrome by recording each star's drawn position over three seconds: the nearest stars move 12.8 to 13.2px a second and the farthest 3.4.

### The globe and the cursor ring
Two small pieces round the home page. They came from a walkthrough of how a premium scroll site is put together (a morph, a looping globe in the footer, then sound and a cursor), built here from nothing but this site's own parts. The sound switch that came with them was removed at the owner's word (2027-01-02): the home page makes no sound.

- **The footer globe** (`web/src/globe/`) sits under the closing call to action: latitude and longitude lines, accent green on the near side and pale blue behind, a dot where a parallel meets a meridian (the wire-and-dot language of the cluster above it). It turns once in 30 seconds (it took 120 until the owner asked for it faster) and the loop has no seam, because the angle is a pure function of time with one period: there is no video to rewind and no frame to cut. It shows no country and no place, so it claims nothing, and is hidden from assistive technology. It is a 2D canvas, so it downloads nothing and adds no graphics context; it draws at 30 frames a second only while it is near the window and the tab is showing, and with reduced motion it is drawn once, in one pose.
- **The cursor ring** is a thin ring that trails the mouse and swells over what can be pressed. It sits beside the real cursor, never replaces it, is drawn white and inverted by what is under it, is not drawn for touch, with reduced motion or in forced colours, and asks for frames only while it is catching up.

### Arriving: the headline and the page change
Two small pieces of motion for the moment a page arrives. Both are for visitors who have not asked for less motion, and both leave the page, once it has arrived, exactly as it was.

- **The headline** on the home page comes in a line at a time. The three lines are the three spans of the one heading (so a screen reader still reads one sentence); each rises a little and fades in, 110 ms after the one above it, over 820 ms with the site's own ease-out. A line starts at 35% strength, not at nothing: the browser counts text that fades up from nothing as painted only when the fade ends, which put the headline's first paint of meaning (the page's largest paint) at 1.0 to 1.1 s; from 35% it counts from the first frame, at about 0.1 s, and the eye still sees the line arrive. On a narrow screen the lines run together as inline text, which cannot be moved, so they only fade. The heading itself is not otherwise animated.
- **The page change** is the browser's own cross-document view transition. Every link here is a full page load, so there is no router to hook and no script: the page being left fades out over 170 ms on top of the new one, and the new page's content fades in over 260 ms as it is drawn (opacity only: a transform on that box would become the container of everything fixed inside it, such as the sound switch). The home page is left out of the fade-in, since it arrives its own way. A browser that does not know view transitions loads the page as it always did.
- **The opt-in lives in the HTML head, not in the stylesheet.** The browser decides on a transition when the new page is first shown, which is before its script has run and before a linked stylesheet is applied. With the rule in the stylesheet the opt-in was not yet seen, the transition was dropped, and the console logged an uncaught `InvalidStateError` on every page change. Inline in `web/index.html` it is there in time. The fade-in of the content stays in `styles/transitions.css`, because it targets elements drawn later.

### Page head, figures and next link
Every inner page repeats three parts. The **head** is the eyebrow, the Headline (accent tail) and the Lede. The **figures** are one row of Figures, each with a Label beneath. The **next link** closes the page: a full-width row with a Hairline above, a small Label, a Title and an accent arrow that slides 10px right on hover or focus.

### Sign in and create account
The bar's Sign in and Create account links, and the two buttons of the wall below, go **straight to the provider's page**: a plain click reads the page's own address, asks the provider where its form is and leaves for it, with no page of this site in between and no second button to press (the provider's page takes this page's place in the history, so Back does not return to a page that only sends people on). The links are still ordinary anchors to `/signin` and `/signup`, so a new tab, a middle click, a keyboard user with no script and any failure (no provider, provider down) land on those pages. `/signin` and `/signup` are the site's own pages in front of the visitors' sign-in provider. They open the provider's form by themselves the moment they are reached (a page reached by Back does not start again, and a failure shows a persistent alert with the same button back as "Try again"). They are ordinary inner pages (the page head with an accent tail, the full bar and footer), not a modal and not a centred card floating on an empty screen. On a wide screen the head and what the page says stand on the left and the way in stands on the right in one **Panel** (18 px radius, Hairline, no shadow): a single full-width primary **Button**, one line that names the provider's host and says the site never sees the password, and a **Text link** to the other page, set off by a Hairline. On a phone the order is head, panel, the rest. There is one primary action on the page and no form fields: the email and the password are typed on the provider's page, which is why this page says where that page is.
- **Create account is not a copy of Sign in.** Its head asks for an account, and under the panel stand three numbered steps (choose an email and a password on the provider's page, come straight back to the page you were on, keep your notes and progress); Sign in has the short list of what an account keeps instead. The provider's own sign-up screen is the provider's to draw, and is asked for with the sign-up hint; what it shows is set in the provider.
- **Books, Interview Q&A and Explore environment open only to a signed-in visitor.** `/books`, each book and its reader, `/study`, each of its books and its reader, and `/environment` (also reached as `/hiring` or with a trailing slash) show the **wall** (`components/account/SignInWall.tsx`) to anyone else: the page head ("Sign in to open the books" / "interview questions", "Sign in to explore the environment", the noun in the accent), one Panel with Sign in (primary) and Create account (quiet), the line that the password is typed on the provider's page, and a short list of what is behind the sign-in, all inside the normal bar and footer so every other page stays one click away. While the sign-in is being checked the page says so and shows nothing of the section. Where the site has no provider the wall says "This part is closed for now" and offers no way in. The visitor's own notes (`/books/notebook`) and progress (`/progress`) and every other page stay open. A saved copy of the site (`build:snapshot`) has no accounts, no library and no questions to send, so the Books and the questions are closed there too; Explore environment is not, because that copy is made to carry it (the four services named, none linked, with the screenshots of each), and it holds no address to keep back. On the live site the addresses are not in the public script either: the four cards (`SERVICE_CARDS`) carry a name and a picture but no address, the server sends the addresses (`GET /api/environment/services`, from `app/environment_data/services.json`, a file of the image) to a signed-in visitor only, the page joins them to the cards by id (`pages/environment/links.ts`), and a card becomes a link only once its `https` address has arrived. The addresses resolve only on the invited network, where each service asks for its own login. Where the site takes no sign-ins the page says "This part is closed for now". If the server stops accepting the sign-in while a page is open (the token has run out), the page flips to the wall with "Your sign-in has ended. Sign in again to go on reading, and you come straight back here." (`account/gated.ts` sends the event, `account/access.ts` listens).
- **Both parts are enforced by the server.** The library answers 401 to every request without a valid token (the shelf, and each file, in every state), a private book opens only for the owner, and "public" means open to every signed-in visitor. The interview questions and answers are not in the page's script at all: they are files of the repository under `app/study_data/` (`books/<slug>.json` rows, `answers/<slug>.json`), sent by the library service (`app/study_api.py`: `/api/study/books`, `/api/study/books/<slug>`, `/api/study/answers/<slug>`, read only) to a request with a valid token and to no other (401 before any lookup, so a missing book and a missing sign-in are not told apart). The page asks for one book's rows and its answers when that book is opened, and for every book's rows once when a company filter needs them (about 66 KB gzipped); answers go out with an ETag, `Cache-Control: private, no-cache` and gzip. What stays in the page is only what the shelves page prints before sign-in: `study/data/shelves.json` (titles and counts) and `companies.json` (names). A visitor who is signed in can still copy what they read; the gate is about who may read, not about copying.
- **Where a person comes back to** is the page they left, carried as `?next=` and made safe in `web/src/account/links.ts` (a path on this site only, never one of these two pages). The bar and the notes line build their links from the page they are on, so the links are plain anchors and open in a new tab like any other link.
- **States** are a checking state (button off, "Checking the sign-in service…"), the ready state, "Opening the sign-in page…" (button off, busy; the state the page is in for the moment it is on its way to the provider), a failure as a persistent alert with the same button back as "Try again" and the keyboard on it, "You are signed in" with Continue and Sign out, and "Accounts are not open" where the site has no provider. Nothing here auto-dismisses.
- **Search engines are told to leave both pages out** with an `X-Robots-Tag: noindex` header (the robots file stays open and names nothing).
- **The provider's own page is dressed to match, and that is set in the provider, not here.** The colours to give it are the tokens above: page `#0a1322`, panel `#111d33`, primary button `#3fd68b` with label `#05140d`, text `#eef3fb`, secondary text `#a8b5ca`, hairline `rgba(172, 194, 230, 0.17)`, 10 px controls and an 18 px panel, the mark from `/ui/favicon.svg` as the logo. The cluster repository's books-api checklist (step A1b) lists the provider's field names and the same values.

## Do's and Don'ts

### Do:
- **Do** use the green accent (#3fd68b) for the single accent, and On Accent (#05140d) for text placed on it. Use amber for a warning and never green.
- **Do** end every inner page with one next link, and open it with the page's one big headline.
- **Do** write only figures the site already publishes or that were checked read-only, and show the check date (as "Checked on 2026-12-21").
- **Do** pair every status colour with words, and keep every target at least 44px tall.
- **Do** use the ease `cubic-bezier(0.23, 1, 0.32, 1)` for movement, 160–220ms for feedback, and drop positional travel under reduced motion.
- **Do** keep body text at 16px with 1.65 leading and headings at weight 520 with balanced lines.

### Don't:
- **Don't** add scrolling text marquees, invented counters, automatic carousels, or ornamental motion on live status values.
- **Don't** put a wall of text or a menu of options on a page; each page makes one point.
- **Don't** show a number, claim or sample that is unverified; unavailable data stays unavailable and samples are labelled.
- **Don't** use a second accent colour, a drop shadow on a card, or colour alone to show a status.
- **Don't** download the sky: no photograph, clip or frame sequence stands in for the shader, and the sky is one context, in one panel. A scene of a page's own (the live cluster's cloud, kept on disk but no longer routed) is a second one, fetched only when its page needs it and let go of when the visitor has left it.
- **Don't** start sound by itself, hide the real cursor, or let a decoration (the globe, the ring) carry a fact or take a click.
- **Don't** move the view-transition opt-in out of the HTML head into the stylesheet, give `.site-content` a transform, or take over the scroll wheel for smoothness: native scroll stays.
- **Don't** put a hostname, address or metrics URL in the public site beyond the allow-list under Content and access.

## Interaction

- Native links and buttons with a visible 2px accent focus ring. Mobile navigation is a disclosure, not a hidden horizontal strip; Escape closes it and returns focus to its trigger.
- Motion 15 animates transform and opacity, with shared layout for state continuity (the sliding pill behind the hovered nav link). Typical feedback is 160–220ms on the ease above.
- Blocks on inner pages settle into place (a 16px rise and fade over the first 38% of entering the viewport; it was 26, and a block inside a block moved twice as far) through CSS view timelines; browsers without them, anyone who asks for reduced motion and anyone who paused motion on the page simply see the block.
- **Pause motion.** Everything that moves by itself for longer than five seconds can be stopped: the stars, the strip of book names, the typed word's caret, the recorded run, the globe and the live cluster. The button "Pause motion" / "Play motion" is the last thing in the footer of every page (`components/MotionToggle.tsx`), named for what pressing it does (a play/pause icon, no pressed state to contradict it), 44px tall, and not drawn at all where the device already asks for reduced motion. The choice is kept in this browser under one key, `bashdojo.motion` (`hooks/motionPreference.ts`; only that key is written or removed), is put on `<html data-motion="still">` for the loops that only CSS can stop, and reaches every script-drawn part through the one `useReducedMotion()` check (the device setting, or the visitor's switch). `styles/motionStill.test.ts` fails when a stylesheet adds a loop that runs for ever without naming it in the one rule at the end of `styles.css`.
- A page that fails to load does not take the site with it. `RouteBoundary` (`components/RouteBoundary.tsx`) stands round the routed page and round each reader and the notebook's overlays: the header and footer stay, and a plain message ("This page did not load.") offers Reload this page and Return home. A script file that could not be fetched (a deploy that replaced the old files while a tab was open) reloads the page once by itself, guarded by a sessionStorage flag so it can never loop, before the message shows. While a lazy page is being fetched the footer is held back (`data-route-loading`), so it is not drawn under a one-line placeholder and then pushed off screen when the page arrives.
- Keyboard-triggered changes and reduced-motion mode have no positional travel; every stylesheet that animates carries a `prefers-reduced-motion` rule.
- The 3D live cluster keeps its gestures, its non-3D fallback and its visibility-based work suspension. Keep scrolling native.

## Content and access

All claims come from the repository's existing authored content or explicit APIs. Unavailable data remains unavailable. The public bundle names one lab host, `keycloak.lab.internal` (the sign-in host), and none of the four services' hosts (`argocd`, `jenkins`, `grafana` and `homepage` on `.lab.internal`): those addresses come from the server, to a signed-in visitor only, for the Explore environment links that open each real service behind its own Keycloak login; a Python test holds that allow-list and refuses any other lab host, any of the four service hosts, any `.ts.net` hostname and any `10.10.x.x` address. The private reviewer dashboard stays tailnet-only behind Keycloak, and the separate tailnet bypass remains an operator access policy.

References: [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill),
[Motion](https://motion.dev/docs/react), [21st.dev](https://21st.dev/community/components),
Linear, Vercel and Railway (hierarchy and composition only).
