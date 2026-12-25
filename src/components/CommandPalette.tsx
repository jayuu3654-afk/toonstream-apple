import { Search, Star, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchSmartSearch } from "../lib/api";
import type { MediaSummary } from "../lib/types";

const LS_RECENT = "ts_apple_recent_search_v1";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MediaSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [recents, setRecents] = useState<string[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem(LS_RECENT);
      setRecents(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setRecents([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        setResults(await fetchSmartSearch(trimmed));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  function pick(item: MediaSummary) {
    try {
      const next = [query.trim(), ...recents.filter((r) => r.toLowerCase() !== query.trim().toLowerCase())]
        .filter((x) => x.length >= 2)
        .slice(0, 6);
      localStorage.setItem(LS_RECENT, JSON.stringify(next));
    } catch {
      // ignore
    }
    onClose();
    setQuery("");
    navigate(item.kind === "movie" ? `/movies/${item.slug}` : `/series/${item.slug}`);
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-start justify-center bg-black/75 px-4 pt-[12vh] backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-white/15 bg-surface-elevated shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
          <Search className="h-5 w-5 text-ink-muted" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Spotlight search anime, movies, languages..."
            className="flex-1 bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-3">
          {!query.trim() && recents.length > 0 ? (
            <div className="mb-3 px-1">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Recent</p>
              <div className="flex flex-wrap gap-1.5">
                {recents.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setQuery(r)}
                    className="rounded-full bg-white/[0.06] px-3 py-1 text-xs text-ink hover:bg-white/15"
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {loading ? (
            <p className="py-8 text-center text-xs text-ink-muted">Searching...</p>
          ) : results.length > 0 ? (
            <div className="space-y-3">
              {(["series", "movie"] as const).map((kind) => {
                const group = results.filter((r) => r.kind === kind);
                if (!group.length) return null;
                return (
                  <div key={kind} className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      {kind === "series" ? `Series (${group.length})` : `Movies (${group.length})`}
                    </p>
                    {group.map((item) => (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        onClick={() => pick(item)}
                        className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/10"
                      >
                        <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg bg-black">
                          {item.poster ? <img src={item.poster} alt="" className="h-full w-full object-cover" /> : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{item.meta.title}</p>
                          <p className="flex items-center gap-2 text-xs text-ink-muted">
                            <span className="capitalize">{item.kind}</span>
                            {item.meta.year ? <span>· {item.meta.year}</span> : null}
                            {item.meta.rating > 0 ? (
                              <span className="inline-flex items-center gap-0.5 text-apple-amber">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                {item.meta.rating.toFixed(1)}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          ) : query.trim().length >= 2 ? (
            <p className="py-8 text-center text-xs text-ink-muted">No titles found for &ldquo;{query}&rdquo;.</p>
          ) : (
            <p className="py-6 text-center text-xs text-ink-muted">Tip: Press Cmd+K or / anywhere to search</p>
          )}
        </div>
      </div>
    </div>
  );
}
