const test = require("node:test"), assert = require("node:assert/strict"), fakeSheet = require("./fake-sheet");

function begin() { const s = fakeSheet(); s.setPass("minuet-1725"); return s; }

test("the right passcode opens the teacher page, and the wrong one doesn't", () => {
  const s = begin();
  assert.equal(s.post({ a: "unlock", pass: "minuet" }).ok, false);
  const { key } = s.post({ a: "unlock", pass: "minuet-1725" });
  assert.equal(s.post({ a: "students", key }).ok, true);
});
test("guessing locks it for 15 minutes, even for the right passcode", () => {
  const s = begin();
  for (let i = 0; i < 8; i++) s.post({ a: "unlock", pass: "guess" + i });
  assert.match(s.post({ a: "unlock", pass: "minuet-1725" }).error, /Too many/);
  s.skipDays(16 / 1440);
  assert.equal(s.post({ a: "unlock", pass: "minuet-1725" }).ok, true);
});
test("the passcode itself is never saved", () => assert.ok(!JSON.stringify(begin().props).includes("minuet")));
test("short passcodes are refused", () => assert.equal(begin().setPass("1234"), false));
test("a new passcode signs everyone out", () => {
  const s = begin(), { key } = s.post({ a: "unlock", pass: "minuet-1725" });
  s.setPass("nocturne-1830");
  assert.equal(s.post({ a: "students", key }).error, "Wrong key");
});
test("before a passcode is chosen, nothing opens", () => {
  for (const pass of ["", undefined, "undefined"]) assert.equal(fakeSheet().post({ a: "unlock", pass }).ok, false);
});
