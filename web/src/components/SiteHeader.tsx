import { BRAND } from "@/brand/brand";
import { BrandMark, Wordmark } from "@/brand/BrandLogo";
import { useEffect, useRef, useState } from "react";
import { AnimatedBackground } from "./ui/animated-background";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { NAVIGATION } from "@/content/navigation";

export { NAVIGATION };

/** The page itself is "page"; a page under it, such as a book under /books, marks its parent as "true". */
function navCurrent(path: string, href: string): "page" | "true" | undefined {
  return path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined;
}

/**
 * `toolsRef` is given the empty place at the end of the bar (components/navTools.ts): the last thing in it, so the keyboard
 * order is the visual order, and nothing at all on a page that puts no tool there.
 */
export function SiteHeader({ activePath, reducedMotion, privateView = false, toolsRef }: {
  activePath: string; reducedMotion: boolean; privateView?: boolean; toolsRef?: (element: HTMLDivElement | null) => void;
}) {
  const compact = useMediaQuery("(max-width: 980px)");
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  const selected = NAVIGATION.find(([href]) => navCurrent(activePath, href))?.[0];
  // The last way in, Explore environment, is the one thing to do from any page, so it is the solid button at the end of the bar.
  const cta = NAVIGATION[NAVIGATION.length - 1]!;
  const middle = NAVIGATION.slice(0, -1);
  const link = ([href, label]: (typeof NAVIGATION)[number], className?: string) => (
    <a key={href} data-id={href} href={href} className={className} onClick={compact ? () => setOpen(false) : undefined}
      aria-current={navCurrent(activePath, href)}>{label}</a>
  );
  const highlight = { enableHover: !compact, reducedMotion: compact || reducedMotion, value: selected };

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
        <a className="brand-link" href="/" aria-label={`${BRAND.name}: home`}>
          <span className="brand-lockup">
            <BrandMark className="brand-svg" />
            <span className="brand-text">
              <Wordmark className="brand-wordmark" />
              <span className="brand-by">{BRAND.authorLine}</span>
            </span>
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
            <>
              <AnimatedBackground {...highlight}>{middle.map((entry) => link(entry))}</AnimatedBackground>
              {link(cta, "nav-cta")}
            </>
          )}
        </div>
        <div ref={toolsRef} className="nav-tools" />
      </nav>
    </header>
  );
}
