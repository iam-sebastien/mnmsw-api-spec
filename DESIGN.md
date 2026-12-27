---
name: Platform Engineering Lab
description: A calm dusk-sky portfolio that shows a real Kubernetes platform, each claim a click from its source.
colors:
  dusk: "#0f1820"
  dusk-raised: "#172330"
  ink: "#f4f6f8"
  mist: "#aebbc7"
  champagne: "#d6bd91"
  champagne-hover: "#e3cfa6"
  signal-teal: "#86aaa6"
  signal-rose: "#c98787"
  hairline: "rgba(214, 228, 240, 0.16)"
typography:
  display:
    fontFamily: "Instrument Serif, Georgia, serif"
    fontSize: "5.25rem"
    fontWeight: 400
    lineHeight: 1.048
    letterSpacing: "-0.015em"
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
  control: "8px"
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
    backgroundColor: "{colors.champagne}"
    textColor: "{colors.dusk}"
    rounded: "{rounded.pill}"
    padding: "0 28px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.champagne-hover}"
  button-ghost:
    backgroundColor: "rgba(15, 24, 32, 0.72)"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "0 20px"
    height: "48px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.mist}"
    rounded: "{rounded.pill}"
    padding: "9px 16px"
  chip-selected:
    backgroundColor: "{colors.champagne}"
    textColor: "{colors.dusk}"
  node:
    backgroundColor: "rgba(23, 35, 48, 0.92)"
    textColor: "{colors.ink}"
    rounded: "{rounded.node}"
    padding: "9px 14px"
  panel:
    backgroundColor: "rgba(23, 35, 48, 0.86)"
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

# Design System: Platform Engineering Lab

## Overview

**Creative North Star: "The Observation Deck"**

The site is a calm, high view over real systems. A drawn sky sits behind every page, the type is large and quiet, one champagne accent does all the pointing, and every claim is a click from the public file it came from. It is an engineering portfolio for recruiters, hiring managers and platform engineers, not a product being sold: make the engineering legible at a glance and the evidence easy to inspect.

The home page opens in a cabin, with the headline and the live status strip in ink on a warm-white wall beside an oval window, and scrolling is the camera: the shade rises, the words slide away, the camera goes through the glass, the frame leaves, and one line (the figure from the CI/CD row of the ledger below) is read in open sky. A small "Scroll" and a chevron at the foot of the first screen say there is a flight to scroll into, and go with the first scroll. Then a window that plays one real pipeline run, a ledger with one row for each page of evidence (the one figure that page publishes, what it counts, and the way in; laid out figure first as the departures board puts its time first) and the way in for a recruiter. Every public page, the home page included, sits on the same sky: a deep-blue dome over a cloud deck seen from above, computed by one shader (nothing is downloaded), fixed to the window so a long page scrolls over it, pulled down to a deeper blue wherever a page is read rather than watched, and ending in a horizon glow. The clouds drift on the home page only while the sky is being watched, and not with reduced motion or on a phone. Where a browser cannot draw it, the page sits on the older night starfield instead. The Eagle hero is kept in `web/src/eagle/` but is no longer routed. Each inner page then has its own signature section (a sideways belt of steps, a vertical timeline, a ring of health, a clickable map), but the frame around it never changes: one big headline with a gold tail, one figures row, one signature section, one link on.

Each row of the ledger has a small lit object beside it, built from that row's own figures (a ship's wheel with one spoke for each of 7 nodes, a stopwatch at 1:46, a plate with 2 of 4 locks red, three towers, the wire cluster, the original and the restored drums). They share one palette (brass for what is ours or admitted, steel for the rest, red only where a request was refused, graphite and ivory for faces) and one light, are posed three-quarter on a neutral turntable, and are drawn by one shared WebGL renderer (`web/src/objects/`) that copies each frame into the row's own 2D canvas. Hovering anywhere on a row steers its object by about 0.7 rad and keeps it turning at 0.58 rad/s; leaving, it comes home by the shortest way round; keyboard focus on the row gives the slow turn without the lean. They are decoration (`aria-hidden`, `pointer-events: none`) and carry no information the words do not, which is why there is no separate turn control: the whole row is already the control. They are off on a phone, with Save-Data, a slow connection, low memory, no WebGL or a lost context (plain rows), and still with reduced motion.

Below the flight the sections come into place by the scroll position, not by a timer (`web/src/night/scrub.css`): the run window settles from 94% of its size and 30% opacity as its top edge enters the screen, each ledger row comes up 24px and in as its own top edge enters, and the closing heading follows. They are CSS scroll-driven animations (`animation-timeline: view()`), so they play backwards with the page, run off the main thread and need no script; only opacity and transform; fill `backwards`, so once a section has arrived its own styles (a row's hover) apply. Browsers that cannot tie an animation to a scroll position, and visitors who asked for less motion, see the sections whole. The ledger panel clips with `overflow: clip`, because `hidden` would make it a scroll container and the rows would be timed against a panel that never scrolls. The flight and the cluster are the home page's two pinned scenes; the run window and the ledger are lists someone reads, so they are not pinned.

It rejects the look of a software company's marketing site, scrolling text marquees, invented counters, automatic carousels, walls of text and pages that offer many options. A page makes one point.

**Key Characteristics:**
- One dusk palette, one accent (champagne), status colours only where a status exists.
- Big, tightly tracked headlines; small, quiet supporting text.
- Thin hairline borders and tonal layers instead of shadows.
- Motion that settles things into place, never decoration on live data.
- Every figure and claim traceable to a public source, with the check date shown.

## Colors

A deep blue-grey dusk with one warm metal accent and two muted status tones.

### Primary
- **Champagne** (#d6bd91): the only accent. The tail of every headline, links, the selected chip, the focus ring, the primary button, the arrow on "next" links and the "+" on folds. Hover moves it to **Champagne Hover** (#e3cfa6).

### Secondary
- **Signal Teal** (#86aaa6): healthy or synced, and always with a text label beside it.
- **Signal Rose** (#c98787): degraded, out of sync or refused, and always with a text label beside it.

### Neutral
- **Dusk** (#0f1820): page background, and the text colour on champagne.
- **Dusk Raised** (#172330): panels, nodes and cards sit one step above the page.
- **Ink** (#f4f6f8): primary text.
- **Mist** (#aebbc7): secondary text, labels, captions.
- **Hairline** (rgba(214, 228, 240, 0.16)): every border and divider.

### Named Rules
**The One Accent Rule.** Champagne is the only accent. Teal and rose mean a status and never decorate; no second accent colour is introduced.

**The Text Beside Colour Rule.** A status is never shown by colour alone: the dot always has its words (healthy, out of sync, refused) next to it.

**The Cabin Rule.** The first screen of the home page stands on a warm-white wall (#e3dbcf fading to #f7f2eb) with its own ink (#1a2330 at 11.5 to 14.2:1, and #4b5766 at 5.4 to 6.6:1 for secondary text) and a deeper champagne (#735720, 4.9 to 6.1:1) for the headline's gold line, because the dusk champagne would be 1.3 to 1.6:1 there; it is the only place in the public frame where ink sits on a light ground, and it ends when the camera goes through the window. The header follows: bare ink on the wall, the site's dark bar from the moment the window has grown under it.

**The Exception Rule.** The `/environment` page carries its own warm palette (champagne #e8c08a, copper #b9773a, paper #f6efe6) because its ring photograph does; it is the single page allowed to leave the dusk palette.

## Typography

**Display Font:** Instrument Serif (Georgia fallback), only for the italic emphasis on `/environment`.
**Body Font:** Instrument Sans Variable (system sans fallback), self-hosted through Fontsource, for everything else.
**Wordmark Font:** Marko One, only for "PLATFORM LAB" on the Eagle hero, which is no longer routed, so it is not loaded.

Instrument Sans carries the site. Headings are weight 520 with tight tracking and balanced line breaks (`text-wrap: balance`); there is no italic face, and font synthesis is off, so the gold headline tail renders upright.

### Hierarchy
- **Display** (Instrument Serif 400, 60px at 1920 wide, never under 2.75rem, line-height 1.048, tracking -0.015em): the home headline, "I run a seven-node Kubernetes platform with GitOps delivery.", in three lines with the middle one in gold italic, and nothing else. On the cabin wall it is ink and at most 4.25rem, so the longer line clears the window. Under it sit one paragraph, which begins with the site's own tagline ("A homelab run like production.") in medium weight, and a status strip: hairline above and below, three cells (Platform, Apps synced, Apps healthy) in 12px labels over 20px tabular figures, a green, amber or grey dot for the platform. It is a link to `/kubernetes/inventory`, where the list it was counted from is. With no live feed, or one older than 60 seconds, it shows one muted line and no number at all.
One scale serves every page. It is ten named steps in `:root` (`--fs-label` to `--fs-display`), and a stylesheet picks a step, never a size of its own. `styles/typeScale.test.ts` holds it: ten steps, nothing set under 12px, every card and step title on one step, every page headline on the display step.
- **Display** `--fs-display` (520, 46 to 92px, line-height 0.92, tracking -0.055em, max 20ch): each inner page's one h1, its last words in champagne. The questions page, an index whose way in must stay on the first screen, takes `--fs-display-sm` (36 to 72px). 92px is the ceiling; no headline goes above 6rem.
- **Figure** `--fs-figure` (500, 30 to 44px, line-height 1, tracking -0.03em): the numbers in a page's figures row, and the one large number on a ring.
- **Heading** `--fs-heading` (500, 26 to 36px): a section's own heading, such as the record heading, a group heading and the "next page" link text.
- **Title** `--fs-title` (500, 20 to 24px): every card, step, row and panel title. One size, so a card on the Kubernetes page and a step on the run page read as the same kind of thing.
- **Lede** `--fs-lede` (17 to 20px, Mist, max 46ch): the one sentence under a headline, and a question in the interview shelf.
- **Body** `--fs-body` (16px, line-height 1.65): running text and a fold's summary. **Body small** `--fs-body-sm` (15px): a paragraph inside a card, a step or a table.
- **Small** `--fs-small` (14px): buttons, table cells, secondary text. **Meta** `--fs-meta` (13px): captions, timestamps, notes, code.
- **Label** `--fs-label` (12px, tracking 0.1em, uppercase, Mist): captions under figures, lane names, status words. 12px is the floor for anything on the site; there is no 9, 10 or 11px.
- **Eyebrow** (12px, 600, tracking 0.12em, uppercase, champagne): the small line above a headline.
- **Brand name** (15px, 600, tracking 0.14em, uppercase): "SEBASTIEN" in the header.

### Named Rules
**The Gold Tail Rule.** A headline has at most one coloured run, at its end, in champagne.

## Layout

A single centred column on a 1320px canvas, with the header fixed to the top and a thin horizon at the foot.

The shared width is `min(1320px, 100% - 96px)`, a 48px gutter each side, which becomes `min(100% - 40px, 720px)` at 1100px and below. The inner-page frame pads its top and bottom by `--space-page` (32 to 56px); there is no extra padding at the foot, so the last row of a page sits about 140px above the footer text at 1440 wide, where it was 270 to 290px. Spacing follows an 8px rhythm, and three steps in `:root` set the larger gaps so no page picks its own: `--space-page` (32 to 56px, the frame's top and bottom), `--space-section` (36 to 60px, between two sections of a page) and `--space-block` (24 to 36px, between a head and its figures, and before the footer). The sticky header is 80px tall; anchors clear it with 96px of scroll padding (124px at 900px and below). Every interactive target is at least 44px tall. The breakpoints in use are 1100, 900, 700 and 600px, the most common being 900px.

On phones the pages stay one column; the architecture map hides its lines under 720px and shows details as a bottom sheet (max 52vh), and the header becomes a Menu disclosure with the links stacked in one column.

## Elevation & Depth

Flat, layered by tone. Depth comes from raising a surface one step (Dusk to Dusk Raised) and outlining it with a Hairline, not from shadows.

There is one shadow, a soft drop (`0 30px 80px rgba(5, 10, 15, 0.45)`) under the pipeline-run board on `/ci-cd/run` and under the run window on the home page. Blur is limited to the sticky header (16px over 92% Dusk), the hero's chips and ghost button (10px), and the live cluster's readout (10px). The foot of each page ends in a radial champagne-and-teal glow at its bottom edge that drifts slowly (24s, alternating) above a hairline with a gold centre, over a dark scrim (82% of `rgb(10 16 40)`, from the top of the foot) that is what the foot's links are read against: with the sunlit cloud band behind them they were not, and with the scrim the text holds 5.9:1 even over a white sky (`styles/footerScrim.test.ts`).

### Named Rules
**The Flat Rule.** Surfaces are flat at rest. Apart from the two shadows above, no drop shadow on a card, node or panel.

## Shapes

Soft but not round. Controls take an 8px radius, architecture nodes 10px, cards 16px, panels 18px, the pipeline-run board 22px and the CI/CD belt cards 24px; buttons, chips and the hero cards are full pills (999px); status dots and the brand mark are circles (50%). Borders are always 1px Hairline, turning champagne (50–75% opacity) when a node is hovered or selected.

## Components

### Buttons
Two forms, both pills 48px tall. **Primary** is solid Champagne with Dusk text (600, 16px), padding 0 28px, lifting 1px and moving to Champagne Hover on hover. **Ghost** is 72% Dusk with a 10px blur, a 1px Ink-at-28% border and Ink text (500), the border turning champagne on hover. Focus is a 2px champagne outline with 3px offset (5px elsewhere on the site).

### Navigation
Calm and short: the brand lockup (an arc-and-dot mark, SEBASTIEN in tracked caps, a divider and "Platform engineer"), then the links (Architecture, an Evidence group, About, Resume, Contact, Explore environment) in Mist at 13px. Evidence is a disclosure button with a 6-link panel under it (Kubernetes, CI/CD & GitOps, DevSecOps, Observability, The cluster live, A restore drill), which the walkthrough joins as a seventh once it has screenshots; on a phone its links sit in the folded menu under their own heading, with no button of their own. Every inner page's footer adds Get in touch, which opens the contact rows at the end of About (label above a 19–34px address, a champagne arrow). The current page is Ink with a 1px champagne underline offset 6px, never colour alone, and a shared pill slides behind the hovered link. At 980px and below the links collapse behind a bordered 44px Menu button (8px radius) into a one-column dropdown; Escape closes it and returns focus to the button.

### Chips
Pill-shaped filters on the architecture page: a 1px Hairline border, Mist text at 14px, padding 9px 16px. The chosen one fills with Champagne and takes Dusk text (`aria-pressed`).

### Cards
Each of the three cards is a calm gradient panel with a Hairline border and no shadow.
- **Way-on card** (live page): 16px radius, 168px minimum height, a diagonal gradient from rgba(32, 48, 62, 0.7) to rgba(15, 24, 32, 0.9), a 22px title, and a gold arrow that moves on hover as the card lifts 2px.
- **Belt card** (CI/CD): 24px radius, up to 380px wide, a radial gradient from #26394a to #131f2a, an outlined 64–96px step number, and the belt scrolls sideways with its first card aligned to the text column.
- **Option card** (`/environment`): the paper-cream cards over the ring photograph, sized in `--u` units that scale with the viewport.

### Infrastructure stack
Six bands on one 18px panel, from the invited device at the top to the one physical server at the bottom. Each band has a label column (15px title, 12.5px muted kicker, a 2px left rule: Champagne for the outside and the ways in, Teal for the API front door and Kubernetes, Hairline for the machines under them) and 12px-radius boxes in Raised at 13.5px Mist text. A dashed Champagne line flows downward between bands and stops for reduced motion. The hardware box carries a 3px Rose left edge, the one place the page names a limit. Under it sits a plain table of Tailscale groups and Kubernetes roles. Classes are `infra-*`, because `.stack` belongs to the Kubernetes page.

### Architecture node and panel
A **node** is a 10px-radius button on 92% Dusk Raised with an Ink label and an optional status dot (Teal or Rose); hover lifts it 1px and borders it champagne, a selected one takes a 16% champagne wash, and the rest dim to 55% when a path is lit. The **panel** is an 18px-radius, 22px-padded 86% Dusk Raised surface that sticks below the header on desktop and becomes a bottom sheet on phones.

### Folds
Details open in place: a top Hairline, a 56px summary row at 17px, and a champagne "+" that becomes "–" when open. They also open when the URL hash names them.

### Interview shelf and questions
`/interview` opens with a **view switch** (a pressed-button group: Books, List, Flashcards; 44px buttons, the pressed one in champagne wash; full width on a phone). The Books view is a shelf of eight **books** under three **headings** (Platform, Delivery, Records: the heading, one line, and "n books · m questions" in the small mono caps; up to four to a row on a desktop, two by two on a phone: a 4px-left-radius card with a champagne spine, the topic's name, its count in 32px and "questions" in the small mono caps), a **filter row** (a 48px search field, a Book select and a checkbox "Only questions that state a limit"; every word has to match, matches open by themselves, a line says "n of 110 questions" and a text button clears all three) and, under each topic's heading, a list of **folds**: the question is the summary, the answer, its limit (a champagne rule), its sources and a link to the page that shows it are inside. The books are anchors to their lists, a question can be linked as `/interview#<id>`, and the page follows the address when it changes while it is open. The List view is the same folds in one run, each with its book's name at the right in the small mono caps (under the question on a phone). **Flashcards** are one card at a time: the controls (Previous, Show answer, Next, and "Card n of m") sit above the card so they do not move when the answer opens; the card is the book's spine, its name, the question as a heading and, once asked for, the same answer block as a fold. The answer slides in 6px over 200ms unless motion is reduced; the arrow keys move between cards from the three buttons. The answers are never written for this page: see `content/interview.ts`, which puts the lists in `interviewPlatform.ts`, `interviewArchitecture.ts` and `interviewRecords.ts` on the shelf.

`/interview-qa` is the visitor's own notes, not the site's, laid out like `/interview`, and the layout is the same with no notes at all: the counts (zero until a file is added), a file control (Markdown, text or JSON up to 500 KB, or a PDF up to 10 MB) with a short how-to-write-it that stays open until there is a note and the files added with a Remove each, the same view switch (Books, List, Flashcards), a shelf with a heading for each file and a card for each book in it, the filter, and the books with their folds and answers. It reuses `/interview`'s styles and flashcard deck (`CardDeck`); `notes.css` adds only the add control and code blocks. Before the first file the shelf shows a dashed place ("No files yet"), the filter is disabled and one line says where the books will be listed. A book keeps one address (`#notes-book-N`) however the notes are filtered, so the shelf always lands on it. The files are read in the browser and kept in `localStorage` (about 2 MB; a browser that refuses is told so, and so is a file that would pass the limit). Nothing is sent to the server and the site holds no notes. A PDF's text is read in the browser by pdf.js (`pdfjs-dist`, Apache-2.0), loaded only when a PDF is chosen: its code is a lazy chunk (`pdfRead`, about 130 KB gzipped) and one shared worker file the site serves itself, which the content security policy needs. A line ending in `?` is a question, the lines under it are the answer (wrapped lines are joined; monospaced lines stay a code block), and a short line in larger type names the book; that is a guess from layout, so a PDF with a different layout gives different notes, and scanned pages have no text to read. A note is only ever drawn as text (a heading is a question, a fence is a code block; markup, links and inline code appear as typed), so a note cannot add an element to the page. It is not in the menu or the footer, and has no notes until someone adds them; to publish notes for everyone they would go into `content/` like the questions on `/interview`.

### The sky and the flight
The sky is one fixed canvas behind everything (`web/src/sky/`). A fragment shader draws the cabin wall, the oval window (white frame with a bevel and a dark lip, a shade of pleats) and, through it or past it, the sky; it is told two numbers by the page and nothing else. **Progress** (0 the wall, 1 open sky) comes from how far the home page's tall pinned stage (280svh) has been scrolled through, so the flight is the scroll position: it plays backwards and can be stopped anywhere. With a mouse or trackpad that position is eased (`web/src/sky/ease.ts`, exponential, about a tenth of a second to cover most of the distance, one frame in flight and none once it has arrived) before anything is drawn from it, so the camera, the words and the header's switch glide together instead of stepping with each wheel notch; the page itself still scrolls natively, and a touch screen, which has its own momentum, is left direct. The camera is two curves of that progress, written once in `sky/flight.ts` and read by the shader: the window grows from its size on the wall to seven times that over the first 0.45 of the flight, slowly at first and then faster (a power of 1.5, so the first nudge of the wheel is seen and the window is not still a thumbnail a screen down the page), and its middle moves from the right to the centre of the screen by 0.34. At 1440×900, 200px of scrolling shows the window almost twice its size on the wall, 450px has it filling the screen with its frame at the edges and 700px is open sky (it was about 1000px). The words on the wall come toward the glass as they go (a `perspective(900px)` push of up to 240px inside their own transform, so no ancestor changes), and the line in the sky arrives from the same distance. **Dim** (0 watched, 1 read) pulls the open sky down to a deep blue once the stage leaves, and stays at 1 on every other page, so white type holds at least 4.5:1 there. **Drift** is how far the page has been scrolled since the stage ended: 0 through the whole flight and on every other page, then the cloud deck streams toward the viewer by that much (about a cloud's width for each screen of scrolling, `DRIFT_PER_PX` in `sky/flight.ts`), so the sky keeps moving with the page below the flight without changing the sky the line was measured on. It is eased with the others and draws no frames once it has arrived. On the home page a *reading shade* darkens the sky behind the line (the left of a wide screen; the dome of a tall one) and the sun sits on the empty side; measured from the shader's own pixels, white type on that line is at least 5.2:1 at 1440×900, 1280×720 and 375×812. The window's width is capped on a tall tablet so its rim clears the header. The two layers of words (the hero on the wall, the line in the sky) are never on screen together; each is hidden, not just transparent, once it has faded, so nothing invisible can take focus, and the line in the sky is decoration (`aria-hidden`) because the ledger below carries the same figure. The line is whole by 0.7 of the flight (a screen and a half of scrolling, not three), after the frame has left the words' side of the screen; the stage was 340svh, and the stretch after the camera was through the glass held nothing but sky. The hint to scroll (`cue`) is a third layer, there until the first 4% of the flight and never on screen with the line. The header is a switch, not a fade (a half-faded bar is grey ink on grey): bare at progress below 0.1 (the window's top edge passing the header), the dark bar from there, over 220ms. The canvas is drawn at 0.9 of its box (0.75 while it drifts), never above one pixel per point, at about 30 frames a second while the clouds drift, and only when something changes otherwise. Reduced motion, a context that is lost, or a browser with no WebGL: no flight; the home page is an ordinary page over the still sky, or over the starfield where nothing can be drawn. The page never loads an image or clip for any of this.

### The cluster morph
On the home page, after the run window, a pinned stage (260svh) holds the live cluster's cloud (`web/src/morph/`): every application Argo CD runs, as the status feed returns it. Scrolling moves one front across the cloud, in the cloud's own frame, so it turns with it; with a mouse the front is eased the same way as the camera. On the far side of the front each application is the live view's own shaded sphere, coloured by health; behind it the same point is wire: the application's own mesh in champagne with a dot at its centre, three crossed rings round each project in pale blue, and a faint line from each application to its project. A thin bright sheet marks the front and the wire nearest it burns brightest. The first and last tenth of the scroll hold still, so both ends are settled pictures, and the cloud turns about 0.9 radians while the front crosses it. Two lines share one place under the title and swap where the front is mid-cloud ("12 applications, 11 healthy", then "12 applications in 4 projects"); one is gone before the other arrives, and the words are said once more in a screen-reader-only line because the picture is `aria-hidden`. Both numbers are counted from the feed the page already holds. With no feed there is a sentence and no picture ("Nothing is drawn rather than made up"), and a small note says that where a point stands means nothing but its project, because the layout is only a way to draw a list. Measured on the sky's own pixels at 1440×900, the title and live line are 19.4:1, the gold line and the link 11.6:1 and the note 10.7:1.

It draws only when scrolled (the loop runs on demand, so a still page draws nothing), is mounted only within about a screen and a half of the window, and gives its graphics context back when the visitor has left, which the page must not mistake for a lost context. On a phone, with Save-Data or a slow connection, with no WebGL, or if the context is lost or the scene throws, it is the ledger instead: one row for each project, one dot for each application, coloured as the live view colours them. With reduced motion it is one composed pose, half solid and half wire, with both lines printed one under the other and no pinning.

### The globe, the sound switch and the cursor ring
Three small pieces round the home page. They came from a walkthrough of how a premium scroll site is put together (a flight, a morph, a looping globe in the footer, then sound and a cursor), built here from nothing but this site's own parts.

- **The footer globe** (`web/src/globe/`) sits under the closing call to action: latitude and longitude lines, champagne on the near side and pale blue behind, a dot where a parallel meets a meridian (the wire-and-dot language of the cluster above it). It turns once in 120 seconds and the loop has no seam, because the angle is a pure function of time with one period: there is no video to rewind and no frame to cut. It shows no country and no place, so it claims nothing, and is hidden from assistive technology. It is a 2D canvas, so it downloads nothing and adds no graphics context; it draws at 30 frames a second only while it is near the window and the tab is showing, and with reduced motion it is drawn once, in one pose.
- **The sound switch** is a round 44px icon button at the end of the site's own bar, on the home page only (it renders into an empty place the bar leaves for a page's one tool, `components/navTools.ts`), off until pressed, and the only way sound starts. It was a pill fixed in the bottom-left corner of the page; on a phone that sat on the first button and a tap there switched the sound on, so no tool of this kind floats over the page any more. It plays the wind the site makes in the browser (`eagle/ambience.ts`), at about -38 dB, hushes when the tab is hidden and is put away when the visitor leaves the page.
- **The cursor ring** is a thin ring that trails the mouse and swells over what can be pressed. It sits beside the real cursor, never replaces it, is drawn white and inverted by what is under it (navy on the cream cabin wall, gold over the sky), is not drawn for touch, with reduced motion or in forced colours, and asks for frames only while it is catching up.

### Arriving: the headline and the page change
Two small pieces of motion for the moment a page arrives. Both are for visitors who have not asked for less motion, and both leave the page, once it has arrived, exactly as it was.

- **The headline** on the home page comes in a line at a time. The three lines are the three spans of the one heading (so a screen reader still reads one sentence); each rises a little and fades in, 110 ms after the one above it, over 820 ms with the site's own ease-out. On a narrow screen the lines run together as inline text, which cannot be moved, so they only fade. The heading itself is not animated: the flight owns it.
- **The page change** is the browser's own cross-document view transition. Every link here is a full page load, so there is no router to hook and no script: the page being left fades out over 170 ms on top of the new one, and the new page's content fades in over 260 ms as it is drawn (opacity only: a transform on that box would become the container of everything fixed inside it, such as the sound switch). The home page is left out of the fade-in, since it arrives its own way. A browser that does not know view transitions loads the page as it always did.
- **The opt-in lives in the HTML head, not in the stylesheet.** The browser decides on a transition when the new page is first shown, which is before its script has run and before a linked stylesheet is applied. With the rule in the stylesheet the opt-in was not yet seen, the transition was dropped, and the console logged an uncaught `InvalidStateError` on every page change. Inline in `web/index.html` it is there in time. The fade-in of the content stays in `styles/transitions.css`, because it targets elements drawn later.

### Page head, figures and next link
Every inner page repeats three parts. The **head** is the eyebrow, the Headline (gold tail) and the Lede. The **figures** are one row of Figures, each with a Label beneath. The **next link** closes the page: a full-width row with a Hairline above, a small Label, a Title and a champagne arrow that slides 10px right on hover or focus.

## Do's and Don'ts

### Do:
- **Do** use Champagne (#d6bd91) for the single accent, and Dusk (#0f1820) for text placed on it.
- **Do** end every inner page with one next link, and open it with the page's one big headline.
- **Do** write only figures the site already publishes or that were checked read-only, and show the check date (as "Checked on 2026-12-21").
- **Do** pair every status colour with words, and keep every target at least 44px tall.
- **Do** use the ease `cubic-bezier(0.23, 1, 0.32, 1)` for movement, 160–220ms for feedback, and drop positional travel under reduced motion.
- **Do** keep body text at 16px with 1.65 leading and headings at weight 520 with balanced lines.
- **Do** keep white type over the sky at 4.5:1 or better, and re-measure (read the shader's pixels behind the type) if the words, the shade or the sun move.

### Don't:
- **Don't** add scrolling text marquees, invented counters, automatic carousels, or ornamental motion on live status values.
- **Don't** put a wall of text or a menu of options on a page; each page makes one point.
- **Don't** show a number, claim or sample that is unverified; unavailable data stays unavailable and samples are labelled.
- **Don't** use a second accent colour, a drop shadow on a card, or colour alone to show a status.
- **Don't** download the sky: no photograph, clip or frame sequence stands in for the shader, and the sky is one context for the whole site. A scene of a page's own (the live cluster, the home page's cluster morph) is a second one, fetched only when its page needs it and let go of when the visitor has left it.
- **Don't** start sound by itself, hide the real cursor, or let a decoration (the globe, the ring) carry a fact or take a click.
- **Don't** move the view-transition opt-in out of the HTML head into the stylesheet, give `.site-content` a transform, or take over the scroll wheel for smoothness: native scroll stays.
- **Don't** put a hostname, address or metrics URL in the public site beyond the allow-list under Content and access.

## Interaction

- Native links and buttons with a visible 2px champagne focus ring. Mobile navigation is a disclosure, not a hidden horizontal strip; Escape closes it and returns focus to its trigger.
- Motion 15 animates transform and opacity, with shared layout for state continuity (the sliding pill behind the hovered nav link). Typical feedback is 160–220ms on the ease above.
- Blocks on inner pages settle into place (a 26px rise and fade over the first 38% of entering the viewport) through CSS view timelines; browsers without them, and anyone who asks for reduced motion, simply see the block.
- Keyboard-triggered changes and reduced-motion mode have no positional travel; every stylesheet that animates carries a `prefers-reduced-motion` rule.
- The departures board on `/ci-cd/run` plays back only when asked ("Watch the run"): about 1 hour 46 minutes in 12 seconds, steps still to come stand back at 28% opacity, the one that just lit gets a champagne wash (a red-tinted one for the refused rollout), and the times flip in as on load. It is a bar of one pill button, a UTC clock and a hairline progress track; with reduced motion the bar is absent and the board stays whole.
- The cluster morph, like the flight, is driven by scroll position alone: native scroll everywhere, one measurement per scroll event, no React state and no custom property; the scene is woken only when the number changes.
- The home page's flight is driven by scroll position alone: no scroll-jacking, no wheel handling, native scroll and keys everywhere. The handler writes the two layers' opacity and place directly and tells the sky two numbers; it sets no custom property and changes no React state, so a scroll never re-renders or restyles the page.
- The 3D live cluster keeps its gestures, its non-3D fallback and its visibility-based work suspension. Keep scrolling native.

## Content and access

All claims come from the repository's existing authored content or explicit APIs. Unavailable data remains unavailable. The public bundle names exactly four service hosts (`argocd`, `jenkins`, `grafana` and `homepage` on `.lab.internal`), only as the Explore environment links that open each real service behind its own Keycloak login, plus the `keycloak.lab.internal` sign-in host; a Python test holds that allow-list and refuses any other lab host, any `.ts.net` hostname and any `10.10.x.x` address. The private reviewer dashboard stays tailnet-only behind Keycloak, and the separate tailnet bypass remains an operator access policy.

References: [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill),
[Motion](https://motion.dev/docs/react), [21st.dev](https://21st.dev/community/components),
Linear, Vercel and Railway (hierarchy and composition only).
