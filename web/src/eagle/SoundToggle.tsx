import { useEffect, useRef, useState } from 'react'
import { ambienceAvailable, createAmbience, type Ambience } from './ambience'

function Speaker({ on }: { on: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      {on ? (
        <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      )}
    </svg>
  )
}

/**
 * A quiet wind under the page, off until the visitor turns it on. A page cannot start sound by itself (and should not:
 * a recruiter with a meeting in the next tab would close it), so this is a real toggle, announced as pressed or not.
 * Nothing audio is created, or even read, until the first press. It hushes when the tab is hidden and is not
 * offered at all where the browser has no Web Audio.
 */
export function SoundToggle() {
  const [available] = useState(ambienceAvailable)
  const [on, setOn] = useState(false)
  const engine = useRef<Ambience | null>(null)

  useEffect(
    () => () => {
      engine.current?.dispose()
      engine.current = null
    },
    [],
  )

  useEffect(() => {
    if (!on) return
    const follow = () => {
      if (document.hidden) engine.current?.stop()
      else engine.current?.start().catch(() => setOn(false))
    }
    document.addEventListener('visibilitychange', follow)
    return () => document.removeEventListener('visibilitychange', follow)
  }, [on])

  if (!available) return null

  const toggle = () => {
    if (on) {
      engine.current?.stop()
      setOn(false)
      return
    }
    engine.current ??= createAmbience()
    setOn(true)
    // If the browser refuses, say so by going back to off rather than showing a button that claims to play.
    engine.current?.start().catch(() => setOn(false))
  }

  return (
    <button type="button" className="eh-sound" aria-pressed={on} onClick={toggle}>
      <Speaker on={on} />
      <span className="eh-sound-label">
        Sound <span className="eh-sr">(ambient wind, quiet)</span>
      </span>
    </button>
  )
}
