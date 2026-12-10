/* Built-in banks and saved work: banks shipped after the work was saved are added on
 * load, the teacher's own edits are kept, and banks they deleted or renamed stay gone. */
export default async function (h) {
  const ctx = await h.context();
  const p = await h.page(null, ctx);
  const names = () => p.$$eval("#subjectSel option", o => o.map(x => x.value));
  const save = () => p.evaluate(() => autosaveNow(true));

  // Work saved before "Music 7-9" existed, with edited Science 9 wording.
  await p.fill("#newFirst", "Ana"); await p.press("#newFirst", "Enter");
  await p.evaluate(() => {
    delete state.banks["Music 7-9"];
    state.banks["Science 9"].stems[0].label = "Edited by the teacher";
    autosaveNow(true);
  });
  await p.reload();
  h.ok((await names()).includes("Music 7-9"), "a built-in bank missing from saved work is added on load");
  h.ok(await p.evaluate(() => state.banks["Science 9"].stems[0].label) === "Edited by the teacher", "the teacher's edited bank is kept, not reset");
  h.ok(await p.locator(".student").count() === 1, "the saved class list is restored");

  // Deleting a built-in bank sticks across reloads.
  await p.evaluate(() => removeSubject("Music 7-9"));          // confirm() is accepted by the harness
  await save(); await p.reload();
  h.ok(!(await names()).includes("Music 7-9"), "a deleted built-in bank stays deleted after reload");

  // Undoing the delete brings it back and clears the record.
  await p.evaluate(() => undoable("Deleted.", () => removeSubject("CTF 6")));
  await p.evaluate(() => doUndo());
  h.ok(await p.evaluate(() => !(state.meta.deletedBanks || []).includes("CTF 6") && !!state.banks["CTF 6"]), "undoing a delete restores the bank and forgets the delete");

  // Renaming a built-in bank doesn't bring back a second copy under the old name.
  await p.evaluate(() => renameSubject("Social 6", "Social Studies 6"));
  await save(); await p.reload();
  const after = await names();
  h.ok(after.includes("Social Studies 6") && !after.includes("Social 6"), "a renamed built-in bank isn't added back under its old name");

  // A backup file from before this change (no deletedBanks) still loads, and gains new banks.
  const ok = await p.evaluate(() => {
    const d = clone(state); delete d.meta.deletedBanks; delete d.banks["English 6"];
    return loadStateFromObject(d) && !!state.banks["English 6"];
  });
  h.ok(ok, "an older backup loads and gains the built-in banks it lacks");
  h.noErrors(p);
}
