/* ---------- Saved progress (stays in this browser) ---------- */
const load = () => { try {
  // older runs saved the speed as milliseconds or a percent, so turn those into BPM
  return (JSON.parse(localStorage.getItem(STORE)) || []).map(r => {
    if (r.bpm) return r;
    const bpm = r.speed > 100 ? 30000 / r.speed : r.speed * 1.3636;
    return { ...r, bpm: bpm < 10 ? Math.round(bpm * 10) / 10 : Math.round(bpm) };
  }); } catch { return []; } };
const save = runs => { try { localStorage.setItem(STORE, JSON.stringify(runs.slice(-3000))); return true; } catch { return false; } };
const sameSetup = (a, b) => a.part === b.part && a.hands === b.hands && !!a.follow === !!b.follow && a.bpm >= b.bpm;
const starHTML = n => "★".repeat(n) + `<span class="off">${"☆".repeat(3 - n)}</span>`;
const nameRun = r => { const i = MODES.findIndex(m => m.id === r.part && m.hands === r.hands); return i < 0 ? "Old run" : MODES[i].hidden ? "Tricky spot" : titleOf(i); };

function showProgress() {
  const runs = load().reverse();
  const rows = runs.slice(0, 15).map(r => `<tr><td>${new Date(r.when).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</td>
    <td>${nameRun(r)}, ${r.bpm} BPM${r.follow ? ", waiting for you" : ""}</td><td>${r.pct}%</td><td class="s">${"★".repeat(r.stars) || "–"}</td></tr>`).join("");
  $("card").innerHTML = `<h2>My progress</h2>` + (runs.length
    ? `<p>${runs.length} finished run${runs.length > 1 ? "s" : ""}. Best score ${Math.max(...runs.map(r => r.pct))}%.</p>
       <table><tr><th>When</th><th>Setting</th><th>Score</th><th>Stars</th></tr>${rows}</table>`
    : `<p>No finished runs yet. Play one to the end and it shows up here.</p>`)
    + `<div class="row"><button class="main" id="back">Back</button>${runs.length ? `<button id="reset">Start over</button>` : ""}</div><p class="muted" id="resetnote"></p>`;
  $("back").onclick = showHome;
  if (runs.length) $("reset").onclick = () => {
    if (!$("reset").dataset.sure) {
      $("reset").dataset.sure = "1";
      $("reset").textContent = "Yes, erase everything";
      $("resetnote").textContent = `This erases ${student ? "your" : "all"} scores, stars, unlocked lessons and day streaks on this computer. You can't undo it.${student ? " Practice days and prizes your teacher can see will stay." : ""}`;
      return;
    }
    try { localStorage.removeItem(STORE); localStorage.removeItem(DAY); } catch {}
    current = 0;
    fillMenu(); showSpeed(); showHome();
  };
  $("panel").hidden = false;
}

function showIntro() {
  const todo = LESSONS.findIndex((_, i) => bestStars(i) < UNLOCK);
  $("card").innerHTML = `<h2>All lessons</h2>
    <p><button id="home">Back to today's practice</button></p>
    <p>Play each note when it touches the line. The next key glows. ${LOOK_NAMES[student?.color] || "Yellow"} notes are right hand, blue are left. Get ${UNLOCK} stars to unlock the next lesson.</p>
    <p class="muted">1 star is ${STAR_AT[0]}%, 2 stars is ${STAR_AT[1]}%, 3 stars is ${STAR_AT[2]}%. You can drag both sliders even while you play. Slide the sheet music all the way up to read notes like a pro.</p>
    ${LESSONS.map((l, i) => `<button class="lesson ${i === todo ? "next" : ""}" data-i="${i}" ${isOpen(i) ? "" : "disabled"}>
      <span><b>${titleOf(i)}</b><small>${l.tip}</small></span>
      <span class="s">${isOpen(i) ? starHTML(bestStars(i)) : "Locked"}</span></button>`).join("")}
    <p class="muted">Want to skip ahead? Pick Free play in the Lesson menu.</p>`;
  $("home").onclick = showHome;
  $("card").querySelectorAll(".lesson").forEach(b => { b.onclick = () => { pick(+b.dataset.i); start(); }; });
  $("panel").hidden = false;
}
