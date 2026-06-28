# GlobTuner — Premium Global Online Radio

A premium-looking Expo (React Native) mobile app for streaming live radio
stations from around the world. Inspired by mytuner-style apps, designed
with a "Glass / Luxe DARK" aesthetic and neon-lime accent.

## Tech stack

- Expo Router (file-based routing)
- expo-audio for live HTTP/HLS stream playback
- expo-blur for frosted glass surfaces (mini-player, tab bar, sleep sheet)
- AsyncStorage for favourites + recently played
- FastAPI backend that proxies the public Radio Browser API
  (https://www.radio-browser.info)

## Features

- Bottom tabs: Home · Browse · Search · Favorites
- Home — Featured hero, **Nearby (auto-detected country)**, "Trending globally"
  carousel, "Recently played", "Listener favorites" — each capped at 10
  with a **Show all** link to a dedicated list screen (`/list?kind=...`)
- Browse — Country & Genre segmented control. Country tab is a 3-level
  drill-down: Country (flag tile grid) → Language (per-country language
  list with station counts) → Stations filtered by country + language.
  Genre tab is 2-level: Genre tile → Stations.
- Search — Debounced search across 50,000+ stations
- Favorites + Recently played (local, persisted)
- Full-screen Now Playing modal with blurred art background, play/pause,
  favourite toggle, decorative visualiser, sleep timer (Off/15/30/45/60 min)
- Docked frosted-glass mini-player above the bottom tab bar, opens the
  Now Playing modal on tap

## Catalogue scope

The catalogue is curated to **10 countries** only — stations from anywhere
else are dropped from every endpoint (trending, popular, search, by-genre,
by-country, nearby):

  United States, United Kingdom, Australia, New Zealand, Canada, India,
  Ireland, Spain, Germany, France.

## Backend endpoints (all prefixed with `/api`)

- `GET /` — health
- `GET /stations/trending?limit=`
- `GET /stations/popular?limit=`
- `GET /stations/by-country?country=&limit=` (ISO-2 code or name)
- `GET /stations/by-genre?genre=&limit=`
- `GET /stations/search?q=&limit=`
- `GET /nearby?country=&limit=` — stations from caller's country
- `GET /geo` — geo-locate caller (fallbacks to empty)
- `GET /countries` — sorted by station count desc
- `GET /genres` — curated premium list with counts
- `POST /stations/{uuid}/click` — registers a play with Radio Browser

## Known limitations

- Audio streaming via `expo-audio` cannot be validated reliably in the web
  preview because most live radio streams are HTTP-only (mixed content). It
  must be tested on Expo Go / a native build.
- No authentication, push notifications or AI integrations in this MVP
  (deferred per user choice).
