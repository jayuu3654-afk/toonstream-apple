import { Play, Star } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { fetchMovieDetail, fetchSeriesDetail } from "../lib/api";
import type { MediaSummary } from "../lib/types";

export function MediaCard({ item }: { item: MediaSummary }) {
  const to = item.kind === "movie" ? `/movies/${item.slug}` : `/series/${item.slug}`;
  const prefetchedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  function schedulePrefetch() {
    if (prefetchedRef.current || timerRef.current) return;
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      prefetchedRef.current = true;
      if (item.kind === "movie") {
        void fetchMovieDetail(item.slug).catch(() => {});
      } else {
        void fetchSeriesDetail(item.slug).catch(() => {});
      }
    }, 300);
  }

  function cancelPrefetch() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  return (
    <Link
      to={to}
      onMouseEnter={schedulePrefetch}
      onMouseLeave={cancelPrefetch}
      onFocus={schedulePrefetch}
      onBlur={cancelPrefetch}
      className="group block focus:outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[14px] border border-white/10 bg-surface-elevated transition-all duration-300 group-hover:scale-[1.03] group-hover:border-white/30 group-hover:shadow-2xl group-hover:shadow-black">
        {item.poster ? (
          <img
            src={item.poster}
            alt={item.meta.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">No Artwork</div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

        <span
          className={`absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide backdrop-blur-md ${
            item.kind === "movie"
              ? "bg-apple-blue/80 text-white"
              : "bg-black/70 text-ink border border-white/15"
          }`}
        >
          {item.kind === "movie" ? "Movie" : "Series"}
        </span>

        {item.meta.rating > 0 ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-apple-amber backdrop-blur-md">
            <Star className="h-2.5 w-2.5 fill-current" />
            {item.meta.rating.toFixed(1)}
          </span>
        ) : null}

        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-black shadow-xl backdrop-blur-md">
            <Play className="ml-0.5 h-5 w-5 fill-current" />
          </span>
        </div>
      </div>

      <div className="mt-2.5 space-y-0.5 px-0.5">
        <h3 className="line-clamp-1 text-sm font-medium text-ink transition group-hover:text-white">
          {item.meta.title}
        </h3>
        <p className="text-xs text-ink-muted">
          {item.kind === "movie" ? "Movie" : "Series"}
          {item.meta.year ? ` · ${item.meta.year}` : ""}
        </p>
      </div>
    </Link>
  );
}
