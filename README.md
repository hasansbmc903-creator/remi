# Remi

A tiny pixel pet for Windows and Mac that pops up for prayer times, water breaks and anything else you don't want to forget. Free, private, no ads.

## Run it

```bash
npm install
npm start
```

In development, Remi keeps its data in `.devdata/` next to the project instead of your user folder.

## Test

```bash
npm test
```

## Build

| Command | What it makes |
| --- | --- |
| `npm run dist` | Windows installer: `dist/Remi-Setup.exe` |
| `npm run dist:mac` | Mac `Remi.dmg` and `Remi.zip` (needs a Mac) |
| `npm run icon` | App and tray icons from the pixel cat |
| `npm run site` | Copies the pets, sounds and font into `website/` |

## Release

Push a version tag and GitHub Actions builds both apps and uploads them to a **draft** release:

```bash
npm version patch          # e.g. 1.0.0 -> 1.0.1, makes the tag
git push --follow-tags
```

Open the draft on GitHub, check it, then press **Publish**. The installed apps pick up the update on their own, and the website's download buttons always point to the latest published release.

## Website

The download page is in `website/` and is hosted on Firebase:

```bash
firebase deploy --only hosting
```

## Project layout

- `src/main.js` — tray, scheduler, windows
- `src/schedule.js` — prayer windows and reminder timing (pure logic, tested)
- `src/store.js` — settings and history on disk
- `src/updater.js` — auto-update from GitHub releases
- `src/goodbye.js` — the screen the uninstaller shows
- `src/renderer/` — dashboard, popup, notification, pets and sounds
- `website/` — the download page
