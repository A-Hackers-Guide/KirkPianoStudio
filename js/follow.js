/* ---------- Wait for me ----------
   The song waits at each note until it's played. The tempo itself never changes. */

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
      const took = Math.max(1, stamp - game.lastStamp) / (n.beat - game.lastBeat), ratio = took / game.pace;
      game.steady = ratio > .7 && ratio < 1.4;
      if (ratio > 2) game.trouble.push(n.beat);        // a long stop to think marks a tricky spot
      game.pace = game.pace * .55 + Math.min(took, game.pace * 2) * .45;     // how fast they really play, for judging steadiness
    }
    game.lastBeat = n.beat; game.lastStamp = stamp;
    const before = game.t0;
    game.t0 = stamp - n.time;                          // the song moves to exactly where the player is...
    game.slide += game.t0 - before;                    // ...but on screen it glides there
  }
  goodKey(n, game.steady ? "perfect" : "good", game.steady ? "Steady!" : "Got it");
}

