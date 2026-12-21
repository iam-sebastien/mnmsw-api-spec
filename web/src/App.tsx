import { lazy, Suspense, useEffect, useRef } from "react";
import { usePublicStatus } from "./hooks/usePublicStatus";
import { useReducedMotion } from "./hooks/useMotion";
import { useScrollToHash } from "./hooks/useScrollToHash";
import { LiquidLogo } from "./components/LiquidLogo";
import { platformPage } from "./content/platform";
import { RUN_PATH } from "./content/run";
import { ADMISSION_PATH } from "./content/admission";
import { DRILL_PATH } from "./content/drill";
import { INVENTORY_PATH } from "./content/inventory";
import { AdmissionPage } from "./pages/AdmissionPage";
import { InventoryPage } from "./pages/InventoryPage";
import { RestoreDrillPage } from "./pages/RestoreDrillPage";
import { AboutPage } from "./pages/AboutPage";
import { DecisionsPage } from "./pages/DecisionsPage";
import { EditorialPage } from "./pages/EditorialPage";
import { ExplorePage } from "./pages/ExplorePage";
import { HomePage } from "./pages/HomePage";
import { PipelineRunPage } from "./pages/PipelineRunPage";
import { PlatformPage } from "./pages/PlatformPage";
import { CaseStudyPage, WorkPage } from "./pages/WorkPage";
import { CASE_STUDIES } from "./content/caseStudies";
import "./styles/navigation.css";

const OperationsDashboard = lazy(() => import("./OperationsDashboard").then((module) => ({
  default: module.OperationsDashboard,
})));
// The journal pulls in the Markdown renderer; only its own route pays for it.
const JournalPage = lazy(() => import("./pages/JournalPage").then((module) => ({ default: module.JournalPage })));

export const NAVIGATION = [
  ["/work", "Work"],
  ["/explore", "Explore"],
  ["/about", "About"],
  ["/architecture", "Architecture"],
  ["/kubernetes", "Kubernetes"],
  ["/ci-cd", "CI/CD & GitOps"],
  ["/devsecops", "DevSecOps"],
  ["/observability", "Observability"],
  ["/decisions", "Decisions"],
  ["/journal", "Journal"],
] as const;

/** Older addresses keep working: the Python app still serves them, and they render the page that replaced them. */
const ROUTE_ALIASES: Record<string, string> = {
  "/portfolio": "/",
  "/security": "/devsecops",
  "/ops": "/dashboard",
};

/** Routes that already run a WebGL scene of their own keep the header logo static (one animated scene per view). */
const STATIC_LOGO_ROUTES = new Set(["/", "/architecture", "/about", "/dashboard"]);

export function resolveRoute(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ROUTE_ALIASES[path] ?? path;
}

/** The page itself is "page"; a page under it, such as /ci-cd/run under /ci-cd, marks its parent as "true". */
function navCurrent(activePath: string, href: string): "page" | "true" | undefined {
  if (activePath === href) return "page";
  return activePath.startsWith(`${href}/`) ? "true" : undefined;
}

function LabTopics({ activePath }: { activePath: string }) {
  const menu = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const topics = NAVIGATION.slice(3);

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

function SiteHeader({ activePath, reducedMotion, privateView = false }: {
  activePath: string;
  reducedMotion: boolean;
  privateView?: boolean;
}) {
  return (
    <header className="site-header">
      <nav className="nav shell" aria-label="Primary navigation">
        <a className="brand-link" href="/" aria-label="Platform Engineering Lab home">
          <LiquidLogo active={!STATIC_LOGO_ROUTES.has(activePath)} reducedMotion={reducedMotion} />
        </a>
        <div className="nav-links">
          {privateView ? (
            <a href="/">Public portfolio</a>
          ) : (
            <>
              {NAVIGATION.slice(0, 3).map(([href, label]) => (
                <a key={href} href={href} aria-current={navCurrent(activePath, href)}>{label}</a>
              ))}
              <LabTopics activePath={activePath} />
              <a href={activePath === "/" ? "#contact" : "/#contact"}>Contact</a>
              <a className="nav-source" href="https://github.com/iam-sebastien/mnmsw-api-spec" rel="noreferrer">Source <span aria-hidden="true">↗</span></a>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

function SiteFooter({ note }: { note: string }) {
  return (
    <footer className="footer shell">
      <span>Platform Engineering Lab</span>
      <nav className="footer-links" aria-label="Secondary navigation">
        <a href="/projects">Projects</a>
        <a href="/docs">References</a>
        <a href="/dashboard">Operations (private)</a>
        <a href="https://github.com/iam-sebastien/mnmsw-api-spec" rel="noreferrer">Source</a>
      </nav>
      <span>{note}</span>
    </footer>
  );
}

function PublicPage({ path, status, reducedMotion }: {
  path: string;
  status: ReturnType<typeof usePublicStatus>;
  reducedMotion: boolean;
}) {
  if (path === "/") return <HomePage status={status} reducedMotion={reducedMotion} />;
  if (path === "/work") return <WorkPage />;
  const study = CASE_STUDIES.find((item) => path === "/work/" + item.id);
  if (study) return <CaseStudyPage study={study} />;
  if (path === "/explore") return <ExplorePage />;
  if (path === "/about") return <AboutPage reducedMotion={reducedMotion} />;
  if (path === "/decisions") return <DecisionsPage />;
  if (path === RUN_PATH) return <PipelineRunPage />;
  if (path === ADMISSION_PATH) return <AdmissionPage />;
  if (path === INVENTORY_PATH) return <InventoryPage status={status} />;
  if (path === DRILL_PATH) return <RestoreDrillPage />;
  if (path === "/journal") {
    return (
      <Suspense fallback={<main className="page shell" role="status">Loading the journal…</main>}>
        <JournalPage />
      </Suspense>
    );
  }
  const platform = platformPage(path);
  if (platform) return <PlatformPage page={platform} status={status} />;
  return <EditorialPage path={path} status={status} />;
}

export function App() {
  const path = resolveRoute(window.location.pathname);
  const privateView = path === "/dashboard";
  const status = usePublicStatus(!privateView);
  const reducedMotion = useReducedMotion();
  useScrollToHash();

  if (privateView) {
    return (
      <div className="site-frame">
        <a className="skip-link" href="#content">Skip to content</a>
        <SiteHeader activePath={path} reducedMotion={reducedMotion} privateView />
        <div id="content" className="site-content" tabIndex={-1}>
          <Suspense fallback={<main className="private-gate shell" role="status">Loading private operations…</main>}>
            <OperationsDashboard />
          </Suspense>
        </div>
        <SiteFooter note="Read-only operations view" />
      </div>
    );
  }

  return (
    <div className="site-frame">
      <a className="skip-link" href="#content">Skip to content</a>
      <SiteHeader activePath={path} reducedMotion={reducedMotion} />
      <div id="content" className="site-content" tabIndex={-1}>
        <PublicPage path={path} status={status} reducedMotion={reducedMotion} />
      </div>
      <SiteFooter note="Built, secured, and observed in a homelab." />
    </div>
  );
}
