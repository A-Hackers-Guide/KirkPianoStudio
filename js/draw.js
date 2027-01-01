/* ---------- Drawing ---------- */
const ctx = $("c").getContext("2d"), fx = $("fx").getContext("2d");
let last = performance.now();

function fit(canvas, c, W, H, dpr) {
  const w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);
}

function draw() {
  requestAnimationFrame(draw);
  const now = performance.now(), dt = Math.min(.05, (now - last) / 1000), dpr = devicePixelRatio || 1;
  last = now;
  const W = $("stage").clientWidth, H = $("stage").clientHeight;
  fit($("c"), ctx, W, H, dpr); fit($("fx"), fx, W, H, dpr);

  const hands = MODES[current].hands, lo = hands === "right" ? 55 : 36, hi = hands === "left" ? 64 : 79;   // piano range shown
  const pos = {};
  let whites = 0;
  for (let n = lo; n <= hi; n++) if (!isBlack(n)) whites++;
  const kw = W / whites;
  let i = 0;
  for (let n = lo; n <= hi; n++) pos[n] = isBlack(n) ? { x: i * kw - kw * 0.31, w: kw * 0.62 } : { x: i++ * kw, w: kw };
  const keyH = Math.min(150, H * 0.26), line = H - keyH, mid = n => pos[n].x + pos[n].w / 2;
  const show = +$("sheet").value, top = show ? line * (.18 + .82 * show / 100) : 0;       // sheet music takes the space above this
  if (game?.follow) holdForPlayer(now);
  const t = game ? now - game.t0 : 0, beat = game ? (t - LEAD) / game.unit : 0;
  if (game) game.slide *= Math.exp(-dt * 14);           // smooths out jumps when the song follows the player
  const seen = t + (game?.slide || 0), seenBeat = game ? (seen - LEAD) / game.unit : 0;
  if (game) runMetronome(t);
  if (mic) listen(now);

  // the sky behind everything, and faint lanes
  const pulse = game && !calm && beat > -8 ? (1 - ((beat % 2 + 2) % 2) / 2) ** 2 : 0;
  drawBackground(W, top, line, now, dt, pulse);
  ctx.fillStyle = "rgba(255,255,255,.045)";
  for (let n = lo; n <= hi; n++) if (!isBlack(n)) ctx.fillRect(pos[n].x, top, 1, line - top);

  const glow = new Set();
  if (game) {
    const space = line - top, speed = space / Math.max(2600, game.unit * 5);   // always shows at least 5 small beats ahead
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, W, space); ctx.clip();
    for (const b of game.bars) { const y = line - (LEAD + b * game.unit - seen) * speed; if (y > top && y < line) { ctx.fillStyle = "rgba(255,255,255,.13)"; ctx.fillRect(0, y, W, 1); } }
    for (const n of held) if (pos[n]) {
      const beam = ctx.createLinearGradient(0, line, 0, top);
      beam.addColorStop(0, "rgba(53,208,127,.45)"); beam.addColorStop(1, "rgba(53,208,127,0)");
      ctx.fillStyle = beam; ctx.fillRect(pos[n].x, top, pos[n].w, space);
    }
    ctx.textAlign = "center";
    for (const n of game.notes) {
      if (!game.follow && !n.result && t > n.time + game.win) { n.result = "miss"; game.combo = 0; say("Missed " + nameOf(n.pitch), "#ff6b6b", n.pitch); }
      let bottom = line - (n.time - seen) * speed; const h = Math.max(24, n.dur * game.unit * speed - 4), p = pos[n.pitch];
      if (bottom < top || bottom - h > line) continue;
      if (!n.result && !calm) {                        // a comet tail above each note
        const tail = ctx.createLinearGradient(0, bottom - h - 70, 0, bottom - h + 8), c = n.hand ? "#5aa9ff" : ACCENT;
        tail.addColorStop(0, rgba(c, 0)); tail.addColorStop(1, rgba(c, .32));
        ctx.fillStyle = tail; ctx.fillRect(p.x + p.w * .18, bottom - h - 70, p.w * .64, 78);
      }
      const near = Math.max(0, 1 - Math.abs(n.time - t) / 900);
      ctx.fillStyle = n.result === "miss" ? "#6b3238" : n.result ? "#35d07f" : n.hand ? "#5aa9ff" : ACCENT;
      ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = n.result === "miss" ? 0 : (6 + near * 20) * dpr;
      ctx.beginPath(); ctx.roundRect(p.x + 2, bottom - h, p.w - 4, h, 7); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.roundRect(p.x + 5, bottom - h + 3, p.w - 10, 3, 2); ctx.fill();
      ctx.fillStyle = "#14161f"; ctx.font = `700 ${Math.max(10, Math.min(17, p.w * 0.5))}px system-ui`;
      ctx.fillText(NAMES[n.pitch % 12], p.x + p.w / 2, bottom - 7);
    }
    // each hit note pops outward and fades
    for (const n of game.notes) {
      const a = n.at ? (now - n.at) / 260 : 1, p = pos[n.pitch];
      if (a >= 1 || calm) continue;
      const g = a * 26;
      ctx.globalAlpha = (1 - a) * .8; ctx.strokeStyle = "#b8ffd6"; ctx.lineWidth = 3 * (1 - a) + .5;
      ctx.beginPath(); ctx.roundRect(p.x - g, line - 32 - g, p.w + g * 2, 32 + g * 2, 9); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    const next = game.notes.find(n => !n.result);
    if (next) game.notes.forEach(n => { if (!n.result && n.beat === next.beat) glow.add(n.pitch); });
    // a ring closes in on the next key as its note arrives
    if (next && next.time - seen < 1200 && !calm) for (const k of glow) {
      const a = Math.max(0, (next.time - seen) / 1200), r = 14 + a * 34;
      ctx.globalAlpha = 1 - a * .85; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(mid(k), line - 2, r, r * .42, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }

  if (show) {
    drawSheet(W, top, seenBeat, now);
    const shade = ctx.createLinearGradient(0, top, 0, top + 14);
    shade.addColorStop(0, "rgba(0,0,0,.5)"); shade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = shade; ctx.fillRect(0, top, W, Math.min(14, line - top));
  }

  // keys (the next one glows, and they shiver on a wrong note)
  const since = game?.shakeAt ? now - game.shakeAt : 999, shiver = since < 220 && !calm ? Math.sin(since / 14) * 4 * (1 - since / 220) : 0;
  ctx.save(); ctx.translate(shiver, 0);
  for (const black of [false, true]) for (let n = lo; n <= hi; n++) {
    if (isBlack(n) !== black) continue;
    const bad = now - (flash[n] || -1e9) < 300, h = black ? keyH * 0.62 : keyH, down = held.has(n) ? 3 : 0;
    ctx.fillStyle = bad ? "#ff6b6b" : held.has(n) ? "#35d07f" : glow.has(n) ? ACCENT : black ? "#1b1b1f" : "#f4f1e8";
    ctx.beginPath(); ctx.roundRect(pos[n].x + .5, line + down, pos[n].w - 1.5, h - down, [0, 0, 5, 5]); ctx.fill();
    if (black && !held.has(n) && !glow.has(n) && !bad) { ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(pos[n].x + 3, line, pos[n].w - 7, h - 8); }
    if (n === 60) { ctx.fillStyle = "#666"; ctx.textAlign = "center"; ctx.font = "11px system-ui"; ctx.fillText("Mid C", pos[n].x + kw / 2, H - 8); }
  }
  ctx.restore();
  ctx.save(); ctx.shadowColor = ACCENT; ctx.shadowBlur = (8 + pulse * 18) * dpr; ctx.fillStyle = "#ffe3a8"; ctx.fillRect(0, line - 3, W, 3); ctx.restore();

  // hits, words, countdown (on the top layer)
  if (game) {
    for (const h of game.hits.splice(0)) burst(mid(h.pitch), line, h.perfect ? "#35d07f" : ACCENT, h.perfect ? 22 : 10);
    fx.textAlign = "center";
    const wait = LEAD - t, label = (text, x, y, size, color) => {
      fx.font = `800 ${size}px system-ui`; fx.lineWidth = 6; fx.lineJoin = "round"; fx.strokeStyle = "rgba(8,10,19,.85)";
      fx.strokeText(text, x, y); fx.fillStyle = color; fx.fillText(text, x, y);
    };
    if (wait > 0) {
      const s = Math.ceil(wait / 1000), f = 1 - (wait / 1000) % 1;
      fx.globalAlpha = Math.min(1, 2 * (1 - f) + .1);
      label(s > 3 ? "Ready" : s, W / 2, line * .5 + 30, calm ? 80 : 120 - 45 * f, "#f4f1e8");
    }
    const age = (now - game.msgAt) / 700;
    if (age < 1 && game.msg) {
      const x = pos[game.msgPitch] ? Math.max(90, Math.min(W - 90, mid(game.msgPitch))) : W / 2;
      fx.globalAlpha = 1 - age ** 3;
      label(game.msg, x, line - 22 - (calm ? 0 : age * 38), 24, game.msgColor);
    }
    fx.globalAlpha = 1;
    if (game.combo >= 3) {
      const pop = calm ? 0 : Math.max(0, 1 - (now - game.comboAt) / 200);
      fx.textAlign = "left"; label(game.combo + " in a row", 16, line - 16, 20 + pop * 8, game.combo >= 20 ? "#ff7a59" : ACCENT);
    }
    fx.fillStyle = "rgba(255,255,255,.14)"; fx.fillRect(0, 0, W, 4);
    fx.fillStyle = ACCENT; fx.fillRect(0, 0, W * Math.max(0, Math.min(1, beat / game.beats)), 4);
    if (game.cheer) {                                  // every 10 in a row
      const a = (now - game.cheer.at) / 1100;
      if (a < .05 && !game.cheer.done) { game.cheer.done = true; for (const x of [.2, .5, .8]) burst(W * x, line, [ACCENT, "#35d07f", "#5aa9ff"][Math.round(x * 3) % 3], 26); }
      if (a < 1) {
        const size = calm ? 44 : 30 + 26 * Math.min(1, a * 6) + Math.sin(Math.min(1, a * 4) * Math.PI) * 14;
        fx.globalAlpha = 1 - a ** 4; fx.textAlign = "center";
        label(game.cheer.text, W / 2, top + (line - top) * .4, size, "#fff"); fx.globalAlpha = 1;
      }
    }
  }
  beams = beams.filter(b => now - b.at < 420);
  for (const b of beams) {                             // a flash of light up the lane
    const a = (now - b.at) / 420, w = kw * (.5 + a * .5), shine = fx.createLinearGradient(0, line, 0, top);
    shine.addColorStop(0, rgba(b.color, .5 * (1 - a))); shine.addColorStop(1, rgba(b.color, 0));
    fx.fillStyle = shine; fx.fillRect(b.x - w / 2, top, w, line - top);
  }

  rings = rings.filter(r => now - r.at < 350);
  for (const r of rings) { const a = (now - r.at) / 350; fx.globalAlpha = 1 - a; fx.strokeStyle = r.color; fx.lineWidth = 3; fx.beginPath(); fx.ellipse(r.x, r.y, 12 + a * 60, 5 + a * 20, 0, 0, 7); fx.stroke(); }
  bits = bits.filter(b => (b.age += dt) < b.life);
  for (const b of bits) {
    b.vy += b.g * dt; if (b.drag) { b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    fx.globalAlpha = Math.min(1, (b.life - b.age) * 2.5); fx.fillStyle = b.color;
    if (b.paper) { fx.save(); fx.translate(b.x, b.y); fx.rotate(b.age * b.spin); fx.scale(1, Math.cos(b.age * b.spin * 1.4)); fx.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * .66); fx.restore(); }
    else if (b.star) {                                 // four-pointed sparkles
      fx.save(); fx.translate(b.x, b.y); fx.rotate(b.age * b.spin); fx.beginPath();
      for (let k = 0; k < 8; k++) { const r = k % 2 ? b.size * .7 : b.size * 2.4; fx.lineTo(Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r); }
      fx.fill(); fx.restore();
    } else { fx.beginPath(); fx.arc(b.x, b.y, b.size, 0, 7); fx.fill(); }
  }
  fx.globalAlpha = 1;
  if (game && t > game.end) finish();
}
