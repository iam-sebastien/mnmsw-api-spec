import { lazy, Suspense } from "react";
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
import { HomePage } from "./pages/HomePage";
import { PipelineRunPage } from "./pages/PipelineRunPage";
import { PlatformPage } from "./pages/PlatformPage";

const OperationsDashboard = lazy(() => import("./OperationsDashboard").then((module) => ({
  default: module.OperationsDashboard,
})));
// The journal pulls in the Markdown renderer; only its own route pays for it.
const JournalPage = lazy(() => import("./pages/JournalPage").then((module) => ({ default: module.JournalPage })));

export const NAVIGATION = [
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
              {NAVIGATION.map(([href, label]) => (
                <a key={href} href={href} aria-current={navCurrent(activePath, href)}>{label}</a>
              ))}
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
        <SiteHeader activePath={path} reducedMotion={reducedMotion} privateView />
        <Suspense fallback={<main className="private-gate shell" role="status">Loading private operations…</main>}>
          <OperationsDashboard />
        </Suspense>
        <SiteFooter note="Read-only operations view" />
      </div>
    );
  }

  return (
    <div className="site-frame">
      <SiteHeader activePath={path} reducedMotion={reducedMotion} />
      <PublicPage path={path} status={status} reducedMotion={reducedMotion} />
      <SiteFooter note="Built, secured, and observed in a homelab." />
    </div>
  );
}
