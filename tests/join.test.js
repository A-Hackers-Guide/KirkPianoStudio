const test = require("node:test"), assert = require("node:assert/strict"), fakeSheet = require("./fake-sheet");

function begin() {
  const sheet = fakeSheet(), made = sheet.teacher({ a: "assign", name: "Maya", list: [{ piece: "opening:right", bpm: 60 }] });
  return { ...sheet, id: made.code, code: made.link.split("#")[1] };
}
const look = { nick: "Star", icon: "🚀", color: "purple" };

test("checking a code doesn't use it up or give anything away", () => {
  const s = begin();
  assert.deepEqual(s.post({ a: "check", invite: s.code }), { ok: true });
  assert.equal(s.post({ a: "check", invite: s.code }).ok, true);
});
test("joining saves the look and returns the private id", () => {
  const s = begin(), r = s.post({ a: "claim", invite: s.code, ...look });
  assert.deepEqual([r.code, r.name, r.icon, r.color], [s.id, "Star", "🚀", "purple"]);
});
test("a code only works once", () => {
  const s = begin();
  s.post({ a: "claim", invite: s.code, ...look });
  assert.match(s.post({ a: "claim", invite: s.code, ...look }).error, /already used/);
  assert.equal(s.post({ a: "check", invite: s.code }).ok, false);
});
test("an old code stops working", () => {
  const s = begin();
  s.skipDays(15);
  assert.match(s.post({ a: "claim", invite: s.code, ...look }).error, /too old/);
});
test("an empty or made-up code is refused", () => {
  const s = begin();
  s.post({ a: "claim", invite: s.code, ...look });      // now this student has a blank code in the sheet
  for (const invite of ["", undefined, "student.423", "student.999-AAAA"]) assert.equal(s.post({ a: "claim", invite, ...look }).ok, false);
});
test("a new link for another computer keeps the student's progress", () => {
  const s = begin();
  s.post({ a: "claim", invite: s.code, ...look });
  s.play(s.id);
  const again = s.teacher({ a: "invite", s: s.id }).link.split("#")[1];
  assert.notEqual(again, s.code);
  const r = s.post({ a: "claim", invite: again, ...look });
  assert.deepEqual([r.code, r.days], [s.id, 1]);
});
test("strange looks fall back to safe ones, and nicknames can't be formulas", () => {
  const s = begin(), r = s.post({ a: "claim", invite: s.code, nick: "=HACK()", icon: "<img>", color: "red;}" });
  assert.deepEqual([r.name, r.icon, r.color], ["HACK()", "🎹", "gold"]);
});
test("the teacher still sees the real name", () => {
  const s = begin();
  s.post({ a: "claim", invite: s.code, ...look });
  const m = s.teacher({ a: "students" }).students[0];
  assert.deepEqual([m.name, m.nick, m.joined, m.link], ["Maya", "Star", true, ""]);
  assert.equal(s.teacher({ a: "given", s: s.id }).name, "Maya");
});
