# Live Deployment Instructions (Bolt.new / Lovable / Vercel / Cloudflare)

> **Note for AI Agents & Developers:**  
> Before going live, **replace/bypass the local development `/aaip` Vite proxy** in `vite.config.ts` with a real server-side/edge proxy. The `toonstreamCacheProxy` middleware in `vite.config.ts` **only runs during `vite dev`** and does **not** exist in production static builds.

## Required Changes When Deploying Live

1. **Switch Catalog API from local `/aaip` to a Server/Edge Proxy**
   - **Option A — Supabase / Lovable Cloud Edge Function (Recommended):**
     - Deploy `supabase/functions/toonstream-proxy/index.ts`.
     - Set these environment variables in your host:
       ```env
       VITE_TOONSTREAM_API_BASE=edge
       VITE_SUPABASE_URL=https://<your-project>.supabase.co
       VITE_SUPABASE_ANON_KEY=<your-anon-key>
       ```
     - `src/lib/api.ts` will automatically route all catalog requests through the deployed Edge Function instead of local `/aaip`.
   - **Option B — Custom Serverless Proxy (Vercel / Netlify / Cloudflare Workers):**
     - Create a server route at `/aaip/*` (or set `VITE_TOONSTREAM_API_BASE` to your proxy URL).
     - Forward `GET` requests to `https://toonstream.us/aaip/*`.
     - **Always attach a browser `User-Agent` header** (e.g. `Mozilla/5.0 ...`) — requests without it return HTTP `403`.
     - Add cache headers (e.g. `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`) for fast loading.

2. **Keep Anti-Redirect Shield & `no-referrer` Enabled**
   - In `src/components/SourcePlayer.tsx`, keep:
     - `sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"` (no `allow-popups`, no `allow-top-navigation`) when `shieldOn` is `true` (default).
     - `referrerPolicy="no-referrer"` so video embed hosts do not block or refuse connections from your live/preview domain.

3. **Firebase Auth & Firestore Rules**
   - Publish `firestore.rules` (permanent, non-expiring owner-only rules) in Firebase Console → Firestore → Rules.
   - Add your live domain (e.g. `your-app.bolt.host` / `your-app.vercel.app`) to **Firebase Console → Authentication → Settings → Authorised Domains** so Google Sign-In works.
