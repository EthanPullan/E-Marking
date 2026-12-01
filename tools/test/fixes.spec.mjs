/* Regression checks for bugs fixed after the first review. */
export default async function (h) {
  const p = await h.page({ viewport: { width: 1280, height: 720 } });
  await p.fill("#newFirst", "Ana"); await p.press("#newFirst", "Enter");
  await p.fill("#newFirst", "Ben"); await p.press("#newFirst", "Enter");

  await p.click("text=+ Add strength");
  h.ok(await p.textContent("#rosterCount") === "1 of 2 started", "started count updates when a line is added");
  h.ok(await p.$eval(".student.active .st-mark", e => e.classList.contains("attn")), "status marker updates when a line is added");

  await p.selectOption("#subjectSel", "Social 9"); await p.click("text=+ Add growth");
  const row = ".section.growth .crow:last-child";
  await p.selectOption(row + ' select[data-fkey$=":stem"]', { index: 2 });
  const after = await p.$eval(row + " .preview", e => ({ c: e.className, t: e.textContent }));
  h.ok(!after.c.includes("warn") && after.t.includes("As a next step"), "Social 9: a growth line keeps its next step when the stem changes");

  await p.selectOption("#subjectSel", "Science 9"); await p.click("text=+ Add growth");
  await p.selectOption(row + ' select[data-fkey$=":stem"]', "st_r");
  h.ok(await p.$eval(row + ' select[data-fkey$=":act"]', e => e.value) === "a4", "Science 9: stem change switches to that stem's first focus");

  await p.selectOption("#subjectSel", "Math 9");
  await p.evaluate(() => { B().units.forEach(u => { u.hidden = false; }); }); // the Stats unit starts hidden
  await p.click("text=+ Add strength");
  await p.selectOption('.section.strength .crow:last-child select[data-fkey$=":stem"]', "ma_stat");
  const opts = await p.$$eval('.section.strength .crow:last-child select[data-fkey$=":task"] option', o => o.map(x => x.textContent));
  h.ok(!opts.some(t => /\{\w+\}/.test(t)), "no raw {placeholders} in evidence dropdowns");
  h.ok(opts.some(t => t.endsWith("reached an overall finding.")), "evidence dropdowns show the full text");

  await p.evaluate(() => { state.banks.Empty = newBankTemplate(); state.banks.Empty.stems = []; switchSubject("Empty"); });
  await p.click("text=+ Add other comment");
  await p.evaluate(() => { state.otherComments = []; });
  await p.click("text=+ Add other comment");
  h.ok(await p.locator(".section.other .crow").count() === 2, "other comments can be added in a bank with no stems / no types");

  await p.click("#exportBtn");
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#exGo")]);
  h.ok(dl.suggestedFilename().startsWith("emarking-backup-"), "the export file is named as a backup of all data");

  await p.selectOption("#subjectSel", "Science 9");
  for (let i = 0; i < 4; i++) await p.click("text=+ Add strength");
  await p.mouse.wheel(0, 1500); await p.waitForTimeout(300);
  const g = await p.evaluate(() => ({ bar: document.querySelector("header.bar").getBoundingClientRect().bottom, h2: document.querySelector("aside.roster h2").getBoundingClientRect().top }));
  h.ok(g.h2 >= g.bar - 1, "class list stays below a two-line top bar when scrolled");
  h.noErrors(p);
}
