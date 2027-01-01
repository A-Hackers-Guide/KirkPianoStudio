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
  if (!inputs.length) { held.clear(); if ((game || coach.on) && !mic) stop(); }
  updateInput();
}
function updateInput() {
  connected = !!midiNames || !!mic;
  if (connected) try { localStorage.setItem(INPUT, mic ? "mic" : "keyboard"); } catch {}
  $("mic").textContent = mic ? "Stop microphone" : "Use microphone";
  $("mic").className = mic ? "on" : "";
  $("micbar").hidden = !mic;
  if (mic) setStatus("Microphone is on. Play a note and check that the bar below moves.", "good");
  else if (midiNames) setStatus("Connected: " + midiNames, "good");
  else setStatus(midi ? "No keyboard found. Check the cable and that it's turned on, or click Use microphone." : "Click Connect keyboard or Use microphone.", midi ? "bad" : "");
  if (!game) lock(false);
}
$("mic").onclick = () => useMic();
$("micpick").onchange = async e => { const id = e.target.value; stopMic(); await useMic(id); };
// The button always shows. If it can't work here, say why and what to do.
function whyNoKeyboard() {
  if (!window.isSecureContext) return "Keyboards and microphones need a secure address. Change http:// to https:// at the start of the web address.";
  const ipad = /iPad|iPhone/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ipad ? "iPads and iPhones can't connect to a keyboard here. Click Use microphone."
    : "This browser can't connect to a keyboard. Open this page in Chrome or Edge, or click Use microphone.";
}
async function connectKeyboard() {
  if (!navigator.requestMIDIAccess) return setStatus(whyNoKeyboard(), "bad");
  try { midi = await navigator.requestMIDIAccess(); midi.onstatechange = refresh; if (mic) stopMic(); refresh(); }
  catch (err) { setStatus("Couldn't connect: " + err.message, "bad"); }
}
$("connect").onclick = connectKeyboard;

const INPUT = "piano-game-input";
async function connectLast() {
  let last = "";
  try { last = localStorage.getItem(INPUT); } catch {}
  if (last === "mic" || !navigator.requestMIDIAccess) await useMic(); else await connectKeyboard();
}
// If this browser already said yes to keyboards, connect without being asked
navigator.permissions?.query({ name: "midi" }).then(p => { if (p.state === "granted" && !mic && navigator.requestMIDIAccess) connectKeyboard(); }).catch(() => {});

function stop() {
  game = null;
  keepAwake(false);
  if (coach.on) return coachPause();
  lock(false);
  showIntro();
}
$("play").onclick = start;
const PREFS = "piano-game-settings";
function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify([$("speed").value, $("sheet").value, $("metro").checked, $("music").checked])); } catch {} }
try { const v = JSON.parse(localStorage.getItem(PREFS)); if (v) { [$("speed").value, $("sheet").value, $("metro").checked, $("music").checked] = v; } } catch {}
$("speed").oninput = speedChanged;
function stepTempo(by) {                               // exactly 1 BPM at a time
  const want = Math.max(1, Math.min(MAX_BPM, Math.round(bpmNow()) + by));
  setBpm(want);
  speedChanged();
  savePrefs();
}
$("slower").onclick = () => stepTempo(-1);
$("faster").onclick = () => stepTempo(1);
$("sheet").oninput = showSpeed;
$("follow").onchange = showSpeed;
["speed", "sheet", "metro", "music"].forEach(id => $(id).addEventListener("change", savePrefs));
$("lesson").onchange = () => pick(+$("lesson").value);
$("lessons").onclick = showIntro;
$("stop").onclick = stop;
$("progress").onclick = showProgress;
document.addEventListener("keydown", e => { if (e.key === "Escape" && (game || coach.on)) stop(); });
document.addEventListener("visibilitychange", () => { if (document.hidden && (game || coach.on)) stop(); });
