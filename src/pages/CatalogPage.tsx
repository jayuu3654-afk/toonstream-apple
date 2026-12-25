import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Play, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MediaCard } from "../components/MediaCard";
import { fetchCatalog } from "../lib/api";
import type { MediaKind } from "../lib/types";

const GENRES = ["Action", "Adventure", "Animation", "Anime", "Comedy", "Drama", "Fantasy", "Sci-Fi & Fantasy"];
const LANGUAGES = ["Hindi", "English", "Japanese", "Tamil", "Telugu"];

export function CatalogPage({ kind }: { kind: MediaKind }) {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const q = params.get("q") ?? "";
  const genre = params.get("genre") ?? "";
  const [input, setInput] = useState(q);
  const [sort, setSort] = useState<"latest" | "rating" | "az">("latest");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["catalog", kind, page, q, genre],
    queryFn: () => fetchCatalog(kind, page, 24, q, genre),
    staleTime: 60_000,
  });

  const sortedItems = useMemo(() => {
    const list = [...(data?.items ?? [])];
    if (sort === "rating") list.sort((a, b) => b.meta.rating - a.meta.rating);
    else if (sort === "az") list.sort((a, b) => a.meta.title.localeCompare(b.meta.title));
    return list;
  }, [data?.items, sort]);

  const featured = page === 1 && !q && !genre
    ? sortedItems.find((x) => Boolean(x.backdrop)) ?? sortedItems[0] ?? null
    : null;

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
    <div className="mx-auto max-w-[1440px] space-y-8 px-4 py-8 sm:px-8">
      {/* Dedicated Series / Movies Hub Hero */}
      {featured ? (
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-surface-elevated">
          {featured.backdrop ? (
            <img
              src={featured.backdrop}
              alt={featured.meta.title}
              className="absolute inset-0 h-full w-full object-cover opacity-40"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-transparent" />
          <div className="relative max-w-xl space-y-3 p-6 sm:p-10">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-ink backdrop-blur-md">
              {kind === "movie" ? "Movies Hub" : "Series Hub"}
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-4xl">{featured.meta.title}</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              {featured.meta.rating > 0 ? (
                <span className="inline-flex items-center gap-1 text-apple-amber">
                  <Star className="h-3 w-3 fill-current" />
                  {featured.meta.rating.toFixed(1)}
                </span>
              ) : null}
              {featured.meta.year ? <span>· {featured.meta.year}</span> : null}
              {featured.meta.languages ? <span>· {featured.meta.languages}</span> : null}
            </div>
            <Link
              to={kind === "movie" ? `/movies/${featured.slug}` : `/series/${featured.slug}`}
              className="mt-1 inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-xs font-semibold text-black transition hover:bg-white/85"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Watch Featured
            </Link>
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-apple-blue">
            {kind === "movie" ? "Films Collection" : "Shows Collection"}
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

        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              update({ page: 1, q: input });
            }}
            className="relative flex-1 md:w-64"
          >
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Search ${kind === "movie" ? "movies" : "series"}...`}
              className="h-10 w-full rounded-full border border-white/15 bg-surface-elevated pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-white/40 focus:outline-none"
            />
          </form>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as "latest" | "rating" | "az")}
            className="h-10 rounded-full border border-white/15 bg-surface-elevated px-3.5 text-xs font-medium text-ink focus:outline-none"
          >
            <option value="latest">Latest</option>
            <option value="rating">Top Rated</option>
            <option value="az">A–Z</option>
          </select>
        </div>
      </div>

      {/* Genre + Language Filter Pills */}
      <div className="space-y-2.5">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => update({ page: 1, genre: "", q: "" })}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition ${
              !genre && !q ? "bg-ink text-black" : "border border-white/10 bg-white/[0.04] text-ink-muted hover:text-ink"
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

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Language:</span>
          {LANGUAGES.map((lang) => {
            const active = q.toLowerCase() === lang.toLowerCase();
            return (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  const next = active ? "" : lang;
                  setInput(next);
                  update({ page: 1, q: next });
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? "bg-apple-blue text-white"
                    : "border border-white/10 bg-white/[0.03] text-ink-muted hover:text-ink"
                }`}
              >
                {lang}
              </button>
            );
          })}
        </div>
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
      ) : sortedItems.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {sortedItems.map((item) => (
              <MediaCard key={item.id} item={item} />
            ))}
          </div>

          {data && data.totalPages > 1 ? (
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
          <p className="mt-1 text-sm text-ink-muted">Try clearing your search or choosing another filter.</p>
        </div>
      )}
    </div>
  );
}
