/* ---------- Scoring ---------- */
const LEAD = 3500;                                     // ms before the first note lands
const STAR_AT = [50, 75, 90];                          // percent needed for 1, 2, 3 stars
const starsFor = pct => STAR_AT.filter(s => pct >= s).length;
let game = null;

// How close counts as a hit. Gets roomier when the notes are crawling.
const windowFor = unit => Math.max(Math.min(250, Math.max(110, unit * 0.45)), unit * 0.2);

/* ---------- Tempo slider ----------
   1 to 140 BPM, counting eighth notes (the sheet music is in 3/8). A small beat is half of one.
   The slow end gets extra room so it can move up in tiny steps. */
const MAX_BPM = 140;
const bpmNow = () => { const b = MAX_BPM ** ($("speed").value / 1000); return b < 10 ? Math.round(b * 10) / 10 : Math.round(b); };
const unitNow = () => 30000 / bpmNow();

function showSpeed() {
  const beats = MODES[current].bars.reduce((sum, bar) => sum + barLength(bar), 0);
  const sec = (LEAD + beats * unitNow()) / 1000;
  const text = `${bpmNow()} BPM, ${sec < 90 ? Math.round(sec) + " sec" : Math.round(sec / 60) + " min"}`;
  $("speedtext").textContent = text;
  $("speed").setAttribute("aria-valuetext", text);
  $("sheettext").textContent = +$("sheet").value ? $("sheet").value + "%" : "Off";
}
const barLength = bar => bar[0].split(" ").reduce((sum, tok) => sum + +(tok.split(":")[1] || 1), 0);

// Changes speed, even mid-song, without losing your place
function speedChanged() {
  showSpeed();
  if (!game) return;
  const unit = unitNow();
  retime(unit);
  game.setup.bpm = Math.min(game.setup.bpm, bpmNow());         // the slowest tempo used is what gets saved
}
function retime(unit) {
  const now = performance.now(), t = now - game.t0;
  if (t > LEAD) game.t0 = now - LEAD - (t - LEAD) * unit / game.unit;
  game.unit = unit;
  game.win = windowFor(unit);
  game.notes.forEach(n => { n.time = LEAD + n.beat * unit; });
  game.end = endOf(game.notes, unit);
  game.lastClick = Math.ceil((performance.now() - game.t0 - LEAD) / (unit * 2)) - 1;
}
const endOf = (notes, unit) => Math.max(...notes.map(n => n.time + n.dur * unit)) + 600;

// Stops the screen going to sleep during a very slow song
let awake = null;
async function keepAwake(on) {
  try {
    if (on) { const w = await navigator.wakeLock.request("screen"); if (game) awake = w; else w.release(); }
    else { awake?.release(); awake = null; }
  } catch {}
}

function start() {
  if (!connected) return setStatus("Click Connect keyboard or Use microphone first, then pick your lesson.", "bad");
  const unit = unitNow();
  const notes = buildSong(MODES[current]);
  notes.forEach(n => { n.time = LEAD + n.beat * unit; });
  game = { notes, unit, win: windowFor(unit), t0: performance.now(), began: performance.now(), wrong: 0, combo: 0, best: 0,
           msg: "", msgAt: 0, setup: { part: MODES[current].id, hands: MODES[current].hands, bpm: bpmNow() },
           end: endOf(notes, unit) };
  keepAwake(true);
  let at = 0;
  game.bars = [];                                      // where each full bar starts
  for (const bar of MODES[current].bars) { if (barLength(bar) === 6) game.bars.push(at); at += barLength(bar); }
  game.beats = at;
  game.byKey = Object.fromEntries(notes.map(n => [n.hand + "-" + n.beat, n]));
  Object.assign(game, { follow: $("follow").checked, pace: unit, slide: 0, trouble: [], hits: [], lastClick: -Infinity, comboAt: 0 });
  if (game.follow) game.t0 -= LEAD - 1500;             // no long countdown, because the song waits anyway
  bits = [];
  getAudio();
  $("panel").hidden = true;
  lock(true);
}

function lock(on) {
  ["lesson", "lessons", "progress", "today", "follow"].forEach(id => { $(id).disabled = on || coach.on; });
  $("mic").disabled = on;
  ["speed", "slower", "faster"].forEach(id => { $(id).disabled = coach.on; });
  $("play").disabled = on || !connected || coach.on;
  $("stop").disabled = !on;
  showStudent();
}

function say(text, color, pitch) { game.msg = text; game.msgPitch = pitch; game.msgColor = color; game.msgAt = performance.now(); }

function press(pitch, stamp) {
  if (!game) return;
  if (game.follow) return followPress(pitch, stamp);
  const t = stamp - game.t0;
  if (t < LEAD - Math.max(800, game.win)) return;                          // noodling during the countdown is free
  let hit = null;
  for (const n of game.notes) {
    if (n.result || n.pitch !== pitch) continue;
    const off = Math.abs(t - n.time);
    if (off <= game.win && (!hit || off < Math.abs(t - hit.time))) hit = n;
  }
  if (!hit) return wrongKey(pitch);
  hit.off = t - hit.time;
  if (Math.abs(hit.off) <= game.win * 0.45) goodKey(hit, "perfect", "Perfect!");
  else goodKey(hit, "good", hit.off < 0 ? "Good, a bit early" : "Good, a bit late");
}
function wrongKey(pitch) {
  game.wrong++;
  game.shakeAt = performance.now();
  game.combo = 0;
  const next = game.notes.find(n => !n.result);
  if (next) game.trouble.push(next.beat);
  flash[pitch] = performance.now();
  say("Oops", "#ff6b6b", pitch);
}
function goodKey(hit, result, words) {
  hit.result = result;
  hit.at = performance.now();
  game.combo++;
  game.comboAt = performance.now();
  game.hits.push({ pitch: hit.pitch, perfect: result === "perfect" });
  game.best = Math.max(game.best, game.combo);
  if (game.combo % 10 === 0) game.cheer = { text: game.combo + " in a row!", at: performance.now() };
  say(words, result === "perfect" ? "#35d07f" : "#ffc145", hit.pitch);
}

const bigStars = (n, wait) => [0, 1, 2].map(i => i < n
  ? `<span class="won" style="animation-delay:${wait + i * .3}s">★</span>` : `<span class="off">☆</span>`).join("");

function finish() {
  const g = game, total = g.notes.length;
  const count = r => g.notes.filter(n => n.result === r).length;
  const perfect = count("perfect"), good = count("good"), missed = count("miss");
  const points = perfect + good * 0.7 - g.wrong * 0.25;
  const pct = Math.max(0, Math.round(100 * points / total));
  const run = { when: Date.now(), ...g.setup, pct, stars: starsFor(pct) };
  if (g.follow) { run.follow = true; }
  const grow = growth(run, load()), trouble = [...g.trouble, ...g.notes.filter(n => n.result === "miss").map(n => n.beat)];
  const before = load().filter(r => sameSetup(r, run)).map(r => r.pct);
  const nextUp = current + 1, isLesson = current < LESSONS.length, hasNext = nextUp < LESSONS.length;
  const wasOpen = hasNext && isOpen(nextUp);
  const saved = save([...load(), run]);
  fillMenu();
  const nowOpen = isLesson && hasNext && isOpen(nextUp);
  game = null;
  lock(false);
  keepAwake(false);

  const misses = {};
  g.notes.filter(n => n.result === "miss").forEach(n => { misses[nameOf(n.pitch)] = (misses[nameOf(n.pitch)] || 0) + 1; });
  const worst = Object.entries(misses).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n, c]) => `${n} (${c})`).join(", ");
  const old = before.length ? Math.max(...before) : null;
  const compare = old === null ? "First time at this tempo!" : pct > old ? `New best! Your old best at this tempo or faster was ${old}%.` : `Your best at this tempo or faster is ${old}%.`;
  const next = STAR_AT.find(s => pct < s);
  if ($("music").checked && getAudio()) finishMusic(audio, coach.on ? grow.stars : run.stars);
  logRun(run, Math.round(100 * (perfect + good) / total));
  confetti(coach.on ? grow.stars : run.stars);
  if (coach.on) return coachAfter(run, grow, trouble, performance.now() - g.began);
  $("card").innerHTML = `<div class="result">
    <div class="stars" role="img" aria-label="${run.stars} out of 3 stars">${bigStars(run.stars, 1)}</div>
    <div class="score"><span id="count">${pct}</span>%</div>
    <p class="grow">${grow.text} <span class="plus">+${grow.points} progress</span></p>
    <p>${g.follow ? "The song waited for you, so take your time and get the notes right." : compare}</p>
    <div class="counts"><div><b>${perfect}</b>Perfect</div><div><b>${good}</b>Good</div><div><b>${missed}</b>Missed</div>
      <div><b>${g.wrong}</b>Wrong keys</div><div><b>${g.best}</b>Best streak</div></div>
    ${worst ? `<p>Notes to practice: ${worst}</p>` : ""}
    ${next ? `<p class="muted">Get ${next}% for ${run.stars + 1} star${run.stars ? "s" : ""}.</p>` : ""}
    ${saved ? "" : `<p>This browser wouldn't save the score.</p>`}
    ${nowOpen && !wasOpen ? `<p><b>Unlocked: ${titleOf(nextUp)}</b></p>` : ""}
    ${isLesson && hasNext && !nowOpen ? g.follow ? `<p>Now turn off Wait for me and get ${UNLOCK} stars to unlock the next lesson.</p>` : `<p>Get ${UNLOCK} stars to unlock the next lesson. Try sliding the tempo down.</p>` : ""}
    ${isLesson && !hasNext && run.stars >= UNLOCK ? `<p><b>You finished every lesson!</b></p>` : ""}
    <div class="row">${nowOpen ? `<button id="next">Next lesson</button>` : ""}
    <button id="again">Play again</button><button id="map">All lessons</button></div></div>`;
  $(nowOpen && run.stars >= UNLOCK ? "next" : "again").className = "main";
  $("again").onclick = start;
  const rolling = $("count"), t0 = performance.now();
  if (!calm) (function tick() {                        // roll the score up
    const f = Math.min(1, (performance.now() - t0) / 1000);
    rolling.textContent = Math.round(pct * (1 - (1 - f) ** 3));
    if (f < 1 && rolling.isConnected) requestAnimationFrame(tick);
  })();
  $("map").onclick = showIntro;
  if (nowOpen) $("next").onclick = () => { pick(nextUp); start(); };
  $("panel").hidden = false;
}
