import { Check, Info, Play, Plus, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { MediaSummary } from "../lib/types";

interface HeroBannerProps {
  items: MediaSummary[];
  savedKeys: Set<string>;
  onToggleWatchlist: (item: MediaSummary) => void;
}

export function HeroBanner({ items, savedKeys, onToggleWatchlist }: HeroBannerProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 7000);
    return () => clearInterval(t);
  }, [items.length]);

  const current = items[index] ?? items[0];
  if (!current) return null;

  const isSaved = savedKeys.has(`${current.kind}:${current.slug}`);
  const detailPath = current.kind === "movie" ? `/movies/${current.slug}` : `/series/${current.slug}`;

  return (
    <section className="relative h-[68vh] min-h-[460px] max-h-[720px] w-full overflow-hidden bg-black">
      {current.backdrop ? (
        <img
          key={current.id}
          src={current.backdrop}
          alt={current.meta.title}
          className="h-full w-full object-cover object-center opacity-75 transition-opacity duration-700"
        />
      ) : null}

      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/20" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/45 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-4 pb-12 sm:px-8 sm:pb-16">
        <div className="max-w-2xl space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
            <span className="rounded-full bg-white/15 px-3 py-1 font-semibold uppercase tracking-wider text-ink backdrop-blur-md">
              {current.kind === "movie" ? "Featured Film" : "Featured Series"}
            </span>
            {current.meta.rating > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-apple-amber backdrop-blur-md">
                <Star className="h-3 w-3 fill-current" />
                {current.meta.rating.toFixed(1)}
              </span>
            ) : null}
            {current.meta.year ? <span>{current.meta.year}</span> : null}
            {current.meta.genres.slice(0, 2).map((g) => (
              <span key={g} className="before:mr-2 before:content-['·']">
                {g}
              </span>
            ))}
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-ink sm:text-5xl lg:text-6xl">
            {current.meta.title}
          </h1>

          {current.meta.story ? (
            <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-ink/80 sm:text-base">
              {current.meta.story}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to={detailPath}
              className="inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-black shadow-xl transition hover:scale-[1.02] hover:bg-white/90"
            >
              <Play className="h-4 w-4 fill-current" />
              Play Now
            </Link>
            <button
              type="button"
              onClick={() => onToggleWatchlist(current)}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-ink backdrop-blur-xl transition hover:bg-white/20"
            >
              {isSaved ? <Check className="h-4 w-4 text-apple-green" /> : <Plus className="h-4 w-4" />}
              {isSaved ? "In Library" : "Add to Library"}
            </button>
            <Link
              to={detailPath}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10 text-ink backdrop-blur-xl transition hover:bg-white/20"
              aria-label="Details"
            >
              <Info className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {items.length > 1 ? (
          <div className="mt-6 flex items-center gap-2">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Show slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? "w-8 bg-ink" : "w-2 bg-white/30 hover:bg-white/50"
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
