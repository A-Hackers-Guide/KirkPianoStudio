/* A pretend Google Sheet, so cloud/Code.gs can be tested without Google. */
const fs = require("fs"), vm = require("vm"), crypto = require("crypto"), path = require("path");

module.exports = function fakeSheet(start = "2027-01-04T20:00:00Z") {
  let now = Date.parse(start), count = 0;
  class FakeDate extends Date {
    constructor(...a) { a.length ? super(...a) : super(now); }
    static now() { return now; }
  }
  const tabs = {}, props = { GAME: "https://example.github.io/piano-game/", KEY: "test-key" };
  const makeTab = () => {
    const g = [];
    return {
      g, getMaxRows: () => 1000, setFrozenRows() {}, appendRow: r => g.push(r.map(String)),
      getDataRange: () => ({ getDisplayValues: () => g.map(r => r.map(x => x ?? "")) }),
      getRange(r, c) {
        const put = (i, j, v) => { (g[r - 1 + i] ??= [])[c - 1 + j] = String(v); };
        const o = { setNumberFormat: () => o, setFontWeight: () => o, setDataValidation: () => o,
          setValue: v => (put(0, 0, v), o), setValues: v => (v.forEach((row, i) => row.forEach((x, j) => put(i, j, x))), o) };
        return o;
      },
    };
  };
  const pacific = d => new Date(d - 8 * 36e5).toISOString().slice(0, 10);
  const ctx = {
    Date: FakeDate,
    SpreadsheetApp: { getActive: () => ({ getSheetByName: n => tabs[n], insertSheet: n => tabs[n] = makeTab() }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => { props[k] = v; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: text => ({ text, setMimeType() { return this; } }) },
    Utilities: { getUuid: () => crypto.randomUUID(), formatDate: pacific },
    Session: { getScriptTimeZone: () => "" },
    ScriptApp: { getService: () => ({ getUrl: () => "https://script.google.com/macros/s/TEST-ID/exec" }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../cloud/Code.gs"), "utf8"), ctx);
  vm.runInContext('makeTab("Students", STUDENT_COLS); makeTab("Runs", RUN_COLS);', ctx);
  const post = body => { now += 1000; return JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text); };
  const day = () => pacific(now);
  return {
    post, tabs, day, skipDays: n => { now += n * 864e5; },
    teacher: body => post({ key: "test-key", ...body }),
    play: (code, more = {}) => post({ a: "run", s: code, id: "run-" + String(count++).padStart(6, "0"), day: day(), piece: "opening:right", bpm: 60, score: 85, hit: 90, input: "keyboard", ...more }),
  };
};
