/* ---------- Sound: metronome and finish music, all made in code ---------- */
let audio = null;
function getAudio() {
  try { audio ??= new AudioContext(); if (audio.state === "suspended") audio.resume(); } catch {}
  return audio;
}

function click(when, accent) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = "triangle"; o.frequency.value = mic ? (accent ? 7000 : 5600) : accent ? 1760 : 1175;   // too high for mic mode to mistake for a note
  g.gain.setValueAtTime(accent ? 0.5 : 0.28, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.06);
  o.connect(g).connect(audio.destination);
  o.start(when); o.stop(when + 0.07);
}

// Lines clicks up with the song. Books each one slightly early so it lands exactly on the beat.
function runMetronome(t) {
  if (!audio || game.follow) return;                   // no clicks when the song is following the player
  const step = game.unit * 2, ahead = 120;             // one click per eighth note
  const k = Math.ceil((t - LEAD) / step);
  const wait = LEAD + k * step - t, beat = k * 2;
  if (wait > ahead || k <= game.lastClick || LEAD + k * step < 0 || beat >= game.beats) return;
  game.lastClick = k;
  if (!$("metro").checked) return;
  const accent = beat < 0 ? (beat - game.bars[0]) % 6 === 0 : game.bars.includes(beat);
  click(audio.currentTime + Math.max(0, wait) / 1000, accent);
}

function finishMusic(ac, stars) {
  const t0 = ac.currentTime + 0.03, hz = m => 440 * 2 ** ((m - 69) / 12);
  const out = ac.createDynamicsCompressor(), vol = ac.createGain();
  vol.gain.value = 0.55; out.connect(vol).connect(ac.destination);
  const echo = ac.createConvolver(), wet = ac.createGain(), len = ac.sampleRate * 2.2 | 0;
  const room = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
  echo.buffer = room; wet.gain.value = 0.22; echo.connect(wet).connect(out);
  const env = (at, peak, dur) => {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out); g.connect(echo); return g;
  };
  const tone = (m, at, dur, peak, type, detune = 0) => {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = hz(m); o.detune.value = detune;
    o.connect(env(at, peak, dur)); o.start(at); o.stop(at + dur);
  };
  const chord = (notes, at, dur, peak) => {            // wide, bright synth chord
    const f = ac.createBiquadFilter(); f.type = "lowpass"; f.Q.value = 3;
    f.frequency.setValueAtTime(5200, at); f.frequency.exponentialRampToValueAtTime(700, at + dur);
    f.connect(env(at, peak, dur));
    for (const m of notes) for (const d of [-9, 0, 9]) { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(m); o.detune.value = d; o.connect(f); o.start(at); o.stop(at + dur); }
  };
  const boom = at => { const o = ac.createOscillator(); o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.18); o.connect(env(at, 0.9, 0.4)); o.start(at); o.stop(at + 0.4); };
  const sweep = (at, dur) => {                         // rising whoosh
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = room; f.type = "bandpass"; f.Q.value = 1.5; f.frequency.setValueAtTime(300, at); f.frequency.exponentialRampToValueAtTime(7000, at + dur);
    g.gain.setValueAtTime(0.001, at); g.gain.exponentialRampToValueAtTime(0.5, at + dur); g.gain.linearRampToValueAtTime(0, at + dur + 0.03);
    s.connect(f).connect(g).connect(out); s.start(at); s.stop(at + dur + 0.05);
  };
  if (!stars) { tone(64, t0, 0.5, 0.3, "triangle"); tone(60, t0 + 0.2, 0.5, 0.3, "triangle"); tone(57, t0 + 0.4, 1.1, 0.35, "triangle"); return; }
  sweep(t0, 0.42);
  const hit = t0 + 0.42;
  boom(hit); chord([53, 60, 65, 69], hit, 0.32, 0.12);                       // F
  boom(hit + 0.3); chord([55, 62, 67, 71], hit + 0.3, 0.32, 0.12);           // G
  boom(hit + 0.6); chord([45, 57, 64, 69, 73], hit + 0.6, 2.3, 0.13);        // A major, a bright ending for a song in A minor
  for (let i = 0; i < stars; i++) { const at = hit + 0.6 + i * 0.3; tone(81 + [0, 4, 7][i], at, 0.9, 0.22, "sine"); tone(93 + [0, 4, 7][i], at, 0.5, 0.08, "sine"); }
  if (stars === 3) [69, 73, 76, 81, 85, 88, 93, 97, 100, 105].forEach((m, i) => tone(m, hit + 1.45 + i * 0.055, 0.6, 0.12, "triangle"));
}
