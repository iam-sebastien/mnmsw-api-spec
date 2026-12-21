# Platform Engineering Lab design system

## Intent

Make the engineering legible at a glance, and make the evidence easy to inspect.
The audience is recruiters, hiring managers and platform engineers. The site is an
engineering portfolio, not a software company selling a fictional product.

## Visual language

- **Typography:** self-hosted Instrument Sans. Display 520–560 weight with tight
  tracking and balanced lines; body 16–18px, comfortable line length and 1.6 leading.
- **Palette:** graphite `#0a0d12`, warm white `#f5f3ec`, muted slate `#a5adb7`,
  champagne `#d6bd91`. Teal/red retain their status meanings, accompanied by text.
- **Layout:** 1200–1320px reading canvas, generous fluid gutters, clear 8px spacing
  rhythm. The hero is composed around one subject; subsequent sections change scale.
- **Surfaces:** quiet raised panels and thin functional boundaries. Glass is limited
  to the existing platform illustration and navigation, not applied to every section.
- **Controls:** tactile layered buttons from Cult UI; shared animated selection from
  Motion Primitives. Both are MIT components found through 21st.dev and adapted locally.
- **Identity:** keep the existing Platform Engineering Lab mark and honest source links.

## Interaction

- Native links/buttons and readable focus indicators. Mobile navigation is a disclosure,
  not a hidden horizontal strip. Escape closes it and returns focus to its trigger.
- Motion 15 uses transform/opacity and shared layout for state continuity. Typical
  feedback is 160–220ms; the easing token is `cubic-bezier(0.23, 1, 0.32, 1)`.
- Keyboard-triggered changes and reduced-motion mode have no positional travel.
- Existing 3D gestures, fallbacks and visibility-based work suspension remain intact.
- Avoid scrolling text marquees, invented counters, automatic carousels and ornamental
  motion on live status values. Keep scrolling native.

## Content and access

All claims come from the repository's existing authored content or explicit APIs.
Unavailable data remains unavailable. No new internal service addresses enter the
public bundle. The reviewer Homepage card points to the protected destination;
the separate tailnet bypass remains an operator access policy.

References: [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill),
[Motion](https://motion.dev/docs/react), [21st.dev](https://21st.dev/community/components),
Linear, Vercel and Railway (hierarchy and composition only).
