# Interface components and type

The premium UI uses **Motion 15.0.3** (`motion/react`) and self-hosted
**Instrument Sans Variable 5.3.1**. UI UX Pro Max supplied accessibility and
interaction guidance; `DESIGN.md` records the project-specific visual direction.

21st.dev is a discovery catalog, not a single runtime package. The following MIT
components were selected there and obtained from their authors' public sources.

## Motion Primitives — animated background

- Discovery: https://21st.dev/@ibelick/components/animated-tabs
- Source: https://github.com/ibelick/motion-primitives/blob/120f64f6ca60348e251f929e9c81f11ccbe45eda/components/core/animated-background.tsx
- Local: `web/src/components/ui/animated-background.tsx`
- Adaptations: controlled selection, native child-handler preservation, hover input
  gating, keyboard/reduced-motion behavior, typed props and site design tokens.
  Motion's layout features are loaded asynchronously; no drag feature bundle is needed.

Copyright (c) 2024 ibelick

## Cult UI — texture button

- Discovery: https://21st.dev/@cult-ui/components/texture-button
- Public registry: https://cult-ui.com/r/texture-button.json
- Source: https://github.com/nolly-studio/cult-ui/blob/main/apps/www/registry/default/ui/texture-button.tsx
- Local: `web/src/components/ui/texture-button.tsx`
- Adaptations: two relevant variants, local palette, semantic inner spans and
  Radix Slot composition that preserves anchor attributes and native navigation.

Copyright (c) 2023 Jordan-Gilliam

## MIT license (both components)

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Instrument Sans

Copyright 2022 The Instrument Sans Project Authors
(https://github.com/Instrument/instrument-sans).

SIL Open Font License 1.1; the complete license is retained in
[`licenses/Instrument-Sans-OFL.txt`](licenses/Instrument-Sans-OFL.txt).
Font binaries are supplied by the pinned Fontsource dependency and bundled locally,
without a request to Google Fonts or an external font CDN.
