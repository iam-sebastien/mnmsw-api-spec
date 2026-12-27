import { lazy, Suspense, useState } from "react";
import { usePublicStatus } from "./hooks/usePublicStatus";
import { useReducedMotion } from "./hooks/useMotion";
import { usePageMeta } from "./hooks/usePageMeta";
import { useScrollToHash } from "./hooks/useScrollToHash";
import { CursorRing } from "./cursor/CursorRing";
import { SiteFooter } from "./components/SiteFooter";
import { NavToolsContext } from "./components/navTools";
import { SiteHeader } from "./components/SiteHeader";
import { SnapshotNotice } from "./components/SnapshotNotice";
import { isSnapshot } from "./snapshot";
import { platformPage } from "./content/platform";
import { RUN_PATH } from "./content/run";
import { ADMISSION_PATH } from "./content/admission";
import { DRILL_PATH } from "./content/drill";
import { INTERVIEW_PATH } from "./content/interview";
import { NOTES_PATH } from "./content/notes";
import { INVENTORY_PATH } from "./content/inventory";
import { WALKTHROUGH_PATH, walkthroughReady } from "./content/walkthrough";
import { AdmissionPage } from "./pages/AdmissionPage";
import { InventoryPage } from "./pages/InventoryPage";
import { RestoreDrillPage } from "./pages/RestoreDrillPage";
import { AboutPage } from "./pages/AboutPage";
import { ArchitecturePage } from "./pages/ArchitecturePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { EnvironmentPage } from "./pages/EnvironmentPage";
import { InterviewPage } from "./pages/InterviewPage";
import { NotesPage } from "./pages/NotesPage";
import { LivePage } from "./pages/LivePage";
import { PipelineRunPage } from "./pages/PipelineRunPage";
import { PlatformPage } from "./pages/PlatformPage";
import { ResumePage } from "./pages/ResumePage";
import { WalkthroughPage } from "./pages/WalkthroughPage";
import { NightHome } from "./night/NightHome";
import { SkyBackdrop } from "./sky/SkyBackdrop";
import "./styles/navigation.css";

const OperationsDashboard = lazy(() => import("./OperationsDashboard").then((module) => ({
  default: module.OperationsDashboard,
})));
// The Eagle hero (web/src/eagle/) is no longer routed: the home page is NightHome, inside the same frame as every other page.

export { NAVIGATION } from "./components/SiteHeader";

/** Older addresses keep working: the Python app still serves them, and they render the page that replaced them. */
const ROUTE_ALIASES: Record<string, string> = {
  "/portfolio": "/",
  "/security": "/devsecops",
  "/ops": "/dashboard",
  "/work": "/architecture",
  "/projects": "/architecture",
  "/docs": "/architecture",
  "/hiring": "/environment",
  "/work/platform": "/kubernetes",
  "/work/delivery": "/ci-cd",
  "/work/observability": "/observability",
};

export function resolveRoute(pathname: string): string {
  const path = pathname.replace(/\/+$/, "") || "/";
  return ROUTE_ALIASES[path] ?? path;
}

function PublicPage({ path, status }: {
  path: string;
  status: ReturnType<typeof usePublicStatus>;
}) {
  if (path === "/") return <NightHome status={status} />;
  if (path === "/architecture") return <ArchitecturePage status={status} />;
  if (path === "/live") return <LivePage />;
  if (path === "/about") return <AboutPage />;
  if (path === "/resume") return <ResumePage />;
  if (path === "/environment") return <EnvironmentPage />;
  if (path === RUN_PATH) return <PipelineRunPage />;
  if (path === ADMISSION_PATH) return <AdmissionPage />;
  if (path === INVENTORY_PATH) return <InventoryPage status={status} />;
  if (path === DRILL_PATH) return <RestoreDrillPage />;
  if (path === INTERVIEW_PATH) return <InterviewPage />;
  if (path === NOTES_PATH) return <NotesPage />;
  // There is no walkthrough until there are screenshots for it (content/walkthrough.ts).
  if (path === WALKTHROUGH_PATH && walkthroughReady()) return <WalkthroughPage />;
  const platform = platformPage(path);
  if (platform) return <PlatformPage page={platform} status={status} />;
  return <NotFoundPage />;
}

export function App() {
  const path = resolveRoute(window.location.pathname);
  // A saved copy (snapshot.ts) has no API behind it, so the private dashboard is not part of it: that address is "not found".
  const privateView = path === "/dashboard" && !isSnapshot();
  const status = usePublicStatus(!privateView);
  const reducedMotion = useReducedMotion();
  // The end of the bar, for a page's one small tool (components/navTools.ts); the bar hands it up when it is drawn.
  const [navTools, setNavTools] = useState<HTMLElement | null>(null);
  useScrollToHash();
  usePageMeta(path);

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
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="site-frame" data-page={path}>
      {/* One sky behind every public page; it only drifts on the home page, which is also where it is flown through. */}
      <SkyBackdrop moving={path === "/"} />
      <a className="skip-link" href="#content">Skip to content</a>
      <SiteHeader activePath={path} reducedMotion={reducedMotion} toolsRef={setNavTools} />
      <SnapshotNotice checkedAt={status.checked_at} loading={status.loading} />
      <div id="content" className="site-content" tabIndex={-1}>
        <NavToolsContext.Provider value={navTools}>
          <PublicPage path={path} status={status} />
        </NavToolsContext.Provider>
      </div>
      <SiteFooter />
      <CursorRing />
    </div>
  );
}
