/* ---------- The moving background ----------
   A night sky with northern lights. It drifts with the song, pulses on the beat,
   and gets brighter the longer the player's streak is. */
const STARS = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), far: .25 + Math.random() * .75, blink: Math.random() * 7 }));
const sky = { energy: 0, drift: 0, shots: [], nextShot: 4000 };

const rgba = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;

// One soft ray of light: clear at the top, bright near the bottom, and faded at its foot
const curtains = {};
function curtain(color) {
  if (curtains[color]) return curtains[color];
  const c = document.createElement("canvas"), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 128);
  c.width = 2; c.height = 128;
  g.addColorStop(0, rgba(color, 0)); g.addColorStop(.55, rgba(color, .45)); g.addColorStop(.82, rgba(color, 1)); g.addColorStop(1, rgba(color, 0));
  x.fillStyle = g; x.fillRect(0, 0, 2, 128);
  return curtains[color] = c;
}

function drawBackground(W, top, line, now, dt, pulse) {
  const H = line - top;
  if (H < 4) return;
  const goal = game ? Math.min(1, game.combo / 20) : .25;
  sky.energy += (goal - sky.energy) * Math.min(1, dt * (goal < sky.energy ? 3 : 1.2));   // builds up slowly, fades quickly
  const e = sky.energy, time = calm ? 0 : now / 1000;
  sky.drift += calm ? 0 : dt * (game ? Math.min(3, 400 / game.unit) : .4);

  ctx.save();
  ctx.beginPath(); ctx.rect(0, top, W, H); ctx.clip();
  const night = ctx.createLinearGradient(0, top, 0, line);
  night.addColorStop(0, "#060814"); night.addColorStop(.6, "#10143a"); night.addColorStop(1, "#2a1c4d");
  ctx.fillStyle = night; ctx.fillRect(0, top, W, H);

  // stars: near ones move faster than far ones
  ctx.fillStyle = "#dfe6ff";
  for (const s of STARS) {
    const y = top + ((s.y + sky.drift * .025 * s.far) % 1) * H, r = s.far * 1.5;
    ctx.globalAlpha = s.far * (.4 + .3 * Math.sin(time * 1.6 + s.blink)) + e * .15;
    ctx.fillRect(s.x * W, y, r, r + e * s.far * 7);
  }

  // northern lights: curtains made of thin rays, each with its own height and shimmer
  ctx.globalCompositeOperation = "lighter";
  const colors = [["#2fe0a0", .50, .9, 0], ["#4f8dff", .66, 1.3, 2.1], ["#b05cff", .80, .7, 4.2]], rays = 96, rw = W / rays;
  for (const [color, height, speed, shift] of colors) {
    const paint = curtain(color);
    for (let i = 0; i < rays; i++) {
      const x = i / rays, foot = top + H * (height + Math.sin(x * 5 + time * .3 * speed + shift) * .09 + Math.sin(x * 13 - time * .45 * speed + shift) * .03);
      const shimmer = .5 + .3 * Math.sin(x * 34 + time * 1.1 * speed + shift) + .2 * Math.sin(x * 71 - time * .8);
      const tall = H * (.3 + .24 * shimmer + e * .18);
      ctx.globalAlpha = (.14 + e * .24 + pulse * .06) * (.45 + .55 * shimmer) * (.35 + .65 * Math.sin(x * 3.1 + time * .12 + shift) ** 2);
      ctx.drawImage(paint, i * rw, foot - tall, rw + 1, tall);
    }
  }
  ctx.globalAlpha = 1;

  // stage lights sweeping up from the keys
  for (let i = 0; i < 4; i++) {
    const x = W * (i + .5) / 4, lean = Math.sin(time * .45 + i * 1.7) * W * .13, wide = W * .05;
    const beam = ctx.createLinearGradient(0, line, 0, top);
    beam.addColorStop(0, rgba(i % 2 ? "#5aa9ff" : ACCENT, .05 + e * .14 + pulse * .05)); beam.addColorStop(1, rgba(ACCENT, 0));
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.moveTo(x - 8, line); ctx.lineTo(x + lean - wide, top); ctx.lineTo(x + lean + wide, top); ctx.lineTo(x + 8, line); ctx.fill();
  }

  // now and then, a shooting star
  if (!calm && now > sky.nextShot) {
    sky.shots.push({ x: Math.random() * W * .8, y: top + Math.random() * H * .3, at: now });
    sky.nextShot = now + 5000 + Math.random() * 9000 * (1.2 - e);
  }
  sky.shots = sky.shots.filter(s => now - s.at < 900);
  for (const s of sky.shots) {
    const a = (now - s.at) / 900, x = s.x + a * W * .28, y = s.y + a * H * .22;
    const tail = ctx.createLinearGradient(x, y, x - W * .09, y - H * .07);
    tail.addColorStop(0, `rgba(255,255,255,${.9 * (1 - a)})`); tail.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = tail; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - W * .09, y - H * .07); ctx.stroke();
  }

  // glow rising off the keys on every beat
  const floor = ctx.createLinearGradient(0, line - H * .28, 0, line);
  floor.addColorStop(0, rgba(ACCENT, 0)); floor.addColorStop(1, rgba(ACCENT, .08 + pulse * .16 + e * .12));
  ctx.fillStyle = floor; ctx.fillRect(0, line - H * .28, W, H * .28);
  ctx.restore();
}
