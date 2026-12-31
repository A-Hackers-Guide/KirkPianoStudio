const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ctx = vm.createContext({ document: { getElementById: () => null } });
vm.runInContext(read("js/basics.js") + read("js/songs.js") + ";this.out = { MODES, LESSONS, buildSong };", ctx);
const { MODES, LESSONS, buildSong } = ctx.out;
const beats = hand => hand.split(" ").reduce((sum, tok) => sum + Number(tok.split(":")[1] || 1), 0);

test("both hands last the same time in every bar", () => {
  for (const m of MODES) for (const [right, left] of m.bars) assert.equal(beats(right), beats(left), m.name);
});
test("every bar is full, except a pickup at the start", () => {
  for (const m of MODES) m.bars.forEach(([right], i) => { if (i || beats(right) !== 2) assert.equal(beats(right), 6, m.name); });
});
test("every note fits on the keys shown on screen", () => {
  const range = { right: [55, 79], left: [36, 64], both: [36, 79] };
  for (const m of MODES) {
    const [lo, hi] = range[m.hands], notes = buildSong(m);
    assert.ok(notes.length > 0, m.name);
    for (const n of notes) assert.ok(n.pitch >= lo && n.pitch <= hi, m.name);
  }
});
test("there are 12 lessons with different ids", () => {
  assert.equal(LESSONS.length, 12);
  assert.equal(new Set(LESSONS.map(l => l.id)).size, 12);
});
test("every piece a teacher can assign exists in the game", () => {
  const cloud = vm.createContext({});
  vm.runInContext(read("cloud/Code.gs") + ";this.out = Object.keys(PIECES);", cloud);
  const have = MODES.map(m => m.id + ":" + m.hands);
  for (const id of cloud.out) assert.ok(have.includes(id), id);
});
