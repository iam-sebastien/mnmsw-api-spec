import { createContext } from "react";

/**
 * The empty place at the end of the site's bar where a page may put one small tool of its own (components/SiteHeader.tsx),
 * or null before the bar has been drawn and wherever there is no bar. The home page's sound switch is the only tool: it
 * renders into this place so it sits with the other controls, instead of floating over the page and covering whatever is under it.
 */
export const NavToolsContext = createContext<HTMLElement | null>(null);
