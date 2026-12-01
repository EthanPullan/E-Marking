/* Screen-reader behaviour (live announcements, names, headings) and axe-core scans of every view. */
export default async function (h) {
  const p = await h.page();
  await p.click("#bulkAddBtn"); await p.fill("#bulkText", "Ana Lee\nBen Ng\nCal Roy"); await p.click("#bulkGo");
  h.ok(await h.said(p) === "Added 3 students", "adding students is announced");
  h.ok((await p.textContent(".student .nm")).endsWith(", not started"), "status is part of each student's accessible name");
  await p.click(".student .nm"); await p.click("text=+ Add strength");
  h.ok((await p.textContent(".student.active .nm")).endsWith("needs attention"), "status text updates");
  h.ok(await p.textContent(".student.active .st-mark") === "!", "status uses a symbol, not just colour");
  await p.click("#copyBtn");
  h.ok(await h.said(p) === "Copied to clipboard", "copy is announced");
  await p.click("#nextStuBtn");
  h.ok(await h.said(p) === "Now writing for Ben Ng, 2 of 3", "Prev/Next announces the student");
  const hs = await p.$$eval("h1,h2,h3", e => e.filter(x => x.offsetParent || x.closest("header")).map(x => x.tagName));
  h.ok(hs[0] === "H1" && hs.filter(t => t === "H1").length === 1, "one h1, then h2/h3 sections");
  await p.click("#saveCopyBtn");
  h.ok(await p.$eval("dialog", d => d.open && !!d.getAttribute("aria-labelledby")), "dialogs are named by their heading");
  await p.keyboard.press("Escape");

  await p.click("text=+ Add strength"); await p.click("text=+ Add growth"); await p.click("text=+ Add other comment");
  await h.axe(p, "Write tab");
  await p.click("#tabbtn-bank"); await p.evaluate(() => document.querySelectorAll("details.acc").forEach(d => d.open = true));
  await h.axe(p, "Comment bank tab, all sections open");
  await p.click("#tabbtn-help"); await h.axe(p, "Help tab");
  await p.click("#tabbtn-write");
  await p.click("#bulkAddBtn"); await h.axe(p, "Paste list dialog"); await p.keyboard.press("Escape");
  await p.click("#settingsBtn"); await h.axe(p, "Settings dialog"); await p.keyboard.press("Escape");
  await p.click("#copyAllBtn"); await h.axe(p, "All comments dialog"); await p.keyboard.press("Escape");
  await p.click("#exportBtn"); await h.axe(p, "Export PDF dialog"); await p.keyboard.press("Escape");
  await p.click('.section.strength button[aria-label="Apply this strength to other students"]'); await h.axe(p, "Apply to dialog"); await p.keyboard.press("Escape");

  // dark theme
  await p.click("#settingsBtn"); await p.selectOption("#setTheme", "dark"); await p.click("#setDone");
  await p.selectOption('.section.strength select[data-fkey$=":task"]', "");
  await h.axe(p, "Write tab, dark");
  await p.click("#tabbtn-bank"); await p.evaluate(() => document.querySelectorAll("details.acc").forEach(d => d.open = true));
  await h.axe(p, "Comment bank tab, dark");
  await p.click("#tabbtn-help"); await h.axe(p, "Help tab, dark");
  await p.click("#tabbtn-write"); await p.click("#settingsBtn"); await h.axe(p, "Settings dialog, dark");
  h.noErrors(p);
}
