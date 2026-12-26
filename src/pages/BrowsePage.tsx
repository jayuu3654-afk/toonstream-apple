import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { MediaCard } from "../components/MediaCard";
import genresData from "../data/genres.json";
import { fetchFullIndex } from "../lib/api";
import type { MediaKind } from "../lib/types";

const LETTERS = ["ALL", "0-9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")];
const GENRES = (genresData as Array<{ name: string }>).map((g) => g.name).slice(0, 24);

export function BrowsePage() {
  const [kind, setKind] = useState<MediaKind>("series");
  const [genre, setGenre] = useState("");
  const [letter, setLetter] = useState("ALL");
  const [sort, setSort] = useState<"latest" | "rating" | "az">("latest");

  const { data: allItems = [], isLoading } = useQuery({
    queryKey: ["full-index", kind],
    queryFn: () => fetchFullIndex(kind),
    staleTime: 10 * 60_000,
  });

  const filtered = useMemo(() => {
    const ng = genre.trim().toLowerCase();
    const base = ng
      ? allItems.filter((x) => x.meta.genres.some((g) => g.toLowerCase() === ng))
      : [...allItems];
    const byLetter =
      letter === "ALL"
        ? base
        : letter === "0-9"
          ? base.filter((x) => /^[0-9]/.test(x.meta.title))
          : base.filter((x) => x.meta.title.toUpperCase().startsWith(letter));

    if (sort === "rating") byLetter.sort((a, b) => b.meta.rating - a.meta.rating);
    else if (sort === "az") byLetter.sort((a, b) => a.meta.title.localeCompare(b.meta.title));
    return byLetter;
  }, [allItems, genre, letter, sort]);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-10 sm:px-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-apple-blue">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          A–Z Explorer
        </div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Browse Catalog</h1>
      </div>

      <div className="grid gap-3 rounded-2xl border border-white/10 bg-surface-elevated p-4 sm:grid-cols-3">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as MediaKind)}
          className="h-10 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-ink focus:outline-none"
        >
          <option value="series">Series</option>
          <option value="movie">Movies</option>
        </select>

        <select
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="h-10 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-ink focus:outline-none"
        >
          <option value="">All Genres</option>
          {GENRES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "latest" | "rating" | "az")}
          className="h-10 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-ink focus:outline-none"
        >
          <option value="latest">Sort: Latest</option>
          <option value="rating">Sort: Highest Rated</option>
          <option value="az">Sort: A–Z</option>
        </select>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {LETTERS.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLetter(l)}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              letter === l ? "bg-ink text-black" : "bg-white/[0.05] text-ink-muted hover:text-ink"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-[14px] bg-surface-elevated" />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filtered.map((item) => (
            <MediaCard key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/15 bg-surface-elevated/60 p-12 text-center text-sm text-ink-muted">
          No titles match this filter combination.
        </div>
      )}
    </div>
  );
}
