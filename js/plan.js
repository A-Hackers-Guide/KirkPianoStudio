/* ---------- The daily plan ----------
   Decides what to practice today, how each try went, and what to do next.
   Nothing here touches the page, so all of it can be tested (tests/plan.test.js). */

// The lessons that lead up to each piece a teacher can assign
const PATHS = {
  "L1:right": [0], "L2:right": [1], "L3:right": [2], "L4:right": [3], "L6:left": [5], "L7:both": [6],
  "opening:right": [0, 1, 2, 3, 4],
  "opening:both": [0, 1, 2, 3, 4, 5, 6, 7],
  "L9:right": [8],
  "L10:both": [8, 9],
  "whole:right": [0, 1, 2, 3, 4, 8, 10],
  "whole:both": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
const FINAL_OF = Object.fromEntries(Object.entries(PATHS).map(([piece, path]) => [piece, path.at(-1)]));
const PASS = 75, PRIZE_PASS = 80, IN_A_ROW = 3;

const runsOf = (runs, i, follow) => runs.filter(r => r.part === LESSONS[i].id && r.hands === LESSONS[i].hands && !!r.follow === follow);
const learned = (runs, i) => runsOf(runs, i, false).some(r => r.pct >= PASS);

/* A day is a list of steps, built from blocks. Each block is one lesson, or one polish of a finished piece.
   jobs:  what the teacher assigned, as [{ piece, bpm }]. With no teacher, it's the whole theme.
   used:  the blocks already in today's plan, so nothing is given twice. */
const ON_YOUR_OWN = [{ piece: "whole:both", bpm: 0 }];

/* ---------- Tempo ----------
   The tempo the teacher set (or the player, with no teacher) is the tempo every step uses.
   It only changes when somebody isn't getting it: two misses in a row lower that lesson by 5 BPM,
   once a day at most. As soon as they get it, it climbs back by 5 until it's where it was set.
   low: the lessons that are slower right now, as { lesson: { bpm, set, day } } */
const TEMPO_STEP = 5, SLOWEST_BPM = 10;

function tempoFor(low, lesson, set) {
  const l = low[lesson];
  return l && l.set === set ? l.bpm : set;             // a new set tempo starts fresh
}
function lowerTempo(low, lesson, set, day) {           // true if it really went down
  const now = tempoFor(low, lesson, set), bpm = Math.max(SLOWEST_BPM, now - TEMPO_STEP);
  if ((low[lesson]?.set === set && low[lesson].day === day) || bpm >= now) return false;
  low[lesson] = { bpm, set, day };
  return true;
}
function restoreTempo(low, lesson, set) {
  const l = low[lesson];
  if (!l) return;
  l.bpm += TEMPO_STEP;
  if (l.set !== set || l.bpm >= set) l.bpm = l.set = set;     // back to normal, but still only one drop a day
}

function makeBlock(job, runs, used, low, own) {
  const path = PATHS[job.piece], at = path.findIndex(i => !learned(runs, i)), tag = { from: job.piece, set: job.bpm };
  if (at >= 0) {
    const lesson = path[at], warm = path[at - 1], steps = [];
    if (used.includes("lesson" + lesson)) return [];   // tried today already; a night's sleep will help
    if (warm !== undefined && !used.length) steps.push({ kind: "warm", lesson: warm, goal: 60, max: 2, title: "Warm up", why: "You already know this one. Get your fingers moving." });
    steps.push({ kind: "learn", lesson, follow: true, goal: PASS, max: 4, title: "Learn it", why: "Find the right notes. The song waits for you." });
    steps.push({ kind: "steady", lesson, goal: PASS, max: 6, row: 2, title: "Keep it steady", why: `Now the song keeps going. Get ${PASS}% twice in a row.` });
    used.push("lesson" + lesson);
    return steps.map(s => ({ ...s, ...tag }));
  }
  const lesson = FINAL_OF[job.piece], key = `polish ${job.piece} ${tempoFor(low, lesson, job.bpm || own)}`;
  if (used.includes(key) || used.includes("stop " + job.piece)) return [];
  used.push(key);
  return [{ kind: "row", lesson, goal: PRIZE_PASS, max: 7, row: IN_A_ROW, title: `${IN_A_ROW} in a row`, why: `Get ${PRIZE_PASS}% or better ${IN_A_ROW} times in a row.`, ...tag }];
}

// One block for everything that was assigned
function makePlan({ runs, jobs, day, minutes, low = {}, own = 60 }) {
  const plan = { day, jobs: jobs?.length ? jobs : ON_YOUR_OWN, minutes: minutes || 15, used: [], steps: [] };
  for (const job of plan.jobs) plan.steps.push(...makeBlock(job, runs, plan.used, low, own));
  return plan;
}
// When the steps run out before the practice time does, keep going with the next thing to learn
function extendPlan(plan, runs, spentMs, low = {}, own = 60) {
  if (spentMs >= plan.minutes * 60000) return false;
  for (const job of plan.jobs) {
    const more = makeBlock(job, runs, plan.used, low, own);
    if (more.length) { plan.steps.push(...more); return true; }
  }
  return false;
}
// The teacher changed the list during the day: keep what's done, drop what's gone, add what's new
function updatePlan(plan, at, jobs, minutes, runs, low = {}, own = 60) {
  const now = jobs?.length ? jobs : ON_YOUR_OWN, same = (a, b) => a.piece === b.piece && a.bpm === b.bpm;
  const keep = now.filter(j => plan.jobs.some(o => same(o, j))), fresh = now.filter(j => !keep.includes(j));
  const steps = [...plan.steps.slice(0, at), ...plan.steps.slice(at).filter(s => keep.some(j => j.piece === s.from))];
  const next = { ...plan, jobs: now, minutes: minutes || plan.minutes, used: [...plan.used], steps };
  for (const job of fresh) {
    let block = makeBlock(job, runs, next.used, low, own);
    if (!block.length && !steps.slice(at).some(s => PATHS[job.piece].includes(s.lesson))) block = makeBlock(job, runs, [], low, own);   // assigned again on purpose
    next.steps.push(...block);
  }
  return next;
}
const sameJobs = (a, b) => JSON.stringify(a.map(j => [j.piece, j.bpm])) === JSON.stringify(b.map(j => [j.piece, j.bpm]));

/* What happens after a try:
   next    the goal is met
   again   met it, but more are needed in a row
   drill   practice the tricky spot, then try again
   retry   try again
   move-on they gave it a real go; come back to it tomorrow
   lower is true after two misses in a row: they need a slower tempo */
function judge(step, pct) {
  const s = { ...step, tries: (step.tries || 0) + 1 };
  if (pct >= s.goal) {
    s.got = (s.got || 0) + 1;
    s.misses = 0;
    if (s.got >= (s.row || 1)) return { step: s, action: "next" };
    return { step: s, action: s.tries >= s.max ? "move-on" : "again" };
  }
  s.got = 0;
  s.misses = (s.misses || 0) + 1;
  const lower = s.misses >= 2 && !s.follow;            // when the song waits, the tempo isn't the problem
  if (s.tries >= s.max) return { step: s, action: "move-on", lower };
  return { step: s, action: s.misses % 2 ? "drill" : "retry", lower };
}

// Finds the bar with the most trouble and returns it with its neighbor
function trickyBars({ bars, hands }, beats) {
  const starts = []; let at = 0;
  for (const bar of bars) { starts.push(at); at += barLength(bar); }
  const count = starts.map((s, i) => beats.filter(b => b >= s && b < (starts[i + 1] ?? at)).length);
  const from = Math.min(count.indexOf(Math.max(...count)), Math.max(0, bars.length - 2));
  let to = from + 2;
  while (to < bars.length && buildSong({ bars: bars.slice(from, to), hands }).length < 4) to++;
  return bars.slice(from, to);
}

/* ---------- Scoring improvement ----------
   Compares a run with the player's own last three, never with anyone else. */
function growth(run, before) {
  const mine = before.filter(r => r.part === run.part && r.hands === run.hands && !!r.follow === !!run.follow).slice(-3);
  if (!mine.length) return { points: 10, stars: 2, better: true, text: "First try! Now you have a score to beat." };
  const avg = k => mine.reduce((sum, r) => sum + r[k], 0) / mine.length;
  const score = Math.round(run.pct - avg("pct")), tempo = run.pct >= PASS ? Math.round(run.bpm - avg("bpm")) : 0;
  const better = score >= 3 || (tempo >= 2 && score > -10);
  const parts = [score >= 3 && `${score}% better`, tempo >= 2 && score > -10 && `${tempo} BPM faster`].filter(Boolean);
  return {
    points: Math.max(3, Math.max(0, score) + Math.max(0, tempo)),
    stars: better || run.pct >= 95 ? 3 : score >= -5 ? 2 : 1,
    better,
    text: better ? parts.join(" and ") + " than your usual!" : run.pct >= 95 ? "Almost perfect, just like usual." : score >= -5 ? "Right around your usual score." : `That was a tough one. Your usual is ${Math.round(avg("pct"))}%.`,
  };
}

// Days finished in a row, counting back from today or yesterday
function dayStreak(days, today) {
  const back = n => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  const have = new Set(days); let n = have.has(today) ? 0 : 1, count = 0;
  while (have.has(back(n))) { count++; n++; }
  return count;
}
