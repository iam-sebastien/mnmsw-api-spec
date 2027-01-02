# Platform Engineering Lab — premium interface pass

Implementation requested by the owner, 2026-12-20.

## Direction

A precise, editorial engineering portfolio for recruiters and technical hiring
managers. Large Instrument Sans typography, warm-white text on graphite, restrained
champagne accents, and the existing interactive 3D platform as the visual subject.
The first screen explains the work and offers a clear route into its evidence.

Reference relationships: Linear's restrained hierarchy and contrast, Vercel's
large typography beside concrete evidence, Railway's composed product illustration.
No customer claims, testimonials, metrics or imagery are borrowed.

UI UX Pro Max is installed and loaded. Its accessibility, touch, contrast and
performance guidance applies. Its broad design-system searches returned a luxury
retail treatment and a documentation landing pattern; those are not adopted as
portfolio recommendations. The direction above is a project-specific synthesis.

## Implementation

- [MODIFY] `web/package.json` / lockfile: pinned Motion and self-hosted Instrument Sans.
- [NEW] `DESIGN.md`: the chosen visual and interaction rules.
- [NEW] `web/src/components/ui/animated-background.tsx`: MIT Motion Primitives
  component discovered through 21st.dev, adapted for controlled state, preserved
  event handlers, keyboard input and reduced motion.
- [NEW] `web/src/components/ui/texture-button.tsx`: MIT Cult UI component discovered
  through 21st.dev, adapted to the site's palette and correct anchor composition.
- [NEW] `web/src/components/SiteHeader.tsx`: readable desktop navigation and a
  keyboard-accessible mobile disclosure with Escape/focus return.
- [MODIFY] `web/src/App.tsx`, `web/src/main.tsx`, `web/src/styles.css`: shared typography,
  navigation, focus styles and consistent editorial surfaces across all routes.
- [MODIFY] `web/src/pages/HomePage.tsx`, `web/src/styles/home.css`,
  `web/src/components/home/LayerCarousel.tsx`: composed hero, stronger calls to action,
  tactile layer selection, improved rhythm through the eight existing sections.
- [NEW/MODIFY] focused navigation/component tests and existing home/route assertions.
- [NEW] third-party attribution and local screenshot/verification evidence.

## Acceptance

1. The opening identifies this as a working engineering portfolio and leads to its
   architecture or recruiter overview. All existing routes and evidence remain usable.
2. The six-layer 3D explorer retains keyboard, pointer, touch and no-WebGL behavior.
3. Mobile navigation works with touch and keyboard, closes on Escape and restores
   focus. All controls are visible, readable and at least 44px where practical.
4. Motion is confined to purposeful feedback and continuity; reduced-motion and
   keyboard interactions remain immediate. Data is never animated for decoration.
5. Public content retains its privacy boundary; Homepage access uses the existing
   private reviewer card, whose destination now redirects to live Keycloak.
6. Browser checks at desktop/tablet/mobile sizes, navigation/interaction tests,
   frontend tests/build/lint and Python regressions pass before delivery.
