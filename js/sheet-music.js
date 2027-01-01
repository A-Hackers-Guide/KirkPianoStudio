/* ---------- Sheet music ---------- */
const G = { treble: "\uE050", bass: "\uE062", head: "\uE0A4", sharp: "\uE262", natural: "\uE261", dot: "\uE1E7", three: "\uE083", eight: "\uE088",
  flag: { up: ["", "\uE240", "\uE242"], down: ["", "\uE241", "\uE243"] }, rest: { 1: ["\uE4E7", 0], 2: ["\uE4E6", 0], 3: ["\uE4E6", 1], 4: ["\uE4E5", 0], 6: ["\uE4E3", 0] } };
const STEP = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const PAPER = "#f7f2e4", INK = "#1d1b1a";
try { document.fonts.load("20px GameMusic", G.treble); } catch {}

let sheetFor = null, sheet = null;
function getSheet() {
  if (sheetFor === current) return sheet;
  const { bars, hands } = MODES[current];
  const staves = [0, 1].filter(h => hands === "both" || hands === (h ? "left" : "right"))
    .map(hand => ({ hand, bottom: hand ? 18 : 30, notes: [], rests: [], groups: [] }));   // bottom line: G2 or E4
  const lines = [];
  let start = 0;
  for (const bar of bars) {
    let len = 0;
    for (const st of staves) {
      let t = start, group = [];
      const signs = {};                                  // sharps last until the end of the bar
      const close = () => { if (group.length) st.groups.push(group); group = []; };
      for (const tok of bar[st.hand].split(" ")) {
        const [p, d = "1"] = tok.split(":"), dur = +d;
        if (p === "_") { close(); st.rests.push({ beat: t, dur }); }
        else {
          const step = +p.at(-1) * 7 + STEP[p[0]], sharp = p[1] === "#";
          const n = { beat: t, dur, step, key: st.hand + "-" + t, sign: sharp !== !!signs[step] ? (sharp ? G.sharp : G.natural) : "" };
          signs[step] = sharp;
          st.notes.push(n);
          if (dur < 4) group.push(n); else { close(); if (dur < 6 || dur === 6) st.groups.push([n]); }
        }
        t += dur;
      }
      close();
      len = t - start;
    }
    start += len;
    lines.push(start);
  }
  sheetFor = current;
  return sheet = { staves, lines, end: start };
}

function drawSheet(W, H, beat, now) {
  const sh = getSheet(), two = sh.staves.length === 2;
  const sp = Math.min(24, H / (two ? 23 : 12)), gap = sp * 3.6, clefW = sp * 7.2, playX = Math.max(clefW + sp * 3, W * .24);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
  const tall = (two ? 14.5 : 4) * sp, top = (H - tall) / 2;
  const xOf = b => playX + (b - beat) * gap;
  const glyph = (g, x, y) => ctx.fillText(g, x, y);
  ctx.textAlign = "left"; ctx.font = `${4 * sp}px GameMusic`;
  ctx.lineCap = "butt";

  // the line you are playing now
  const glowW = sp * 1.7;
  ctx.fillStyle = "rgba(255,193,69,.38)"; ctx.fillRect(playX - glowW / 2, 0, glowW, H);
  ctx.fillStyle = "#d98a00"; ctx.fillRect(playX - 1, 0, 2, H);

  sh.staves.forEach((st, i) => {
    const y0 = top + (i ? 10.5 * sp : 0), low = y0 + 4 * sp;         // top line, bottom line
    const yOf = step => low - (step - st.bottom) * sp / 2;
    ctx.strokeStyle = "#6f6a62"; ctx.lineWidth = Math.max(1, sp * .11);
    const right = Math.min(W, xOf(sh.end));
    for (let l = 0; l < 5; l++) { ctx.beginPath(); ctx.moveTo(0, y0 + l * sp); ctx.lineTo(right, y0 + l * sp); ctx.stroke(); }

    for (const r of st.rests) {
      const x = xOf(r.beat);
      if (x < -gap * 6 || x > W + gap) continue;
      ctx.fillStyle = INK;
      const [g, extra] = G.rest[r.dur];
      if (r.dur === 6) glyph(g, x + gap * 2.5, y0 + sp);
      else if (extra) { glyph(G.rest[1][0], x - sp * .5, y0 + 2 * sp); glyph(g, x + gap - sp * .5, y0 + 2 * sp); }
      else glyph(g, x - sp * .5, y0 + 2 * sp);
    }

    const colorOf = n => { const r = game?.byKey[n.key]?.result; return r === "miss" ? "#c8372d" : r ? "#148a4c" : INK; };
    for (const group of st.groups) {
      const xs = group.map(n => xOf(n.beat));
      if (xs.at(-1) < -gap || xs[0] > W + gap) continue;
      const mid = st.bottom + 4, far = group.reduce((a, n) => Math.abs(n.step - mid) > Math.abs(a - mid) ? n.step : a, mid);
      const up = far < mid, dir = up ? -1 : 1, hw = sp * .59;
      const sx = xs.map(x => x + (up ? hw - sp * .06 : -hw + sp * .06)), ys = group.map(n => yOf(n.step));
      // stem ends sit on one straight, gently sloped beam
      let slope = 0, base = ys[0] + dir * 3.5 * sp;
      if (group.length > 1) {
        const w = sx.at(-1) - sx[0];
        slope = Math.max(-sp, Math.min(sp, (ys.at(-1) - ys[0]) * .5)) / w;
        const need = sx.map((x, k) => ys[k] + dir * 3 * sp - slope * (x - sx[0]));
        base = up ? Math.min(...need) : Math.max(...need);
      }
      const endAt = x => base + slope * (x - sx[0]);
      group.forEach((n, k) => {
        const x = xs[k], y = ys[k];
        ctx.fillStyle = ctx.strokeStyle = colorOf(n);
        ctx.lineWidth = Math.max(1, sp * .15);
        const ledger = v => { ctx.save(); ctx.strokeStyle = "#6f6a62"; ctx.beginPath(); ctx.moveTo(x - sp, v); ctx.lineTo(x + sp, v); ctx.stroke(); ctx.restore(); };
        for (let s = st.bottom - 2; s >= n.step; s -= 2) ledger(yOf(s));
        for (let s = st.bottom + 10; s <= n.step; s += 2) ledger(yOf(s));
        const hit = game?.byKey[n.key]?.at, a = hit ? (now - hit) / 380 : 1;
        if (a < 1 && !calm) {                          // a ripple of light when the note is played
          ctx.save(); ctx.globalAlpha = .55 * (1 - a); ctx.fillStyle = "#35d07f";
          ctx.beginPath(); ctx.arc(x, y, sp * (.8 + a * 2), 0, 7); ctx.fill(); ctx.restore();
        }
        glyph(G.head, x - hw, y);
        if (n.sign) glyph(n.sign, x - hw - sp * 1.2, y);
        if (n.dur === 3 || n.dur === 6) glyph(G.dot, x + hw + sp * .35, y - ((n.step - st.bottom) % 2 ? 0 : sp / 2));
        const end = endAt(sx[k]);
        ctx.beginPath(); ctx.moveTo(sx[k], y); ctx.lineTo(sx[k], end); ctx.stroke();
        if (group.length === 1 && n.dur < 4) glyph(G.flag[up ? "up" : "down"][n.dur === 1 ? 2 : 1], sx[k] - ctx.lineWidth / 2, end);
      });
      if (group.length > 1) {
        ctx.fillStyle = INK;
        const beam = (a, b, level) => {
          const o = -dir * level * sp * .75, th = -dir * sp * .5;
          ctx.beginPath(); ctx.moveTo(a, endAt(a) + o); ctx.lineTo(b, endAt(b) + o); ctx.lineTo(b, endAt(b) + o + th); ctx.lineTo(a, endAt(a) + o + th); ctx.fill();
        };
        beam(sx[0], sx.at(-1), 0);
        for (let k = 1; k < group.length; k++) if (group[k].dur === 1 && group[k - 1].dur === 1) beam(sx[k - 1], sx[k], 1);
      }
    }
  });

  // bar lines
  const bottom = top + tall;
  ctx.fillStyle = "#4a463f";
  for (const b of sh.lines) {
    const x = xOf(b) - gap * .5;
    if (b === sh.end) { ctx.fillRect(x, top, 1.5, tall); ctx.fillRect(x + sp * .4, top, sp * .45, tall); }
    else ctx.fillRect(x, top, 1.5, tall);
  }
  // blank the paper after the double bar
  const past = xOf(sh.end) - gap * .5 + sp * .85;
  if (past < W) { ctx.fillStyle = PAPER; ctx.fillRect(past, 0, W - past, H); }

  // clefs stay put on the left while the notes slide under them
  const fade = ctx.createLinearGradient(clefW - sp * .5, 0, clefW + sp * 1.5, 0);
  fade.addColorStop(0, PAPER); fade.addColorStop(1, "rgba(247,242,228,0)");
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, clefW - sp * .5, H);
  ctx.fillStyle = fade; ctx.fillRect(clefW - sp * .5, 0, sp * 2, H);
  sh.staves.forEach((st, i) => {
    const y0 = top + (i ? 10.5 * sp : 0);
    ctx.fillStyle = "#6f6a62";
    for (let l = 0; l < 5; l++) ctx.fillRect(sp, y0 + l * sp - sp * .055, clefW, Math.max(1, sp * .11));
    ctx.fillStyle = INK;
    glyph(st.hand ? G.bass : G.treble, sp * 1.5, st.hand ? y0 + sp : y0 + 3 * sp);
    glyph(G.three, sp * 5, y0 + sp); glyph(G.eight, sp * 5, y0 + 3 * sp);
  });
  if (two) { ctx.fillStyle = INK; ctx.fillRect(sp, top, 1.5, tall); ctx.fillRect(sp * .5, top, sp * .28, tall); }
  ctx.restore();
}
