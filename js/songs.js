/* ---------- The song ----------
   Each bar is 6 small beats. "A4:3" means hold A4 for 3 of them; no number means 1. "_" is a rest.
   [right hand, left hand] */
const REST = "_:6", Am = "A2 E3 A3 _:3", E = "E2 E3 G#3 _:3";
const PICKUP = ["E5 D#5", "_:2"];
const THEME = [
  ["E5 D#5 E5 B4 D5 C5", REST],
  ["A4:2 _ C4 E4 A4", Am],
  ["B4:2 _ E4 G#4 B4", E],
  ["C5:2 _ E4 E5 D#5", Am],
  ["E5 D#5 E5 B4 D5 C5", REST],
  ["A4:2 _ C4 E4 A4", Am],
  ["B4:2 _ E4 C5 B4", E],
];
const AGAIN  = ["A4:4 E5 D#5", Am];
const ONWARD = ["A4:2 _ B4 C5 D5", Am];
const END    = ["A4:6", Am];
const MIDDLE = [
  ["E5:3 G4 F5 E5", "C3 G3 C4 _:3"],
  ["D5:3 F4 E5 D5", "G2 G3 B3 _:3"],
  ["C5:3 E4 D5 C5", Am],
  ["B4:4 E5 D#5", "E2 E3 _:4"],
];
const OPENING = [PICKUP, ...THEME, END];
const WHOLE = [PICKUP, ...THEME, AGAIN, ...THEME, ONWARD, ...MIDDLE, ...THEME, END];

/* ---------- The lessons ----------
   Played in order. Get 2 stars on one to unlock the next. */
const LESSONS = [
  { id: "L1", hands: "right", name: "The famous wiggle", tip: "E and D# back and forth, then down to A.", bars: [PICKUP, THEME[0], ["A4:6", REST]] },
  { id: "L2", hands: "right", name: "The climb", tip: "Two little climbs, starting low.", bars: [THEME[1], THEME[2], ["C5:6", REST]] },
  { id: "L3", hands: "right", name: "Put it together: wiggle + climb", tip: "Lessons 1 and 2 in one go.", bars: [PICKUP, ...THEME.slice(0, 3), ["C5:6", REST]] },
  { id: "L4", hands: "right", name: "The way home", tip: "Same idea, but the ending changes: C, B, A.", bars: [...THEME.slice(3), END] },
  { id: "L5", hands: "right", name: "Put it together: right hand", tip: "The whole opening with your right hand.", bars: OPENING },
  { id: "L6", hands: "left", name: "Left hand", tip: "Three notes going up, then rest.", bars: [THEME[1], THEME[2], THEME[3]] },
  { id: "L7", hands: "both", name: "Both hands, small bit", tip: "The left hand starts, the right hand answers.", bars: [THEME[1], THEME[2], ["C5:6", Am]] },
  { id: "L8", hands: "both", name: "Put it together: opening", tip: "The whole opening with both hands.", bars: OPENING },
  { id: "L9", hands: "right", name: "The middle", tip: "A new tune that steps down.", bars: [...MIDDLE, ["E5:6", REST]] },
  { id: "L10", hands: "both", name: "The middle, both hands", tip: "Now add the left hand.", bars: [...MIDDLE, ["E5:6", REST]] },
  { id: "L11", hands: "right", name: "Whole theme, right hand", tip: "Everything so far, right hand only.", bars: WHOLE },
  { id: "L12", hands: "both", name: "The big one", tip: "The whole theme with both hands!", bars: WHOLE },
];
const FREE = [
  { id: "opening", hands: "right", name: "Opening, right hand", bars: OPENING },
  { id: "opening", hands: "both", name: "Opening, both hands", bars: OPENING },
  { id: "whole", hands: "right", name: "Whole theme, right hand", bars: WHOLE },
  { id: "whole", hands: "both", name: "Whole theme, both hands", bars: WHOLE },
];
const MODES = [...LESSONS, ...FREE];
const UNLOCK = 2;                                      // stars needed to open the next lesson
let current = 0;                                       // which of MODES is picked
const bestStars = i => Math.max(0, ...load().filter(r => r.part === MODES[i].id && r.hands === MODES[i].hands && !r.follow).map(r => r.stars));
const isOpen = i => i === 0 || i >= LESSONS.length || bestStars(i) > 0 || bestStars(i - 1) >= UNLOCK;
const titleOf = i => i < LESSONS.length ? `${i + 1}. ${MODES[i].name}` : MODES[i].name;

function fillMenu() {
  const opt = i => `<option value="${i}" ${isOpen(i) ? "" : "disabled"}>${titleOf(i)}${isOpen(i) ? "" : " (locked)"}</option>`;
  const idx = MODES.map((_, i) => i).filter(i => !MODES[i].hidden);
  $("lesson").innerHTML = `<optgroup label="Lessons">${idx.filter(i => i < LESSONS.length).map(opt).join("")}</optgroup>
    <optgroup label="Free play">${idx.filter(i => i >= LESSONS.length).map(opt).join("")}</optgroup>`;
  $("lesson").value = current;
}
function pick(i) { current = i; $("lesson").value = i; showSpeed(); }

function buildSong({ bars, hands }) {
  const out = [];
  let start = 0;
  for (const bar of bars) {
    let len = 0;
    bar.forEach((text, hand) => {
      let t = start;
      for (const tok of text.split(" ")) {
        const [p, d = "1"] = tok.split(":");
        if (p !== "_" && (hands === "both" || hands === (hand ? "left" : "right"))) out.push({ pitch: midiOf(p), beat: t, dur: +d, hand, result: null });
        t += +d;
      }
      len = t - start;
    });
    start += len;
  }
  return out.sort((a, b) => a.beat - b.beat);
}
