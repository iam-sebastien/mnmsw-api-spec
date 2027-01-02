import { lazy, Suspense, useState } from "react";
import { sectionOf, useAccess } from "./account/access";
import { usePublicStatus } from "./hooks/usePublicStatus";
import { useReducedMotion } from "./hooks/useMotion";
import { usePageMeta } from "./hooks/usePageMeta";
import { useScrollToHash } from "./hooks/useScrollToHash";
import { CursorRing } from "./cursor/CursorRing";
import { SiteFooter } from "./components/SiteFooter";
import { NavToolsContext } from "./components/navTools";
import { RouteBoundary } from "./components/RouteBoundary";
import { RouteFallback } from "./components/RouteFallback";
import { SignInWall } from "./components/account/SignInWall";
import { SiteHeader } from "./components/SiteHeader";
import { SnapshotNotice } from "./components/SnapshotNotice";
import { isSnapshot } from "./snapshot";
import { INTERVIEW_PATH } from "./content/interview";
import { BOOKS_PATH } from "./content/books";
import { NOTEBOOK_PATH } from "./content/notebook";
import { bookIdOfReadPath } from "./content/bookshelf";
import { isStudyRoute, readerOfPath } from "./study/books";
import { WALKTHROUGH_PATH, walkthroughReady } from "./content/walkthrough";
import { AboutPage } from "./pages/AboutPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { EnvironmentPage } from "./pages/EnvironmentPage";
import { InterviewPage } from "./pages/InterviewPage";
import { BooksPage } from "./pages/BooksPage";
import { SkillsPage } from "./pages/SkillsPage";
import { SKILLS_PATH } from "./content/skills";
import { NotebookPage } from "./pages/NotebookPage";
import { AuthPage } from "./pages/AuthPage";
import { SIGN_IN_PATH, SIGN_UP_PATH } from "./account/links";
import { WalkthroughPage } from "./pages/WalkthroughPage";
import { resolveRoute } from "./content/routeAliases";
import { NightHome } from "./night/NightHome";
import { Starfield } from "./night/Starfield";
import "./styles/navigation.css";

// The study pages (and the 280 KB of questions behind them, fetched a book at a time) are not part of any other page's first load.
const StudyRoutes = lazy(() => import("./pages/StudyRoutes"));
// A book's reader is a page of its own (no header, footer or sky: the book fills the window) and is not part of the list pages' load.
const StudyBookReader = lazy(() => import("./pages/StudyBookReader"));
const BooksReaderPage = lazy(() => import("./pages/BooksReaderPage"));
const OperationsDashboard = lazy(() => import("./OperationsDashboard").then((module) => ({
  default: module.OperationsDashboard,
})));
// The Eagle hero (web/src/eagle/) is no longer routed: the home page is NightHome, inside the same frame as every other page.

export { NAVIGATION } from "./components/SiteHeader";
export { resolveRoute } from "./content/routeAliases";

function PublicPage({ path }: { path: string }) {
  if (path === "/") return <NightHome />;
  if (path === "/about") return <AboutPage />;
  if (path === SKILLS_PATH) return <SkillsPage />;
  if (path === "/environment") return <EnvironmentPage />;
  if (path === INTERVIEW_PATH) return <InterviewPage />;
  if (path === BOOKS_PATH) return <BooksPage />;
  if (path === NOTEBOOK_PATH) return <NotebookPage />;
  if (path === SIGN_IN_PATH) return <AuthPage mode="signin" />;
  if (path === SIGN_UP_PATH) return <AuthPage mode="signup" />;
  if (isStudyRoute(path)) {
    return (
      <Suspense fallback={<RouteFallback>Loading…</RouteFallback>}>
        <StudyRoutes path={path} />
      </Suspense>
    );
  }
  // There is no walkthrough until there are screenshots for it (content/walkthrough.ts).
  if (path === WALKTHROUGH_PATH && walkthroughReady()) return <WalkthroughPage />;
  return <NotFoundPage path={path} />;
}

export function App() {
  const path = resolveRoute(window.location.pathname);
  // A saved copy (snapshot.ts) has no API behind it, so the private dashboard is not part of it: that address is "not found".
  const privateView = path === "/dashboard" && !isSnapshot();
  const reader = readerOfPath(path);
  const shelved = bookIdOfReadPath(path);
  // The Books and the interview questions open only to someone signed in; anyone else gets the wall in the site's own frame, readers included.
  const section = sectionOf(path);
  const access = useAccess(section);
  const wall = section !== undefined && access !== "open" ? { section, access } : null;
  const status = usePublicStatus(!privateView && !reader && !shelved);
  const reducedMotion = useReducedMotion();
  // The end of the bar, for a page's one small tool (components/navTools.ts); the bar hands it up when it is drawn.
  const [navTools, setNavTools] = useState<HTMLElement | null>(null);
  useScrollToHash();
  usePageMeta(path);

  if (reader && !wall) {
    return (
      <div className="site-frame" data-page={path}>
        <RouteBoundary>
          <Suspense fallback={<RouteFallback>Opening {reader.title}…</RouteFallback>}>
            <StudyBookReader slug={reader.slug} />
          </Suspense>
        </RouteBoundary>
      </div>
    );
  }

  if (shelved && !wall) {
    return (
      <div className="site-frame" data-page={path}>
        <RouteBoundary>
          <Suspense fallback={<RouteFallback>Opening the book…</RouteFallback>}>
            <BooksReaderPage id={shelved} />
          </Suspense>
        </RouteBoundary>
      </div>
    );
  }

  if (privateView) {
    return (
      <div className="site-frame">
        <a className="skip-link" href="#content">Skip to content</a>
        <SiteHeader activePath={path} reducedMotion={reducedMotion} privateView />
        <div id="content" className="site-content" tabIndex={-1}>
          <RouteBoundary>
            <Suspense fallback={<RouteFallback className="private-gate shell">Loading private operations…</RouteFallback>}>
              <OperationsDashboard />
            </Suspense>
          </RouteBoundary>
        </div>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="site-frame" data-page={path}>
      {/* One night sky behind every public page, on the page's navy; its stars twinkle, drift and follow the scroll on every page (except with reduced motion and on a phone). */}
      <Starfield fixed moving />
      <a className="skip-link" href="#content">Skip to content</a>
      <SiteHeader activePath={path} reducedMotion={reducedMotion} toolsRef={setNavTools} />
      <SnapshotNotice checkedAt={status.checked_at} loading={status.loading} />
      <div id="content" className="site-content" tabIndex={-1}>
        <NavToolsContext.Provider value={navTools}>
          <RouteBoundary>
            {wall ? <SignInWall {...wall} /> : <PublicPage path={path} />}
          </RouteBoundary>
        </NavToolsContext.Provider>
      </div>
      <SiteFooter />
      <CursorRing />
    </div>
  );
}
