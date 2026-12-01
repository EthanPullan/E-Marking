/* PDF export/import: backup and bank PDFs are valid PDFs (checked with pdf.js, an
 * independent reader), show the right text, carry the data as an attachment, and import
 * back exactly — including after another tool re-saves them. Old .json files and
 * downloaded .html copies still import. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { APP } from "./harness.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "emarking-pdf-"));
const snapshot = p => p.evaluate(() => { const d = JSON.parse(JSON.stringify(state)); delete d.activeId; if (d.meta) delete d.meta.savedAt; return JSON.stringify(d); });

async function inspect(file) {
  const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(file)), isEvalSupported: false, verbosity: 0 }).promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    text += c.items.map(x => x.str).join(" ") + "\n";
  }
  // pdf.js 6: getAttachments() lists them (a Map of id -> {filename, description});
  // getAttachmentContent(id) returns the bytes.
  const att = await doc.getAttachments();
  const ids = att ? [...att.keys()] : [];
  const content = ids.length ? await doc.getAttachmentContent(ids[0]) : null;
  const meta = await doc.getMetadata();
  return { pages: doc.numPages, text, names: ids.map(id => att.get(id).filename), json: content ? new TextDecoder().decode(content) : null, title: meta.info.Title };
}
async function freshPage(h) {
  const p = await h.page();
  p.alerts = [];
  p.removeAllListeners("dialog");
  p.on("dialog", d => { p.alerts.push(d.message()); d.accept(); });
  return p;
}
async function importInto(h, file, input = "#fileInput") {
  const p = await freshPage(h);
  await p.setInputFiles(input, file);
  await p.waitForTimeout(700);
  return p;
}

export default async function (h) {
  const p = await h.page();
  await p.click("#bulkAddBtn");
  await p.fill("#bulkText", "Zoë\tAdams\tshe/her\nAna Lee\n李\t明");
  await p.click("#bulkGo");
  for (const n of [0, 1, 2]) {
    await p.click(`.student .nm >> nth=${n}`);
    await p.click("text=+ Add strength");
    await p.selectOption('select[data-fkey$=":task"]', { index: 1 });
  }
  await p.fill("#noteBox", "Great term — «bravo» 李明");
  await p.selectOption("#subjectSel", "Math 9");
  await p.click(".student .nm >> nth=0"); await p.click("text=+ Add strength");
  await p.selectOption("#subjectSel", "Science 9");
  const before = await snapshot(p);

  // ---- backup PDF (every subject, class list, banks)
  h.ok((await p.textContent("#exportBtn")).trim() === "Export PDF", "the top bar offers Export PDF");
  await p.click("#exportBtn"); await p.check("#exBanks");
  let [dl] = await Promise.all([p.waitForEvent("download"), p.click("#exGo")]);
  const backup = path.join(tmp, "backup.pdf"); await dl.saveAs(backup);
  h.ok(/^emarking-backup-\d{4}-\d{2}-\d{2}\.pdf$/.test(dl.suggestedFilename()), "backup is a dated .pdf: " + dl.suggestedFilename());
  h.ok(fs.readFileSync(backup).subarray(0, 5).toString() === "%PDF-", "file starts with a PDF header");
  const b = await inspect(backup);
  h.ok(b.pages > 3, "pdf.js opens the backup (" + b.pages + " pages)");
  h.ok(b.title.startsWith("E-Marking backup"), "document title is set");
  h.ok(/Class list/.test(b.text) && /Science 9 — comments/.test(b.text) && /Math 9 — comments/.test(b.text), "shows the class list and each subject with comments");
  h.ok(/Comment bank: Science 9/.test(b.text) && /Other comments/.test(b.text), "shows comment banks when asked");
  h.ok(/No comments yet in: English 9/.test(b.text), "subjects without comments are listed in one line");
  h.ok(/Zoë Adams/.test(b.text) && /«bravo»/.test(b.text), "Western European characters display as written");
  h.ok(/appear as “\?” here/.test(b.text) && !/李/.test(b.text), "other scripts show as ? with a note explaining it");
  h.ok(b.names.length === 1 && b.names[0] === "emarking-data.json", "one attachment: emarking-data.json");
  const att = JSON.parse(b.json); delete att.meta.savedAt;
  h.ok(JSON.stringify(att) === before, "the attachment is the complete data");
  h.ok(!(await p.$eval("#dirtyFlag", e => e.classList.contains("show") && /Unsaved/.test(e.textContent))), "exporting counts as saved (no Unsaved warning)");

  // ---- current subject only, no class list
  await p.click("#exportBtn");
  await p.check('input[name="exScope"][value="current"]'); await p.uncheck("#exClass");
  [dl] = await Promise.all([p.waitForEvent("download"), p.click("#exGo")]);
  const cur = path.join(tmp, "current.pdf"); await dl.saveAs(cur);
  const c = await inspect(cur);
  h.ok(/Science 9 — comments/.test(c.text) && !/Math 9 — comments/.test(c.text) && !/Class list/.test(c.text), "current-subject export shows only that subject");
  h.ok(JSON.parse(c.json).students.length === 3, "…but still carries the full data");

  // ---- bank PDF
  await p.click("#tabbtn-bank");
  [dl] = await Promise.all([p.waitForEvent("download"), p.click("#exportBankBtn")]);
  const bank = path.join(tmp, "bank.pdf"); await dl.saveAs(bank);
  h.ok(/^emarking-bank-science-9-\d{4}-\d{2}-\d{2}\.pdf$/.test(dl.suggestedFilename()), "Share this bank saves a .pdf: " + dl.suggestedFilename());
  const k = await inspect(bank);
  h.ok(/E-Marking comment bank: Science 9/.test(k.text) && /Evidence — Understanding/.test(k.text) && !/Zoë/.test(k.text), "bank PDF shows the bank and no student data");
  h.ok(JSON.parse(k.json).emarkingBank === true && k.names[0] === "emarking-bank-science-9.json", "bank PDF carries the bank file");
  h.noErrors(p, "exporting");

  // ---- importing
  let q = await importInto(h, backup);
  h.ok(await snapshot(q) === before, "Import data restores a backup PDF exactly (incl. non-Latin names)");
  q = await importInto(h, backup, "#bankFileInput");
  h.ok(/full backup/.test(q.alerts[0] || ""), "a backup given to Add a shared bank explains which button to use");
  q = await importInto(h, bank);
  h.ok(/single shared comment bank/.test(q.alerts[0] || ""), "a bank PDF given to Import data explains which button to use");
  q = await importInto(h, bank, "#bankFileInput");   // "Science 9" exists, so OK on the prompt replaces it
  h.ok(/Imported the “Science 9” comment bank/.test(q.alerts.at(-1) || "") && await q.evaluate(() => state.meta.activeSubject) === "Science 9", "Add a shared bank imports a bank PDF");

  // re-saved by another tool (pdf-lib rewrites the file with compressed object streams)
  const re = await PDFDocument.load(fs.readFileSync(backup));
  const resaved = path.join(tmp, "resaved.pdf");
  fs.writeFileSync(resaved, await re.save({ useObjectStreams: true }));
  h.ok(fs.readFileSync(resaved).includes("/ObjStm"), "re-saved copy uses object streams");
  q = await importInto(h, resaved);
  h.ok(await snapshot(q) === before, "a PDF re-saved by another tool still imports");

  // a PDF without our data
  const foreign = await PDFDocument.create(); foreign.addPage();
  const foreignPath = path.join(tmp, "foreign.pdf"); fs.writeFileSync(foreignPath, await foreign.save());
  q = await importInto(h, foreignPath);
  h.ok(/doesn’t contain E-Marking data/.test(q.alerts[0] || "") && await q.evaluate(() => state.students.length) === 0, "a PDF without E-Marking data is refused with a clear message");

  // older formats keep working
  const json = path.join(tmp, "old.json");
  fs.writeFileSync(json, await p.evaluate(() => { const d = JSON.parse(JSON.stringify(state)); delete d.activeId; return JSON.stringify(d, null, 2); }));
  q = await importInto(h, json);
  const afterBankImport = await p.evaluate(() => { const d = JSON.parse(JSON.stringify(state)); delete d.activeId; return JSON.stringify(d); });
  h.ok(await snapshot(q) === afterBankImport, "an old .json backup still imports");
  const html = path.join(tmp, "copy.html");
  fs.writeFileSync(html, await p.evaluate(() => bakeHTML()));
  q = await importInto(h, html);
  h.ok(await q.evaluate(() => state.students.length) === 3, "an old downloaded .html copy can be imported");
  const bankJson = path.join(tmp, "bank.json");
  fs.writeFileSync(bankJson, await p.evaluate(() => JSON.stringify(buildBankPayload(), null, 2)));
  q = await importInto(h, bankJson, "#bankFileInput");
  h.ok(/Imported the/.test(q.alerts.at(-1) || ""), "an old single-bank .json (or an AI-made one) still adds as a bank");
  void APP;
}
