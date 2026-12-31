/* ---------- Teacher page ----------
   Talks to the teacher's own Google Sheet. The key stays in this tab unless "Keep this device unlocked" is ticked.
   The passcode is checked by the sheet, never here, because anyone can read the code of a web page. */
const LOCK_AFTER = 15 * 60000;                         // lock by itself after this long with nobody using it
const $ = id => document.getElementById(id);
const KEEP = "piano-game-teacher";
let login = null, pieces = {};

const stores = () => { const out = []; for (const name of ["sessionStorage", "localStorage"]) { try { out.push(window[name]); } catch {} } return out; };
function remembered() {
  for (const s of stores()) { try { const v = JSON.parse(s.getItem(KEEP)); if (v?.key) return v; } catch {} }
  return null;
}
function remember(v, forever) {
  forget();
  const [tab, device] = stores();
  try { (forever ? device : tab)?.setItem(KEEP, JSON.stringify(v)); } catch {}
}
function forget() { for (const s of stores()) { try { s.removeItem(KEEP); } catch {} } }

function note(text, kind = "") { $("note").textContent = text; $("note").className = kind; }

async function ask(body) {
  try { return await askCloud({ key: login.key, ...body }); }
  catch (err) {
    if (!err.refused) throw new Error("Can't reach your sheet. Check the internet, then the address in js/config.js.");
    throw new Error(err.message === "Wrong key" ? "The passcode was changed. Unlock again." : err.message);
  }
}

// Runs one action with its button switched off, and shows what went wrong if it fails
async function run(button, action, done) {
  button.disabled = true;
  try { await action(); if (done) note(done, "good"); return true; }
  catch (err) { note(err.message, "bad"); return false; }
  finally { button.disabled = false; }
}

function fill(select, value) {
  select.replaceChildren(...Object.entries(pieces).map(([id, name]) => new Option(name, id, false, id === value)));
}
function progress(p, label, n, of) {
  const dots = document.createElement("span"), rest = document.createElement("i");
  dots.className = "dots"; dots.setAttribute("aria-hidden", "true");
  dots.textContent = "●".repeat(Math.min(n, of)); rest.textContent = "●".repeat(Math.max(0, of - n));
  dots.append(rest);
  p.replaceChildren(label + " ", dots, ` ${n} of ${of}`);
}

function card(s) {
  const el = $("row").content.firstElementChild.cloneNode(true), q = sel => el.querySelector(sel);
  const save = q(".save"), give = q(".give"), copy = q(".copy");
  q("h2").textContent = s.name;
  q(".prize").hidden = give.hidden = !s.prize;
  el.classList.toggle("won", s.prize);
  progress(q(".days"), "Practice days", s.days, s.daysNeeded);
  q(".last").textContent = s.doneToday ? `✓ Finished today: ${s.last.minutes} min, ${s.last.points} progress points` : s.last ? `Last finished ${new Date(s.last.day + "T12:00").toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}` : "Hasn't finished a practice yet";
  if (s.last?.tricky) q(".last").textContent += `. Tricky: ${s.last.tricky}`;
  q(".last").classList.toggle("ok", s.doneToday);
  if (s.micRuns) { q(".mic").hidden = false; q(".mic").textContent = `${s.micRuns} of these tries used the microphone, which can miss notes.`; }
  const minutes = q(".minutes"), jobs = q(".jobs"), more = q(".more");
  const read = () => [...jobs.children].map(li => ({ piece: li.querySelector("select").value, bpm: +li.querySelector("input").value }));
  const now = JSON.stringify([s.list.map(a => ({ piece: a.piece, bpm: a.bpm })), s.minutes]);
  const changed = () => { save.disabled = JSON.stringify([read(), +minutes.value]) === now; more.hidden = jobs.children.length >= 6; };
  const addJob = (piece, bpm, state = "") => {
    const li = $("job").content.firstElementChild.cloneNode(true);
    fill(li.querySelector("select"), piece);
    li.querySelector("input").value = bpm;
    li.querySelector(".state").textContent = state;
    li.querySelector(".gone").onclick = () => { li.remove(); changed(); };
    jobs.append(li);
  };
  s.list.forEach(a => addJob(a.piece, a.bpm, a.passed ? "✓ Passed" : `${a.inRow} of ${s.rowNeeded} in a row`));
  minutes.value = s.minutes;
  more.onclick = () => { const used = read().map(j => j.piece); addJob(Object.keys(pieces).find(p => !used.includes(p)), 60); changed(); };
  q(".assign").oninput = changed;
  changed();
  save.onclick = async () => {
    if ([...el.querySelectorAll(".assign input")].some(i => !i.reportValidity())) return;
    let next;
    if (await run(save, async () => { next = await ask({ a: "assign", s: s.code, list: read(), minutes: +minutes.value }); }, `Sent to ${s.name}.`)) el.replaceWith(card(next));
  };
  give.onclick = async () => {
    if (!give.dataset.sure) { give.dataset.sure = "1"; give.textContent = "Tap again to confirm"; setTimeout(() => { delete give.dataset.sure; give.textContent = "Prize given"; }, 4000); return; }
    let next;
    if (await run(give, async () => { next = await ask({ a: "given", s: s.code }); }, `${s.name}'s prize is marked given. A new week starts now.`)) el.replaceWith(card(next));
  };
  const fresh = s.link && !s.expired;
  q(".join").textContent = s.joined ? `Joined${s.nick && s.nick !== s.name ? `, plays as ${s.nick}` : ""}` : s.expired ? "The one-time link is too old" : "Hasn't joined yet";
  copy.textContent = fresh ? "Copy one-time link" : s.joined ? "New link for another computer" : "Make a new link";
  copy.onclick = async () => {
    let now = s;
    if (!fresh && !await run(copy, async () => { now = await ask({ a: "invite", s: s.code }); })) return;
    if (now !== s) el.replaceWith(card(now));
    try { await navigator.clipboard.writeText(now.link); note(`Copied ${s.name}'s one-time link. Send it only to their family.`, "good"); }
    catch { note(`${s.name}'s one-time link: ${now.link}`, "good"); }
  };
  return el;
}

async function refresh() {
  const out = await ask({ a: "students" });
  pieces = out.pieces;
  const list = out.students.sort((a, b) => b.prize - a.prize || a.name.localeCompare(b.name));
  const won = list.filter(s => s.prize).length;
  $("list").replaceChildren(...list.map(card));
  const today = list.filter(s => s.doneToday).length;
  $("summary").textContent = !list.length ? "No students yet. Add your first one below."
    : won ? `${won} of ${list.length} students earned a prize. ${today} finished practicing today.` : `${list.length} student${list.length > 1 ? "s" : ""}. No prizes waiting. ${today} finished practicing today.`;
  if (!$("newpiece").options.length) fill($("newpiece"), "opening:right");
  $("signin").hidden = true;
  $("board").hidden = $("tools").hidden = false;
}

function showSignIn() {
  login = null;
  $("list").replaceChildren();
  $("signin").hidden = false;
  $("board").hidden = $("tools").hidden = true;
}

$("signin").onsubmit = async e => {
  e.preventDefault();
  note("Checking...");
  const ok = await run($("signin").querySelector("button"), async () => {
    try { login = { key: (await askCloud({ a: "unlock", pass: $("pass").value })).key }; }
    catch (err) { throw err.refused ? err : new Error("Can't reach your sheet. Check the internet."); }
    finally { $("pass").value = ""; }
    await refresh();
  });
  if (ok) { stays = $("remember").checked; remember(login, stays); note(""); }
};
$("add").onsubmit = async e => {
  e.preventDefault();
  const name = $("newname").value.trim();
  if (await run($("add").querySelector("button"), async () => {
    await ask({ a: "assign", name, list: [{ piece: $("newpiece").value, bpm: +$("newbpm").value }] });
    $("newname").value = "";
    await refresh();
  }, `${name} is added. Copy their one-time link and send it to them.`)) $("newname").focus();
};
$("refresh").onclick = () => run($("refresh"), refresh, "Up to date.");
const lockPage = () => { forget(); showSignIn(); note("Locked."); };
$("leave").onclick = lockPage;
let used = Date.now(), stays = false;
for (const what of ["pointerdown", "keydown"]) addEventListener(what, () => { used = Date.now(); });
setInterval(() => { if (login && !stays && Date.now() - used > LOCK_AFTER) lockPage(); }, 20000);

login = CLOUD_OK ? remembered() : null;
try { stays = !!localStorage.getItem(KEEP); } catch {}
if (!CLOUD_OK) note("Paste your sheet's address into js/config.js first. See SETUP.md, Part 2.", "bad");
else if (login) { note("Loading..."); refresh().then(() => note("")).catch(err => { showSignIn(); note(err.message, "bad"); }); }
else showSignIn();
