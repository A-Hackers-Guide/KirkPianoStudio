/* ---------- Microphone mode ----------
   Listens for the notes the song expects. Sound is checked on this device and never recorded or sent. */
let mic = null;                                        // { stream, low, high } while listening
const MIC_LAG = 85;                                    // ms between playing a note and hearing it clearly in the numbers
const inputMode = () => mic ? "mic" : "keyboard";

async function useMic() {
  const media = navigator.mediaDevices?.getUserMedia;
  if (!media) return setStatus("This browser can't use the microphone here. Open the game from its https:// link.", "bad");
  if (mic) return stopMic();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const ac = getAudio(), src = ac.createMediaStreamSource(stream);
    const make = size => { const a = ac.createAnalyser(); a.fftSize = size; a.smoothingTimeConstant = 0; a.minDecibels = -120; src.connect(a); return { a, db: new Float32Array(size / 2), hz: ac.sampleRate / size }; };
    mic = { stream, src, high: make(4096), low: make(8192), past: {}, heard: {}, guess: null };
    stream.getTracks()[0].onended = stopMic;
    updateInput();
  } catch (err) {
    setStatus(err.name === "NotAllowedError" ? "The microphone is blocked. Allow it for this page, then try again." : "No microphone found: " + err.message, "bad");
  }
}
function stopMic() {
  if (!mic) return;
  mic.stream.getTracks().forEach(t => t.stop());
  mic.src.disconnect();
  mic = null;
  if (game) stop();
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
  if (!mic || !game) return;
  mic.low.a.getFloatFrequencyData(mic.low.db);
  mic.high.a.getFloatFrequencyData(mic.high.db);
  const t = now - MIC_LAG - game.t0, all = {};
  let loud = null;
  for (let p = 36; p <= 84; p++) {
    const s = all[p] = strength(p), past = mic.past[p] ??= [];
    past.push([now, s.db]);
    while (past[0][0] < now - 220) past.shift();
    const before = past.filter(x => x[0] < now - 45).map(x => x[1]);
    s.rise = before.length ? s.db - Math.min(...before) : 0;
    s.on = s.db > -78 && s.peak > 8 && s.rise > 7;
    if (s.on && (!loud || s.db > all[loud].db)) loud = p;
  }
  const hear = p => { mic.heard[p] = now; press(p, now - MIC_LAG); };
  for (const n of game.notes) {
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
