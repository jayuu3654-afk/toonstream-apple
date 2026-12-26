# ToonStream+ (Apple TV+ Style Anime & Cartoon Streaming)

> **IMPORTANT FOR LIVE DEPLOYMENT (Bolt.new / Lovable / Vercel / Cloudflare / Netlify):**  
> When deploying this project live, **do NOT use the local Vite `/aaip` dev proxy** (`vite.config.ts`). Switch API calls to a real server/edge proxy (`supabase/functions/toonstream-proxy` or a serverless proxy forwarding to `https://toonstream.us/aaip/*` with a browser `User-Agent` header). See **[DEPLOY.md](./DEPLOY.md)** for the exact checklist.

Full-stack **React 19 + TypeScript + Tailwind CSS v4 + Vite** streaming app with **Firebase Auth/Firestore** + **Lovable Cloud / Supabase** support and live catalog from `toonstream.us`.

## Features

- **Apple TV+ UI** — Frosted-glass navbar, rotating full-bleed hero, horizontal poster rails, smooth transitions.
- **Real Server Mapping** — `src/data/servers.json` rewrites old/dead domains (e.g. `as-cdn26.top` → `ravok.buzz` as **SERVER 1 · PLAY** default) and filters disabled servers.
- **Streaming Player** — Clean multi-server switcher (zero popups/ads), quality filter chips, **Download Hub modal** (`src/data/downloadproviders.json`), **Prev/Next episode** (`P`/`N` shortcuts), watched checkmarks, and trailer modal.
- **Discovery** — **Spotlight Command Palette** (`⌘K` / `Ctrl+K` / `/`), **Weekly Schedule** (`/schedule`), **A–Z Browse & Multi-Filter** (`/browse`), **Series & Movies Catalog** with search & genre chips.
- **Full-Stack Cloud Ready (`supabase/`)** — PostgreSQL schema with strict RLS (`profiles`, `watchlist`, `continue_watching`, `ratings`, `comments`, `dead_reports`, `content_requests`), `avatars` Storage bucket, `/admin` moderation dashboard, and Deno Edge Function proxy (`toonstream-proxy`).
- **PWA** — `public/manifest.json` + `public/sw.js`.

## Local Development

```bash
npm install
npm run dev
```

For Lovable Cloud / Supabase sync, copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then apply `supabase/migrations/001_init.sql`.

For production hosting, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's build environment and deploy `supabase/functions/toonstream-proxy` to that Supabase project. Catalog requests then use the Edge Function automatically; the `/aaip` Vite proxy is development-only. If the app is deployed without Supabase credentials, configure `VITE_TOONSTREAM_API_BASE` to a reachable API/proxy URL before building.
