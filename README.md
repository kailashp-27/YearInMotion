# Year in Motion — 2026 Wrapped

A private, browser-only **2026 Wrapped** fitness recap built for Strava account export ZIPs — styled with bold condensed typography, smooth morphing transitions, interactive GPS heatmaps, and downloadable photos & video reels.

**Live App:** https://year-in-motion-five.vercel.app

---

## Features

- **100% Client-Side & Private:** Runs entirely inside your browser using JSZip, PapaParse, Canvas 2D, and `MediaRecorder`. No backend, no Strava API, no analytics, and nothing is ever uploaded.
- **Home-Safe GPS Routes:** Trims the start and end (~200 m each) of every GPX/TCX/FIT route (including `.gz` files) before rendering so home locations stay hidden.
- **9 Animated Story Slides:**
  - Opening curved liquid-wave intro and continuous morphing `#FC4C02` ribbon across slides
  - Total activities, distance, moving time, elevation, and relatable comparisons
  - Sport breakdown, peak days, monthly bar chart, and **weekly consistency** streak grid
  - Favourite weekday & habits playbook
  - **Personal Heatmap** with a **Grid vs. Combined Map** additive-glow toggle and interactive route lightbox
  - Summary poster with custom photo upload, **KM / MI** toggle, and 4 accent themes (**Orange**, **Volt**, **Ice**, **Mono**)
- **Share & Download Everything:**
  - Per-slide **1080×1920 PNG** download & native Web Share (with automatic download fallback)
  - Slide 9 **Photo**, **Video (10s)** reel (5s theme-synced intro animation + 5s final poster hold with live `%` render progress), and **Share** button
- **Smooth Controls:** Tap/swipe or arrow keys to navigate, top-bar **Play/Pause** toggle (plus `Space` and hold-to-pause with a clean chrome-free view), progress-bar jump, and **Replay** button.
- **Fast Mobile Load:** Code-split `StoryPlayer` and lazy-loaded ZIP/CSV/route parsers keep initial load lightweight, paired with a custom Open Graph preview card for clean links in WhatsApp/iMessage.

---

## How to Get Your Strava Export ZIP

Works on both **phone** and **desktop** browsers:

1. Open [strava.com/athlete/delete_your_account](https://www.strava.com/athlete/delete_your_account) and sign in to Strava.
2. Under **Download or Delete Your Account**, tap **Get Started** → **Request Your Archive** *(do **not** click delete)*.
3. Open the email link Strava sends you and download the `.zip` file.
4. Open **Year in Motion**, optionally set your display name and units (`KM` / `MI`), and drop in the `.zip`.

---

## Run Locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

### Tests & Production Build

```bash
npm test
npm run build
```

`npm run build` outputs a static bundle to `dist/`, ready to deploy on **Vercel** (`vercel.json` included).

---

## Privacy & Git Hygiene

`.gitignore` excludes `*.zip`, `*.csv`, `*.gpx`, `*.tcx`, `*.fit`, `*.gz`, `.env*`, and `export_*/` so personal export archives are never committed.

---

Not affiliated with Strava.
