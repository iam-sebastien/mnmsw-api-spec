/**
 * The title and description each address the server answers with the page shell should carry, so a link preview, a crawler and a reader
 * with no script see the page's own and not the home page's. The build writes this table beside the bundle (route-meta.json, by the
 * plugin in vite.config.ts) and app/main.py puts the title and description of the address asked for into the shell it serves, in the
 * <title>, the description tag and the text-only social tags. The client sets the same title and description itself on every change of
 * page (hooks/usePageMeta.ts), from the same function.
 */
import { NOT_FOUND_META, pageMeta, pageMetaPaths, type PageMeta } from "./pageMeta";
import { ROUTE_ALIASES, resolveRoute } from "./routeAliases";

/** The addresses that show a page: the pages themselves and the older addresses that open them. An address that would draw "not found" is not one. */
export function servedRoutes(): string[] {
  const all = new Set([...pageMetaPaths(), ...Object.keys(ROUTE_ALIASES)]);
  return [...all].filter((path) => pageMeta(resolveRoute(path)) !== NOT_FOUND_META).sort();
}

/** Each address in servedRoutes() with the title and description of the page it shows (an older address has those of the page that replaced it). */
export function routeMeta(): Record<string, PageMeta> {
  return Object.fromEntries(servedRoutes().map((path) => [path, pageMeta(resolveRoute(path))]));
}

/** Each address with just its title. */
export function routeTitles(): Record<string, string> {
  return Object.fromEntries(Object.entries(routeMeta()).map(([path, meta]) => [path, meta.title]));
}
