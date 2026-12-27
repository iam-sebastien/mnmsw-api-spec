#!/usr/bin/env node
/*
  Builds a saved copy of the site: the same pages, with the cluster's public status read from one saved file instead of the API
  (see src/snapshot.ts). It writes a folder and nothing else. It does not upload, publish or touch DNS: what happens to the
  folder is a separate decision.

    npm run build:snapshot -- <status.json> [outDir]

  <status.json> is a copy of /api/public/status, fetched by you from where the site is served. outDir defaults to
  web/dist-snapshot (ignored by git). The copy must be served from the root of its host: the pages ask for /assets/….
*/
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { privateNames, reduceStatus, savedRoutes } from "./snapshot-lib.ts";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.resolve(web, "..");

function stop(message) {
  console.error(`build-snapshot: ${message}`);
  process.exit(1);
}

const [statusPath, outArg] = process.argv.slice(2);
if (!statusPath) stop("usage: npm run build:snapshot -- <status.json> [outDir]");

const out = path.resolve(web, outArg ?? "dist-snapshot");
if (out === repo || out === web || out.startsWith(path.join(repo, "app") + path.sep)) {
  stop(`refusing to write into ${path.relative(repo, out) || "the repository root"}: the normal build and the sources live there`);
}

const reduced = reduceStatus(await readFile(statusPath, "utf8").catch(() => stop(`cannot read ${statusPath}`)));
if ("problems" in reduced) stop(`${statusPath} cannot be used:\n  - ${reduced.problems.join("\n  - ")}`);

await build({ root: web, mode: "snapshot", base: "/", logLevel: "warn", build: { outDir: out, emptyOutDir: true } });

// The clips and stills live beside the Python app, not in the Vite build.
await cp(path.join(repo, "app", "static", "assets"), path.join(out, "assets"), { recursive: true, force: false });
await writeFile(path.join(out, "status.json"), `${JSON.stringify(reduced.copy, null, 2)}\n`);

// A static host has no router: each page address needs a file, and an unknown address needs the application's own
// "not found" page. Both are copies of index.html.
const page = await readFile(path.join(out, "index.html"));
const routes = savedRoutes(await readFile(path.join(repo, "app", "main.py"), "utf8"));
for (const route of routes) {
  await mkdir(path.join(out, route), { recursive: true });
  await writeFile(path.join(out, route, "index.html"), page);
}
await writeFile(path.join(out, "404.html"), page);

// Last check, on what was actually written: no private name in any text file of the folder.
async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* files(file);
    else yield file;
  }
}
const leaks = new Map();
for await (const file of files(out)) {
  if (!/\.(html|js|css|json|svg|txt|map)$/.test(file)) continue;
  const found = privateNames(await readFile(file, "utf8"));
  if (found.length) leaks.set(path.relative(out, file), found);
}
if (leaks.size) stop(`private names in the output:\n${[...leaks].map(([file, names]) => `  ${file}: ${names.join(", ")}`).join("\n")}`);

console.log(`Saved copy written to ${out}`);
console.log(`  ${routes.length} page addresses, 404.html, status.json from ${reduced.copy.checked_at} (${reduced.copy.applications.length} applications)`);
console.log("  Nothing was uploaded or published. Serve it from the root of a host to look at it.");
