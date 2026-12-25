import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { toast } from "sonner";
import { HeroBanner } from "../components/HeroBanner";
import { MediaRow } from "../components/MediaRow";
import { useAuth } from "../contexts/AuthContext";
import { fetchHomeFeed } from "../lib/api";
import { getContinueWatching, getWatchlist, toggleWatchlistItem } from "../lib/supabase";
import type { MediaSummary } from "../lib/types";

export function HomePage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["home-feed"],
    queryFn: fetchHomeFeed,
    staleTime: 60_000,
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

  const recommended = useMemo(() => {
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

  return (
    <div className="space-y-12 pb-20">
      <HeroBanner items={data.featured} savedKeys={savedKeys} onToggleWatchlist={handleToggle} />

      {continueCards.length > 0 ? (
        <MediaRow title="Continue Watching" subtitle="Pick up right where you left off" items={continueCards} seeAllTo="/library" />
      ) : null}

      {recommended.length > 0 && (continueCards.length > 0 || watchlist.length > 0) ? (
        <MediaRow title="Because You Watched" subtitle="Top-rated picks based on your library" items={recommended} seeAllTo="/browse" />
      ) : null}

      <MediaRow
        title="Latest Series"
        subtitle={data.totalSeries ? `${data.totalSeries} shows available` : undefined}
        items={data.latestSeries}
        seeAllTo="/series"
      />

      <MediaRow
        title="Latest Movies"
        subtitle={data.totalMovies ? `${data.totalMovies} films available` : undefined}
        items={data.latestMovies}
        seeAllTo="/movies"
      />

      <MediaRow title="Discover Series" items={data.randomSeries} />
      <MediaRow title="Discover Movies" items={data.randomMovies} />
    </div>
  );
}
