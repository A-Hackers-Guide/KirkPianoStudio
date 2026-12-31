/* ---------- Join page ----------
   A one-time code is swapped for a private id that this browser keeps. */
const $ = id => document.getElementById(id);
let code = "";
const note = (text, kind = "") => { $("note").textContent = text; $("note").className = kind; };

function choices(box, name, items, draw) {
  items.forEach((value, i) => {
    const label = document.createElement("label"), input = document.createElement("input"), face = document.createElement("span");
    input.type = "radio"; input.name = name; input.value = value; input.checked = !i;
    draw(face, input, value);
    label.append(input, face);
    $(box).append(label);
  });
}
choices("icons", "icon", ICONS, (face, input, v) => { face.textContent = v; });
choices("colors", "color", Object.keys(LOOKS), (face, input, v) => { face.style.background = LOOKS[v]; input.setAttribute("aria-label", LOOK_NAMES[v]); });

function tidy(text) {                                  // forgives missing "student.", lower case and spaces
  const m = text.toUpperCase().replace(/\s/g, "").match(/^#?(?:STUDENT\.)?(\d{3})-?([A-Z2-9]{4})$/);
  return m ? `student.${m[1]}-${m[2]}` : "";
}

async function busy(form, action) {
  const button = form.querySelector("button");
  button.disabled = true;
  try { await action(); }
  catch (err) { note(err.refused ? err.message : "Can't connect right now. Check the internet and try again.", "bad"); }
  button.disabled = false;
}

const checkCode = () => busy($("codeform"), async () => {
  code = tidy($("code").value);
  if (!code) return note("That code doesn't look right. It should look like student.423-K7QM.", "bad");
  note("Checking...");
  await askCloud({ a: "check", invite: code });
  note("");
  $("codeform").hidden = true;
  $("lookform").hidden = false;
  $("nick").focus();
});

$("codeform").onsubmit = e => { e.preventDefault(); checkCode(); };
$("lookform").onsubmit = e => {
  e.preventDefault();
  busy(e.target, async () => {
    // Make sure this browser can remember the student before the code is used up
    if (!savePlayers(getPlayers())) return note("This browser can't save your sign-in. Turn off private browsing and try again.", "bad");
    const pick = new FormData(e.target);
    const p = await askCloud({ a: "claim", invite: code, nick: $("nick").value, icon: pick.get("icon"), color: pick.get("color") });
    rememberPlayer({ code: p.code, name: p.name, icon: p.icon, color: p.color });
    location.replace("../");
  });
};

addEventListener("hashchange", () => location.reload());
if (!CLOUD_OK) { note("Student accounts aren't set up yet. See SETUP.md.", "bad"); $("codeform").hidden = true; }
else if (location.hash) {
  $("code").value = tidy(decodeURIComponent(location.hash)) || location.hash.slice(1, 40);
  history.replaceState(null, "", location.pathname);   // keeps the code out of the browser history
  checkCode();
}
