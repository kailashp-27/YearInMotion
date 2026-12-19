# Year in Motion

A private, browser-only yearly fitness recap story built for Strava account export ZIPs — inspired by Wrapped-style recaps, designed for you and a few friends.

- **100% client-side:** Everything runs inside your browser with JSZip, PapaParse, and Canvas 2D. No backend, no Strava API, no analytics, and nothing is ever uploaded.
- **Privacy-first routes:** Start and end segments (~200 m on each end) are trimmed from every GPX/TCX/FIT route before drawing so home locations stay hidden.
- **Shareable poster:** Export a **1080×1920 PNG** summary card on the final slide.

---

## How to Request Your Strava Export ZIP

1. Sign in to Strava on the web (`strava.com`) and go to **Settings → My Account**.
2. Scroll to **Download or Delete Your Account** and click **Get Started**.
3. Click **Request Your Archive** (you do *not* need to delete your account).
4. Wait for Strava's email with the archive download link, then download the `.zip` file.
5. Open **Year in Motion**, optionally set your display name and units (`KM` / `MI`), and drop the `.zip` onto the upload card.

---

## How to Run Locally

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

`npm run build` outputs a static bundle to `dist/`, ready to deploy directly on **Vercel** (zero-config Vite static preset, `vercel.json` included).

---

## Privacy & Git Hygiene

`.gitignore` excludes `*.zip`, `*.csv`, `*.gpx`, `*.tcx`, `*.fit`, `*.gz`, `.env*`, and `export_*/` so personal export archives are never committed.

---

Not affiliated with Strava.
