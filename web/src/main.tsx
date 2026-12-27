import { createRoot } from "react-dom/client";
import { App } from "./App";
import "@fontsource-variable/instrument-sans";
import "./styles.css";
import "./styles/transitions.css";

const root = document.getElementById("root");
if (!root) throw new Error("React application root is missing");

createRoot(root).render(<App />);
