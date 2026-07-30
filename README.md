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

- **Schedule tab** — a **Date** dropdown sits at the top (defaults to "All
  Dates"), pulled from the season's real operating dates (Sat/Sun + Labor
  Day Monday). Pick a date and the full bill, search, and favorites all
  filter down to just what's valid that day — acts that rotate by weekend
  only show up on their actual dates. Below that, a search box filters by
  act name across whichever date is selected — type "Puke & Snot" and it
  shows every showing of that act, each with its own time and stage. Tap
  the star on any specific showing to add it to Favorites. Ships with a
  few clearly-labeled sample acts so you can see the format. Tap the **+**
  button to add real acts once the 2026 lineup is posted (tap an existing
  act to edit or delete it). No coding needed — it's all in-app.

- **Map tab** — ships with the official Revel Grove village map baked in,
  with every category color-coded (red = shops, yellow = stages, purple =
  beer/wine, blue = food), so there's nothing to set up. A row of filter
  chips above the map (All / Shops / Stages / Beer/Wine / Food / Clear)
  lets you toggle which category's markers show, mirroring the site's own
  filter buttons. **Note on accuracy:** these marker positions were
  detected automatically by matching each category's exact color in the
  map image and clustering the matched pixels into points — not manually
  verified building-by-building. They should be close, but if one looks
  off, there's no in-app way to nudge it (they're a background layer, not
  editable pins) — let me know and I can adjust the source data. Soda and
  Games aren't included as toggles: the site doesn't appear to highlight
  distinct regions for those two categories (soda already shows via the
  fixed "Royal Spigots" icons baked into the map art), so there was nothing
  reliable to detect.

  Pinch to zoom, drag to pan. Tap "Drop a Pin," then tap anywhere on the
  map to label a spot yourself — useful for things the map doesn't cover,
  like where you parked or where your group is meeting up. "Replace Image"
  lets you swap in your own photo instead; **note that doing so hides the
  category filter chips**, since the auto-detected marker positions are
  calibrated to the official map image and won't line up with a different
  photo. "Use Default Map" switches back and restores the category filters.
- **Favorites tab** — tap the star on any act in the Schedule tab to pin it
  here for quick reference during the day.

All data (acts, favorites, the map image, pins) is stored locally in the
browser on that device — nothing is sent anywhere, and nothing requires a
network connection after the first install.

## A note on updates and caching

This app caches itself aggressively on purpose (that's what makes it work
with zero signal), which means **updates don't reach an already-installed
phone automatically**. Two layers to know about:

- **The service worker cache** — holds the actual app files. Every time I
  ship a real update to the underlying files (new schedule data, a new map
  image, etc.), the cache version bumps internally so your phone fetches
  fresh copies next time it opens with a connection. You may need to open
  the app twice in a row (once to download the update in the background,
  once more for it to take over) — that's normal PWA behavior, not a bug.
- **Your own saved data** — the small circular reset button (↻) next to
  the Date dropdown reloads the bundled schedule fresh, discarding any
  acts you added by hand (favorites and map pins aren't touched). Use this
  after an update if the schedule looks stale — e.g. the date dropdown
  only shows "All Dates" with nothing else, or acts look out of date.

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
