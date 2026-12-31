/* ---------- Microphone mode ----------
   Listens for the notes the song expects. Sound is checked on this device and never recorded or sent. */
let mic = null;                                        // { stream, low, high } while listening
const MIC_LAG = 85;                                    // ms between playing a note and hearing it clearly in the numbers
const inputMode = () => mic ? "mic" : "keyboard";

async function useMic(device) {
  const media = navigator.mediaDevices?.getUserMedia;
  if (!media) return setStatus("This browser can't use the microphone here. Open the game from its https:// link.", "bad");
  if (mic) return stopMic();
  const ac = getAudio();                               // started here, while the click still counts
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { ...(device ? { deviceId: { exact: device } } : {}), echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    if (ac.state !== "running") await ac.resume();
    const src = ac.createMediaStreamSource(stream);
    const make = size => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = 0; a.minDecibels = -120; src.connect(a); return { a, db: new Float32Array(size / 2), hz: ac.sampleRate / size }; };
    mic = { stream, src, high: make(4096), low: make(8192), past: {}, heard: {}, floor: {}, guess: null, wave: new Float32Array(2048), since: performance.now(), lastSound: 0, shown: "" };
    stream.getTracks()[0].onended = stopMic;
    updateInput();
    listMics(stream.getTracks()[0].getSettings().deviceId);
  } catch (err) {
    setStatus(err.name === "NotAllowedError" ? "The microphone is blocked. Click the icon beside the web address and allow it. On a Mac, also turn on your browser in System Settings, Privacy & Security, Microphone." : "No microphone found: " + err.message, "bad");
  }
}
// Some keyboards and hubs show up as a microphone too, so let people pick the right one
async function listMics(using) {
  const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "audioinput" && d.deviceId);
  $("micpick").replaceChildren(...all.map((d, i) => new Option(d.label || "Microphone " + (i + 1), d.deviceId, false, d.deviceId === using)));
  $("micwhich").hidden = all.length < 2;
}
function showLevel(now) {
  mic.high.a.getFloatTimeDomainData(mic.wave);
  const loud = Math.max(...mic.wave.map(Math.abs)), db = 20 * Math.log10(loud + 1e-7);
  if (loud > 0.00005) mic.lastSound = now;             // a working microphone is never perfectly silent
  $("level").firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, (db + 75) / 70))})`;
  const dead = now - Math.max(mic.since, mic.lastSound) > 2500;
  const text = dead ? "No sound is coming in. Try another mic, or check that your computer lets this browser use it." : mic.shown || "Play a note";
  if ($("heard").textContent !== text) { $("heard").textContent = text; $("heard").className = dead ? "bad" : ""; }
}
function stopMic() {
  if (!mic) return;
  mic.stream.getTracks().forEach(t => t.stop());
  mic.src.disconnect();
  mic = null;
  if (game || coach.on) stop();
  updateInput();
}

// How strongly one note is sounding: its loudness, and how far it stands above its neighbours
function strength(p) {
  const f = 440 * 2 ** ((p - 69) / 12), an = f < 330 ? mic.low : mic.high;
  const at = hz => { const i = Math.round(hz / an.hz); return Math.max(an.db[i - 1], an.db[i], an.db[i + 1]); };
  const over = hz => at(hz) - (at(hz * 2 ** (-1.6 / 12)) + at(hz * 2 ** (1.6 / 12))) / 2;
  const hz = p < 50 ? 2 * f : f, own = at(hz);        // a real note is louder than the keys right beside it
  if (own < at(hz * 2 ** (1 / 12)) || own < at(hz * 2 ** (-1 / 12))) return { db: -110, peak: 0 };
  const h = [at(f), at(2 * f), at(3 * f)].map(v => Math.max(-110, v)), w = p < 50 ? [.2, .4, .4] : [.5, .3, .2];
  return { db: h[0] * w[0] + h[1] * w[1] + h[2] * w[2], peak: p < 50 ? Math.max(over(f), over(2 * f)) : over(f) };
}

function listen(now) {
  showLevel(now);
  mic.low.a.getFloatFrequencyData(mic.low.db);
  mic.high.a.getFloatFrequencyData(mic.high.db);
  const t = game ? now - MIC_LAG - game.t0 : 0, all = {};
  let loud = null;
  for (let p = 36; p <= 84; p++) {
    const s = all[p] = strength(p), past = mic.past[p] ??= [];
    past.push([now, s.db]);
    while (past[0][0] < now - 220) past.shift();
    const before = past.filter(x => x[0] < now - 45).map(x => x[1]);
    s.rise = before.length ? s.db - Math.min(...before) : 0;
    // Learn how quiet this room and microphone are, separately for each note
    if (s.db > -110) { const f = mic.floor[p] ??= s.db; mic.floor[p] = s.db < f ? f + (s.db - f) * .2 : f + .02; }
    s.on = s.db > Math.max(-104, (mic.floor[p] ?? -104) + 12) && s.peak > 8 && s.rise > 7;
    if (s.on && (!loud || s.db > all[loud].db)) loud = p;
  }
  if (loud) mic.shown = "Heard " + nameOf(loud);
  if (!game) return;
  const hear = p => { mic.heard[p] = now; press(p, now - MIC_LAG); };
  if (game.follow) followGroup().forEach(n => { if (game && all[n.pitch].on && now - (mic.heard[n.pitch] ?? -1e9) > 130) hear(n.pitch); });
  else for (const n of game.notes) {
    if (n.time > t + game.win) break;
    if (!n.result && Math.abs(t - n.time) <= game.win && all[n.pitch].on && now - (mic.heard[n.pitch] ?? -1e9) > 130) hear(n.pitch);
  }
  // Wrong notes: only for one hand at a time, and only when the note is clear and steady
  if (MODES[current].hands === "both" || !game) return;
  const related = p => Object.entries(mic.heard).some(([q, at]) => now - at < 450 && [0, 1, 12, 19, 24].includes(Math.abs(p - q)));
  if (loud && !related(loud)) {
    if (mic.guess?.p !== loud) mic.guess = { p: loud, at: now };
    else if (now - mic.guess.at > 70) { hear(loud); mic.guess = null; }
  } else mic.guess = null;
}
