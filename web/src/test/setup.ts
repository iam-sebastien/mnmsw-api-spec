import { cleanup, configure } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// findBy* and waitFor give up after 1 s by default. Every page is code-split (React.lazy, fallback null), so a test that
// renders one waits for its chunk to load and transform: about 0.5 s on a laptop, more than 1 s in the Jenkins Test
// stage, whose pod is limited to half a CPU (build #28, 2026-12-22: two tests found an empty page). A query that
// succeeds returns at once, so a longer limit costs a passing run nothing.
configure({ asyncUtilTimeout: 10_000 });

// jsdom has no canvas, and prints "Not implemented: getContext" on every call. Every public page now has the starfield on it,
// so by default a canvas simply cannot draw (as in jsdom itself, which answers null); a test that draws installs its own.
Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { configurable: true, writable: true, value: () => null });

afterEach(cleanup);
