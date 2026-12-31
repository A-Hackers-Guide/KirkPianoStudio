/* Piano Game cloud: runs inside a Google Sheet that the teacher owns.
   Students join with a one-time code, then send practice results. They can't read the sheet or see each other.
   Setup steps are in SETUP.md. */

const PRACTICE_DAYS = 5;        // days of practice needed...
const DAY_WINDOW = 7;           // ...within this many days
const PASS_SCORE = 80;          // percent
const PASS_IN_A_ROW = 3;        // runs in a row, at the assigned tempo or faster
const MIN_NOTES_HIT = 30;       // a run only counts as practice if at least this % of notes were hit

const INVITE_DAYS = 14;         // an unused code stops working after this many days

const PIECES = {
  "opening:right": "Opening, right hand",
  "opening:both": "Opening, both hands",
  "L9:right": "The middle, right hand",
  "L10:both": "The middle, both hands",
  "whole:right": "Whole theme, right hand",
  "whole:both": "Whole theme, both hands",
};
const STUDENT_COLS = ["Private id (don't share)", "Name", "Piece", "Tempo (BPM)", "Assigned", "Prize earned", "Prize given", "One-time link", "Link made", "Joined", "Nickname", "Color", "Icon"];
const COLORS = ["gold", "coral", "pink", "purple", "silver"];
const ICONS = ["🎹", "🎵", "🚀", "🐯", "🦄", "🐉", "⚽", "🌈"];
const RUN_COLS = ["When", "Day", "Code", "Piece", "Tempo (BPM)", "Score %", "Notes hit %", "Input", "Run id"];

/* ---------- The menu in the sheet ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu("Piano Game")
    .addItem("1. Set up", "setUp")
    .addItem("Add a student", "addStudent")
    .addItem("New one-time link (click a student first)", "newLink")
    .addItem("Mark prize given (click a student first)", "markGiven")
    .addItem("Show the teacher key", "showKey")
    .addToUi();
}

function setUp() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  makeTab("Students", STUDENT_COLS);
  makeTab("Runs", RUN_COLS);
  const names = Object.values(PIECES);
  tab("Students").getRange("C2:C500").setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(names).build());
  if (!props.getProperty("KEY")) props.setProperty("KEY", randomCode(24));
  const a = ui.prompt("Where is the game?", "Paste the game's web address, starting with https://", ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const url = a.getResponseText().trim().split(/[?#]/)[0].replace(/\/*(index\.html)?\/*$/, "") + "/";
  if (!/^https:\/\//.test(url)) return ui.alert("That address needs to start with https://. Run Set up again.");
  props.setProperty("GAME", url);
  students().filter(s => s.link).forEach(s => tab("Students").getRange(s.row, 8).setValue(url + "login/#" + s.invite));
  ui.alert("All set. Next, choose Add a student.");
}

function addStudent() {
  const ui = SpreadsheetApp.getUi();
  if (!PropertiesService.getScriptProperties().getProperty("GAME")) return ui.alert("Run Set up first.");
  const a = ui.prompt("Add a student", "First name or nickname only:", ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK || !a.getResponseText().trim()) return;
  const s = assign({ name: a.getResponseText(), piece: "opening:right", bpm: 60 });
  ui.alert(s.name + " is added", "Send them this one-time link:\n\n" + s.link + "\n\nIt stops working once they join, or after " + INVITE_DAYS + " days. Change their piece and tempo in the Students tab.", ui.ButtonSet.OK);
}

function clicked() {
  const range = SpreadsheetApp.getActiveRange();
  const s = range.getSheet().getName() === "Students" && students().find(x => x.row === range.getRow());
  if (!s) SpreadsheetApp.getUi().alert("Click a student's row in the Students tab first.");
  return s;
}
function markGiven() { const s = clicked(); if (s) given(s.code); }
function newLink() {
  const s = clicked();
  if (s) SpreadsheetApp.getUi().alert("New one-time link for " + s.name, invite(s.code).link, SpreadsheetApp.getUi().ButtonSet.OK);
}

function showKey() {
  const ui = SpreadsheetApp.getUi();
  ui.alert("For the teacher page and Cadenza. Keep it private.", "Key:\n" + PropertiesService.getScriptProperties().getProperty("KEY"), ui.ButtonSet.OK);
}

/* ---------- Requests from the game and from Cadenza ---------- */
function doGet() { return reply({ ok: true, app: "piano-game" }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const q = JSON.parse(e.postData.contents);
    if (q.a === "me") return reply(statusOf(find(q.s)));
    if (q.a === "run") return reply(addRun(q));
    if (q.a === "check") { invited(q.invite); return reply({ ok: true }); }
    if (q.a === "claim") return reply(claim(q));
    if (["students", "assign", "given", "invite"].includes(q.a)) {
      const key = PropertiesService.getScriptProperties().getProperty("KEY");
      if (!key || q.key !== key) throw new Error("Wrong key");
      if (q.a === "assign") return reply(assign(q));
      if (q.a === "given") return reply(given(q.s));
      if (q.a === "invite") return reply(invite(q.s));
      const all = runs();
      return reply({ ok: true, pieces: PIECES, students: students().map(s => forTeacher(s, all)) });
    }
    throw new Error("Unknown request");
  } catch (err) {
    return reply({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function addRun(q) {
  const s = find(q.s), num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
  if (!/^[\w-]{8,40}$/.test(q.id || "")) throw new Error("Bad run");
  let all = runs();
  if (!all.some(r => r.id === q.id)) {               // a resend is never counted twice
    const today = dayOf(new Date()), age = daysBetween(q.day, today);
    const piece = /^\w{1,12}:(right|left|both)$/.test(q.piece || "") ? q.piece : "other";
    const day = age >= -1 && age <= 7 ? q.day : today;
    tab("Runs").appendRow([new Date().toISOString(), day, s.code, piece, num(q.bpm, 1, 400), num(q.score, 0, 100), num(q.hit, 0, 100), q.input === "mic" ? "mic" : "keyboard", q.id]);
    all = runs();
  }
  const st = statusOf(s, all);
  if (st.earnedNow && !s.earned) { tab("Students").getRange(s.row, 6).setValue(new Date().toISOString()); st.prize = true; }
  return st;
}

function assign(q) {
  if (!PIECES[q.piece]) throw new Error("Unknown piece");
  const bpm = Math.round(Number(q.bpm));
  if (!(bpm >= 1 && bpm <= 140)) throw new Error("Tempo must be 1 to 140");
  const now = new Date().toISOString();
  if (q.s) {
    const s = find(q.s);
    tab("Students").getRange(s.row, 3, 1, 3).setValues([[PIECES[q.piece], bpm, now]]);
  } else {
    const name = clean(q.name, 40);
    if (!name) throw new Error("Name is missing");
    q.s = randomCode(24);
    tab("Students").appendRow([q.s, name, PIECES[q.piece], bpm, now, "", "", newInvite(), now, "", "", "", ""]);
  }
  return forTeacher(find(q.s));
}

/* ---------- One-time codes, like student.423-K7QM ---------- */
function newInvite() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", game = PropertiesService.getScriptProperties().getProperty("GAME");
  if (!game) throw new Error("Run Set up in the sheet first");
  const used = students().map(s => s.invite);
  for (;;) {
    const r = randomCode(12).match(/../g).map(h => parseInt(h, 16));     // six random numbers, 0 to 255
    const code = "student." + (100 + (r[0] * 256 + r[1]) % 900) + "-" + r.slice(2).map(n => letters[n % letters.length]).join("");
    if (!used.includes(code)) return game + "login/#" + code;
  }
}
function invited(code) {
  const s = students().find(x => x.invite && x.invite === code);
  if (!s) throw new Error("That code isn't right, or it was already used. Ask your teacher for a new one.");
  if (Date.now() - Date.parse(s.made) > INVITE_DAYS * 864e5) throw new Error("That code is too old. Ask your teacher for a new one.");
  return s;
}
function claim(q) {
  const s = invited(q.invite), nick = clean(q.nick, 20) || s.name.slice(0, 20);
  tab("Students").getRange(s.row, 8, 1, 6).setValues([["", "", new Date().toISOString(), nick, COLORS.includes(q.color) ? q.color : COLORS[0], ICONS.includes(q.icon) ? q.icon : ICONS[0]]]);
  return Object.assign(statusOf(find(s.code)), { code: s.code });
}
function invite(id) {                                  // for a new computer: the student keeps all their progress
  const s = find(id);
  tab("Students").getRange(s.row, 8, 1, 2).setValues([[newInvite(), new Date().toISOString()]]);
  return forTeacher(find(id));
}
const forTeacher = (s, all) => Object.assign(statusOf(s, all), { name: s.name, nick: s.nick, code: s.code, link: s.link, joined: !!s.joined,
  expired: !!s.link && Date.now() - Date.parse(s.made) > INVITE_DAYS * 864e5 });

function given(code) {
  const s = find(code);
  tab("Students").getRange(s.row, 6, 1, 2).setValues([["", new Date().toISOString()]]);
  return forTeacher(find(code));
}

/* ---------- The prize rule ---------- */
function statusOf(s, all) {
  const mine = (all || runs()).filter(r => r.code === s.code), today = dayOf(new Date());
  const givenDay = s.given ? dayOf(new Date(s.given)) : "", since = [s.assigned, s.given].sort().pop();
  const days = [...new Set(mine.filter(r => r.hit >= MIN_NOTES_HIT && r.day > givenDay && daysBetween(r.day, today) < DAY_WINDOW).map(r => r.day))].sort();
  let row = 0, best = 0, mic = 0;
  mine.filter(r => r.piece === s.piece && r.bpm >= s.bpm && r.when > since).forEach(r => {
    row = r.score >= PASS_SCORE ? row + 1 : 0;       // slower runs are practice: they don't add to the row or break it
    best = Math.max(best, row);
    if (r.input === "mic") mic++;
  });
  const passed = best >= PASS_IN_A_ROW;
  return { ok: true, name: s.nick || s.name, color: s.color || COLORS[0], icon: s.icon || ICONS[0], piece: s.piece, pieceName: PIECES[s.piece] || "", bpm: s.bpm,
    days: days.length, daysNeeded: PRACTICE_DAYS, inRow: passed ? PASS_IN_A_ROW : row, rowNeeded: PASS_IN_A_ROW, pass: PASS_SCORE,
    passed, earnedNow: passed && days.length >= PRACTICE_DAYS, prize: !!s.earned, micRuns: mic, runs: mine.length };
}

/* ---------- Reading the sheet ---------- */
const tab = name => SpreadsheetApp.getActive().getSheetByName(name);
function makeTab(name, cols) {
  const t = tab(name) || SpreadsheetApp.getActive().insertSheet(name);
  t.getRange(1, 1, t.getMaxRows(), cols.length).setNumberFormat("@");     // plain text, so dates stay as written
  t.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold");
  t.setFrozenRows(1);
}
const rows = name => { const v = tab(name).getDataRange().getDisplayValues(); return v.slice(1).map((r, i) => ({ r, row: i + 2 })).filter(x => x.r[0]); };
function students() {
  const idOf = n => Object.keys(PIECES).find(k => PIECES[k] === n) || "";
  return rows("Students").map(({ r, row }) => ({ row, code: r[0], name: r[1], piece: idOf(r[2]), bpm: Number(r[3]) || 60, assigned: r[4], earned: r[5], given: r[6], link: r[7], invite: (r[7] || "").split("#")[1] || "", made: r[8], joined: r[9], nick: r[10], color: r[11], icon: r[12] }));
}
function runs() {
  return rows("Runs").map(({ r }) => ({ when: r[0], day: r[1], code: r[2], piece: r[3], bpm: Number(r[4]), score: Number(r[5]), hit: Number(r[6]), input: r[7], id: r[8] }));
}
function find(code) {
  const s = students().find(x => x.code === code);
  if (!s) throw new Error("Unknown student");
  return s;
}

/* ---------- Small helpers ---------- */
const reply = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
// a leading = + - or @ would turn typed text into a spreadsheet formula
const clean = (v, max) => String(v || "").trim().replace(/^[=+\-@\s]+/, "").slice(0, max);
const dayOf = d => Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
const daysBetween = (a, b) => /^\d{4}-\d\d-\d\d$/.test(a) ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : NaN;
function randomCode(n) {
  let s = "";
  while (s.length < n) s += Utilities.getUuid().replace(/-/g, "");
  return s.slice(0, n);
}
