import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { useLiteMedia, useReducedMotion } from '@/hooks/useMotion'
import CardBookmark from './components/CardBookmark/CardBookmark'
import { Masthead } from './Masthead'
import { Scene } from './Scene'
import { StatusStrip } from './StatusStrip'
import { CARDS, HEADLINE, PRIMARY_ACTION, PROOF, SECONDARY_ACTION, SUMMARY } from './content'

/*
  The home page: an interface laid over the eagle hero footage.

  Structure is carried by hairlines and negative space rather than by boxes and
  drop shadows. There is one solid button and the two cards; everything else is
  type on the ground. The palette is sampled from the photograph, so the gold in
  the button is literally the iris. Type is Instrument Serif over Instrument
  Sans, with the one italic word in the headline doing the work a second colour
  would otherwise have to do.

  Layout, motion and copy are this site's own. The photographic scene (Scene.tsx)
  and the card silhouette are the template's.
*/

/*
  Timing, measured against the clip: eagle-flight.mp4 runs 6.00s. The copy
  arrives while the bird is still in flight, so a visitor reads who this is
  within a second and a half instead of waiting for the clip. The handoff to
  the still has to wait for the clip to end, because only its final frame
  matches the still -- crossfade even slightly early and you see a ghost.
*/
const REVEAL_AT = 1.2
const HANDOFF_AT = 6.05

const EASE = { type: 'spring', duration: 0.9, bounce: 0.06 } as const

type From = { x?: number; y?: number; fade?: boolean; delay?: number }

function Reveal({
  from,
  play,
  reduced,
  as = 'div',
  className,
  style,
  children,
}: {
  from: From
  play: boolean
  reduced: boolean
  as?: 'div' | 'span'
  className?: string
  style?: CSSProperties
  children?: ReactNode
}) {
  const Tag = as === 'span' ? motion.span : motion.div
  return (
    <Tag
      className={className}
      style={style}
      initial={reduced ? false : { x: from.x ?? 0, y: from.y ?? 0, opacity: from.fade ? 0 : 1 }}
      animate={play ? { x: 0, y: 0, opacity: 1 } : undefined}
      transition={reduced ? { duration: 0 } : { ...EASE, delay: from.delay ?? 0 }}
    >
      {children}
    </Tag>
  )
}

function Arrow({ external = false }: { external?: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d={external ? 'M2 10L10 2M10 2H4M10 2v6' : 'M1.5 6h9M7 2.5 10.5 6 7 9.5'}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Hero() {
  const reduced = useReducedMotion()
  // On a phone, with Save-Data on or on a slow connection the flight clip (2 to 3.5 MB) is not downloaded at all.
  const lite = useLiteMedia()
  const [revealed, setRevealed] = useState(false)
  const [handedOff, setHandedOff] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (reduced || lite) return
    const reveal = setTimeout(() => setRevealed(true), REVEAL_AT * 1000)
    const handoff = setTimeout(() => setHandedOff(true), HANDOFF_AT * 1000)
    return () => {
      clearTimeout(reveal)
      clearTimeout(handoff)
    }
  }, [reduced, lite])

  // Reduced motion, no clip, or a visitor who skips, goes straight to the finished page.
  const play = reduced || lite || skipped || revealed
  const word = reduced || lite || skipped || handedOff

  const skip = () => {
    video.current?.pause()
    setSkipped(true)
    document.getElementById('hero-main')?.focus({ preventScroll: true })
  }

  return (
    <div className="eh">
      <a className="eh-skiplink" href="#hero-main">
        Skip to content
      </a>

      <Scene word={word} reduced={reduced} clip={!lite} videoRef={video} />
      <Masthead />

      <main id="hero-main" className="eh-main" tabIndex={-1}>
        <div className="eh-copy">
          <h1 className="eh-h1">
            <Reveal as="span" play={play} reduced={reduced} from={{ x: -560 }} className="eh-line">
              {HEADLINE[0]}
            </Reveal>{' '}
            <Reveal as="span" play={play} reduced={reduced} from={{ x: -500 }} className="eh-line">
              <em>{HEADLINE[1]}</em>
            </Reveal>{' '}
            <Reveal as="span" play={play} reduced={reduced} from={{ x: -440 }} className="eh-line">
              {HEADLINE[2]}
            </Reveal>
          </h1>

          <Reveal play={play} reduced={reduced} from={{ x: -360, fade: true }}>
            <p className="eh-summary">{SUMMARY}</p>
          </Reveal>

          <Reveal play={play} reduced={reduced} from={{ x: -320, fade: true, delay: 0.03 }} className="eh-status-row">
            <StatusStrip />
          </Reveal>

          <Reveal play={play} reduced={reduced} from={{ x: -280, fade: true, delay: 0.06 }}>
            <div className="eh-actions">
              <a className="eh-button" href={PRIMARY_ACTION.href}>
                {PRIMARY_ACTION.label}
              </a>
              <a className="eh-link" href={SECONDARY_ACTION.href}>
                {SECONDARY_ACTION.label}
                <Arrow />
              </a>
            </div>
          </Reveal>
        </div>

        <div className="eh-side">
          <Reveal play={play} reduced={reduced} from={{ x: 300, fade: true }} className="eh-proof-row">
            <a className="eh-proof" href={PROOF.href}>
              {PROOF.label}
              <span className="eh-sr"> (external site)</span>
              <Arrow external />
            </a>
          </Reveal>

          <ul className="eh-cards">
            {CARDS.map((card, index) => (
              <li key={card.label}>
                <Reveal
                  play={play}
                  reduced={reduced}
                  from={{ y: 240 + index * 46, fade: true, delay: index * 0.08 }}
                >
                  <CardBookmark
                    preset={card.preset}
                    label={card.label}
                    image={card.image}
                    headline={card.headline}
                    statement={card.statement}
                    dots={0}
                    href={card.href}
                    ariaLabel={card.name}
                  />
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </main>

      {word ? null : (
        <button type="button" className="eh-skip-intro" onClick={skip}>
          Skip intro
        </button>
      )}
    </div>
  )
}

/** The home page is the hero alone: the page ends where the picture does. */
export function Home() {
  return <Hero />
}
