import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// In `npm run dev`, /api/* is proxied to the Python app (`gunicorn --bind 127.0.0.1:8080 app.main:app` from the
// repository root). When it is not running, the live panels say "unavailable"; they never show sample data.
const PYTHON_APP = "http://127.0.0.1:8080";

export default defineConfig(({ command, mode }) => ({
  plugins: [react(), tailwindcss()],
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
