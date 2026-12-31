/* ---------- Start the page ---------- */
if (!navigator.requestMIDIAccess) { setStatus(whyNoKeyboard()); }
current = Math.max(0, LESSONS.findIndex((_, i) => bestStars(i) < UNLOCK));
fillMenu();
showHome();
showSpeed();
showStudent();
sendWaiting();
addEventListener("online", sendWaiting);

draw();
$("join").hidden = !CLOUD_OK;
if (student) $("join").textContent = "Add another student";
