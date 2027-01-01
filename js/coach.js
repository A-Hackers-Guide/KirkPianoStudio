/* ---------- The coach ----------
   One button runs the whole day: it picks each step, starts it, and keeps going until today's plan is done. */
const DAY = STORE + "-coach";
const DRILL = MODES.length;                            // a spare slot for tricky-spot practice
MODES.push({ id: "drill", hands: "right", name: "Tricky spot", hidden: true, bars: [...OPENING] });
const BREAK_AFTER = 25 * 60000;                        // suggest a rest after this long
const coach = { on: false, drill: null, timer: 0, saved: null, began: 0, own: 0 };

function today() {
  const d = new Date(), two = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
const jobsNow = () => status?.list?.length ? status.list.map(a => ({ piece: a.piece, bpm: a.bpm })) : ON_YOUR_OWN;

// With no teacher, the set tempo is wherever the player left the slider
const ownTempo = () => coach.own || bpmNow();
const setTempo = step => step.set || ownTempo();

function loadDay() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(DAY)); } catch {}
  const finished = Array.isArray(v?.finished) ? v.finished : [], low = v?.low && typeof v.low === "object" ? v.low : {};
  if (v?.plan?.day === today() && Array.isArray(v.plan.steps) && Array.isArray(v.plan.used) && v.low) return v;
  return { plan: makePlan({ runs: load(), jobs: jobsNow(), day: today(), minutes: status?.minutes, low, own: ownTempo() }), at: 0, points: 0, tries: 0, ms: 0, done: false, finished, low };
}
// Picks up anything the teacher just assigned, even in the middle of practice
function freshDay() {
  const v = loadDay();
  if (student && !status) return v;                    // offline: keep today's plan as it is
  if (!sameJobs(v.plan.jobs, jobsNow()) || (status && v.plan.minutes !== status.minutes)) {
    v.plan = updatePlan(v.plan, v.at, jobsNow(), status?.minutes, load(), v.low, ownTempo());
    if (v.done && v.plan.steps.length > v.at) { v.done = false; v.fresh = true; }
    saveDay(v);
  }
  return v;
}
function saveDay(v) { try { localStorage.setItem(DAY, JSON.stringify(v)); } catch {} }

const stepName = s => `${s.title}: ${LESSONS[s.lesson].name}`;
function stepList(v) {
  return `<ol class="steps">${v.plan.steps.map((s, i) => `<li class="${s.skipped ? "later" : i < v.at ? "done" : i === v.at && !v.done ? "now" : ""}">
    <b>${stepName(s)}</b><small>${s.skipped ? "We'll come back to this" : i < v.at ? (s.moved ? "Good work. More tomorrow" : "Done") : s.why}</small></li>`).join("")}</ol>`;
}

function showHome() {
  const v = freshDay(), p = v.plan, streak = dayStreak(v.finished, today()), card = $("card"), minutes = Math.round(v.ms / 60000);
  if (v.done) {
    card.innerHTML = `<h2>All done for today!</h2><p>You practiced for <b>${minutes || "less than 1"} minute${minutes > 1 ? "s" : ""}</b> and earned <b>${v.points} progress points</b>.</p>
      ${student ? `<p>${waiting().length ? "Your teacher will see this as soon as you're back online." : "Your teacher can see that you finished."}</p>` : ""}${stepList(v)}
      <p>${tomorrow(v)}</p>${streak > 1 ? `<p><b>${streak} days in a row</b></p>` : ""}
      <div class="row"><button class="main" id="more">Play for fun</button></div>`;
    $("more").onclick = showIntro;
  } else {
    const going = v.at || v.tries;
    card.innerHTML = `<h2>${v.fresh ? "New from your teacher!" : going ? "Keep going" : "Today's practice"}</h2>
      <p>${going ? `${v.at} of ${p.steps.length} steps done.` : student ? "Here's everything your teacher picked for you." : `About ${p.minutes} minutes. Just press Play and follow along.`}</p>
      ${stepList(v)}
      <p class="muted">Each step starts by itself. You're scored on beating your own usual, and if something is tricky, we'll slow down and practice just that part.</p>
      ${streak ? `<p><b>${streak} day${streak > 1 ? "s" : ""} in a row so far</b></p>` : ""}
      <div class="row"><button class="main" id="go">${going ? "Keep going" : "Play"}</button><button id="browse">All lessons</button></div>`;
    $("go").onclick = coachStart;
    $("browse").onclick = showIntro;
  }
  $("panel").hidden = false;
}
function tomorrow(v) {
  const hard = v.plan.steps.find(s => s.moved || s.skipped);
  if (hard) return `Tomorrow: more of <b>${LESSONS[hard.lesson].name}</b>. It gets easier after a night's sleep.`;
  const runs = load(), next = v.plan.jobs.map(j => PATHS[j.piece].find(i => !learned(runs, i))).find(i => i !== undefined);
  return next === undefined ? "Tomorrow: a little faster and a little smoother." : `Tomorrow: <b>${LESSONS[next].name}</b>.`;
}

async function coachStart() {
  if (coach.on || game) return;
  if (loadDay().done && freshDay().done) return showHome();
  if (!connected) await connectLast();                 // use whatever they played with last time
  if (!connected || coach.on || game) return;
  coach.on = true;
  coach.began = performance.now();
  coach.drill = null;
  coach.own = bpmNow();
  coach.saved = { speed: $("speed").value, follow: $("follow").checked, current };
  $("stop").textContent = "Pause";
  coachPlay();
}
function coachPlay() {
  clearTimeout(coach.timer);
  coach.timer = 0;
  const v = freshDay();
  while (v.plan.steps[v.at]?.skipped) v.at++;
  if (!v.plan.steps[v.at] && !extendPlan(v.plan, load(), v.ms, v.low, ownTempo())) return coachDone(v);
  const step = v.plan.steps[v.at];
  v.fresh = false;
  saveDay(v);
  if (coach.drill && coach.drill.lesson !== step.lesson) coach.drill = null;
  if (coach.drill) {
    Object.assign(MODES[DRILL], { bars: coach.drill.bars, hands: LESSONS[step.lesson].hands });
    sheetFor = null;                                   // the sheet music has to be drawn again
    $("follow").checked = true;
    pick(DRILL);
  } else {
    $("follow").checked = !!step.follow;
    pick(step.lesson);
  }
  setBpm(tempoFor(v.low, step.lesson, setTempo(step)));
  showSpeed();
  start();
  if (!game) coachPause();
}

// Called when a run ends while the coach is on
function coachAfter(run, grow, trouble, ms) {
  const v = loadDay(), step = v.plan.steps[v.at];
  v.points += grow.points;
  v.tries++;
  v.ms += ms;
  let head, body;
  if (coach.drill) {
    coach.drill.tries++;
    const ok = run.pct >= PASS || coach.drill.tries >= 2;
    head = run.pct >= PASS ? "You fixed it!" : "Getting closer!";
    body = ok ? `Now put it back into <b>${LESSONS[step.lesson].name}</b>.` : "One more time on just this part.";
    if (ok) coach.drill = null;
  } else {
    const r = judge(step, run.pct), set = setTempo(step);
    const slower = r.lower && lowerTempo(v.low, step.lesson, set, today()), bpm = tempoFor(v.low, step.lesson, set);
    if (r.action === "next" && !step.follow) restoreTempo(v.low, step.lesson, set);
    v.plan.steps[v.at] = r.step;
    if (r.action === "next" || r.action === "move-on") {
      if (r.action === "move-on") {
        r.step.moved = true;
        v.plan.used.push("stop " + step.from);
      }
      v.at++;
      while (v.plan.steps[v.at]?.skipped) v.at++;
      if (!v.plan.steps[v.at]) extendPlan(v.plan, load(), v.ms, v.low, ownTempo());
      const then = v.plan.steps[v.at];
      head = r.action === "next" ? "Step done!" : "You worked hard on that!";
      body = then ? `Next: <b>${stepName(then)}</b>. ${then.why}` : "That was the last step!";
    } else if (r.action === "again") { head = `${r.step.got} in a row!`; body = `${r.step.row - r.step.got} more at ${PRIZE_PASS}% or better.`; }
    else if (r.action === "drill" && trouble.length) {
      coach.drill = { lesson: step.lesson, bars: trickyBars(LESSONS[step.lesson], trouble), tries: 0 };
      head = "Let's fix the tricky spot"; body = "Just a couple of bars, and the song waits for you.";
    } else { head = "Try again"; body = `${slower ? `Let's make it just ${TEMPO_STEP} BPM slower: ${bpm}.` : step.follow ? "Take your time." : `Same tempo, ${bpm} BPM.`} You need ${step.goal}%.`; }
  }
  saveDay(v);
  if (v.at >= v.plan.steps.length) return coachDone(v);
  const news = status?.list?.some(a => !v.plan.jobs.some(j => j.piece === a.piece && j.bpm === a.bpm));
  const tired = performance.now() - coach.began > BREAK_AFTER, wait = 6;
  $("card").innerHTML = `<div class="result">
    <div class="stars" role="img" aria-label="${grow.stars} out of 3 improvement stars">${bigStars(grow.stars, .2)}</div>
    <h2>${head}</h2>
    <p class="grow">${grow.text}</p>
    <p>${run.pct}% at ${run.bpm} BPM <span class="plus">+${grow.points} progress</span></p>
    <p>${body}</p>
    ${news ? "<p><b>Your teacher just sent you something new. It's on your list!</b></p>" : ""}
    ${tired ? "<p><b>You've been going a while. Pause for some water and a stretch. Your place is saved.</b></p>" : ""}
    <div class="row"><button class="main" id="now">${tired ? "Keep going" : `Go <span id="left">${wait}</span>`}</button><button id="pause">Pause</button></div>
    <p class="muted">Step ${Math.min(v.at + 1, v.plan.steps.length)} of ${v.plan.steps.length}. ${v.points} points today.</p></div>`;
  $("now").onclick = coachPlay;
  $("pause").onclick = coachPause;
  $("panel").hidden = false;
  if (!tired) countDown(wait);
}
function countDown(n) {
  if (!n) return coachPlay();
  $("left").textContent = n;
  coach.timer = setTimeout(countDown, 1000, n - 1);
}
function coachEnd() {                                  // puts the player's own settings back
  clearTimeout(coach.timer);
  coach.timer = 0;
  coach.on = false;
  coach.drill = null;
  const s = coach.saved;
  if (s) { $("speed").value = s.speed; $("follow").checked = s.follow; pick(s.current); }
  coach.saved = null;
  coach.own = 0;
  $("stop").textContent = "Stop";
  fillMenu();
  lock(false);
}
function coachPause() { coachEnd(); showHome(); }
function coachDone(v) {
  v.done = true;
  if (!v.finished.includes(today())) v.finished = [...v.finished, today()].slice(-400);
  saveDay(v);
  coachEnd();
  if (student) {
    const hard = v.plan.steps.find(s => s.moved || s.skipped);
    setWaiting([...waiting(), { a: "day", id: newId(), day: today(), minutes: Math.round(v.ms / 60000), points: v.points, tricky: hard ? LESSONS[hard.lesson].name : "" }]);
    sendWaiting();
  }
  confetti(3);
  showHome();
}
$("today").onclick = coachStart;
// Look for new assignments when the student comes back to the page, and every few minutes
document.addEventListener("visibilitychange", () => { if (!document.hidden && !game) sendWaiting(); });
setInterval(() => { if (!document.hidden && !game) sendWaiting(); }, 180000);
