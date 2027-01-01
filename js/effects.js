/* ---------- Particles ---------- */
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let bits = [], rings = [], beams = [];
const COLORS = ["#ffc145", "#5aa9ff", "#35d07f", "#f4f1e8", "#ff7a59"];
function burst(x, y, color, count) {
  if (calm) return;
  rings.push({ x, y, color, at: performance.now() });
  beams.push({ x, color, at: performance.now() });
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * Math.random(), v = 90 + Math.random() * 260;
    bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 520, life: .5 + Math.random() * .3, age: 0, size: 2 + Math.random() * 3, color, star: count > 15 && i % 3 === 0, spin: Math.random() * 8 });
  }
}
function confetti(stars) {
  if (calm || !stars) return;
  const W = $("stage").clientWidth, H = $("stage").clientHeight;
  for (const side of [0, 1]) for (let i = 0; i < stars * 35; i++) {
    const v = 350 + Math.random() * 650, a = (side ? Math.PI : 0) + (side ? 1 : -1) * (0.7 + Math.random() * .7);
    bits.push({ x: side * W, y: H * .8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 620, drag: .9, life: 2.2 + Math.random() * 1.6, age: 0, size: 5 + Math.random() * 6, paper: true, spin: Math.random() * 9, color: COLORS[i % COLORS.length] });
  }
}
