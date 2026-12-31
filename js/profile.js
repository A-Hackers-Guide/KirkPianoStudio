/* ---------- Who is playing ----------
   After a student uses their one-time code, this browser remembers them. Brothers and sisters can share a computer. */
const PLAYERS = "piano-game-players";
const LOOKS = { gold: "#ffc145", coral: "#ff8a6b", pink: "#ff8fc7", purple: "#b79bff", silver: "#dfe5f5" };
const LOOK_NAMES = { gold: "Yellow", coral: "Coral", pink: "Pink", purple: "Purple", silver: "Silver" };
const ICONS = ["🎹", "🎵", "🚀", "🐯", "🦄", "🐉", "⚽", "🌈"];
const CLOUD_OK = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(CLOUD_ADDRESS);

function getPlayers() {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYERS));
    if (Array.isArray(v?.list)) return v;
  } catch {}
  return { now: null, list: [] };
}
function savePlayers(v) { try { localStorage.setItem(PLAYERS, JSON.stringify(v)); return true; } catch { return false; } }
function currentPlayer() { const v = getPlayers(); return CLOUD_OK && v.list.find(p => p.code === v.now) || null; }
function rememberPlayer(p) {                           // adds a player, or updates one, and makes them the current one
  const v = getPlayers();
  return savePlayers({ now: p.code, list: [...v.list.filter(x => x.code !== p.code), p] });
}

// Sent as plain text because Google scripts refuse the check browsers make before sending JSON
async function askCloud(body) {
  const r = await fetch(CLOUD_ADDRESS, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(body) });
  const out = await r.json();
  if (!out.ok) throw Object.assign(new Error(out.error), { refused: true });
  return out;
}
