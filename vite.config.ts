import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const UPSTREAM = "https://toonstream.us";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

interface CacheEntry {
  body: string;
  contentType: string;
  status: number;
  expiresAt: number;
}

const memCache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<CacheEntry>>();

function ttlFor(path: string): number {
  if (path.includes("/random")) return 2 * 60_000;
  if (/\/(series|movies)\/[^/?]+/.test(path)) return 10 * 60_000;
  return 5 * 60_000;
}

async function fetchUpstream(reqPath: string): Promise<CacheEntry> {
  const existing = inFlight.get(reqPath);
  if (existing) return existing;

  const task = (async () => {
    const res = await fetch(`${UPSTREAM}${reqPath}`, {
      headers: {
        "User-Agent": UA,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(12_000),
    });
    const body = await res.text();
    const contentType = res.headers.get("content-type") || "application/json; charset=utf-8";
    const entry: CacheEntry = {
      body,
      contentType,
      status: res.status,
      expiresAt: Date.now() + ttlFor(reqPath),
    };
    if (res.ok) {
      if (memCache.size > 400) {
        const firstKey = memCache.keys().next().value;
        if (firstKey) memCache.delete(firstKey);
      }
      memCache.set(reqPath, entry);
    }
    return entry;
  })().finally(() => {
    inFlight.delete(reqPath);
  });

  inFlight.set(reqPath, task);
  return task;
}

function toonstreamCacheProxy(): Plugin {
  return {
    name: "toonstream-cache-proxy",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "";
        if (req.method !== "GET" || !url.startsWith("/aaip/")) {
          next();
          return;
        }

        const cached = memCache.get(url);
        const now = Date.now();
        if (cached && cached.expiresAt > now) {
          res.statusCode = cached.status;
          res.setHeader("Content-Type", cached.contentType);
          res.setHeader("X-Cache", "HIT");
          res.setHeader("Cache-Control", "public, max-age=120");
          res.end(cached.body);
          return;
        }

        // Stale-while-revalidate: serve stale instantly and refresh in background
        if (cached) {
          void fetchUpstream(url).catch(() => {});
          res.statusCode = cached.status;
          res.setHeader("Content-Type", cached.contentType);
          res.setHeader("X-Cache", "STALE");
          res.setHeader("Cache-Control", "public, max-age=60");
          res.end(cached.body);
          return;
        }

        try {
          const entry = await fetchUpstream(url);
          res.statusCode = entry.status;
          res.setHeader("Content-Type", entry.contentType);
          res.setHeader("X-Cache", "MISS");
          res.setHeader("Cache-Control", entry.status === 200 ? "public, max-age=120" : "no-store");
          res.end(entry.body);
        } catch (err) {
          res.statusCode = 502;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Upstream proxy error", detail: err instanceof Error ? err.message : String(err) }));
        }
      });
    },
  };
}

export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? "/toonstream-apple/" : "/",
  plugins: [react(), tailwindcss(), toonstreamCacheProxy()],
  optimizeDeps: {
    include: ["react", "react-dom", "react-router-dom", "@tanstack/react-query", "lucide-react", "sonner"],
  },
  server: {
    host: true,
    port: 5173,
    allowedHosts: true,
    cors: true,
    proxy: {
      "/aaip": {
        target: UPSTREAM,
        changeOrigin: true,
        headers: {
          "User-Agent": UA,
          Accept: "application/json",
        },
      },
    },
  },
});
