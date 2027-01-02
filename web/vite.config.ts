import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { defineConfig, type Plugin } from "vitest/config";
import brand from "./src/brand/brand.json";
import { fillBrand, fillNoscriptLinks } from "./src/brand/brandHtml";
import { NAVIGATION } from "./src/content/navigation";

/**
 * The site's name, description and favicon come from src/brand/brand.json: the plugin fills index.html's %BRAND_*% places and
 * serves the approved favicon drawing from where it lives (src/brand/assets), so there is one copy of it, not two.
 */
function brandPlugin(): Plugin {
  const favicon = readFileSync(fileURLToPath(new URL(`./src/brand/${brand.favicon}`, import.meta.url)));
  let base = "/";
  return {
    name: "brand",
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: (html) => fillNoscriptLinks(fillBrand(html, base), NAVIGATION),
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "favicon.svg", source: favicon });
    },
    configureServer(server) {
      server.middlewares.use(`${base}favicon.svg`, (_request, response) => {
        response.setHeader("Content-Type", "image/svg+xml");
        response.end(favicon);
      });
    },
  };
}

/**
 * Writes route-meta.json beside the bundle: the title and description of every address the server answers with the page shell (src/content/routeMeta.ts).
 * app/main.py reads it to put the right <title>, description and social tags in the HTML it sends, because the Content-Security-Policy allows no inline
 * script and what the script sets is never seen by a link preview, a crawler or a reader with no script. The table is read from the
 * page code itself, through a throwaway Vite server (the same resolution as the build, so "@/" and the data files load as they do there).
 */
function routeMetaPlugin(): Plugin {
  const root = fileURLToPath(new URL(".", import.meta.url));
  return {
    name: "route-meta",
    apply: "build",
    async generateBundle() {
      const server = await createServer({
        root, configFile: false, mode: "production", logLevel: "silent", appType: "custom",
        resolve: { alias: { "@": "/src" } },
        server: { middlewareMode: true, hmr: false, ws: false, watch: null },
        optimizeDeps: { noDiscovery: true, include: [] },
      });
      try {
        const { routeMeta } = (await server.ssrLoadModule("/src/content/routeMeta.ts")) as { routeMeta: () => Record<string, { title: string; description: string }> };
        this.emitFile({ type: "asset", fileName: "route-meta.json", source: `${JSON.stringify(routeMeta(), null, 1)}\n` });
      } finally {
        await server.close();
      }
    },
  };
}

/**
 * Writes hashed-assets.json beside the bundle: every file the build itself named by its content (assets/index-DWyXZ_aA.js). app/main.py
 * sends "immutable" for those and for nothing else, because a name that is not on this list may hold different bytes tomorrow.
 * Runs last, so it sees the stylesheets and fonts that other plugins add to the bundle.
 */
function hashedAssetsPlugin(): Plugin {
  return {
    name: "hashed-assets",
    apply: "build",
    enforce: "post",
    generateBundle(_options, bundle) {
      const names = Object.keys(bundle).filter((name) => name.startsWith("assets/")).sort();
      this.emitFile({ type: "asset", fileName: "hashed-assets.json", source: `${JSON.stringify(names, null, 1)}\n` });
    },
  };
}

// In `npm run dev`, /api/* is proxied to the Python app (`gunicorn --bind 127.0.0.1:8080 app.main:app` from the
// repository root). When it is not running, the live panels say "unavailable"; they never show sample data.
const PYTHON_APP = "http://127.0.0.1:8080";

export default defineConfig(({ command, mode }) => ({
  plugins: [react(), tailwindcss(), brandPlugin(), routeMetaPlugin(), hashedAssetsPlugin()],
  // The Python image serves the built bundle under /ui/. The dev server serves the SPA from / so every route works.
  base: command === "build" ? "/ui/" : "/",
  // /assets/* (brand mark, sanitized diagrams) is served by the Python app in production; in dev Vite reads the
  // same files. Off for the build, so Vite neither copies them nor rewrites /assets/ links to /ui/assets/.
  publicDir: command === "build" ? false : "../app/static",
  resolve: {
    alias: { "@": "/src" },
  },
  server: {
    proxy: { "/api": PYTHON_APP },
    // Three tests read app/main.py as text (`?raw`) to check the page list against the server's. Vite only reads files inside
    // web/ unless told otherwise, and a cached copy used to hide that until main.py changed. Tests only: `npm run dev` still
    // serves nothing outside web/.
    ...(mode === "test" ? { fs: { allow: [".."] } } : {}),
  },
  build: {
    outDir: "../app/static/ui",
    emptyOutDir: true,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // A test may now wait up to 10 s for a lazy page (src/test/setup.ts), which is longer than vitest's default 5 s.
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
  },
}));
