/* The community-bank pipeline (bake-bank.mjs + verify-bake.mjs) and the version stamp,
 * run for real on a throwaway copy of index.html — so the bake workflow is tested on every
 * PR instead of only when a bank submission is approved. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import url from "node:url";
import { spawnSync } from "node:child_process";
import { ROOT } from "./harness.mjs";
import { stampVersion } from "../set-version.mjs";

const TOOLS = path.join(ROOT, "tools");
function run(script, args, env) {
  const e = { ...process.env, ...env }; delete e.GITHUB_OUTPUT;        // don't write into the CI step's outputs
  return spawnSync(process.execPath, [path.join(TOOLS, script), ...args], { env: e, encoding: "utf8" });
}
/* The sample bank in the Help tab's AI prompt: a valid single-subject bank. */
function sampleBank(subject) {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const prompt = html.slice(html.indexOf('<pre class="prompt-text"'), html.indexOf("</pre>", html.indexOf('<pre class="prompt-text"')));
  const m = prompt.match(/(\{\n  "emarkingBank"[\s\S]*?\n\})\n/);
  const d = JSON.parse(m[1]); d.subject = subject;
  return JSON.stringify(d, null, 2);
}

export default async function (h) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "emarking-bake-"));
  const copy = path.join(tmp, "index.html");
  fs.copyFileSync(path.join(ROOT, "index.html"), copy);

  const body = "Thanks!\n\n```json\n" + sampleBank("Test Science 8") + "\n```\n<!-- emarking-bank-submission -->\n";
  const bake = run("bake-bank.mjs", [copy], { ISSUE_BODY: body });
  h.ok(bake.status === 0 && /Baked "Test Science 8"/.test(bake.stdout), "bake-bank.mjs bakes a valid submission" + (bake.status ? ": " + (bake.stderr || bake.stdout).trim().split("\n").pop() : ""));
  const verify = run("verify-bake.mjs", [copy]);
  h.ok(verify.status === 0 && /ALL CHECKS PASSED/.test(verify.stdout), "verify-bake.mjs passes on the baked file" + (verify.status ? ":\n" + verify.stdout.split("\n").filter(l => l.startsWith("FAIL")).join("\n") : ""));

  const p = await h.page();
  await p.goto(url.pathToFileURL(copy).href);
  h.ok(await p.evaluate(() => [...document.querySelectorAll("#subjectSel option")].some(o => o.value === "Test Science 8")), "the baked bank appears in the app's Bank menu");
  h.ok(await p.evaluate(() => !!ORIGINAL_BANKS["Test Science 8"]), "…and Reset bank can restore it");
  h.noErrors(p, "baked copy");

  const bad = run("bake-bank.mjs", [path.join(tmp, "unused.html")], { ISSUE_BODY: "```json\n{ not json\n```" });
  h.ok(bad.status !== 0, "a malformed submission fails the bake");

  // version stamp
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const r = stampVersion(html, "2031.02.03");
  h.ok((r.html.match(/v2031\.02\.03</g) || []).length === 1 && (r.html.match(/Version 2031\.02\.03/g) || []).length === 2, "set-version stamps the header, Help and download name");
  h.ok(!r.html.includes("v" + r.oldV + "<") && /version:\s*3/.test(r.html), "…replaces the old date and leaves the JSON schema version alone");
  const cli = path.join(tmp, "stamp.html"); fs.copyFileSync(path.join(ROOT, "index.html"), cli);
  const out = run("set-version.mjs", [cli, "2031.02.03"]);
  h.ok(out.status === 0 && fs.readFileSync(cli, "utf8").includes("Report Card Comments · v2031.02.03<"), "the set-version command line works");
  h.ok(run("set-version.mjs", [cli, "31/02/2031"]).status !== 0, "set-version rejects a malformed date");
}
