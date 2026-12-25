// Lovable Cloud / Supabase Edge Function (Deno TypeScript)
// Proxies https://toonstream.us/aaip/* with browser User-Agent so CORS & 403 are handled server-side.

const API_BASE = "https://toonstream.us/aaip";
const BROWSER_UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

const ALLOWED_PREFIXES = [
  "/series",
  "/movies",
  "/episode",
  "/related",
  "/cast",
  "/director",
  "/tags",
  "/genres",
  "/letters",
  "/search",
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const reqUrl = new URL(req.url);
  const pathParam = reqUrl.searchParams.get("path") ?? "/series?page=1&limit=18";
  const normalizedPath = pathParam.startsWith("/") ? pathParam : `/${pathParam}`;

  const allowed = ALLOWED_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix));
  if (!allowed || normalizedPath.includes("..")) {
    return new Response(JSON.stringify({ error: "Blocked path" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const upstream = await fetch(`${API_BASE}${normalizedPath}`, {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "application/json",
      },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60, s-maxage=120",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upstream error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
