/* ---------- Start the page ---------- */
if (!navigator.requestMIDIAccess) { $("connect").hidden = true; $("mic").classList.add("main"); }
current = Math.max(0, LESSONS.findIndex((_, i) => bestStars(i) < UNLOCK));
fillMenu();
showIntro();
showSpeed();
showStudent();
sendWaiting();
addEventListener("online", sendWaiting);

draw();
$("join").hidden = !CLOUD_OK;
if (student) $("join").textContent = "Add another student";
