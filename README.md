# Workout Tracker

Plans training blocks, sets a weight, rep and reps-in-reserve target for every set, and follows each lift's estimated one-rep max. It installs from Chrome on Android and works with no signal.

- `site/` is the whole app. `index.html` holds all of it: styles, markup and code, with no build step.
- `test/` checks it.
- `mockup/` is the design mock-up it grew from, kept for reference.

Pushing to `main` runs the engine tests and puts `site/` on GitHub Pages.

## Where the data is

On the phone, in the browser's IndexedDB (`lift-log`), and nowhere else. Nothing personal is in this repository. "Backup and settings" in the app saves a file that "Restore a backup" reads back.

The log of finished workouts is the only record of what was done. Targets, charts, which days are done and each slot's last session are worked out from it when the app opens, so changing the engine never needs old data to be converted.

## Things to know before changing it

- `site/sw.js` keeps the offline copy. It compares the page's text with the site's on every launch, so there is no version number to bump. A new version opens on the launch after the one that found it.
- The app's first version used a database called `workout-tracker` and an offline helper that is still on phones that opened it. Keep the name `lift-log`, and keep the helper at `sw.js`, so this version can replace it.
- If the saved format changes, raise `V` in `index.html` and convert older data in `load`. The app refuses to open, and never overwrites, data from a newer version.

## Tests

```
node test/engine.js          # targets, units, extra sets, the log, a simulated year
node test/app.js             # in a browser; needs Playwright
node test/app.js save        # one group: save finish finish2 past backup backup2 web web2 web3
```
