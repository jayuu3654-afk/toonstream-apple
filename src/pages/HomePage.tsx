import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { HeroBanner } from "../components/HeroBanner";
import { MediaCard } from "../components/MediaCard";
import { MediaRow } from "../components/MediaRow";
import { useAuth } from "../contexts/AuthContext";
import { fetchFullIndex, fetchHomeFeed } from "../lib/api";
import { getContinueWatching, getWatchlist, toggleWatchlistItem } from "../lib/supabase";
import type { MediaSummary } from "../lib/types";

const HOME_LANGS = ["Hindi", "English", "Japanese", "Tamil", "Telugu"];

export function HomePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [scope, setScope] = useState<"all" | "series" | "movie">("all");
  const [visibleCount, setVisibleCount] = useState(24);
  const feedSentinelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["home-feed"],
    queryFn: fetchHomeFeed,
    staleTime: 60_000,
  });

  const { data: allSeries = [] } = useQuery({
    queryKey: ["full-index", "series"],
    queryFn: () => fetchFullIndex("series"),
    staleTime: 10 * 60_000,
    enabled: Boolean(data),
  });

  const { data: allMovies = [] } = useQuery({
    queryKey: ["full-index", "movie"],
    queryFn: () => fetchFullIndex("movie"),
    staleTime: 10 * 60_000,
    enabled: Boolean(data),
  });

  const { data: watchlist = [] } = useQuery({
    queryKey: ["watchlist", user?.id ?? "guest"],
    queryFn: () => getWatchlist(user?.id),
  });

  const { data: continueList = [] } = useQuery({
    queryKey: ["continue", user?.id ?? "guest"],
    queryFn: () => getContinueWatching(user?.id),
  });

  const savedKeys = useMemo(
    () => new Set(watchlist.map((w) => `${w.kind}:${w.slug}`)),
    [watchlist],
  );

  const recommended = useMemo(() => {
    if (!data) return [];
    const exclude = new Set([...watchlist.map((w) => w.slug), ...continueList.map((c) => c.slug)]);
    const pool = [...data.randomSeries, ...data.randomMovies, ...data.latestSeries];
    const seen = new Set<string>();
    return pool
      .filter((x) => {
        if (exclude.has(x.slug) || seen.has(x.slug)) return false;
        seen.add(x.slug);
        return true;
      })
      .sort((a, b) => b.meta.rating - a.meta.rating)
      .slice(0, 12);
  }, [data, watchlist, continueList]);

  const heroItems = useMemo(() => {
    if (!data) return [];
    if (scope === "series") return data.latestSeries.filter((x) => x.backdrop).slice(0, 5);
    if (scope === "movie") return data.latestMovies.filter((x) => x.backdrop).slice(0, 5);
    return data.featured;
  }, [data, scope]);

  const topRatedSeries = useMemo(
    () =>
      data
        ? [...data.latestSeries, ...data.randomSeries].sort((a, b) => b.meta.rating - a.meta.rating).slice(0, 12)
        : [],
    [data],
  );
  const topRatedMovies = useMemo(
    () =>
      data
        ? [...data.latestMovies, ...data.randomMovies].sort((a, b) => b.meta.rating - a.meta.rating).slice(0, 12)
        : [],
    [data],
  );

  const explorePool = useMemo(() => {
    const s = scope === "movie" ? [] : allSeries;
    const m = scope === "series" ? [] : allMovies;
    const mixed: MediaSummary[] = [];
    const maxLen = Math.max(s.length, m.length);
    for (let i = 0; i < maxLen; i++) {
      const si = s[i];
      const mi = m[i];
      if (si) mixed.push(si);
      if (mi) mixed.push(mi);
    }
    return mixed;
  }, [allSeries, allMovies, scope]);

  useEffect(() => {
    setVisibleCount(24);
  }, [scope]);

  useEffect(() => {
    const el = feedSentinelRef.current;
    if (!el || visibleCount >= explorePool.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(explorePool.length, prev + 24));
        }
      },
      { rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [explorePool.length, visibleCount]);

  async function handleToggle(item: MediaSummary) {
    const res = await toggleWatchlistItem(
      {
        slug: item.slug,
        kind: item.kind,
        title: item.meta.title,
        poster: item.poster ?? "",
        year: item.meta.year,
      },
      user?.id,
    );
    void qc.invalidateQueries({ queryKey: ["watchlist"] });
    toast.success(res.saved ? "Added to Library" : "Removed from Library");
  }

  if (isLoading) {
    return (
      <div className="space-y-10 pb-16">
        <div className="h-[68vh] min-h-[460px] w-full animate-pulse bg-surface-elevated" />
        <div className="grid grid-cols-2 gap-4 px-4 sm:grid-cols-4 sm:px-8 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-[14px] bg-surface-elevated" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink">Couldn&apos;t load ToonStream catalog</h1>
        <p className="mt-2 text-sm text-ink-muted">
          Check your network connection or Vite/Edge proxy configuration and refresh.
        </p>
      </div>
    );
  }

  const continueCards: MediaSummary[] = continueList.map((c) => ({
    id: `cont-${c.kind}-${c.slug}`,
    slug: c.slug,
    kind: c.kind,
    url: c.kind === "movie" ? `/movies/${c.slug}` : `/series/${c.slug}`,
    poster: c.poster || null,
    backdrop: null,
    trailer: null,
    meta: {
      title: c.title,
      genres: [],
      tags: [],
      year: c.kind === "series" ? `S${c.season} E${c.episode}` : "Resume",
      running_time: "",
      story: "",
      director: [],
      cast: [],
      rating: 0,
      languages: "",
      status: "",
    },
  }));

  const showSeries = scope === "all" || scope === "series";
  const showMovies = scope === "all" || scope === "movie";

  return (
    <div className="space-y-12 pb-20">
      <HeroBanner items={heroItems.length ? heroItems : data.featured} savedKeys={savedKeys} onToggleWatchlist={handleToggle} />

      {/* Apple Segmented Scope Filter + Language Hubs */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 sm:px-8">
        <div className="inline-flex rounded-full border border-white/10 bg-surface-elevated p-1">
          {(["all", "series", "movie"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setScope(tab)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                scope === tab ? "bg-ink text-black" : "text-ink-muted hover:text-ink"
              }`}
            >
              {tab === "all" ? "All" : tab === "series" ? "Series Only" : "Movies Only"}
            </button>
          ))}
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {HOME_LANGS.map((lang) => (
            <Link
              key={lang}
              to={`/${scope === "movie" ? "movies" : "series"}?q=${encodeURIComponent(lang)}`}
              className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-ink-muted transition hover:border-white/30 hover:text-ink"
            >
              {lang}
            </Link>
          ))}
        </div>
      </div>

      {continueCards.length > 0 ? (
        <MediaRow
          title="Continue Watching"
          subtitle="Pick up right where you left off"
          items={continueCards.filter((c) => scope === "all" || c.kind === scope)}
          seeAllTo="/library"
        />
      ) : null}

      {recommended.length > 0 && (continueCards.length > 0 || watchlist.length > 0) ? (
        <MediaRow
          title="Because You Watched"
          subtitle="Top-rated picks based on your library"
          items={recommended.filter((c) => scope === "all" || c.kind === scope)}
          seeAllTo="/browse"
        />
      ) : null}

      {showSeries ? (
        <>
          <MediaRow
            title="Latest Series"
            subtitle={data.totalSeries ? `${data.totalSeries} shows available` : undefined}
            items={data.latestSeries}
            seeAllTo="/series"
          />
          <MediaRow title="Top Rated Series" items={topRatedSeries} seeAllTo="/series" />
          <MediaRow title="Discover Series" items={data.randomSeries} />
        </>
      ) : null}

      {showMovies ? (
        <>
          <MediaRow
            title="Latest Movies"
            subtitle={data.totalMovies ? `${data.totalMovies} films available` : undefined}
            items={data.latestMovies}
            seeAllTo="/movies"
          />
          <MediaRow title="Top Rated Movies" items={topRatedMovies} seeAllTo="/movies" />
          <MediaRow title="Discover Movies" items={data.randomMovies} />
        </>
      ) : null}

      {/* Endless YouTube-style Explore Feed (Mixed Anime Series & Movies) */}
      {explorePool.length > 0 ? (
        <section className="mx-auto max-w-[1440px] space-y-6 px-4 pt-4 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-2 border-t border-white/10 pt-8">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink">
                {scope === "series"
                  ? "All Series"
                  : scope === "movie"
                    ? "All Movies"
                    : "Explore All Anime & Movies"}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                Showing {Math.min(visibleCount, explorePool.length)} of {explorePool.length} titles · Scroll to load more
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {explorePool.slice(0, visibleCount).map((item) => (
              <MediaCard key={`exp-${item.kind}-${item.slug}`} item={item} />
            ))}
          </div>

          <div ref={feedSentinelRef} className="flex justify-center py-6">
            {visibleCount < explorePool.length ? (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => Math.min(explorePool.length, prev + 24))}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-surface-elevated px-5 py-2 text-xs font-medium text-ink transition hover:bg-white/10"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin text-apple-blue" />
                Load more ({Math.min(visibleCount, explorePool.length)} / {explorePool.length})
              </button>
            ) : (
              <p className="text-xs text-ink-muted">You&apos;ve reached the end of the catalog</p>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
