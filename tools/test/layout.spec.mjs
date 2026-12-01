/* Phone and tablet widths: nothing wider than the screen, nothing pinned that eats the
 * screen on a phone, and the accessibility scan still passes at phone width. */
export default async function (h) {
  const widths = [{ w: 390, h: 844, name: "phone" }, { w: 320, h: 640, name: "small phone" }, { w: 820, h: 1180, name: "tablet" }];
  for (const vp of widths) {
    const p = await h.page({ viewport: { width: vp.w, height: vp.h } });
    await p.click("#bulkAddBtn"); await p.fill("#bulkText", "Zoe Adams\nAna Lee"); await p.click("#bulkGo");
    await p.click(".student .nm"); await p.click("text=+ Add strength"); await p.click("text=+ Add growth"); await p.click("text=+ Add other comment");
    for (const tab of ["write", "bank", "help"]) {
      await p.click("#tabbtn-" + tab);
      await p.evaluate(() => document.querySelectorAll("details.acc").forEach(d => d.open = true));
      await p.waitForTimeout(450);
      const r = await p.evaluate(() => {
        const vw = document.documentElement.clientWidth; let worst = 0, who = "";
        for (const el of document.querySelectorAll("body *")) {
          if (!el.offsetParent) continue;
          const b = el.getBoundingClientRect();
          if (b.width > 0 && b.right - vw > worst) { worst = b.right - vw; who = el.id ? "#" + el.id : el.tagName.toLowerCase() + "." + el.className; }
        }
        return { page: document.documentElement.scrollWidth - vw, worst: Math.round(worst), who };
      });
      h.ok(r.page <= 0 && r.worst <= 0, `${vp.name} (${vp.w}px), ${tab} tab: nothing wider than the screen` + (r.worst > 0 ? ` (${r.who} by ${r.worst}px)` : ""));
    }
    if (vp.w <= 640) {
      await p.click("#tabbtn-write");
      h.ok(await p.$eval("header.bar", e => getComputedStyle(e).position) === "static", `${vp.name}: the top bar scrolls away instead of staying pinned`);
      h.ok(await p.$eval(".output", e => getComputedStyle(e).position) === "static", `${vp.name}: the finished comment isn't pinned over the editor`);
      if (vp.w === 390) await h.axe(p, "Write tab at phone width");
    } else {
      h.ok(await p.$eval("header.bar", e => getComputedStyle(e).position) === "sticky", `${vp.name}: the top bar stays pinned as before`);
    }
    h.noErrors(p, vp.name);
  }
}
