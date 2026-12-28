# SeriesQueue WCO 3.17

SeriesQueue WCO is an Opera GX browser extension for reviewing and saving supported direct video files from a WCO series listing. It groups episodes and extras by season and audio version, can skip files already saved in your download folders, and can compare the scanned queue against TVmaze episode data.

The unpacked extension lives in [`Extension/`](Extension/). Full usage notes are in [`README.txt`](README.txt).

## Load unpacked in Opera GX

1. Keep the `Extension` folder in a permanent location.
2. Open `opera://extensions`.
3. If an older SeriesQueue build is installed, disable it.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and choose the `Extension` folder that contains `manifest.json`.
6. Pin **SeriesQueue WCO** to the toolbar.

Sign in on your usual WCO site, open a single show's episode list, expand collapsed seasons, scroll to load every episode, then click the extension on that tab. Only use it with permission to save the videos.

## Repository layout

- `Extension/` — Manifest V3 extension (`manifest.json`, `queue.html`, `queue.js`, `comparison.js`, `folders.js`, `guide.js`, `open.js`)
- `README.txt` — original SeriesQueue WCO 3.17 notes
