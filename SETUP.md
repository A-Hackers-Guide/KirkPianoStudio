# Setup

Do the parts in order.

## Part 1: Put the game online (GitHub)

1. On github.com, make a new **public** repository called `piano-game`. Leave it empty.
2. Open **Settings > Pages**. Under Source, choose **GitHub Actions**.
3. Send the files up. On a Mac, open Terminal in this folder and run these, with your own GitHub name in place of `NAME`:

   ```
   git init -b main
   git add .
   git commit -m "Piano Game"
   git remote add origin https://github.com/NAME/piano-game.git
   git push -u origin main
   ```

   GitHub Desktop works too. Don't drag the files into the website: Macs hide the `.github` folder, so the workflow would be left behind.
4. Open the **Actions** tab and wait for the green check. The game is now at `https://NAME.github.io/piano-game/`.

## Part 2: Make the teacher's sheet

Do this signed in to the **teacher's** Google account.

1. Make a new Google Sheet called `Piano Game`. Keep it private.
2. Choose **Extensions > Apps Script**. Delete what's there, paste in all of `cloud/Code.gs`, and save.
3. Choose **Deploy > New deployment**, then the gear icon > **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click Deploy and approve the permissions. Google may warn that the app isn't verified, because you just made it yourself. Check that it shows your own account before you continue.
5. Copy the **Web app URL**. Paste it between the quotes in `js/config.js`, then commit and push.
6. Reload the sheet. A **Piano Game** menu appears. Choose **1. Set up**, paste the game's address from Part 1, then choose a teacher passcode.

"Anyone" lets the game send results without students having Google accounts. It doesn't let anyone open the sheet.

## Part 3: Assign practice

Use either one. They show the same students.

**The teacher page.** Open `teacher.html` on the game's site and type your passcode. It locks itself after 15 minutes of not being used. Eight wrong tries lock it for 15 minutes.

**Cadenza on the iPhone.** Open the **Practice** tab, paste the Web app URL from Part 2, type the passcode, and tap Connect. Students are matched by the name shown in Cadenza.

1. Add a student with a first name or nickname only.
2. Pick up to six pieces, a tempo for each, and how many minutes a day.
3. Copy their one-time link and send it to their family. It looks like `.../login/#student.423-K7QM`.

A code stops working once the student joins, or after 14 days. If a student gets a new computer, make them a new link. They keep their practice days and prizes. Lesson stars stay on the old computer.

To change the passcode, choose **Piano Game > Change the teacher passcode** in the sheet. Then unlock the teacher page and connect Cadenza again.

## What a student does

They open the game and press **Play**. It goes through everything assigned in one sitting, one step after another, until the steps and the minutes are both done. Every step uses the tempo you assigned. If a student misses the goal twice in a row, that lesson drops by 5 BPM, once a day at most, and climbs back as soon as they get it. A step that's still too hard after several tries is saved for tomorrow, so nobody gets stuck. They can pause any time and keep their place.

## The prize rule

A student earns a prize with **5 practice days in the last 7**, plus **80% or better 3 times in a row** on every assigned piece, at the assigned tempo or faster. A run counts as practice if at least 30% of the notes were hit. Runs where the song waits for the student count as practice days, but not towards the 3 in a row. The prize stays marked until the teacher marks it given.

To change the numbers, edit the top of `Code.gs` in Apps Script. Then choose **Deploy > Manage deployments**, click the pencil, and pick **New version**. A brand new deployment would get a different address and disconnect the game.

## Later: use your own address

Browsers save sign-ins separately for each address, so it's best to do this before students join.

1. Where the domain's DNS is managed, add a CNAME record from `play` to `NAME.github.io`.
2. In GitHub **Settings > Pages**, type the full address, like `play.example.com`, under Custom domain. When it's ready, tick **Enforce HTTPS**.
3. Run **1. Set up** in the sheet again with the new address.
