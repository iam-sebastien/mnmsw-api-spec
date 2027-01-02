import { createRoot } from "react-dom/client";
import { App } from "./App";
import { RouteBoundary } from "./components/RouteBoundary";
import "@fontsource-variable/instrument-sans";
import "./styles.css";
import "./styles/transitions.css";

const root = document.getElementById("root");
if (!root) throw new Error("React application root is missing");

// The outer boundary is for a fault in the frame itself (header, footer, sky); a fault in a page is caught inside App, with the header and footer kept.
createRoot(root).render(
  <RouteBoundary>
    <App />
  </RouteBoundary>,
);
