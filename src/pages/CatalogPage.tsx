import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { fetchCatalog } from "../lib/api";
import type { MediaKind } from "../lib/types";

const GENRES = ["Action", "Adventure", "Animation", "Anime", "Comedy", "Drama", "Fantasy", "Hindi", "Sci-Fi & Fantasy"];

export function CatalogPage({ kind }: { kind: MediaKind }) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const q = params.get("q") ?? "";
  const genre = params.get("genre") ?? "";
  const [input, setInput] = useState(q);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["catalog", kind, page, q, genre],
    queryFn: () => fetchCatalog(kind, page, 24, q, genre),
    staleTime: 60_000,
  });

  function update(next: { page?: number; q?: string; genre?: string }) {
    const sp = new URLSearchParams();
    const p = next.page ?? 1;
    const nq = next.q !== undefined ? next.q : q;
    const ng = next.genre !== undefined ? next.genre : genre;
    if (p > 1) sp.set("page", String(p));
    if (nq.trim()) sp.set("q", nq.trim());
    if (ng.trim()) sp.set("genre", ng.trim());
    setParams(sp);
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-10 sm:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-apple-blue">
            {kind === "movie" ? "Films" : "Television"}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {kind === "movie" ? "Movies" : "Series"}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {data ? `${data.total} titles` : "Loading..."}
            {genre ? ` in ${genre}` : ""}
            {q ? ` matching "${q}"` : ""}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            update({ page: 1, q: input });
          }}
          className="relative w-full md:max-w-xs"
        >
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Filter ${kind === "movie" ? "movies" : "series"}...`}
            className="h-10 w-full rounded-full border border-white/15 bg-surface-elevated pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-white/40 focus:outline-none"
          />
        </form>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => update({ page: 1, genre: "" })}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition ${
            !genre ? "bg-ink text-black" : "border border-white/10 bg-white/[0.04] text-ink-muted hover:text-ink"
          }`}
        >
          All
        </button>
        {GENRES.map((g) => {
          const active = genre.toLowerCase() === g.toLowerCase();
          return (
            <button
              key={g}
              type="button"
              onClick={() => update({ page: 1, genre: active ? "" : g })}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                active ? "bg-ink text-black" : "border border-white/10 bg-white/[0.04] text-ink-muted hover:text-ink"
              }`}
            >
              {g}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 18 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-[14px] bg-surface-elevated" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-2xl border border-white/10 bg-surface-elevated p-10 text-center text-sm text-ink-muted">
          Unable to load catalog right now. Please try again.
        </div>
      ) : data && data.items.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {data.items.map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>

          {data.totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => update({ page: page - 1 })}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-surface-elevated px-4 py-2 text-sm text-ink transition hover:bg-white/10 disabled:opacity-35"
              >
                <ChevronLeft className="h-4 w-4" />
                Prev
              </button>
              <span className="text-sm text-ink-muted">
                {page} / {data.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => update({ page: page + 1 })}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-surface-elevated px-4 py-2 text-sm text-ink transition hover:bg-white/10 disabled:opacity-35"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/15 bg-surface-elevated/60 p-14 text-center">
          <p className="text-base font-semibold text-ink">No results found</p>
          <p className="mt-1 text-sm text-ink-muted">Try clearing your search or choosing another genre.</p>
        </div>
      )}
    </div>
  );
}
