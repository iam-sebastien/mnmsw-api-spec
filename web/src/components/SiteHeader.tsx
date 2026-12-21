import { useEffect, useRef, useState } from "react";
import { LiquidLogo } from "./LiquidLogo";
import { AnimatedBackground } from "./ui/animated-background";
import { useMediaQuery } from "@/hooks/useMediaQuery";

export const NAVIGATION = [
  ["/work", "Work"],
  ["/explore", "Explore"],
  ["/about", "About"],
  ["/hiring", "Hiring view"],
  ["/architecture", "Architecture"],
  ["/kubernetes", "Kubernetes"],
  ["/ci-cd", "CI/CD & GitOps"],
  ["/devsecops", "DevSecOps"],
  ["/observability", "Observability"],
  ["/decisions", "Decisions"],
  ["/journal", "Journal"],
] as const;

const PRIMARY_NAVIGATION_LENGTH = 4;
const STATIC_LOGO_ROUTES = new Set(["/", "/architecture", "/about", "/hiring", "/dashboard"]);

/** The page itself is "page"; a page under it, such as /ci-cd/run under /ci-cd, marks its parent as "true". */
function navCurrent(path: string, href: string): "page" | "true" | undefined {
  return path === href ? "page" : path.startsWith(`${href}/`) ? "true" : undefined;
}

function LabTopics({ activePath }: { activePath: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const topics = NAVIGATION.slice(PRIMARY_NAVIGATION_LENGTH);

  useEffect(() => {
    const closeOutside = (event: PointerEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    const closeOnFocusOutside = (event: FocusEvent) => {
      if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menu.current?.open && menu.current.contains(document.activeElement)) {
        event.preventDefault();
        menu.current.open = false;
        summary.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOnFocusOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOnFocusOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <details ref={menu} className="nav-topics"
      data-active={topics.some(([href]) => Boolean(navCurrent(activePath, href))) || undefined}>
      <summary ref={summary}>Lab topics</summary>
      <div className="nav-topics__panel">
        {topics.map(([href, label]) => (
          <a key={href} href={href} aria-current={navCurrent(activePath, href)}>{label}</a>
        ))}
      </div>
    </details>
  );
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
        <a className="brand-link" href="/" aria-label="Platform Engineering Lab home">
          <LiquidLogo active={!STATIC_LOGO_ROUTES.has(activePath)} reducedMotion={reducedMotion} />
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
          {privateView ? <a href="/">Public portfolio</a> : compact ? (
            <>
              <AnimatedBackground enableHover={false} reducedMotion value={selected}>
                {NAVIGATION.map(([href, label]) => (
                  <a key={href} data-id={href} href={href}
                    onClick={() => setOpen(false)} aria-current={navCurrent(activePath, href)}>{label}</a>
                ))}
              </AnimatedBackground>
              <a href={activePath === "/" ? "#contact" : "/#contact"} onClick={() => setOpen(false)}>Contact</a>
              <a className="nav-source" href="https://github.com/iam-sebastien/mnmsw-api-spec" rel="noreferrer" onClick={() => setOpen(false)}>
                Source <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" stroke="currentColor" strokeWidth="1.6" /></svg>
              </a>
            </>
          ) : (
            <>
              <AnimatedBackground enableHover reducedMotion={reducedMotion} value={selected}>
                {NAVIGATION.slice(0, PRIMARY_NAVIGATION_LENGTH).map(([href, label]) => (
                  <a key={href} data-id={href} href={href} aria-current={navCurrent(activePath, href)}>{label}</a>
                ))}
              </AnimatedBackground>
              <LabTopics activePath={activePath} />
              <a href={activePath === "/" ? "#contact" : "/#contact"}>Contact</a>
              <a className="nav-source" href="https://github.com/iam-sebastien/mnmsw-api-spec" rel="noreferrer">
                Source <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" stroke="currentColor" strokeWidth="1.6" /></svg>
              </a>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
