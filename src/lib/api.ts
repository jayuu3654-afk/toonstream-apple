import serversData from "../data/servers.json";
import type {
  EpisodeItem,
  MediaKind,
  MediaMeta,
  MediaSummary,
  MovieDetail,
  PaginatedCatalog,
  SeasonItem,
  SeriesDetail,
  StreamSource,
} from "./types";

interface ServerRule {
  name: string;
  nickname: string;
  oldUrl: string;
  url: string;
  order: number;
  enabled: boolean;
}

const SERVER_RULES: ServerRule[] = (serversData as ServerRule[]).map((s) => ({
  name: String(s.name || "").trim(),
  nickname: String(s.nickname || s.name || "").trim(),
  oldUrl: String(s.oldUrl || "").trim(),
  url: String(s.url || "").trim(),
  order: Number(s.order ?? 999),
  enabled: s.enabled !== false,
}));

function mapSourceWithServer(rawUrl: string): { url: string; serverName: string; order: number; enabled: boolean } {
  let fixedUrl = rawUrl.trim();
  for (const s of SERVER_RULES) {
    const matchesOld = Boolean(s.oldUrl && fixedUrl.startsWith(s.oldUrl));
    const matchesNew = Boolean(s.url && fixedUrl.startsWith(s.url));
    if (!matchesOld && !matchesNew) continue;
    if (matchesOld && s.url) {
      fixedUrl = s.url + fixedUrl.slice(s.oldUrl.length);
    }
    return {
      url: fixedUrl,
      serverName: s.nickname || s.name || "Server",
      order: s.order,
      enabled: s.enabled,
    };
  }
  try {
    const host = new URL(fixedUrl).hostname.replace(/^www\./, "").split(".")[0] || "Server";
    return { url: fixedUrl, serverName: host.charAt(0).toUpperCase() + host.slice(1), order: 999, enabled: true };
  } catch {
    return { url: fixedUrl, serverName: "Server", order: 999, enabled: true };
  }
}

const DEFAULT_PROD_PROXY = "https://qahnrypoinbhykvorzya.supabase.co/functions/v1/toonstream-proxy";
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const EXPLICIT_BASE = (import.meta.env.VITE_TOONSTREAM_API_BASE as string | undefined)?.trim();

// Use local Vite /aaip cache proxy in dev unless overridden; in production/Bolt.new,
// automatically route through the deployed Supabase Edge Function proxy.
const CONFIGURED_BASE =
  EXPLICIT_BASE || (SUPABASE_URL ? "edge" : import.meta.env.DEV ? "/aaip" : DEFAULT_PROD_PROXY);

function buildUrl(pathWithQuery: string): string {
  const normalized = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  if (CONFIGURED_BASE === "edge" && SUPABASE_URL) {
    return `${SUPABASE_URL.replace(/\/+$/, "")}/functions/v1/toonstream-proxy?path=${encodeURIComponent(normalized)}`;
  }
  if (CONFIGURED_BASE.includes("/functions/v1/toonstream-proxy")) {
    return `${CONFIGURED_BASE.replace(/\/+$/, "")}?path=${encodeURIComponent(normalized)}`;
  }
  return `${CONFIGURED_BASE.replace(/\/+$/, "")}${normalized}`;
}

const jsonMemCache = new Map<string, { data: unknown; expiresAt: number }>();
const jsonInFlight = new Map<string, Promise<unknown>>();
const LS_CACHE_PREFIX = "ts_api_v1:";

function readSessionCache(key: string): unknown | null {
  try {
    const raw = localStorage.getItem(LS_CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data: unknown; expiresAt: number };
    if (parsed.expiresAt > Date.now()) return parsed.data;
    localStorage.removeItem(LS_CACHE_PREFIX + key);
  } catch {
    // ignore storage quota errors
  }
  return null;
}

function writeSessionCache(key: string, data: unknown, ttlMs: number): void {
  if (!key.startsWith("/series?page=1") && !key.startsWith("/movies?page=1")) return;
  try {
    localStorage.setItem(LS_CACHE_PREFIX + key, JSON.stringify({ data, expiresAt: Date.now() + ttlMs }));
  } catch {
    // ignore quota errors
  }
}

function clientTtlFor(path: string): number {
  if (path.includes("/random")) return 2 * 60_000;
  if (/\/(series|movies)\/[^/?]+/.test(path)) return 10 * 60_000;
  return 5 * 60_000;
}

async function fetchJson(pathWithQuery: string): Promise<unknown> {
  const key = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  const cached = jsonMemCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const diskCached = readSessionCache(key);
  if (diskCached !== null) {
    jsonMemCache.set(key, { data: diskCached, expiresAt: Date.now() + clientTtlFor(key) });
    return diskCached;
  }

  const pending = jsonInFlight.get(key);
  if (pending) return pending;

  const task = (async () => {
    const res = await fetch(buildUrl(key), {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`ToonStream API error (${res.status})`);
    }
    const data = await res.json();
    if (jsonMemCache.size > 250) {
      const firstKey = jsonMemCache.keys().next().value;
      if (firstKey) jsonMemCache.delete(firstKey);
    }
    const ttl = clientTtlFor(key);
    jsonMemCache.set(key, { data, expiresAt: Date.now() + ttl });
    writeSessionCache(key, data, ttl);
    return data;
  })().finally(() => {
    jsonInFlight.delete(key);
  });

  jsonInFlight.set(key, task);
  return task;
}

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown, fb = ""): string {
  return typeof v === "string" ? v : v == null ? fb : String(v);
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => str(x).trim()).filter(Boolean) : [];
}

export function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSlug(url: string, kind: MediaKind): string {
  const prefix = kind === "movie" ? "/movies/" : "/series/";
  const cleaned = url.trim().replace(/\/+$/, "");
  if (cleaned.startsWith(prefix)) return cleaned.slice(prefix.length);
  const parts = cleaned.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

function normMeta(raw: unknown): MediaMeta {
  const m = isRec(raw) ? raw : {};
  const directorRaw = m.director;
  return {
    title: str(m.title, "Untitled"),
    original_name: typeof m.original_name === "string" ? m.original_name : undefined,
    genres: strArr(m.genres),
    tags: strArr(m.tags),
    year: str(m.year),
    running_time: str(m.running_time),
    story: stripHtml(str(m.story)),
    director: Array.isArray(directorRaw) ? strArr(directorRaw) : directorRaw ? [str(directorRaw)] : [],
    cast: strArr(m.cast),
    rating: Number(m.rating) || 0,
    languages: str(m.languages),
    status: str(m.status),
    total_seasons: typeof m.total_seasons === "number" ? m.total_seasons : undefined,
    total_episodes: typeof m.total_episodes === "number" ? m.total_episodes : undefined,
  };
}

function normSources(raw: unknown): StreamSource[] {
  if (!Array.isArray(raw)) return [];
  const list: StreamSource[] = [];
  for (const s of raw) {
    let rawUrl = "";
    let language = "Multi";
    let quality = "HD";
    let type = "stream";
    if (typeof s === "string") {
      rawUrl = s;
    } else if (isRec(s) && typeof s.url === "string") {
      rawUrl = s.url;
      language = str(s.language, "Multi");
      quality = str(s.quality, "HD");
      type = str(s.type, "stream");
    }
    if (!isSafeHttpUrl(rawUrl)) continue;
    const mapped = mapSourceWithServer(rawUrl);
    if (!mapped.enabled) continue;
    list.push({
      url: mapped.url,
      language,
      quality,
      type,
      serverName: mapped.serverName,
      order: mapped.order,
    });
  }
  list.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  return list;
}

function normSummary(raw: unknown, kind: MediaKind): MediaSummary | null {
  if (!isRec(raw)) return null;
  const url = str(raw.url);
  const slug = extractSlug(url, kind);
  if (!slug) return null;
  const imgs = isRec(raw.images) ? raw.images : {};
  return {
    id: str(raw._id, slug),
    slug,
    kind,
    url: url || `${kind === "movie" ? "/movies/" : "/series/"}${slug}`,
    poster: isSafeHttpUrl(imgs.poster) ? imgs.poster : null,
    backdrop: isSafeHttpUrl(imgs.backdrop) ? imgs.backdrop : null,
    trailer: isSafeHttpUrl(raw.trailer) ? raw.trailer : null,
    meta: normMeta(raw.meta),
  };
}

function normSeasons(raw: unknown): SeasonItem[] {
  if (!Array.isArray(raw)) return [];
  const seasons: SeasonItem[] = [];
  for (const s of raw) {
    if (!isRec(s)) continue;
    const seasonNum = Number(s.season) || 1;
    const epsRaw = Array.isArray(s.episodes) ? s.episodes : [];
    const episodes: EpisodeItem[] = [];
    for (const ep of epsRaw) {
      if (!isRec(ep)) continue;
      episodes.push({
        season: seasonNum,
        episode: Number(ep.episode) || 1,
        title: str(ep.title, `Episode ${Number(ep.episode) || 1}`),
        image: isSafeHttpUrl(ep.image) ? ep.image : null,
        sources: normSources(ep.sources),
      });
    }
    seasons.push({ season: seasonNum, episodes });
  }
  return seasons.sort((a, b) => a.season - b.season);
}

export async function fetchHomeFeed() {
  const [seriesRes, moviesRes, randSeriesRes, randMoviesRes] = await Promise.allSettled([
    fetchJson("/series?page=1&limit=18"),
    fetchJson("/movies?page=1&limit=18"),
    fetchJson("/series/random?limit=12"),
    fetchJson("/movies/random?limit=12"),
  ]);

  const parsePage = (raw: unknown, kind: MediaKind) => {
    if (!isRec(raw) || !Array.isArray(raw.data)) return { items: [] as MediaSummary[], total: 0 };
    const items = raw.data.map((d) => normSummary(d, kind)).filter((x): x is MediaSummary => x !== null);
    return { items, total: typeof raw.total === "number" ? raw.total : items.length };
  };

  const parseRand = (raw: unknown, kind: MediaKind) => {
    const arr = Array.isArray(raw) ? raw : isRec(raw) && Array.isArray(raw.data) ? raw.data : [];
    return arr.map((d) => normSummary(d, kind)).filter((x): x is MediaSummary => x !== null);
  };

  const series = seriesRes.status === "fulfilled" ? parsePage(seriesRes.value, "series") : { items: [], total: 0 };
  const movies = moviesRes.status === "fulfilled" ? parsePage(moviesRes.value, "movie") : { items: [], total: 0 };
  const randomSeries = randSeriesRes.status === "fulfilled" ? parseRand(randSeriesRes.value, "series") : [];
  const randomMovies = randMoviesRes.status === "fulfilled" ? parseRand(randMoviesRes.value, "movie") : [];

  const heroPool = [...series.items, ...movies.items].filter((x) => Boolean(x.backdrop));
  return {
    featured: heroPool.slice(0, 5),
    latestSeries: series.items,
    latestMovies: movies.items,
    randomSeries,
    randomMovies,
    totalSeries: series.total,
    totalMovies: movies.total,
  };
}

const fullIndexCache = new Map<MediaKind, { items: MediaSummary[]; expiresAt: number }>();
const fullIndexInFlight = new Map<MediaKind, Promise<MediaSummary[]>>();

export async function fetchFullIndex(kind: MediaKind): Promise<MediaSummary[]> {
  const cached = fullIndexCache.get(kind);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const pending = fullIndexInFlight.get(kind);
  if (pending) return pending;

  const task = (async () => {
    const endpoint = kind === "movie" ? "/movies" : "/series";
    // /aaip/movies accepts limit=1000 (1 call), /aaip/series caps at 50 (parallel remaining pages)
    const firstLimit = kind === "movie" ? 1000 : 50;
    const first = await fetchJson(`${endpoint}?page=1&limit=${firstLimit}`);
    const seen = new Set<string>();
    const all: MediaSummary[] = [];

    const addBatch = (raw: unknown) => {
      if (!isRec(raw) || !Array.isArray(raw.data)) return;
      for (const rawItem of raw.data) {
        const item = normSummary(rawItem, kind);
        if (item && !seen.has(item.slug)) {
          seen.add(item.slug);
          all.push(item);
        }
      }
    };

    addBatch(first);

    const totalPages =
      isRec(first) && typeof first.totalPages === "number"
        ? first.totalPages
        : isRec(first) && typeof first.total === "number"
          ? Math.max(1, Math.ceil(first.total / (all.length || firstLimit)))
          : 1;

    if (totalPages > 1) {
      const pageNums = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
      const rest = await Promise.allSettled(
        pageNums.map((p) => fetchJson(`${endpoint}?page=${p}&limit=${firstLimit}`)),
      );
      for (const res of rest) {
        if (res.status === "fulfilled") addBatch(res.value);
      }
    }

    if (all.length > 0) {
      fullIndexCache.set(kind, { items: all, expiresAt: Date.now() + 10 * 60_000 });
    }
    return all;
  })().finally(() => {
    fullIndexInFlight.delete(kind);
  });

  fullIndexInFlight.set(kind, task);
  return task;
}

export async function fetchCatalog(
  kind: MediaKind,
  page: number,
  limit = 24,
  q = "",
  genre = "",
): Promise<PaginatedCatalog> {
  const endpoint = kind === "movie" ? "/movies" : "/series";
  const hasFilter = Boolean(q.trim() || genre.trim());

  if (!hasFilter) {
    const raw = await fetchJson(`${endpoint}?page=${page}&limit=${limit}`);
    if (!isRec(raw) || !Array.isArray(raw.data)) {
      return { page, limit, total: 0, totalPages: 0, items: [] };
    }
    const items = raw.data.map((d) => normSummary(d, kind)).filter((x): x is MediaSummary => x !== null);
    const total = typeof raw.total === "number" ? raw.total : items.length;
    const totalPages = typeof raw.totalPages === "number" ? raw.totalPages : Math.max(1, Math.ceil(total / limit));
    return { page, limit, total, totalPages, items };
  }

  const all = await fetchFullIndex(kind);
  const nq = q.trim().toLowerCase();
  const ng = genre.trim().toLowerCase();
  const tokens = nq.split(/\s+/).filter(Boolean);

  const filtered = all.filter((item) => {
    if (ng && !item.meta.genres.some((g) => g.toLowerCase() === ng)) return false;
    if (tokens.length > 0) {
      const hay = [
        item.meta.title,
        item.meta.original_name ?? "",
        item.slug.replace(/-/g, " "),
        item.meta.genres.join(" "),
        item.meta.languages,
        item.meta.tags.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return tokens.every((t) => hay.includes(t));
    }
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return { page, limit, total, totalPages, items: filtered.slice(start, start + limit) };
}

export async function fetchSeriesDetail(slug: string): Promise<SeriesDetail | null> {
  const raw = await fetchJson(`/series/${encodeURIComponent(slug)}`);
  const payload = isRec(raw) && isRec(raw.data) ? raw.data : raw;
  const base = normSummary(payload, "series");
  if (!base || !isRec(payload)) return null;
  return { ...base, seasons: normSeasons(payload.seasons) };
}

export async function fetchMovieDetail(slug: string): Promise<MovieDetail | null> {
  const raw = await fetchJson(`/movies/${encodeURIComponent(slug)}`);
  const payload = isRec(raw) && isRec(raw.data) ? raw.data : raw;
  const base = normSummary(payload, "movie");
  if (!base || !isRec(payload)) return null;
  return { ...base, sources: normSources(payload.sources) };
}

export async function fetchRelated(kind: MediaKind, slug: string): Promise<MediaSummary[]> {
  try {
    const raw = await fetchJson(`/related/${kind === "movie" ? "movies" : "series"}/${encodeURIComponent(slug)}`);
    const arr = Array.isArray(raw) ? raw : isRec(raw) && Array.isArray(raw.data) ? raw.data : [];
    return arr.map((d) => normSummary(d, kind)).filter((x): x is MediaSummary => x !== null).slice(0, 12);
  } catch {
    return [];
  }
}

function scoreMatch(item: MediaSummary, q: string, tokens: string[]): number {
  const title = item.meta.title.toLowerCase();
  const orig = (item.meta.original_name ?? "").toLowerCase();
  const slug = item.slug.replace(/-/g, " ").toLowerCase();
  const extra = `${item.meta.genres.join(" ")} ${item.meta.languages} ${item.meta.tags.join(" ")}`.toLowerCase();
  const full = `${title} ${orig} ${slug} ${extra}`;

  if (!tokens.every((t) => full.includes(t))) return 0;

  let score = 10;
  if (title === q || orig === q) score += 200;
  else if (title.startsWith(q) || orig.startsWith(q)) score += 120;
  else if (title.includes(q)) score += 80;
  else if (slug.includes(q)) score += 50;
  if (item.meta.rating > 0) score += item.meta.rating;
  return score;
}

export async function fetchSmartSearch(q: string): Promise<MediaSummary[]> {
  const trimmed = q.trim().toLowerCase();
  if (trimmed.length < 2) return [];
  const tokens = trimmed.split(/\s+/).filter(Boolean);

  const [allSeries, allMovies] = await Promise.all([
    fetchFullIndex("series").catch(() => [] as MediaSummary[]),
    fetchFullIndex("movie").catch(() => [] as MediaSummary[]),
  ]);

  const rank = (list: MediaSummary[]) =>
    list
      .map((item) => ({ item, score: scoreMatch(item, trimmed, tokens) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 24)
      .map((x) => x.item);

  return [...rank(allSeries), ...rank(allMovies)];
}
