import { lazy, Suspense } from "react";
import { usePublicStatus } from "./hooks/usePublicStatus";
import { useReducedMotion } from "./hooks/useMotion";
import { useScrollToHash } from "./hooks/useScrollToHash";
import { SiteFooter } from "./components/SiteFooter";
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
import { ArchitecturePage } from "./pages/ArchitecturePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { EnvironmentPage } from "./pages/EnvironmentPage";
import { LivePage } from "./pages/LivePage";
import { PipelineRunPage } from "./pages/PipelineRunPage";
import { PlatformPage } from "./pages/PlatformPage";
import { ResumePage } from "./pages/ResumePage";
import "./styles/navigation.css";

const OperationsDashboard = lazy(() => import("./OperationsDashboard").then((module) => ({
  default: module.OperationsDashboard,
})));
// The home page is the Eagle hero, a full-window artboard. Its stylesheet turns page scrolling off, so it loads for "/" only.
const EagleHome = lazy(() => import("./eagle/EagleHome").then((module) => ({ default: module.EagleHome })));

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
  if (path === "/architecture") return <ArchitecturePage status={status} />;
  if (path === "/live") return <LivePage />;
  if (path === "/about") return <AboutPage />;
  if (path === "/resume") return <ResumePage />;
  if (path === "/environment") return <EnvironmentPage />;
  if (path === RUN_PATH) return <PipelineRunPage />;
  if (path === ADMISSION_PATH) return <AdmissionPage />;
  if (path === INVENTORY_PATH) return <InventoryPage status={status} />;
  if (path === DRILL_PATH) return <RestoreDrillPage />;
  const platform = platformPage(path);
  if (platform) return <PlatformPage page={platform} status={status} />;
  return <NotFoundPage />;
}

export function App() {
  const path = resolveRoute(window.location.pathname);
  const privateView = path === "/dashboard";
  const status = usePublicStatus(!privateView && path !== "/");
  const reducedMotion = useReducedMotion();
  useScrollToHash();

  if (path === "/") {
    // The Eagle artboard fills the window by itself: no site header, footer or skip link around it.
    return (
      <Suspense fallback={null}>
        <EagleHome />
      </Suspense>
    );
  }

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
      <a className="skip-link" href="#content">Skip to content</a>
      <SiteHeader activePath={path} reducedMotion={reducedMotion} />
      <div id="content" className="site-content" tabIndex={-1}>
        <PublicPage path={path} status={status} />
      </div>
      <SiteFooter />
    </div>
  );
}
