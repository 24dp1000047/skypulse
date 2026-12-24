# SkyPulse — Live Weather Detection

A fast, lightweight, and deeply interactive weather detection web application built with **React**, **TypeScript**, **Vite**, and **Tailwind CSS**, ready for one-click deployment on **Cloudflare Pages**.

**Owner & Author:** Prateek

---

## Features

- **Dynamic Weather-Reactive Atmosphere** — Full-screen adaptive HTML5 Canvas that mirrors the live weather and day/night cycle (sunny rays, drifting clouds, parallax rain, thunderstorm lightning, snow, fog, moon, twinkling stars, and shooting stars). Automatically pauses when the tab is hidden and respects `prefers-reduced-motion`.
- **Multi-Model Ensemble Forecasting** — Blends and compares **ECMWF**, **GFS**, and **ICON** global weather models for higher accuracy, real agreement percentages, and temperature-spread confidence.
- **SkyPulse AI Weather Assistant** — Ask natural-language questions about the live forecast (rain timing, outfit advice, air quality, UV, wind, model comparisons, 7-day outlook) powered by a secure serverless endpoint (`functions/api/ask.ts`) with offline local fallback.
- **Hyper-Local Location Detection** — High-accuracy GPS detection paired with **OpenStreetMap Nominatim** + **Open-Meteo** search to resolve exact towns, villages, and suburbs.
- **Interactive 24-Hour Timeline Scrubber** — Drag or tap along the SVG temperature & precipitation curve to preview conditions hour by hour in the hero panel.
- **Weather Alerts & Threshold Notifications** — Live severity banners for thunderstorms, rain, extreme heat/cold, poor AQI, strong gusts, high UV, and low visibility, with customizable threshold sliders and optional browser notifications.
- **Live Weather Map** — Switch between an **Animated** global weather map (Wind, Rain, Clouds, Temp, Pressure — zero API key required) and an **Inspect** Leaflet map with click-anywhere coordinate detection, Dark/Street basemaps, RainViewer animated radar, and optional OpenWeatherMap overlays.
- **7-Day Expandable Forecast & Live Metrics** — Proportional min/max temperature range bars, Wind Compass, Air Quality (US AQI) gauge, Solar Arc, UV level, Humidity/Dew Point, Pressure, and Visibility.
- **Custom Themes & Instant Units** — Persistent **Auto**, **Dusk**, **Dark**, **Warm**, **Ocean**, **Forest**, and **Light** themes, plus zero-refetch `°C / km/h / hPa` ↔ `°F / mph / inHg` switching.
- **Smart Caching & Efficiency** — Stale-while-revalidate `localStorage` caching (10-min forecast TTL, 24-hr geocoding TTL), `AbortController` request deduplication, and code-split lazy-loaded map chunks.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6 |
| **Styling** | Tailwind CSS v4 |
| **Weather & AQI Data** | [Open-Meteo](https://open-meteo.com/) (Weather, Air Quality, ECMWF/GFS/ICON models) |
| **Geocoding** | OpenStreetMap Nominatim + Open-Meteo Geocoding |
| **Maps & Radar** | Windy Embed, Leaflet, RainViewer, OpenWeatherMap *(optional)* |
| **AI Backend** | Cloudflare Pages Functions (`functions/api/ask.ts`) |
| **Icons & Tests** | `lucide-react`, Vitest |

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Add your GEMINI_API_KEY (and optional VITE_OWM_API_KEY) inside .env

# 3. Start the development server
npm run dev

# 4. Run unit tests
npm test

# 5. Build for production
npm run build
```

---

## Deploy to Cloudflare Pages

1. Push this repository to **GitHub**.
2. Go to **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Use these build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Add environment variables under **Settings → Environment variables**:
   - `GEMINI_API_KEY` *(secret)* — enables live **SkyPulse AI** answers via `functions/api/ask.ts`
   - `VITE_OWM_API_KEY` *(optional)* — enables extra OpenWeatherMap layers inside the **Inspect** map
5. Click **Save and Deploy**.

> **Note:** Never commit your `.env` file to GitHub. It is already listed in `.gitignore`.

---

## Project Structure

```text
weatherapp/
├── functions/
│   └── api/ask.ts             # Cloudflare Pages Function for SkyPulse AI
├── public/
│   ├── _headers               # Caching & security headers
│   └── _redirects             # SPA fallback for Cloudflare Pages
├── src/
│   ├── components/            # UI, charts, canvas sky, alerts, AI chat, radar map
│   ├── hooks/                 # Geolocation, SWR weather fetch, watchlist
│   ├── lib/                   # API client, cache, AI predictor, alerts, themes, units, WMO
│   ├── types/                 # TypeScript interfaces
│   └── App.tsx                # Top-level app layout
├── .env.example               # Environment variable template
└── vite.config.ts             # Vite config + local /api/ask dev middleware
```

---

## Android App (Cloud APK Build via GitHub Actions)

SkyPulse includes a **Capacitor** Android wrapper (`android/`) with identical features and native GPS permissions.

- Every push to `main` automatically runs [`.github/workflows/android-apk.yml`](.github/workflows/android-apk.yml).
- Go to **GitHub → Actions → Build Android APK**, open the latest green run, and download **`SkyPulse-Android-APK`** (`app-debug.apk`).
- The APK securely calls `https://skypulse-nh6.pages.dev/api/ask` for live **SkyPulse AI** answers without bundling any API keys.

---

## License

Copyright © 2026 **Prateek**. All rights reserved.
