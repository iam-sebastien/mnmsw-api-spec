// vite.config.ts is the one file that runs in Node, and the project carries no @types/node. These are the two calls its brand
// plugin makes, so the config can read the approved favicon drawing from src/brand/assets without a new dependency.
declare module "node:fs" {
  export function readFileSync(path: string): Uint8Array;
}
declare module "node:url" {
  export function fileURLToPath(url: URL): string;
}
