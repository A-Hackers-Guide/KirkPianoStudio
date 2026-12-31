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
6. Reload the sheet. A **Piano Game** menu appears. Choose **1. Set up** and paste the game's address from Part 1.

"Anyone" lets the game send results without students having Google accounts. It doesn't let anyone open the sheet.

## Part 3: The teacher page

1. In the sheet, choose **Piano Game > Show the teacher key** and copy it.
2. Open `teacher.html` on the game's site and sign in with the key. Anyone with the key can see and change students, so keep it private.
3. Add each student with a first name or nickname, a piece and a tempo.
4. Copy their one-time link and send it to their family. It looks like `.../login/#student.423-K7QM`.

A code stops working once the student joins, or after 14 days. If a student gets a new computer, make them a new link. They keep all their progress.

## The prize rule

A student earns a prize with **5 practice days in the last 7**, plus **80% or better 3 times in a row** at the assigned tempo or faster. A run counts as practice if at least 30% of the notes were hit. The prize stays marked until the teacher marks it given.

To change the numbers, edit the top of `Code.gs` in Apps Script. Then choose **Deploy > Manage deployments**, click the pencil, and pick **New version**. A brand new deployment would get a different address and disconnect the game.

## Later: use your own address

Browsers save sign-ins separately for each address, so it's best to do this before students join.

1. Where the domain's DNS is managed, add a CNAME record from `play` to `NAME.github.io`.
2. In GitHub **Settings > Pages**, type the full address, like `play.example.com`, under Custom domain. When it's ready, tick **Enforce HTTPS**.
3. Run **1. Set up** in the sheet again with the new address.
