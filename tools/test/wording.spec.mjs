/* The comment engine's wording: build every line each built-in bank can produce (every
 * evidence task at every level, every focus with and without a goal, every assignment,
 * every "other comment") for each pronoun choice, and check the sentences are well formed.
 * Banks baked in later (community submissions) are checked the same way. */
export default async function (h) {
  const p = await h.page();
  const r = await p.evaluate(() => {
    const rules = [
      ["ends with a period", t => /[.!?]["”’)]?$/.test(t)],
      ["no unfilled {placeholder}", t => !/\{[^{}]*\}/.test(t)],
      ["no double space", t => !/\s{2,}/.test(t)],
      ["no double period", t => !/\.\s*\./.test(t)],
      ["no space before punctuation", t => !/\s[.,;:]/.test(t)],
      ["no \"they was\"", t => !/\bthey was\b/i.test(t)],
    ];
    const bad = {}; let n = 0;
    const check = (where, t) => {
      n++;
      for (const [name, ok] of rules) if (!ok(t)) (bad[name] = bad[name] || []).push(where + ": " + t);
    };
    const pick = (arr, stemId) => arr.filter(x => !x.stemId || x.stemId === stemId);
    for (const subj of subjectNames()) {
      state.meta.activeSubject = subj;
      const b = B();
      for (const pronoun of ["she", "he", "they", "name"]) {
        const stu = { id: "t", first: "alex", last: "", pronoun };
        const at = subj + " / " + pronoun;
        for (const t of b.tasks) for (const level of ["4", "3", "2", "1"]) {
          const s = { level, desc: b.descriptors[level][0], stemId: t.stemId, taskId: t.id, assignmentId: "" };
          check(at + " / strength", buildStrength(stu, s));
          for (const a of pick(b.assignments || [], t.stemId).slice(0, 2))
            check(at + " / strength + assignment", buildStrength(stu, Object.assign({}, s, { assignmentId: a.id })));
        }
        for (const st of b.stems) {
          const g = { level: "2", desc: b.descriptors["2"][0], stemId: st.id, actionId: "", stepId: "" };
          check(at + " / growth, no next step", buildGrowth(stu, g));
          const steps = pick(b.nextSteps, st.id);
          for (const a of pick(b.actions, st.id)) {
            check(at + " / growth, focus only", buildGrowth(stu, Object.assign({}, g, { actionId: a.id })));
            for (const n2 of steps) check(at + " / growth, focus + goal", buildGrowth(stu, Object.assign({}, g, { actionId: a.id, stepId: n2.id })));
          }
          for (const n2 of steps) check(at + " / growth, goal only", buildGrowth(stu, Object.assign({}, g, { stepId: n2.id })));
        }
        for (const o of state.otherComments) for (const stems of [[b.stems[0].id], b.stems.slice(0, 3).map(x => x.id)])
          check(at + " / " + o.label, buildOther(stu, { templateId: o.id, stems }));
      }
    }
    return { n, bad };
  });
  h.ok(r.n > 1000, "built " + r.n + " lines across every built-in bank");
  for (const name of ["ends with a period", "no unfilled {placeholder}", "no double space", "no double period", "no space before punctuation", "no \"they was\""]) {
    const list = r.bad[name] || [];
    h.ok(!list.length, "every line: " + name + (list.length ? " — " + list.length + " fail, e.g.\n      " + list.slice(0, 3).join("\n      ") : ""));
  }
  const was = await p.evaluate(() => ["she", "he", "they", "name"].map(pronoun =>
    subst("{they} {was} asked to explain.", { id: "t", first: "alex", last: "", pronoun })));
  h.ok(JSON.stringify(was) === JSON.stringify(["she was asked to explain.", "he was asked to explain.", "they were asked to explain.", "Alex was asked to explain."]),
    "{was} agrees with each pronoun: " + was.join(" | "));
  h.noErrors(p);
}
