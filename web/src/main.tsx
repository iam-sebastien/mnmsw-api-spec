import { createRoot } from "react-dom/client";
import { App } from "./App";
import { finishReturn, isReturning } from "./library/session";
import { RouteBoundary } from "./components/RouteBoundary";
import "@fontsource-variable/instrument-sans";
import "./styles.css";
import "./styles/transitions.css";

const root = document.getElementById("root");
if (!root) throw new Error("React application root is missing");

if (isReturning()) {
  // The sign-in provider has just sent the person back with its answer: read it, then go on to the page they were on. Nothing is drawn in between.
  void finishReturn().then(
    (to) => window.location.replace(to),
    () => window.location.replace("/"),
  );
} else {
  // The outer boundary is for a fault in the frame itself (header, footer, sky); a fault in a page is caught inside App, with the header and footer kept.
  createRoot(root).render(
    <RouteBoundary>
      <App />
    </RouteBoundary>,
  );
}
