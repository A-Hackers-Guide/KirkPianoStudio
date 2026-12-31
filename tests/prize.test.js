const test = require("node:test"), assert = require("node:assert/strict"), fakeSheet = require("./fake-sheet");

function begin() {
  const sheet = fakeSheet();
  const { code } = sheet.teacher({ a: "assign", name: "Maya", piece: "opening:right", bpm: 60 });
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
  assert.equal(fakeSheet().teacher({ a: "assign", name: "=SUM(1)", piece: "opening:right", bpm: 60 }).name, "SUM(1)");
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
  const r = s.teacher({ a: "assign", s: s.code, piece: "whole:both", bpm: 80 });
  assert.deepEqual([r.inRow, r.days, r.bpm], [0, 1, 80]);
});
test("bad tempos and pieces are refused", () => {
  const s = begin();
  assert.equal(s.teacher({ a: "assign", s: s.code, piece: "opening:right", bpm: 900 }).ok, false);
  assert.equal(s.teacher({ a: "assign", s: s.code, piece: "jazz", bpm: 60 }).ok, false);
});
