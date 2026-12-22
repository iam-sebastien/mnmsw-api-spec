import { useEffect, useRef, useState } from "react";
import { AnimatedBackground } from "./ui/animated-background";
import { useMediaQuery } from "@/hooks/useMediaQuery";

/** Four ways in, and no more. Every other page is reached from one of these, or from the page before it. */
export const NAVIGATION = [
  ["/architecture", "Architecture"],
  ["/about", "About"],
  ["/resume", "Resume"],
  ["/environment", "Explore environment"],
] as const;

/** The page itself is "page"; a page under it, such as /ci-cd/run under /ci-cd, marks its parent as "true". */
function navCurrent(path: string, href: string): "page" | "true" | undefined {
  return path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined;
}

export function SiteHeader({ activePath, reducedMotion, privateView = false }: {
  activePath: string; reducedMotion: boolean; privateView?: boolean;
}) {
  const compact = useMediaQuery("(max-width: 980px)");
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const selected = NAVIGATION.find(([href]) => navCurrent(activePath, href))?.[0];

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !header.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <header ref={header} className={`site-header${open && compact ? " is-open" : ""}`}>
      <nav className="nav shell" aria-label="Primary navigation">
        <a className="brand-link" href="/" aria-label="Sebastien, platform engineer: home">
          <span className="brand-lockup">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M2.5 19.5a9.5 9.5 0 0 1 19 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M7 19.5a5 5 0 0 1 10 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".55" />
              <circle cx="12" cy="19.5" r="1.7" fill="#d6bd91" />
            </svg>
            <span className="brand-name">Sebastien</span>
            <span className="brand-role">Platform engineer</span>
          </span>
        </a>
        {compact && !privateView && (
          <button ref={toggle} type="button" className="nav-toggle"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open} aria-controls="site-navigation"
            onClick={() => setOpen((value) => !value)}>
            <span>{open ? "Close" : "Menu"}</span>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path d={open ? "m6 6 12 12M6 18 18 6" : "M4 8h16M4 16h16"} stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </button>
        )}
        <div id="site-navigation" className={`nav-links${compact && !privateView ? " nav-links--mobile" : ""}`}
          hidden={compact && !privateView && !open}>
          {privateView ? <a href="/">Public portfolio</a> : (
            <AnimatedBackground enableHover={!compact} reducedMotion={compact || reducedMotion} value={selected}>
              {NAVIGATION.map(([href, label]) => (
                <a key={href} data-id={href} href={href} onClick={compact ? () => setOpen(false) : undefined}
                  aria-current={navCurrent(activePath, href)}>{label}</a>
              ))}
            </AnimatedBackground>
          )}
        </div>
      </nav>
    </header>
  );
}
