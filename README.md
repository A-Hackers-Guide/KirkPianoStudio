# Piano Game

A piano practice game for the browser. Notes fall, you play them on a real piano, and you earn stars. The first song is *Für Elise*.

- 12 lessons that build from small sections to the whole theme
- Scrolling sheet music, a metronome, and any tempo from 1 to 140 BPM
- Works with a USB keyboard, or by listening through the microphone
- Students join with a one-time code, pick a nickname, icon and note color, and get their assigned piece
- One Play button runs the whole day: it teaches, slows down for tricky spots, and stops when today's practice is done
- Wait for me: the song waits at each note until you play it
- A steady tempo: it stays where the teacher sets it, and drops by 5 BPM at most once a day if a lesson isn't sinking in
- Scores compare you with your own last few tries
- A passcode-locked teacher page, or the Cadenza app, to assign pieces and see who practiced

## Play

Open the site in Chrome or Edge to use a USB keyboard. Safari and iPads can use the microphone.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The game page |
| `login/` | Where students use their one-time code |
| `teacher.html` | Assign pieces and see prizes |
| `js/songs.js` | The notes and the lessons |
| `js/plan.js`, `js/coach.js` | The daily plan, and the coach that runs it |
| `js/config.js` | The one setting to fill in |
| `js/`, `css/`, `fonts/` | The rest of the game |
| `tests/` | Automatic tests. Run them with `npm test` |
| `.github/workflows/publish.yml` | Tests and publishes the site on every push |
| `cloud/Code.gs` | Google Sheet script that saves practice results |
| `SETUP.md` | How to set up the teacher's sheet |

## Privacy

No student information is stored in this repository. Results go to a private Google Sheet the teacher owns. Microphone sound is checked on the device and is never recorded or sent. Never commit student codes, the teacher key, or exports of the sheet.

## Credits

Music symbols are a small subset of Bravura by Steinberg, under the SIL Open Font License (`FONT-LICENSE.txt`).
