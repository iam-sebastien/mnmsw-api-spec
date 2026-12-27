import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { Bird } from './Bird'
import { WORDMARK } from './content'

export const STAGE_W = 1920
export const STAGE_H = 1080

const px = (n: number) => `${n}px`
const box = (x: number, y: number, w?: number, h?: number): CSSProperties => ({
  position: 'absolute',
  left: px(x),
  top: px(y),
  ...(w != null ? { width: px(w) } : null),
  ...(h != null ? { height: px(h) } : null),
})

/*
  The photographic scene: ground, clip, wordmark, haze and bird. All of it
  shares ONE 1920x1080 coordinate system, scaled to cover the scene box, so the
  swap from clip to still is invisible at any aspect ratio. The clip's last
  frame is the still; crossfade any earlier and a ghost shows.

  The box is whatever the layout gives it: the whole hero on a wide screen, the
  picture band above the text on a narrow one. Measuring the box rather than the
  window is what lets both layouts share this component.
*/
export function Scene({
  word,
  reduced,
  clip = true,
  videoRef,
}: {
  /** The still, wordmark and bird are showing and the clip has finished. */
  word: boolean
  /** Reduced motion: no clip at all, straight to the still. */
  reduced: boolean
  /** False on a phone, with Save-Data on or on a slow connection: the clip is not downloaded. */
  clip?: boolean
  videoRef: RefObject<HTMLVideoElement | null>
}) {
  const frame = useRef<HTMLDivElement>(null)
  const [cover, setCover] = useState(1)

  /* Depth. Once the still is showing, the pointer moves the layers by different amounts (far ground least, bird most)
     and tilts the group a little, so the photograph reads as stacked planes. Touch has no pointer to follow, and a visitor
     who asked for less motion gets none of it; the bird still breathes on a slow loop unless they did. The bird also
     turns its head and eyes toward the pointer, on top of this (see Bird). */
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const x = useSpring(pointerX, { stiffness: 70, damping: 16, mass: 0.7 })
  const y = useSpring(pointerY, { stiffness: 70, damping: 16, mass: 0.7 })
  const groundX = useTransform(x, [-1, 1], [9, -9])
  const groundY = useTransform(y, [-1, 1], [6, -6])
  const wordX = useTransform(x, [-1, 1], [-16, 16])
  const wordY = useTransform(y, [-1, 1], [-8, 8])
  const hazeX = useTransform(x, [-1, 1], [26, -26])
  const hazeY = useTransform(y, [-1, 1], [16, -16])
  const birdX = useTransform(x, [-1, 1], [40, -40])
  const birdY = useTransform(y, [-1, 1], [22, -22])
  const tiltY = useTransform(x, [-1, 1], [-2.4, 2.4])
  const tiltX = useTransform(y, [-1, 1], [1.6, -1.6])

  useEffect(() => {
    const element = frame.current
    if (reduced || !word || !element) return
    const clamp = (value: number) => Math.max(-1, Math.min(1, value))
    const follow = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      const box = element.getBoundingClientRect()
      pointerX.set(clamp(((event.clientX - box.left) / box.width - 0.5) * 2))
      pointerY.set(clamp(((event.clientY - box.top) / box.height - 0.5) * 2))
    }
    const settle = () => {
      pointerX.set(0)
      pointerY.set(0)
    }
    window.addEventListener('pointermove', follow, { passive: true })
    document.documentElement.addEventListener('pointerleave', settle)
    return () => {
      window.removeEventListener('pointermove', follow)
      document.documentElement.removeEventListener('pointerleave', settle)
      settle()
    }
  }, [reduced, word, pointerX, pointerY])

  useLayoutEffect(() => {
    const element = frame.current
    if (!element) return
    const fit = () => {
      const { width, height } = element.getBoundingClientRect()
      if (width && height) setCover(Math.max(width / STAGE_W, height / STAGE_H))
    }
    fit()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', fit)
      return () => window.removeEventListener('resize', fit)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="eh-scene" ref={frame} aria-hidden="true">
      <div className="stage-bg" style={{ position: 'absolute', inset: 0 }} />
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: px(STAGE_W),
          height: px(STAGE_H),
          transform: `translate(-50%, -50%) scale(${cover})`,
        }}
      >
        <motion.img
          src="/assets/eagle-ground.webp"
          alt=""
          animate={{ scale: word && !reduced ? 1.05 : 1 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', x: groundX, y: groundY }}
        />
        {reduced || !clip ? null : (
          <motion.video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            preload="auto"
            tabIndex={-1}
            initial={{ opacity: 1 }}
            animate={{ opacity: word ? 0 : 1 }}
            transition={{ duration: 0.4, ease: 'easeIn' }}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          >
            <source src="/assets/eagle-flight.webm" type="video/webm" />
            <source src="/assets/eagle-flight.mp4" type="video/mp4" />
          </motion.video>
        )}

        <motion.div
          className="backdrop"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: word ? 1 : 0 }}
          transition={{ duration: reduced ? 0 : 0.4, ease: 'easeIn' }}
          style={{ position: 'absolute', inset: 0, transformPerspective: 1600, rotateX: tiltX, rotateY: tiltY }}
        >
          {/* "PLATFORM LAB" is twelve glyphs where the template's word had five, so it is set at 200px (1561px wide)
              rather than 365. That keeps all of it on screen down to a 3:2 window, where a wider setting loses its
              first and last letters off the cropped sides. */}
          <motion.div
            className="wordmark"
            style={{
              ...box(16, 275, 1888, 140),
              x: wordX,
              y: wordY,
              fontFamily: 'var(--font-wordmark)',
              fontSize: px(200),
              lineHeight: px(200),
              letterSpacing: '-0.04em',
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {WORDMARK}
          </motion.div>
          <motion.img
            src="/assets/haze.webp"
            alt=""
            style={{ ...box(212, -74, 1283, 1589), objectFit: 'fill', filter: 'blur(86px)', x: hazeX, y: hazeY }}
          />
          <motion.div style={{ ...box(205, -75, 1290, 1596), x: birdX, y: birdY }}>
            <Bird active={word && !reduced} cover={cover} />
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}
