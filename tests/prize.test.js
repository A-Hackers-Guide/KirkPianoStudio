const test = require("node:test"), assert = require("node:assert/strict"), fakeSheet = require("./fake-sheet");

function begin() {
  const sheet = fakeSheet();
  const { code } = sheet.teacher({ a: "assign", name: "Maya", list: [{ piece: "opening:right", bpm: 60 }] });
  return { ...sheet, code, go: more => sheet.play(code, more) };
}
function winPrize(s) {
  let r;
  for (let i = 0; i < 3; i++) r = s.go();
  for (let i = 0; i < 4; i++) { s.skipDays(1); r = s.go({ score: 40 }); }
  return r;
}

test("teacher actions need the key", () => {
  const s = begin();
  for (const a of ["students", "assign", "given", "invite"]) assert.equal(s.post({ a, key: "nope", s: s.code }).error, "Wrong key");
});
test("an unknown student is refused", () => assert.equal(begin().post({ a: "me", s: "nobody" }).ok, false));
test("a name can't become a spreadsheet formula", () => {
  assert.equal(fakeSheet().teacher({ a: "assign", name: "=SUM(1)", list: [{ piece: "opening:right", bpm: 60 }] }).name, "SUM(1)");
});
test("a one-time link looks right and doesn't contain the private id", () => {
  const s = begin(), { link } = s.teacher({ a: "students" }).students[0];
  assert.match(link, /^https:\/\/example\.github\.io\/piano-game\/login\/#student\.\d{3}-[A-HJ-NP-Z2-9]{4}$/);
  assert.ok(!link.includes(s.code));
});
test("exactly 80% passes and 79% doesn't", () => {
  const s = begin();
  assert.equal(s.go({ score: 79 }).inRow, 0);
  assert.equal(s.go({ score: 80 }).inRow, 1);
});
test("a low score breaks the row", () => {
  const s = begin(); s.go(); s.go();
  assert.equal(s.go({ score: 60 }).inRow, 0);
});
test("slow practice doesn't add to the row or break it", () => {
  const s = begin(); s.go(); s.go();
  assert.equal(s.go({ bpm: 30, score: 100 }).inRow, 2);
  assert.equal(s.go({ bpm: 30, score: 10 }).inRow, 2);
  assert.equal(s.go().passed, true);
});
test("other lessons count as practice but not towards the row", () => {
  const r = begin().go({ piece: "L1:right" });
  assert.deepEqual([r.days, r.inRow], [1, 0]);
});
test("letting the song run without playing isn't practice", () => assert.equal(begin().go({ hit: 5, score: 5 }).days, 0));
test("sending a run twice counts once", () => {
  const s = begin(); s.go({ id: "same-run-id" });
  assert.equal(s.go({ id: "same-run-id" }).inRow, 1);
});
test("many runs in one day are one practice day", () => {
  const s = begin(); let r;
  for (let i = 0; i < 6; i++) r = s.go();
  assert.deepEqual([r.days, r.prize], [1, false]);
});
test("five days plus three in a row earns the prize", () => assert.equal(winPrize(begin()).prize, true));
test("five days alone isn't enough", () => {
  const s = begin(); let r;
  for (let i = 0; i < 6; i++) { r = s.go({ score: 50 }); s.skipDays(1); }
  assert.equal(r.prize, false);
});
test("days spread too thin don't count together", () => {
  const s = begin(); let r;
  for (let i = 0; i < 6; i++) { s.skipDays(2); r = s.go(); }
  assert.deepEqual([r.days, r.prize], [4, false]);
});
test("the prize waits for the lesson, even a week later", () => {
  const s = begin(); winPrize(s); s.skipDays(8);
  assert.equal(s.teacher({ a: "students" }).students[0].prize, true);
});
test("giving the prize starts over", () => {
  const s = begin(); winPrize(s);
  const r = s.teacher({ a: "given", s: s.code });
  assert.deepEqual([r.prize, r.days, r.inRow], [false, 0, 0]);
  assert.equal(s.go().days, 0);
  s.skipDays(1);
  assert.equal(s.go().days, 1);
});
test("a new piece resets the row but keeps practice days", () => {
  const s = begin(); s.go(); s.go();
  const r = s.teacher({ a: "assign", s: s.code, list: [{ piece: "whole:both", bpm: 80 }] });
  assert.deepEqual([r.inRow, r.days, r.bpm], [0, 1, 80]);
});
test("bad tempos and pieces are refused", () => {
  const s = begin();
  assert.equal(s.teacher({ a: "assign", s: s.code, list: [{ piece: "opening:right", bpm: 900 }] }).ok, false);
  assert.equal(s.teacher({ a: "assign", s: s.code, list: [{ piece: "jazz", bpm: 60 }] }).ok, false);
});
test("with several pieces, every one has to be passed", () => {
  const s = begin();
  s.teacher({ a: "assign", s: s.code, list: [{ piece: "opening:right", bpm: 60 }, { piece: "L6:left", bpm: 50 }] });
  let r = winPrize(s);
  assert.deepEqual([r.list[0].passed, r.prize], [true, false]);
  for (let i = 0; i < 3; i++) r = s.go({ piece: "L6:left", bpm: 50 });
  assert.equal(r.prize, true);
});
test("changing the list keeps progress on pieces that didn't change", () => {
  const s = begin(); s.go(); s.go();
  const r = s.teacher({ a: "assign", s: s.code, list: [{ piece: "opening:right", bpm: 60 }, { piece: "L9:right", bpm: 60 }] });
  assert.deepEqual([r.list[0].inRow, r.list[1].inRow], [2, 0]);
});
test("nothing assigned means no prize by accident", () => {
  const s = begin(); s.teacher({ a: "assign", s: s.code, list: [] });
  assert.equal(winPrize(s).prize, false);
});
test("the same piece twice, or too many pieces, is refused", () => {
  const s = begin(), one = { piece: "L1:right", bpm: 60 };
  assert.match(s.teacher({ a: "assign", s: s.code, list: [one, one] }).error, /twice/);
  assert.equal(s.teacher({ a: "assign", s: s.code, list: Array(7).fill(one) }).ok, false);
});
test("two students can't have the same name, because Cadenza matches by name", () => {
  assert.match(begin().teacher({ a: "assign", name: "maya", list: [] }).error, /already/);
});
test("finishing the day shows up for the teacher, once", () => {
  const s = begin(), done = { a: "day", s: s.code, id: "day-000001", day: s.day(), minutes: 16, points: 42, tricky: "The climb" };
  assert.equal(s.teacher({ a: "students" }).students[0].doneToday, false);
  s.post(done); s.post({ ...done, id: "day-000002", minutes: 20 });
  const m = s.teacher({ a: "students" }).students[0];
  assert.deepEqual([m.doneToday, m.last.minutes, m.last.tricky, s.tabs.Days.g.length], [true, 20, "The climb", 2]);
  s.skipDays(1);
  assert.equal(s.teacher({ a: "students" }).students[0].doneToday, false);
});
test("a new assignment after finishing means there's more to do today", () => {
  const s = begin();
  s.post({ a: "day", s: s.code, id: "day-000001", day: s.day(), minutes: 16, points: 42 });
  assert.equal(s.teacher({ a: "assign", s: s.code, list: [] }).doneToday, true);
  assert.equal(s.teacher({ a: "assign", s: s.code, list: [{ piece: "L2:right", bpm: 60 }] }).doneToday, false);
});
