/* Keyboard-only use: roster, focus preservation across re-renders, tabs, skip link, dialogs. */
export default async function (h) {
  const p = await h.page();
  const fk = () => h.focusKey(p);

  await p.keyboard.press("Tab");
  h.ok(await fk() === "skip-link", "first Tab reaches the skip link");
  await p.keyboard.press("Enter");
  h.ok(await fk() === "app", "skip link moves focus to the main content");

  await p.focus("#newFirst");
  for (const n of ["Ana", "Ben", "Cal"]) { await p.keyboard.type(n); await p.keyboard.press("Enter"); }
  h.ok(await p.locator(".student .nm").count() === 3, "students can be added with the keyboard");

  const ben = await p.evaluate(() => [...document.querySelectorAll(".student .nm")].find(b => b.firstChild.textContent === "Ben").dataset.fkey);
  await p.focus(`[data-fkey="${ben}"]`); await p.keyboard.press("Enter");
  h.ok(await p.textContent("#builder .who") === "Ben", "Enter on a class-list name opens that student");
  h.ok(await fk() === ben, "focus stays on the student after the page re-renders");
  h.ok(await p.getAttribute(`[data-fkey="${ben}"]`, "aria-current") === "true", "open student has aria-current");
  await p.keyboard.press("Tab"); await p.waitForTimeout(300);
  h.ok(await p.evaluate(() => getComputedStyle(document.activeElement).opacity) === "1", "remove ✕ is visible when it has keyboard focus");

  await p.focus('[data-fkey="add:strength"]'); await p.keyboard.press("Enter");
  const lv4 = await fk();
  h.ok(/:lv4$/.test(lv4), "+ Add strength moves focus into the new line");
  await p.keyboard.press("Enter");
  h.ok(await fk() === lv4, "focus kept after choosing a level");
  h.ok(await p.evaluate(() => document.activeElement.getAttribute("aria-pressed")) === "true", "level button reports aria-pressed");
  const stem = lv4.replace(":lv4", ":stem");
  await p.focus(`[data-fkey="${stem}"]`);
  await p.selectOption(`[data-fkey="${stem}"]`, { index: 1 });
  h.ok(await fk() === stem, "focus kept after changing the stem");
  await p.focus(`[data-fkey="${lv4.replace(":lv4", ":del")}"]`); await p.keyboard.press("Enter");
  h.ok(await fk() === "add:strength", "after removing a line, focus goes to + Add strength");

  await p.focus('[data-fkey="add:other"]'); await p.keyboard.press("Enter");
  const type = await fk();
  const chip = type.replace(":type", ":chip:st_r");
  await p.focus(`[data-fkey="${chip}"]`); await p.keyboard.press("Enter");
  h.ok(await fk() === chip, "focus kept after toggling a stem chip");

  await p.focus("#nextStuBtn"); await p.keyboard.press("Enter");
  h.ok(await fk() === "prevStuBtn", "Next on the last student hands focus to Prev");

  const cal = await p.evaluate(() => [...document.querySelectorAll(".student")].find(r => r.textContent.includes("Cal")).dataset.id);
  await p.focus(`.student[data-id="${cal}"] .x`); await p.keyboard.press("Enter");
  h.ok((await fk()).startsWith("stu:"), "after removing a student, focus lands on a neighbour");

  await p.focus("#tabbtn-write"); await p.keyboard.press("ArrowRight");
  h.ok(await fk() === "tabbtn-bank" && !(await p.$eval("#tab-bank", e => e.hidden)), "ArrowRight moves to and opens the Comment bank tab");
  await p.keyboard.press("End");
  h.ok(await p.getAttribute("#tabbtn-help", "aria-selected") === "true", "End selects the Help tab");
  await p.keyboard.press("Home");

  await p.click("#tabbtn-bank");
  await p.evaluate(() => document.querySelectorAll("details.acc").forEach(d => d.open = true));
  const addKey = await p.evaluate(() => document.querySelector('[data-fkey^="acc:Proficiency words:add:"]').dataset.fkey);
  await p.fill('input[aria-label="New level 4 word"]', "stellar");
  await p.focus(`[data-fkey="${addKey}"]`); await p.keyboard.press("Enter");
  h.ok(await fk() === addKey, "bank editor: focus stays on Add after adding");
  await p.focus('button[aria-label="Delete level 4 word “stellar”"]'); await p.keyboard.press("Enter");
  h.ok(await fk() === addKey, "bank editor: after deleting, focus goes to the group's Add button");

  await p.click("#tabbtn-write");
  await p.focus("#bulkAddBtn"); await p.keyboard.press("Enter");
  h.ok(await p.$eval("dialog", d => d.open) && await fk() === "bulkText", "Paste list opens a native dialog with focus inside");
  await p.keyboard.press("Escape"); await p.waitForTimeout(100);
  h.ok(!(await p.$("dialog")), "Escape closes the dialog");
  h.ok(await fk() === "bulkAddBtn", "focus returns to the button that opened it");
  h.noErrors(p);
}
