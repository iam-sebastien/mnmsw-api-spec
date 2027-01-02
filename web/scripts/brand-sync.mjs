// Brings the files that name the site in step with src/brand/brand.json: every `formerNames` entry in a `namedIn` file, in any capitals,
// becomes the current name (`name`, the text a visitor reads; `slug` is the bare word for identifiers and is never written by this script). Rename the site by editing brand.json (put the old name in `formerNames`), then run `npm run brand:sync`.
// tests/test_brand.py fails when a listed file is missing the name or still has a former one.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const brand = JSON.parse(readFileSync(resolve(here, "../src/brand/brand.json"), "utf8"));
const root = resolve(here, "../..");

let changed = 0;
for (const file of brand.namedIn) {
  const path = resolve(root, file);
  const before = readFileSync(path, "utf8");
  let after = before;
  // Whatever the capitals: "PLATFORM LAB" is the same retired name as "Platform Lab".
  for (const former of brand.formerNames) after = after.replace(new RegExp(former.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), () => brand.name);
  if (after !== before) {
    writeFileSync(path, after);
    changed += 1;
    console.log(`updated ${file}`);
  }
}
console.log(changed ? `${changed} file(s) updated.` : "Nothing to update: every listed file already uses the current name.");
