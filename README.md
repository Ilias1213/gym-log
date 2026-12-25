# Next Set

A gym log for your phone. Build routines, log each set, and see a suggested weight and reps for the next one.

**Install on Android:** open the app link in Chrome, tap the menu, then "Add to Home screen" or "Install app". It works offline after the first load.

**Install on a PC:** open the link in Chrome or Edge and click the install icon in the address bar. Each device keeps its own log: use a backup file to copy it over.

## What it does

- 2,065 exercises with instructions. Over 560 have simple start and end drawings in one style, including nearly all common gym exercises. Every exercise shows the muscles it works on a body map. Search wger.de for more, or create your own.
- Search puts your own exercises first, then what fits your equipment and focus muscles. Filter by tapping a body part. Typing mistakes are forgiven.
- During a workout, each exercise is a simple table. Blue numbers are suggestions: tap the tick to accept them, or type what you did.
- Rest timer with sound and vibration, plus the plates to load on each side of the bar.
- One optional warm-up set, shown in grey and planned from today's weight, and none for a muscle that already worked unless the lift is heavy. They are logged but never change your suggestions.
- Bring in your history from Hevy, Strong or FitNotes. On Android, share the export straight to the app.
- Finished exercises fold to one line, any exercise can be renamed, and the app reminds you to back up.
- Seven questions decide how you progress. Change any answer in the Coach tab.
- Body check: pick any part of the body that bothers you, or report a new pain during a workout. The app asks how it feels and never adds weight there unless you say it is fine.
- Supersets: join two or more exercises and do them round by round, with one rest after each round.
- Body maps: what a routine works, your last 7 days, and all your routines together.
- Bring in your history from Hevy, Strong or FitNotes (CSV export), with your routines.
- Routine check: after about 3 weeks, at most two suggestions a week to add a set, remove a set, swap an exercise or take an easy week. You accept or decline each one.
- "Ask my coach" puts your question and training into a text you can send to a coach or chat app of your choice.
- Sets per muscle, how many days you trained each one, history and personal bests.
- Body weight log. It counts in pull-ups, chin-ups and dips, where you lift your own weight.

## Privacy, cost and security

- No account, no server, no API key and nothing to pay. This repo contains no secrets.
- Workouts stay in the phone's browser storage. Other people who open the link get their own empty app and cannot see yours.
- A content security policy blocks outside scripts. It sends your training nowhere: "Ask my coach" only opens the phone's share menu. The app contacts only wger.de (when you search online) and Europe PMC (new studies).
- Only people with write access to this repo can change the app.
- Clearing browser data deletes the log. Export a backup from the Coach tab.

## How suggestions work

The logic is in `js/engine.js`. The numbers it uses are in `data/science.json`, with their sources. To propose new rules, edit that file, raise `version`, and describe the change in `changes`. The app shows the update in the Coach tab and applies it only if you accept.

Suggestions are general training guidance, not medical advice.

## Development

No build step. Serve the folder (`python3 -m http.server`) and open it. After changing app files, run `node tools/stamp.mjs` so phones pick up the update, then `node --test`.

## Credits

- Drawings and part of the exercises: Exercise data by [RepDB (repdb.co)](https://repdb.co), free tier licence
- Exercises: [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), public domain (Unlicense)
- More exercises: names, muscles and instructions from [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), MIT. Its images and GIFs are (c) Gym visual and are not used here
- Exercise nicknames: exercise data by [MoveKit](https://movekit.com), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Names were filtered and merged. No MoveKit videos or images are used
- Body map: shapes from [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter), MIT
- Full licence texts: `LICENSES.md`
- Extra exercises: [wger](https://wger.de), CC-BY-SA, credited on each exercise
- Studies: [Europe PMC](https://europepmc.org)
- Font: Archivo, SIL Open Font License (`fonts/OFL.txt`)
