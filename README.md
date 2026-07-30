# Revel Grove Companion

An offline-first web app (installable to your phone's home screen) for the
Maryland Renaissance Festival: an act schedule with a "what's on now / what's
next" banner, and a pinch-zoom-pan map you seed with your own screenshot or
photo of the village map.

## Why a web app instead of a native app

A native iOS/Android app needs a developer account, store review, and a build
pipeline per platform — weeks of overhead. This is a **Progressive Web App
(PWA)**: once it's opened in a phone browser and added to the home screen, it
behaves like an installed app (own icon, full-screen, no browser chrome) and
a service worker caches everything so it keeps working with zero signal.
This is the standard approach for exactly this use case (bad reception, need
offline access, don't need App Store discovery).

## Important: it needs to be served over HTTPS (or localhost) at least once

Service workers — the piece that makes offline mode work — are blocked by
browsers on plain `file://` pages. You need to serve this over HTTPS one time
so the phone can fetch and cache everything; after that first successful
visit, it works fully offline, including on airplane mode.

Two easy ways to get HTTPS hosting, free:

**Option A — GitHub Pages (fastest if you already use GitHub)**
1. Create a new repo, push everything in this folder to it.
2. Repo Settings → Pages → deploy from the `main` branch, root folder.
3. GitHub gives you a URL like `https://yourname.github.io/revel-grove/`.

**Option B — your ccit.dtcc.edu space**
Since you already host custom tools there, you can just drop this folder in
alongside your other EdTech projects and point a subpath at it — no build
step, it's static files.

## Installing it on your phone

1. Visit the hosted URL in Safari (iPhone) or Chrome (Android).
2. iPhone: tap the Share icon → "Add to Home Screen."
   Android: tap the browser menu → "Install app" (or "Add to Home Screen").
3. Open it once fully while you still have signal, so the service worker can
   cache the app shell. After that, airplane mode is fine.

## Using it

- **Schedule tab** — a search box sits above the full list. Type an act's
  name (e.g. "Puke & Snot") and it filters down to every showing of that
  act — each with its own time and stage — since most acts repeat several
  times a day on different stages. Tap the star on any specific showing to
  add just that one to Favorites. Ships with a few clearly-labeled sample
  acts so you can see the format. Tap the **+** button to add real acts
  once the 2026 lineup is posted (tap an existing act to edit or delete
  it). No coding needed — it's all in-app.
- **Map tab** — ships with the official Revel Grove village map baked in,
  with every category color-coded (red = shops, yellow = stages, purple =
  beer/wine, blue = food), so there's nothing to set up. Pinch to zoom, drag
  to pan. Tap "Drop a Pin," then tap anywhere on the map to label a spot —
  useful for things the map itself doesn't label, like where you parked or
  where your group is meeting up. "Replace Image" lets you swap in your own
  photo instead; "Use Default Map" switches back.
- **Favorites tab** — tap the star on any act in the Schedule tab to pin it
  here for quick reference during the day.

All data (acts, favorites, the map image, pins) is stored locally in the
browser on that device — nothing is sent anywhere, and nothing requires a
network connection after the first install.

## Updating the schedule later

The app ships with **last year's (2025) full-season schedule** — all 13
stages, parsed directly from rennfest.com's own schedule page (not the PDF,
which had the good act names but jumbled stage columns; this version has
clean, confident stage assignments for every entry). A few things worth
knowing about this preview data:
- It's 275 individual showings across the whole season. Many acts only run
  on specific weekends (the site rotates lineups on some stages) — where
  that's the case, you'll see a small date range under the act (e.g. "Sep
  13–Sep 14") instead of "Every operating day."
- It's last year's lineup, not 2026's — dates, times, and specific acts
  will change once the new season is announced.
- Three entries had an obvious AM/PM typo on the source site itself
  (11:30 PM sandwiched between 11:00 AM and 12:00 PM acts on the same
  stage) — corrected to 11:30 AM rather than reproduced as-is.

Once you have the real 2026 schedule, either:
- Add each act by hand via the **+** button (fastest for a short list), or
- Send me the schedule text/screenshot/page source and I'll regenerate
  `data/schedule.json` with the real lineup, replacing the 2025 preview
  entirely.

## File map

```
index.html          the app shell
css/styles.css       parchment/forest/brass visual design
js/app.js            all app logic (schedule, map, pins, storage)
manifest.json        PWA install metadata
service-worker.js    offline caching
data/schedule.json   seed data (currently sample placeholders)
icons/               home-screen icons
```
