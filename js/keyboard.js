/* ---------- Keyboard connection ---------- */
let midi = null, midiNames = "", connected = false;
const held = new Set(), flash = {}, lastPress = {};

function onMessage(e) {
  if (mic) return;                                     // the microphone is in charge, so nothing counts twice
  const [status, note, velocity] = e.data, type = status & 0xf0;
  if (type === 0x90 && velocity > 0) {
    // Some keyboards send every key press twice. Only count the first one.
    const stamp = e.timeStamp || performance.now();
    const repeat = held.has(note) || stamp - (lastPress[note] ?? -1e9) < 40;
    held.add(note);
    lastPress[note] = stamp;
    if (!repeat) press(note, stamp);
  }
  else if (type === 0x80 || type === 0x90) held.delete(note);
}
function setStatus(text, kind = "") { $("status").textContent = text; $("status").className = kind; }
function refresh() {
  const inputs = [...midi.inputs.values()].filter(i => i.state === "connected");
  inputs.forEach(i => { i.onmidimessage = onMessage; });
  midiNames = inputs.map(i => i.name).join(", ");
  if (!inputs.length) { held.clear(); if (game && !mic) stop(); }
  updateInput();
}
function updateInput() {
  connected = !!midiNames || !!mic;
  $("mic").textContent = mic ? "Stop microphone" : "Use microphone";
  $("mic").className = mic ? "on" : navigator.requestMIDIAccess ? "" : "main";
  $("micbar").hidden = !mic;
  if (mic) setStatus("Microphone is on. Play a note and check that the bar below moves.", "good");
  else if (midiNames) setStatus("Connected: " + midiNames, "good");
  else setStatus(midi ? "No keyboard found. Check the cable and that it's turned on, or click Use microphone." : "Click Connect keyboard or Use microphone.", midi ? "bad" : "");
  if (!game) lock(false);
}
$("mic").onclick = () => useMic();
$("micpick").onchange = async e => { const id = e.target.value; stopMic(); await useMic(id); };
$("connect").onclick = async () => {
  if (!navigator.requestMIDIAccess) return setStatus("Open this file in Chrome or Edge. This browser can't talk to keyboards. Or click Use microphone.", "bad");
  try { midi = await navigator.requestMIDIAccess(); midi.onstatechange = refresh; if (mic) stopMic(); refresh(); }
  catch (err) { setStatus("Couldn't connect: " + err.message, "bad"); }
};

function stop() { game = null; keepAwake(false); lock(false); showIntro(); $("panel").hidden = false; }
$("play").onclick = start;
const PREFS = "piano-game-settings";
function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify([$("speed").value, $("sheet").value, $("metro").checked, $("music").checked])); } catch {} }
try { const v = JSON.parse(localStorage.getItem(PREFS)); if (v) { [$("speed").value, $("sheet").value, $("metro").checked, $("music").checked] = v; } } catch {}
$("speed").oninput = speedChanged;
$("sheet").oninput = showSpeed;
["speed", "sheet", "metro", "music"].forEach(id => $(id).addEventListener("change", savePrefs));
$("lesson").onchange = () => pick(+$("lesson").value);
$("lessons").onclick = showIntro;
$("stop").onclick = stop;
$("progress").onclick = showProgress;
document.addEventListener("keydown", e => { if (e.key === "Escape" && game) stop(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && game) stop(); });
