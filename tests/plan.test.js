const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm"), path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const ctx = vm.createContext({ document: { getElementById: () => null } });
const barLength = read("js/game.js").match(/^const barLength = .*$/m)[0];
vm.runInContext(["js/basics.js", "js/songs.js"].map(read).join("\n") + barLength + "\n" + read("js/plan.js") +
  ";this.out = { LESSONS, PATHS, makePlan, extendPlan, updatePlan, tempoFor, lowerTempo, restoreTempo, judge, trickyBars, growth, dayStreak, buildSong };", ctx);
const { LESSONS, PATHS, makePlan, extendPlan, updatePlan, tempoFor, lowerTempo, restoreTempo, judge, trickyBars, growth, dayStreak, buildSong } = ctx.out;
const run = (i, pct, bpm = 60, more = {}) => ({ part: LESSONS[i].id, hands: LESSONS[i].hands, pct, bpm, ...more });
const day = "2027-01-05", plan = (runs, piece, bpm) => makePlan({ runs, jobs: piece ? [{ piece, bpm }] : [], day });
const kinds = p => Array.from(p.steps, s => s.kind).join(" ");

test("a brand new player starts with lesson 1", () => {
  const p = plan([]);
  assert.deepEqual([p.steps[0].lesson, kinds(p)], [0, "learn steady"]);
});
test("the next day warms up with the last lesson and teaches a new one", () => {
  const p = plan([run(0, 90)]);
  assert.deepEqual([p.steps[1].lesson, p.steps[0].lesson, kinds(p)], [1, 0, "warm learn steady"]);
});
test("a run where the song waited doesn't count as learned", () => assert.equal(plan([run(0, 100, 60, { follow: true })]).steps[0].lesson, 0));
test("the plan only teaches what the assigned piece needs", () => {
  assert.equal(plan([], "L9:right", 60).steps[0].lesson, 8);
  assert.equal(plan([0, 1, 2, 3, 4].map(i => run(i, 90)), "whole:right", 60).steps[1].lesson, 8);
});
test("when every lesson is learned, it's three in a row at the teacher's tempo", () => {
  const known = PATHS["opening:right"].map(i => run(i, 90, 50)), p = plan(known, "opening:right", 100);
  assert.deepEqual([kinds(p), p.steps[0].set], ["row", 100]);
});
test("the tempo is always the one that was set", () => {
  for (const piece of Object.keys(PATHS)) for (const s of plan([run(0, 90, 30)], piece, 72).steps) assert.equal(tempoFor({}, s.lesson, s.set), 72);
});
test("it drops by exactly 5, and only once a day", () => {
  const low = {};
  assert.equal(lowerTempo(low, 0, 140, "2027-01-05"), true);
  for (let i = 0; i < 20; i++) assert.equal(lowerTempo(low, 0, 140, "2027-01-05"), false);
  assert.equal(tempoFor(low, 0, 140), 135);
  lowerTempo(low, 0, 140, "2027-01-06");
  assert.equal(tempoFor(low, 0, 140), 130);
});
test("a slower lesson doesn't slow down the others", () => {
  const low = {}; lowerTempo(low, 0, 60, day);
  assert.equal(tempoFor(low, 1, 60), 60);
});
test("it climbs back by 5 to the set tempo, never past it, and can't drop again that day", () => {
  const low = {}; lowerTempo(low, 0, 60, "2027-01-05"); lowerTempo(low, 0, 60, "2027-01-06");
  const seen = [];
  for (let i = 0; i < 4; i++) { restoreTempo(low, 0, 60); seen.push(tempoFor(low, 0, 60)); }
  assert.deepEqual(seen, [55, 60, 60, 60]);
  assert.equal(lowerTempo(low, 0, 60, "2027-01-06"), false);
});
test("a new tempo from the teacher starts fresh", () => {
  const low = {}; lowerTempo(low, 0, 60, day);
  assert.equal(tempoFor(low, 0, 80), 80);
});
test("the tempo never goes below 10", () => {
  const low = {};
  for (let i = 1; i < 30; i++) lowerTempo(low, 0, 60, "2027-01-" + String(i).padStart(2, "0"));
  assert.equal(tempoFor(low, 0, 60), 10);
});
test("a good try moves to the next step", () => assert.equal(judge({ goal: 75, max: 4 }, 75).action, "next"));
test("one miss practices the tricky spot, and only a second miss asks for a slower tempo", () => {
  const a = judge({ kind: "steady", goal: 75, max: 6, row: 2 }, 40), b = judge(a.step, 40);
  assert.deepEqual([a.action, a.lower, b.action, b.lower], ["drill", false, "retry", true]);
});
test("a good try in between means they're getting it, so the tempo stays", () => {
  let s = { kind: "steady", goal: 75, max: 6, row: 2 };
  for (const pct of [40, 80, 40]) { const r = judge(s, pct); assert.ok(!r.lower); s = r.step; }
});
test("when the song waits, the tempo never drops", () => {
  const a = judge({ follow: true, goal: 75, max: 4 }, 10);
  assert.equal(judge(a.step, 10).lower, false);
});
test("three in a row starts over after a low score", () => {
  let s = { kind: "row", bpm: 60, goal: 80, max: 7, row: 3 }, seen = [];
  for (const pct of [85, 70, 80, 90, 81]) { const r = judge(s, pct); s = r.step; seen.push(r.action); }
  assert.deepEqual(seen, ["again", "drill", "again", "again", "next"]);
});
test("every plan always ends, even if every single try goes badly", () => {
  for (const piece of ["", ...Object.keys(PATHS)]) for (const known of [[], [...Array(12).keys()].map(i => run(i, 90, 140))]) {
    for (let s of plan(known, piece, 60).steps) {
      let tries = 0, action;
      do { ({ step: s, action } = judge(s, 0)); tries++; assert.ok(tries <= 7); } while (action !== "move-on");
    }
  }
});
test("tricky-spot practice picks the right bars and always has notes", () => {
  const l = LESSONS[4];
  assert.deepEqual(trickyBars(l, [9, 10, 11, 30])[0], l.bars[2]);
  for (const m of LESSONS) for (let b = 0; b < 150; b += 3) assert.ok(buildSong({ bars: trickyBars(m, [b]), hands: m.hands }).length >= 3, m.name + " " + b);
});
test("improvement is measured against the player's own last three runs", () => {
  const old = [run(0, 10), run(0, 60), run(0, 62), run(0, 64)];
  const g = growth(run(0, 72), old);
  assert.deepEqual([g.points, g.stars, g.better], [10, 3, true]);
  assert.match(g.text, /10% better/);
});
test("playing faster is improvement too, but only if it's still accurate", () => {
  assert.match(growth(run(0, 80, 70), [run(0, 80, 60)]).text, /10 BPM faster/);
  assert.equal(growth(run(0, 50, 90), [run(0, 52, 60)]).better, false);
});
test("a bad day still earns something", () => assert.deepEqual([growth(run(0, 20), [run(0, 90)]).points, growth(run(0, 20), [run(0, 90)]).stars], [3, 1]));
test("day streaks count back and survive a day that isn't finished yet", () => {
  const d = ["2026-12-30", "2026-12-31", "2027-01-01"];
  assert.equal(dayStreak(d, "2027-01-01"), 3);
  assert.equal(dayStreak(d, "2027-01-02"), 3);
  assert.equal(dayStreak(d, "2027-01-03"), 0);
});
test("everything assigned goes into one sitting", () => {
  const p = makePlan({ runs: [], jobs: [{ piece: "L1:right", bpm: 60 }, { piece: "L6:left", bpm: 50 }, { piece: "L9:right", bpm: 70 }], day });
  assert.deepEqual([...new Set(p.steps.map(s => s.lesson))], [0, 5, 8]);
  assert.equal(p.steps.length, 6);
});
test("two pieces that need the same lesson only teach it once", () => {
  const p = makePlan({ runs: [], jobs: [{ piece: "opening:right", bpm: 60 }, { piece: "whole:both", bpm: 60 }], day });
  assert.equal(kinds(p), "learn steady");
});
test("it keeps going to the next lesson until the practice time is used", () => {
  const p = plan([], "opening:right", 60);
  assert.equal(extendPlan(p, [run(0, 90)], 5 * 60000), true);
  assert.equal(p.steps.at(-1).lesson, 1);
  assert.equal(extendPlan(p, [run(0, 90), run(1, 90)], 15 * 60000), false);
});
test("it doesn't pile on when today's lesson is still too hard", () => {
  assert.equal(extendPlan(plan([], "opening:right", 60), [], 60000), false);
});
test("a day can't be extended forever", () => {
  const runs = [...Array(12).keys()].map(i => run(i, 90, 60)), p = plan(runs, "whole:both", 60);
  let n = 0; while (extendPlan(p, runs, 0)) assert.ok(++n < 20);
});
test("new assignments join today's plan without losing what's done", () => {
  const p = plan([], "L1:right", 60), u = updatePlan(p, 2, [{ piece: "L1:right", bpm: 60 }, { piece: "L6:left", bpm: 60 }], 20, []);
  assert.deepEqual([u.steps.length, u.steps[1].kind, u.steps[2].lesson, u.minutes], [4, "steady", 5, 20]);
});
test("a piece the teacher takes away leaves the plan", () => {
  const p = makePlan({ runs: [], jobs: [{ piece: "L1:right", bpm: 60 }, { piece: "L6:left", bpm: 60 }], day });
  assert.ok(updatePlan(p, 0, [{ piece: "L6:left", bpm: 60 }], 15, []).steps.every(s => s.lesson === 5));
});
test("the game knows a path for every piece a teacher can assign", () => {
  const cloud = vm.createContext({});
  vm.runInContext(read("cloud/Code.gs") + ";this.out = Object.keys(PIECES);", cloud);
  for (const id of cloud.out) assert.ok(PATHS[id], id);
});

test("nothing in the waiting code can change the tempo", () => assert.doesNotMatch(read("js/follow.js"), /retime|\.unit = /));
