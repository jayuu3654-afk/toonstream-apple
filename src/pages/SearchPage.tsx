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

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["smart-search", q],
    queryFn: () => fetchSmartSearch(q),
    enabled: q.trim().length >= 2,
  });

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

      {q.trim().length < 2 ? (
        <p className="text-sm text-ink-muted">Type at least 2 characters to search series and movies.</p>
      ) : isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-[14px] bg-surface-elevated" />
          ))}
        </div>
      ) : results.length > 0 ? (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {results.map((item) => (
            <MediaCard key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">No titles found matching &ldquo;{q}&rdquo;.</p>
      )}
    </div>
  );
}
