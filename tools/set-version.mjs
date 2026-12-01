#!/usr/bin/env node
/* set-version.mjs — stamp the human-facing version date (YYYY.MM.DD) into index.html.
 *
 * The date appears in three places: the header (#subline "… · vYYYY.MM.DD"), the Help tab
 * and the "Download copy" file name (both "Version YYYY.MM.DD"). The JSON schema
 * `version: 3` has no date and is never touched.
 *
 * Used by bake-bank.mjs (when a community bank is baked) and by the deploy workflow,
 * which stamps the published copy with the deployed commit's date.
 *
 * CLI: node tools/set-version.mjs <path/to/index.html> [YYYY.MM.DD]   (default: today, UTC)
 * Maintainer/CI tooling only — never shipped in index.html. */
import fs from "node:fs";
import url from "node:url";

export function todayUTC(d = new Date()) {
  const p = n => String(n).padStart(2, "0");
  return d.getUTCFullYear() + "." + p(d.getUTCMonth() + 1) + "." + p(d.getUTCDate());
}

/* Returns { html, oldV, newV }; throws if the current version can't be found. */
export function stampVersion(html, newV = todayUTC()) {
  if (!/^\d{4}\.\d{2}\.\d{2}$/.test(newV)) throw new Error(`Version must look like YYYY.MM.DD (got "${newV}").`);
  const m = html.match(/Report Card Comments · v(\d{4}\.\d{2}\.\d{2})</);
  if (!m) throw new Error("Could not find the current version string to bump.");
  const oldV = m[1];
  let out = html.split("v" + oldV).join("v" + newV);             // #subline "v2026.06.17"
  out = out.split("Version " + oldV).join("Version " + newV);     // Help tab + download filename
  return { html: out, oldV, newV };
}

if (import.meta.url === url.pathToFileURL(process.argv[1] || "").href) {
  const file = process.argv[2];
  if (!file) { console.error("Usage: node tools/set-version.mjs <index.html> [YYYY.MM.DD]"); process.exit(2); }
  try {
    const r = stampVersion(fs.readFileSync(file, "utf8"), process.argv[3] || todayUTC());
    fs.writeFileSync(file, r.html, "utf8");
    console.log(`Version ${r.oldV} -> ${r.newV} in ${file}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
