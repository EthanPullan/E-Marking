# E-Marking Comment Builder

A free tool for writing structured report-card comments. Teachers pick small
building blocks — a proficiency level, a reporting stem, the evidence a student
produced, a next step — and the tool assembles them into grammatically correct,
consistent comments to copy into any report-card or gradebook system.

**Live app:** https://ethanpullan.github.io/E-Marking/

## A single static file

The whole app is one file — [`index.html`](index.html) — with all HTML, CSS, and
JavaScript inline. No build step, no dependencies, no frameworks, no CDNs, no web
fonts. Open it by double-clicking (works fully offline) or host it as a static
site such as GitHub Pages.

## Nothing leaves your computer

The page makes no network requests — nothing you type is ever sent anywhere. Your
work is **autosaved in your browser's local storage on your own computer** (on by
default; turn it off or clear it under **⚙ Settings**), so it is still there the next
time you open the app in the same browser. Autosave is not a backup and does not
follow you to another computer: for that, save explicitly through files you
download and re-open — a **backup PDF** (**Export PDF**: a readable, printable PDF of
your comments with all your data attached inside it, which **Import data** restores) or
a baked copy of the page. Older `.json` exports still import. Only the
built-in banks ship in this repository; class lists stay on your computer and in
your own exported files, and are never committed here.

## Using it

Three tabs: **Write comments** (class roster + comment builder), **Comment bank**
(edit the wording and options for the current subject), and **Help**. A **Bank**
picker switches subjects; nine subject banks ship by default. See the in-app
**Help** tab for a full walkthrough.

**Share this bank** saves one subject's comment bank as a PDF a colleague can read,
with the bank attached; they add it with **Add a shared bank**. (Submitting a bank to
this project still uses JSON, because it is pasted into a GitHub issue.)

Built for working through a whole class quickly: **Copy & next** (or
<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd>) copies a comment and moves to the next
student; **Apply to…** puts the same line on several students; the class list can be
filtered by status and sorted A–Z; **All comments…** copies every comment as text or
spreadsheet columns, downloads a CSV, or prints them; every removal can be undone; and
**⚙ Settings** has a comment-length limit, dark mode and larger text. The app is
keyboard- and screen-reader-accessible (WCAG 2.2 AA checks with axe-core pass).

## Contributing a comment bank

In the app, open the **Comment bank** tab and click **Submit this bank to the project**.
Your bank's JSON is copied to your clipboard and a prefilled GitHub issue opens — sign in
if asked, paste it between the code fences, and submit. (Nothing is sent automatically; the
app only opens a link.) If the maintainer approves it, a GitHub Action validates the bank,
bakes it into the seed, and ships it as a built-in bank for everyone.

## Tests

[`tools/test/`](tools/test/) holds browser tests (Playwright + axe-core) for keyboard
and focus behaviour, autosave and restore, the comment-building features, and WCAG 2.2
AA accessibility scans in light and dark themes. They run on every pull request
([`.github/workflows/test.yml`](.github/workflows/test.yml)). To run them locally:

```bash
cd tools && npm ci && npx playwright install chromium && npm test
```

`npm test -- autosave` runs only the spec files whose name contains `autosave`.

Maintainer notes live in [`tools/`](tools/) and [`.github/workflows/`](.github/workflows/):
approval is the `approved-bank` label on a submission issue, and Pages must be set to deploy
from **GitHub Actions** (Settings → Pages → Source). None of this tooling ships in
`index.html` — the app stays a single dependency-free file.
