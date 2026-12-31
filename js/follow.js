/* ---------- Match my tempo ----------
   The song listens to the player instead of the other way round. It waits at each note,
   and speeds up or slows down to fit how fast they are really playing. */
const SLOWEST = 3750, FASTEST = 30000 / MAX_BPM;        // ms per small beat (8 BPM to 140 BPM)

function followGroup() {                               // the note, or notes, to play next
  const next = game.notes.find(n => !n.result);
  return next ? game.notes.filter(n => !n.result && n.beat === next.beat) : [];
}
function holdForPlayer(now) {                          // stops the song at the line until the note is played
  const [n] = followGroup();
  if (n) game.t0 += Math.max(0, now - game.t0 - n.time);
}

function followPress(pitch, stamp) {
  const group = followGroup(), n = group.find(x => x.pitch === pitch);
  if (!n) {
    if (game.lastStamp === undefined && stamp - game.t0 < LEAD - 300) return;   // warming up before the first note is free
    return wrongKey(pitch);
  }
  if (game.lastBeat !== n.beat) {
    game.steady = true;
    if (game.lastStamp !== undefined) {
      const took = Math.max(1, stamp - game.lastStamp) / (n.beat - game.lastBeat), ratio = took / game.unit;
      game.steady = ratio > .7 && ratio < 1.4;
      if (ratio > 2) game.trouble.push(n.beat);        // a long stop to think marks a tricky spot
      retime(Math.max(FASTEST, Math.min(SLOWEST, game.unit * .55 + Math.min(took, game.unit * 2) * .45)));
      $("speedtext").textContent = `Your tempo: ${Math.round(30000 / game.unit)} BPM`;
    } else game.firstStamp = stamp;
    game.lastBeat = n.beat; game.lastStamp = stamp;
    game.t0 = stamp - n.time;                          // the song jumps to exactly where the player is
  }
  goodKey(n, game.steady ? "perfect" : "good", game.steady ? "Steady!" : "Got it");
}

// The tempo they really played, from the first note to the last
function playedBpm(g) {
  const first = g.notes[0].beat, ms = (g.lastStamp - g.firstStamp) / (g.lastBeat - first);
  return ms > 0 && isFinite(ms) ? Math.max(1, Math.min(MAX_BPM, Math.round(30000 / ms))) : 1;
}
