/* Local autosave: save, restore, flush on close, baked-copy conflicts, IndexedDB mirror,
 * blocked storage, turning it off. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { APP } from "./harness.mjs";

export default async function (h) {
  const ctx = await h.context();
  const p = await h.page(null, ctx);
  h.ok(!(await p.$eval("#dirtyFlag", e => e.classList.contains("show"))), "fresh page shows no save status");
  await p.fill("#newFirst", "Ana"); await p.press("#newFirst", "Enter");
  await p.fill("#newFirst", "Ben"); await p.press("#newFirst", "Enter");
  await p.click("text=+ Add strength"); await p.fill("#noteBox", "Great term!");
  await p.waitForTimeout(800);
  h.ok(await p.textContent("#dirtyFlag") === "Saved on this computer", "top bar says Saved on this computer");
  h.ok(await p.evaluate(() => JSON.parse(localStorage.getItem("emarking:autosave:v1")).data.students.length) === 2, "work is in localStorage");
  h.ok(await p.evaluate(() => idbGet("emarking:autosave:v1").then(r => JSON.parse(r).data.students.length)) === 2, "work is mirrored in IndexedDB");

  await p.reload(); await p.waitForTimeout(300);
  h.ok(await p.locator(".student").count() === 2, "reload restores the students");
  h.ok(await p.textContent("#builder .who") === "Ben", "reload reopens the same student");
  h.ok(await p.inputValue("#noteBox") === "Great term!", "reload restores the note");
  h.ok((await p.textContent("#toast .toast-msg")).startsWith("Restored your work from"), "a notice says the work was restored");

  let prompted = false;
  p.removeAllListeners("dialog"); p.on("dialog", d => { if (d.type() === "beforeunload") prompted = true; d.accept(); });
  await p.waitForTimeout(1500);
  await p.fill("#noteBox", "Great term!!"); await p.reload(); await p.waitForTimeout(300);
  h.ok(!prompted, "no leave-page warning while autosave works");
  h.ok(await p.inputValue("#noteBox") === "Great term!!", "a change made just before closing is saved");

  // IndexedDB copy rescues a lost localStorage copy
  await p.evaluate(() => localStorage.removeItem("emarking:autosave:v1"));
  await p.reload(); await p.waitForTimeout(400);
  h.ok(await p.inputValue("#noteBox") === "Great term!!", "if localStorage lost the work, the IndexedDB copy restores it");
  h.ok(await p.evaluate(() => !!localStorage.getItem("emarking:autosave:v1")), "…and repairs the localStorage copy");

  // baked copies
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#saveCopyBtn")]);
  const baked = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "emarking-")), "copy.html");
  await dl.saveAs(baked);
  await p.keyboard.press("Escape");
  const p2 = await ctx.newPage(); await p2.goto("file://" + baked); await p2.waitForTimeout(400);
  h.ok(!(await p2.$("dialog")), "opening a copy identical to the autosave asks nothing");
  await p2.close();
  await p.fill("#noteBox", "Newer note"); await p.waitForTimeout(800);
  const p3 = await ctx.newPage(); p3.on("dialog", d => d.accept()); await p3.goto("file://" + baked); await p3.waitForTimeout(400);
  h.ok(await p3.$eval("dialog h2", e => e.textContent) === "Two saved versions of your work", "an older copy + newer autosave asks which to open");
  await p3.click("#useAuto"); await p3.waitForTimeout(200);
  h.ok(await p3.inputValue("#noteBox") === "Newer note", "choosing this computer's work loads the autosave");
  await p3.close();
  const p4 = await ctx.newPage(); await p4.goto("file://" + baked); await p4.waitForTimeout(400); await p4.click("#useFile");
  h.ok(await p4.evaluate(() => state.students[1].work["Science 9"].note) === "Great term!!", "choosing the file keeps the file's work");
  await p4.close();

  // turning it off
  await p.click("#settingsBtn"); await p.uncheck("#setAutosave"); await p.waitForTimeout(150);
  h.ok(await p.evaluate(() => localStorage.getItem("emarking:autosave:v1")) === null, "turning autosave off removes the localStorage copy");
  h.ok(await p.evaluate(() => idbGet("emarking:autosave:v1")) === null, "…and the IndexedDB copy");
  await p.click("#setDone");
  h.ok((await p.textContent("#dirtyFlag")).startsWith("Unsaved"), "status falls back to the Unsaved warning");
  await p.reload(); await p.waitForTimeout(300);
  h.ok(await p.locator(".student").count() === 0, "with autosave off, nothing is restored");
  h.noErrors(p);

  // storage blocked
  const lsBlocked = await h.context();
  await lsBlocked.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }));
  const q = await lsBlocked.newPage(); q.errors = []; q.on("pageerror", e => q.errors.push(e.message)); await q.goto(APP);
  await q.fill("#newFirst", "Zed"); await q.press("#newFirst", "Enter"); await q.waitForTimeout(800);
  h.ok(await q.textContent("#dirtyFlag") === "Saved on this computer", "localStorage blocked: IndexedDB still autosaves");
  await q.reload(); await q.waitForTimeout(400);
  h.ok(await q.locator(".student").count() === 1, "localStorage blocked: work restored from IndexedDB");
  h.noErrors(q, "localStorage blocked");

  const allBlocked = await h.context();
  await allBlocked.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
    Object.defineProperty(window, "indexedDB", { get() { throw new Error("blocked"); } });
  });
  const r = await allBlocked.newPage(); r.errors = []; r.on("pageerror", e => r.errors.push(e.message)); await r.goto(APP);
  await r.fill("#newFirst", "Zed"); await r.press("#newFirst", "Enter"); await r.waitForTimeout(800);
  h.ok((await r.textContent("#dirtyFlag")).startsWith("Couldn’t autosave"), "all storage blocked: a clear warning");
  h.noErrors(r, "all storage blocked");
}
