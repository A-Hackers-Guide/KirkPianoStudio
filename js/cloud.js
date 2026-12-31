/* ---------- Sending practice results ----------
   Signed-in students only (see profile.js). Results go to the teacher's own Google Sheet. */
const PIECE_OF = { L5: "opening:right", L8: "opening:both", L11: "whole:right", L12: "whole:both" };   // same notes as these pieces
const pieceKey = m => PIECE_OF[m.id] || m.id + ":" + m.hands;
let student = currentPlayer(), status = null;
const STORE = "piano-game-fur-elise" + (student ? "-" + student.code : "");      // siblings on one computer keep separate scores
const WAITING = STORE + "-waiting";
const waiting = () => { try { return JSON.parse(localStorage.getItem(WAITING)) || []; } catch { return []; } };
const setWaiting = list => { try { localStorage.setItem(WAITING, JSON.stringify(list.slice(-200))); } catch {} };

const ask = body => askCloud({ s: student.code, ...body });

const newId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12).padEnd(8, "0");

let sending = false;
async function sendWaiting() {                         // runs that couldn't be sent stay here and go next time
  if (!student || sending) return;
  sending = true;
  try {
    if (!waiting().length) status = await ask({ a: "me" });
    while (waiting().length) {
      const run = waiting()[0];
      try { status = await ask(run); } catch (err) { if (!err.refused || err.message !== "Bad run") throw err; }
      setWaiting(waiting().filter(r => r.id !== run.id));
    }
    student.problem = "";
    Object.assign(student, { name: status.name, icon: status.icon, color: status.color });
    rememberPlayer({ code: student.code, name: student.name, icon: student.icon, color: student.color });
    applyLook();
  } catch (err) {
    student.problem = err.message === "Unknown student" ? "Your teacher's sheet doesn't know you anymore. Ask for a new code." : "Can't reach your teacher's sheet right now. Your scores are safe and will be sent later.";
  }
  sending = false;
  showStudent();
  if (!game && !coach.on && ($("go") || $("more"))) showHome();       // a new assignment can change today's plan
}

// A run where the song waited counts as practice, but not towards the prize's "3 in a row"
function logRun(run, hit) {
  if (!student) return;
  setWaiting([...waiting(), { a: "run", id: newId(), day: today(),
    piece: run.follow ? "follow:" + run.hands : pieceKey(MODES[current]), bpm: run.bpm, score: run.pct, hit, input: inputMode() }]);
  sendWaiting();
}

const dots = (n, of) => `<span class="dots" aria-hidden="true">${"●".repeat(Math.min(n, of))}<i>${"●".repeat(Math.max(0, of - n))}</i></span>`;
const safe = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

function showStudent() {
  const box = $("student");
  box.hidden = !student;
  if (!student) return;
  const s = status;
  const others = getPlayers().list, who = others.length > 1
    ? `<label>Playing: <select id="who">${others.map(p => `<option value="${safe(p.code)}" ${p.code === student.code ? "selected" : ""}>${safe(p.icon)} ${safe(p.name)}</option>`).join("")}</select></label>` : "";
  const wireWho = () => { if (who) { $("who").disabled = !!game; $("who").onchange = e => { savePlayers({ ...getPlayers(), now: e.target.value }); location.reload(); }; } };
  if (!s) { box.innerHTML = `<p>${student.problem || "Finding your piece..."}</p>${who}`; wireWho(); return; }
  const list = s.list.map(a => `${safe(a.name)} at ${+a.bpm} BPM ${a.passed ? '<b class="ok">✓</b>' : dots(+a.inRow, +s.rowNeeded)}`);
  box.innerHTML = `<p>${safe(s.icon)} <b>Hi ${safe(s.name)}!</b></p>
    ${s.prize ? `<p class="prize">★ You earned a prize! Tell your teacher at your next lesson.</p>`
    : `<p>Practice days ${dots(+s.days, +s.daysNeeded)} ${+s.days} of ${+s.daysNeeded}</p>`}
    ${list.length ? list.map(x => `<p>${x}</p>`).join("") : "<p>Nothing assigned yet, so you can work on the whole song.</p>"}
    ${student.problem ? `<p class="warn">${student.problem}</p>` : ""}
    ${who}`;
  wireWho();
}
function setBpm(bpm) {
  let v = Math.round(1000 * Math.log(bpm) / Math.log(MAX_BPM));
  $("speed").value = v;
  while (bpmNow() < bpm && v < 1000) $("speed").value = ++v;    // never land just under the teacher's tempo
}

// The student's color: their right-hand notes, buttons and glow
let ACCENT = LOOKS.gold;
function applyLook() {
  ACCENT = LOOKS[student?.color] || LOOKS.gold;
  document.documentElement.style.setProperty("--gold", ACCENT);
}
applyLook();
