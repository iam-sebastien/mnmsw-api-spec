// The home page: the Eagle hero and nothing under it. Loaded only for "/", so the hero's
// stylesheet never reaches the other routes. The fonts are the same three families the template names, served from this
// site instead of Google Fonts, which its Content-Security-Policy does not allow.
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource/marko-one/400.css";
import "./index.css";

export { Home as EagleHome } from "./App";
