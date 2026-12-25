import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { fetchSmartSearch } from "../lib/api";

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const [input, setInput] = useState(q);
  const [tab, setTab] = useState<"all" | "series" | "movie">("all");

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["smart-search", q],
    queryFn: () => fetchSmartSearch(q),
    enabled: q.trim().length >= 2,
  });

  const seriesResults = results.filter((r) => r.kind === "series");
  const movieResults = results.filter((r) => r.kind === "movie");

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-8">
      <div className="max-w-xl space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-ink">Search</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setParams(input.trim() ? { q: input.trim() } : {});
          }}
          className="relative"
        >
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search anime, movies, languages, genres..."
            className="h-12 w-full rounded-full border border-white/15 bg-surface-elevated pl-11 pr-5 text-sm text-ink placeholder:text-ink-muted focus:border-apple-blue focus:outline-none"
          />
        </form>
      </div>

      {results.length > 0 ? (
        <div className="inline-flex rounded-full border border-white/10 bg-surface-elevated p-1">
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "all" ? "bg-ink text-black" : "text-ink-muted"}`}
          >
            All ({results.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("series")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "series" ? "bg-ink text-black" : "text-ink-muted"}`}
          >
            Series ({seriesResults.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("movie")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${tab === "movie" ? "bg-ink text-black" : "text-ink-muted"}`}
          >
            Movies ({movieResults.length})
          </button>
        </div>
      ) : null}

      {q.trim().length < 2 ? (
        <p className="text-sm text-ink-muted">Type at least 2 characters to search series and movies.</p>
      ) : isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-[14px] bg-surface-elevated" />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="space-y-10">
          {(tab === "all" || tab === "series") && seriesResults.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-ink">Series ({seriesResults.length})</h2>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {seriesResults.map((item) => (
                  <MediaCard key={`series-${item.id}`} item={item} />
                ))}
              </div>
            </section>
          ) : null}

          {(tab === "all" || tab === "movie") && movieResults.length > 0 ? (
            <section className="space-y-4">
              <h2 className="text-xl font-bold text-ink">Movies ({movieResults.length})</h2>
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {movieResults.map((item) => (
                  <MediaCard key={`movie-${item.id}`} item={item} />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">No titles found matching &ldquo;{q}&rdquo;.</p>
      )}
    </div>
  );
}
