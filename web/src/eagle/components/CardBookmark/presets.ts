/**
 * Colour presets for <CardBookmark />.
 *
 * `glow` is the gradient that blooms in behind the artwork on hover; `art` is
 * the placeholder backdrop used until you pass a real `image`.
 *
 * The two here are ours: built from the palette sampled out of the hero
 * photograph — amber #b5842b (the cheek), #2e3a44 (the wing coverts) and
 * #181a20 (the darkest plumage). The stock azure/ember/violet presets that ship
 * with the component are dropped; nothing on this page should be off-the-shelf
 * blue.
 */
export type Skin = {
  background: string
  label: string
  headline: string
  headlineHover: string
  statement: string
  statementHover: string
  accent: string
  dot: string
  glow: string
  art: string
}

export const presets: Record<string, Skin> = {
  /* The green card — deep canopy, amber on hover. */
  canopy: {
    background: '#0e1014',
    label: '#f1f3f4',
    headline: '#f1f3f4',
    headlineHover: '#d5ad67',
    statement: 'rgba(245, 247, 238, 0.52)',
    statementHover: '#f1f3f4',
    accent: '#b5842b',
    dot: 'rgba(245, 247, 238, 0.16)',
    glow:
      'radial-gradient(125% 88% at 32% 14%, #506571 0%, #2e3a44 34%, #181d22 66%, #080f04 100%)',
    art:
      'repeating-conic-gradient(from 196deg at 12% 2%, rgba(255,255,255,0.14) 0deg 0.9deg, transparent 0.9deg 3.2deg), ' +
      'radial-gradient(110% 120% at 12% 8%, #90a5ad 0%, #506571 26%, #252e35 52%, #060c03 100%)',
  },

  /* The warm card — the cheek colour, leading. */
  amber: {
    background: '#0e1014',
    label: '#f1f3f4',
    headline: '#f1f3f4',
    headlineHover: '#e3c596',
    statement: 'rgba(245, 247, 238, 0.52)',
    statementHover: '#f1f3f4',
    accent: '#d5ad67',
    dot: 'rgba(245, 247, 238, 0.16)',
    glow:
      'radial-gradient(125% 88% at 34% 14%, #ca9740 0%, #916620 34%, #422f0e 66%, #120e02 100%)',
    art:
      'repeating-conic-gradient(from 200deg at 16% 4%, rgba(255,255,255,0.16) 0deg 0.9deg, transparent 0.9deg 3.2deg), ' +
      'radial-gradient(110% 120% at 16% 10%, #f4d9b3 0%, #ca9740 24%, #7b571b 52%, #171006 100%)',
  },
}

export default presets
