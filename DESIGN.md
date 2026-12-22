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
    fontSize: "clamp(52px, 8vw, 120px)"
    fontWeight: 520
    lineHeight: 0.92
    letterSpacing: "-0.055em"
  title:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(26px, 4vw, 56px)"
    fontWeight: 500
    letterSpacing: "-0.03em"
  figure:
    fontFamily: "Instrument Sans Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.6vw, 48px)"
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

The site is a calm, high view over real systems. A dusk sky sits behind every page, the type is large and quiet, one champagne accent does all the pointing, and every claim is a click from the public file it came from. It is an engineering portfolio for recruiters, hiring managers and platform engineers, not a product being sold: make the engineering legible at a glance and the evidence easy to inspect.

The home page is a single eagle-over-clouds hero and nothing beneath it. Every page after it opens under the same sky (the hero's ground photograph, fading into the page) and ends in a horizon glow, so a page you open from the hero is recognisably the same place. Each inner page then has its own signature section (a sideways belt of steps, a vertical timeline, a ring of health, a clickable map), but the frame around it never changes: one big headline with a gold tail, one figures row, one signature section, one link on.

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

**The Exception Rule.** The `/environment` page carries its own warm palette (champagne #e8c08a, copper #b9773a, paper #f6efe6) because its ring photograph does; it is the single page allowed to leave the dusk palette.

## Typography

**Display Font:** Instrument Serif (Georgia fallback), only for the home hero headline and the italic emphasis on `/environment`.
**Body Font:** Instrument Sans Variable (system sans fallback), self-hosted through Fontsource, for everything else.
**Wordmark Font:** Marko One, only for "PLATFORM LAB" behind the eagle.

Instrument Sans carries the site. Headings are weight 520 with tight tracking and balanced line breaks (`text-wrap: balance`); there is no italic face, and font synthesis is off, so the gold headline tail renders upright.

### Hierarchy
- **Display** (Instrument Serif 400, 84px at 1920 wide, never under 3.25rem, line-height 1.048, tracking -0.015em): the home hero line "Watch from altitude" and nothing else.
- **Headline** (520, clamp(52px, 8vw, 120px), line-height 0.92, tracking -0.055em, max 20ch): each inner page's one h1, its last words in champagne.
- **Title** (500, clamp(26px, 4vw, 56px), tracking -0.03em): the "next page" link text.
- **Figure** (500, clamp(30px, 3.6vw, 48px), line-height 1, tracking -0.03em): the numbers in a page's figures row.
- **Body** (400, 16px, line-height 1.65): running text; panel text is 15px, line-height 1.5.
- **Lede** (17px, Mist, max 46ch): the one sentence under a headline.
- **Label** (12px, tracking 0.1em, uppercase, Mist; 11px and 0.14em for lane and panel headings): captions under figures, lane names.
- **Eyebrow** (12px, 600, tracking 0.12em, uppercase, champagne): the small line above a headline.
- **Brand name** (15px, 600, tracking 0.14em, uppercase): "SEBASTIEN" in the header.

### Named Rules
**The Gold Tail Rule.** A headline has at most one coloured run, at its end, in champagne.

## Layout

A single centred column on a 1320px canvas, with the header fixed to the top and a thin horizon at the foot.

The shared width is `min(1320px, 100% - 96px)`, a 48px gutter each side, which becomes `min(100% - 40px, 720px)` at 1100px and below. The inner-page frame pads its top by clamp(36px, 6vw, 84px) and its bottom by clamp(48px, 7vw, 96px). Spacing follows an 8px rhythm. The sticky header is 80px tall; anchors clear it with 96px of scroll padding (124px at 900px and below). Every interactive target is at least 44px tall. The breakpoints in use are 1100, 900, 700 and 600px, the most common being 900px.

On phones the pages stay one column; the architecture map hides its lines under 720px and shows details as a bottom sheet (max 52vh), and the header becomes a Menu disclosure with the links stacked in one column.

## Elevation & Depth

Flat, layered by tone. Depth comes from raising a surface one step (Dusk to Dusk Raised) and outlining it with a Hairline, not from shadows.

There are exactly two shadows: the home hero's primary button carries a champagne glow (`0 14px 30px -14px rgba(214, 189, 145, 0.6)`, stronger on hover), and the pipeline-run board on `/ci-cd/run` a soft drop (`inset 0 1px 0 rgba(255, 255, 255, 0.05), 0 30px 80px rgba(5, 10, 15, 0.45)`). Blur is limited to the sticky header (16px over 92% Dusk), the hero's chips and ghost button (10px), and the live cluster's readout (10px). The foot of each page ends in a radial champagne-and-teal glow at its bottom edge that drifts slowly (24s, alternating) above a hairline with a gold centre.

### Named Rules
**The Flat Rule.** Surfaces are flat at rest. Apart from the two shadows above, no drop shadow on a card, node or panel.

## Shapes

Soft but not round. Controls take an 8px radius, architecture nodes 10px, cards 16px, panels 18px, the pipeline-run board 22px and the CI/CD belt cards 24px; buttons, chips and the hero cards are full pills (999px); status dots and the brand mark are circles (50%). Borders are always 1px Hairline, turning champagne (50–75% opacity) when a node is hovered or selected.

## Components

### Buttons
Two forms, both pills 48px tall. **Primary** is solid Champagne with Dusk text (600, 16px), padding 0 28px, lifting 1px and moving to Champagne Hover on hover. **Ghost** is 72% Dusk with a 10px blur, a 1px Ink-at-28% border and Ink text (500), the border turning champagne on hover. Focus is a 2px champagne outline with 3px offset (5px elsewhere on the site).

### Navigation
Calm and short: the brand lockup (an arc-and-dot mark, SEBASTIEN in tracked caps, a divider and "Platform engineer"), then four text links (Architecture, About, Resume, Explore environment) in Mist at 13px. Every inner page's footer adds Get in touch, which opens the contact rows at the end of About (label above a 19–34px address, a champagne arrow). The current page is Ink with a 1px champagne underline offset 6px, never colour alone, and a shared pill slides behind the hovered link. At 980px and below the links collapse behind a bordered 44px Menu button (8px radius) into a one-column dropdown; Escape closes it and returns focus to the button.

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

### Don't:
- **Don't** add scrolling text marquees, invented counters, automatic carousels, or ornamental motion on live status values.
- **Don't** put a wall of text or a menu of options on a page; each page makes one point.
- **Don't** show a number, claim or sample that is unverified; unavailable data stays unavailable and samples are labelled.
- **Don't** use a second accent colour, a drop shadow on a card, or colour alone to show a status.
- **Don't** put a hostname, address or metrics URL in the public site beyond the allow-list under Content and access.

## Interaction

- Native links and buttons with a visible 2px champagne focus ring. Mobile navigation is a disclosure, not a hidden horizontal strip; Escape closes it and returns focus to its trigger.
- Motion 15 animates transform and opacity, with shared layout for state continuity (the sliding pill behind the hovered nav link). Typical feedback is 160–220ms on the ease above.
- Blocks on inner pages settle into place (a 26px rise and fade over the first 38% of entering the viewport) through CSS view timelines; browsers without them, and anyone who asks for reduced motion, simply see the block.
- Keyboard-triggered changes and reduced-motion mode have no positional travel; every stylesheet that animates carries a `prefers-reduced-motion` rule.
- The 3D live cluster keeps its gestures, its non-3D fallback and its visibility-based work suspension. Keep scrolling native.

## Content and access

All claims come from the repository's existing authored content or explicit APIs. Unavailable data remains unavailable. The public bundle names exactly four service hosts (`argocd`, `jenkins`, `grafana` and `homepage` on `.lab.internal`), only as the Explore environment links that open each real service behind its own Keycloak login, plus the `keycloak.lab.internal` sign-in host; a Python test holds that allow-list and refuses any other lab host, any `.ts.net` hostname and any `10.10.x.x` address. The private reviewer dashboard stays tailnet-only behind Keycloak, and the separate tailnet bypass remains an operator access policy.

References: [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill),
[Motion](https://motion.dev/docs/react), [21st.dev](https://21st.dev/community/components),
Linear, Vercel and Railway (hierarchy and composition only).
