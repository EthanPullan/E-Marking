#!/usr/bin/env node
/* Runs every *.spec.mjs in this folder against ../../index.html in headless Chromium.
 * Usage (from tools/):  npm test            — all specs
 *                       npm test -- autosave — only specs whose file name contains "autosave"
 * Exits non-zero if any check fails. */
import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import { launch, makeHarness } from "./harness.mjs";

const dir = path.dirname(url.fileURLToPath(import.meta.url));
const only = process.argv[2] || "";
const specs = fs.readdirSync(dir).filter(f => f.endsWith(".spec.mjs") && f.includes(only)).sort();

const browser = await launch();
let passed = 0, failed = 0;
for (const f of specs) {
  console.log("\n" + f);
  const h = makeHarness(browser);
  try {
    const mod = await import(url.pathToFileURL(path.join(dir, f)).href);
    await mod.default(h);
  } catch (e) {
    h.ok(false, "spec crashed: " + (e && e.message ? e.message.split("\n")[0] : e));
  }
  await h.close();
  passed += h.passed; failed += h.failed;
}
await browser.close();
console.log(`\n${passed} passed, ${failed} failed (${specs.length} spec files)`);
process.exit(failed ? 1 : 0);
