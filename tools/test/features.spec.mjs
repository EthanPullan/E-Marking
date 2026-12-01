/* Time-saving features: sort/filter, reorder, apply-to, duplicate + length warnings,
 * shortcuts, undo, All comments (columns / CSV / print), display settings. */
import fs from "node:fs";

export default async function (h) {
  const p = await h.page({ permissions: ["clipboard-read", "clipboard-write"] });
  const clip = () => p.evaluate(() => navigator.clipboard.readText());
  const names = () => p.$$eval(".student .nm", e => e.map(x => x.firstChild.textContent).join(","));
  const who = () => p.textContent("#builder .who");

  await p.click("#bulkAddBtn"); await p.fill("#bulkText", "Zoe Adams\nAna Lee\nBen Ng\nCal Roy"); await p.click("#bulkGo");
  await p.selectOption("#rosterSort", "first");
  h.ok(await names() === "Ana Lee,Ben Ng,Cal Roy,Zoe Adams", "sort A–Z by first name");
  await p.click("#toast .toast-act");
  h.ok((await names()).startsWith("Zoe Adams"), "sorting can be undone");
  await p.selectOption("#rosterSort", "last");
  h.ok(await names() === "Zoe Adams,Ana Lee,Ben Ng,Cal Roy", "sort A–Z by last name");

  await p.click(".student .nm >> nth=0");
  await p.click("text=+ Add strength"); await p.selectOption('select[data-fkey$=":task"]', { index: 1 });
  await p.click("text=+ Add strength"); await p.selectOption('.section.strength .crow:nth-child(2) select[data-fkey$=":task"]', { index: 1 });
  const first = await p.$eval(".section.strength .crow:nth-child(1) .preview", e => e.textContent);
  await p.focus('.section.strength .crow:nth-child(1) button[aria-label="Move this strength down"]'); await p.keyboard.press("Enter");
  h.ok(await p.$eval(".section.strength .crow:nth-child(2) .preview", e => e.textContent) === first, "↓ moves a line down");
  h.ok(await p.evaluate(() => document.activeElement.getAttribute("aria-label")) === "Move this strength up", "focus moves to ↑ when ↓ becomes disabled");

  const apply = '.section.strength .crow:nth-child(1) button[aria-label="Apply this strength to other students"]';
  await p.click(apply); await p.click("#apAll"); await p.click("#apGo");
  h.ok(await p.evaluate(() => state.students.find(s => s.first === "Ben").work["Science 9"].strengths.length) === 1, "Apply to… adds the line to the ticked students");
  h.ok(await p.textContent("#toast .toast-msg") === "Added this strength to 3 students.", "Apply to… reports how many and offers undo");
  await p.click(apply);
  h.ok(await p.locator(".apply-scroll input:disabled").count() === 3, "students who already have the line are marked");
  await p.keyboard.press("Escape");

  await p.evaluate(() => { const z = state.students.find(s => s.first === "Zoe"), a = state.students.find(s => s.first === "Ana"); a.work["Science 9"] = JSON.parse(JSON.stringify(z.work["Science 9"])); render(); });
  h.ok((await p.textContent("#oWarn")).includes("Same picks as Ana Lee"), "duplicate picks are pointed out");

  await p.click("#settingsBtn"); await p.fill("#setLimit", "100"); await p.press("#setLimit", "Tab"); await p.click("#setDone");
  h.ok(await p.$eval("#oStat", e => e.classList.contains("over") && /\/ 100 characters/.test(e.textContent)), "character count shows the limit");
  h.ok((await p.textContent("#oWarn")).includes("over your 100-character limit"), "over-limit warning");
  h.ok(await p.textContent(".student.active .st-mark") === "!", "over-limit counts as needs attention");
  await p.selectOption("#rosterShow", "attn");
  h.ok(await p.locator(".student").count() === 4, "Show: Needs attention filters the class list");
  await p.selectOption("#rosterShow", "notstarted");
  h.ok(await p.locator(".student").count() === 0, "Show: Not started filters the class list");
  await p.selectOption("#rosterShow", "all");
  await p.click("#settingsBtn"); await p.fill("#setLimit", "0"); await p.press("#setLimit", "Tab"); await p.click("#setDone");

  await p.click(".student .nm >> nth=0");
  await p.keyboard.press("Alt+Shift+C"); await p.waitForTimeout(200);
  h.ok((await clip()).startsWith("Area"), "Alt+Shift+C copies the comment");
  await p.keyboard.press("Alt+Shift+X"); await p.waitForTimeout(200);
  h.ok(await who() === "Ana Lee", "Alt+Shift+X copies and moves to the next student");
  h.ok((await h.said(p)).startsWith("Copied Zoe Adams’s comment. Now writing for Ana Lee, 2 of 4"), "copy & next is announced");
  await p.keyboard.press("Alt+Shift+P");
  h.ok(await who() === "Zoe Adams", "Alt+Shift+P goes back");
  await p.focus("#noteBox"); await p.keyboard.press("Alt+Shift+N");
  h.ok(await who() === "Ana Lee", "Alt+Shift+N works while typing in a box");

  const lines = await p.locator(".section.strength .crow").count();
  await p.click('.section.strength .crow:nth-child(1) button[aria-label="Remove this strength"]');
  await p.keyboard.press("Control+z");
  h.ok(await p.locator(".section.strength .crow").count() === lines, "Ctrl+Z undoes a removed line");
  await p.click(".student.active .x");
  h.ok(await p.locator(".student").count() === 3, "removing a student needs no confirmation");
  await p.click("#toast .toast-act");
  h.ok(await p.locator(".student").count() === 4, "…and can be undone");
  await p.click("#tabbtn-bank"); await p.evaluate(() => document.querySelectorAll("details.acc").forEach(d => d.open = true));
  const words = await p.evaluate(() => B().descriptors["4"].length);
  await p.click('button[aria-label^="Delete level 4 word"] >> nth=0');
  await p.click("#toast .toast-act");
  h.ok(await p.evaluate(() => B().descriptors["4"].length) === words, "comment-bank deletions can be undone");
  await p.click("#tabbtn-write");

  await p.click("#copyAllBtn"); await p.click("#acCols"); await p.waitForTimeout(200);
  const tsv = await clip();
  h.ok(tsv.split("\n")[0] === "First name\tLast name\tSubject\tComment" && tsv.includes('Zoe\tAdams\tScience 9\t"Area'), "Copy as spreadsheet columns gives TSV with quoted multi-line comments");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#acCsv")]);
  const csv = fs.readFileSync(await dl.path(), "utf8");
  h.ok(csv.charCodeAt(0) === 0xfeff && csv.includes("First name,Last name,Subject,Comment\r\n"), "CSV download has a BOM and header row");
  await p.click("#acClose");
  await p.emulateMedia({ media: "print" });
  await p.evaluate(() => { window.print = () => {}; printAll(); });
  h.ok(await p.$eval("#printArea", e => getComputedStyle(e).display === "block" && e.querySelectorAll("section").length === 4), "print view lists every student with a comment");
  await p.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await p.emulateMedia({ media: "screen" });

  await p.click("#settingsBtn"); await p.selectOption("#setTheme", "dark"); await p.selectOption("#setSize", "1.3"); await p.click("#setDone");
  h.ok(await p.evaluate(() => document.documentElement.dataset.theme === "dark" && document.documentElement.style.zoom === "1.3"), "dark theme and larger text apply");
  h.ok(await p.evaluate(() => /^<!DOCTYPE html>\n<html lang="en">/.test(bakeHTML())), "Download copy doesn't carry this browser's display settings");
  await p.reload();
  h.ok(await p.evaluate(() => document.documentElement.dataset.theme === "dark" && document.documentElement.style.zoom === "1.3"), "display settings persist");
  h.noErrors(p);
}
