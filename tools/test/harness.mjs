/* Shared helpers for the E-Marking browser tests (Playwright + axe-core).
 * Maintainer/CI tooling only — never shipped in index.html. */
import { chromium } from "playwright";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import url from "node:url";

const require = createRequire(import.meta.url);
export const ROOT = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..");
export const APP = url.pathToFileURL(path.join(ROOT, "index.html")).href;
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"];

export function launch() {
  // PW_CHROMIUM lets a machine with a preinstalled Chromium skip `playwright install`.
  return chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
}

export function makeHarness(browser) {
  let pass = 0, fail = 0;
  const contexts = [];
  const h = {
    get passed() { return pass; },
    get failed() { return fail; },
    ok(cond, msg) { cond ? pass++ : fail++; console.log((cond ? "  ✓ " : "  ✗ ") + msg); },
    async context(opts = {}) {
      const c = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
      contexts.push(c);
      return c;
    },
    /* A fresh page on the app. Native confirm()/alert() are accepted; page errors are collected. */
    async page(opts, ctx) {
      const c = ctx || await h.context(opts);
      const p = await c.newPage();
      p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      p.on("dialog", d => d.accept());
      await p.goto(APP);
      return p;
    },
    /* Keyboard focus as a short key: data-fkey, else id, else class. */
    focusKey(p) {
      return p.evaluate(() => {
        const a = document.activeElement;
        return a === document.body ? "BODY" : (a.dataset.fkey || a.id || a.className || a.tagName);
      });
    },
    async said(p) { await p.waitForTimeout(150); return p.textContent("#srStatus"); },
    async axe(p, label) {
      await p.waitForTimeout(600); // let the tab fade-in finish: mid-animation colours read as low contrast
      await p.addScriptTag({ content: AXE });
      const r = await p.evaluate(tags => window.axe.run(document, { runOnly: tags }), AXE_TAGS);
      const v = r.violations;
      h.ok(v.length === 0, "axe: no violations — " + label +
        (v.length ? "\n      " + v.map(x => x.id + " (" + x.nodes.length + "): " + x.nodes.slice(0, 3).map(n => n.target[0]).join(", ")).join("\n      ") : ""));
    },
    noErrors(p, label) { h.ok(p.errors.length === 0, "no page errors" + (label ? " — " + label : "") + (p.errors.length ? ": " + p.errors.join("; ") : "")); },
    async close() { for (const c of contexts) await c.close(); },
  };
  return h;
}
