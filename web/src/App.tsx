import { lazy, Suspense } from "react";
import { usePublicStatus } from "./hooks/usePublicStatus";
import { useReducedMotion } from "./hooks/useMotion";
import { useScrollToHash } from "./hooks/useScrollToHash";
import { SiteHeader } from "./components/SiteHeader";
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
import { HiringPage } from "./pages/HiringPage";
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

export { NAVIGATION } from "./components/SiteHeader";

/** Older addresses keep working: the Python app still serves them, and they render the page that replaced them. */
const ROUTE_ALIASES: Record<string, string> = {
  "/portfolio": "/",
  "/security": "/devsecops",
  "/ops": "/dashboard",
};

export function resolveRoute(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ROUTE_ALIASES[path] ?? path;
}

function SiteFooter({ note }: { note: string }) {
  return (
    <footer className="footer shell">
      <div className="footer-identity"><span>Platform Engineering Lab</span><p>Built to be inspected.</p></div>
      <nav className="footer-links" aria-label="Secondary navigation">
        <a href="/projects">Projects</a>
        <a href="/docs">References</a>
        <a href="/hiring">Hiring view</a>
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
  if (path === "/hiring") return <HiringPage />;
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
