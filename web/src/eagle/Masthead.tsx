import { Fragment, useEffect, useRef, useState } from 'react'
import { EvidenceMenu } from '@/components/EvidenceMenu'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { BRAND, EXPLORE, NAV, ROLE, type HeroLink } from './content'
import { SoundToggle } from './SoundToggle'
import './masthead.css'

/* The mark: nested domes over a point. A canopy is cover, and the layers read
   as depth of coverage. Drawn rather than borrowed. */
function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M2.5 19.5a9.5 9.5 0 0 1 19 0" stroke="#181a20" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7 19.5a5 5 0 0 1 10 0" stroke="#181a20" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
      <circle cx="12" cy="19.5" r="1.7" fill="#b5842b" />
    </svg>
  )
}

function ExternalNote() {
  return <span className="eh-sr"> (external site)</span>
}

function NavLink({ link, className }: { link: HeroLink; className?: string }) {
  return (
    <a className={className} href={link.href}>
      {link.label}
      {link.external ? <ExternalNote /> : null}
    </a>
  )
}

/**
 * The bar across the top, present from the first frame. Wide screens show the links in a row. Narrow ones fold them
 * behind a Menu button, which is a real button with its state announced, and Escape closes it.
 */
export function Masthead() {
  const [open, setOpen] = useState(false)
  // The bar folds its links behind Menu below 1200px (masthead.css): the Evidence group follows it.
  const compact = useMediaQuery('(max-width: 1199.98px)')
  const button = useRef<HTMLButtonElement>(null)
  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      if (bar.current && !bar.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  return (
    <header className="eh-bar" ref={bar}>
      <a className="eh-brand" href="/" aria-current="page">
        <Mark />
        <span className="eh-brand-name">{BRAND}</span>
        <span className="eh-brand-role">{ROLE}</span>
      </a>

      <button
        ref={button}
        type="button"
        className="eh-menu-button"
        aria-expanded={open}
        aria-controls="eh-nav"
        onClick={() => setOpen((value) => !value)}
      >
        {open ? 'Close' : 'Menu'}
      </button>

      <nav id="eh-nav" className="eh-nav" aria-label="Primary" data-open={open || undefined}>
        <ul className="eh-nav-links">
          {NAV.map((link, index) => (
            <Fragment key={link.href}>
              <li>
                <NavLink link={link} />
              </li>
              {/* Evidence sits right after Architecture, the first link. */}
              {index === 0 ? (
                <li>
                  <EvidenceMenu activePath="/" compact={compact} variant="eagle" />
                </li>
              ) : null}
            </Fragment>
          ))}
        </ul>
        <div className="eh-nav-actions">
          <NavLink link={EXPLORE} className="eh-pill" />
        </div>
      </nav>

      <SoundToggle />
    </header>
  )
}
