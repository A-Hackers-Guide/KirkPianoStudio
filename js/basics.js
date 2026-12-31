/* ---------- Small helpers used everywhere ---------- */
const $ = id => document.getElementById(id);
const NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const nameOf = n => NAMES[n % 12] + (Math.floor(n / 12) - 1);
const isBlack = n => [1,3,6,8,10].includes(n % 12);
const midiOf = s => { const m = s.match(/^([A-G]#?)(\d)$/); return NAMES.indexOf(m[1]) + 12 * (+m[2] + 1); };
