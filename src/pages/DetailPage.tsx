import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, LayoutGrid, Layers, List, MessageSquare, Play, Plus, Star, Video, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { MediaRow } from "../components/MediaRow";
import { SourcePlayer } from "../components/SourcePlayer";
import { useAuth } from "../contexts/AuthContext";
import { fetchMovieDetail, fetchRelated, fetchSeriesDetail } from "../lib/api";
import {
  addComment,
  getComments,
  getUserRating,
  getWatchlist,
  saveContinueWatching,
  setUserRating,
  toggleWatchlistItem,
} from "../lib/supabase";
import type { MediaKind } from "../lib/types";

export function DetailPage({ kind }: { kind: MediaKind }) {
  const { slug = "" } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [seasonNum, setSeasonNum] = useState(1);
  const [epIdx, setEpIdx] = useState(0);
  const [commentText, setCommentText] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [epView, setEpView] = useState<"list" | "grid">("list");
  const [watched, setWatched] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`ts_watched_${slug}`);
      setWatched(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setWatched([]);
    }
  }, [slug]);

  const { data: series, isLoading: loadingSeries } = useQuery({
    queryKey: ["series-detail", slug],
    queryFn: () => fetchSeriesDetail(slug),
    enabled: kind === "series" && Boolean(slug),
  });

  const { data: movie, isLoading: loadingMovie } = useQuery({
    queryKey: ["movie-detail", slug],
    queryFn: () => fetchMovieDetail(slug),
    enabled: kind === "movie" && Boolean(slug),
  });

  const { data: related = [] } = useQuery({
    queryKey: ["related", kind, slug],
    queryFn: () => fetchRelated(kind, slug),
    enabled: Boolean(slug),
  });

  const { data: watchlist = [] } = useQuery({
    queryKey: ["watchlist", user?.id ?? "guest"],
    queryFn: () => getWatchlist(user?.id),
  });

  const { data: comments = [] } = useQuery({
    queryKey: ["comments", kind, slug],
    queryFn: () => getComments(slug, kind),
    enabled: Boolean(slug),
  });

  const { data: userRating = 0 } = useQuery({
    queryKey: ["rating", kind, slug, user?.id ?? "guest"],
    queryFn: () => getUserRating(slug, kind, user?.id),
    enabled: Boolean(slug),
  });

  const item = kind === "series" ? series : movie;
  const isLoading = kind === "series" ? loadingSeries : loadingMovie;

  useEffect(() => {
    if (series?.seasons[0]) {
      setSeasonNum(series.seasons[0].season);
      setEpIdx(0);
    }
  }, [series]);

  const activeSeason = series?.seasons.find((s) => s.season === seasonNum) ?? series?.seasons[0] ?? null;
  const episodes = activeSeason?.episodes ?? [];
  const activeEp = episodes[epIdx] ?? episodes[0] ?? null;

  useEffect(() => {
    if (!item) return;
    if (kind === "series" && activeEp) {
      const epKey = `S${activeEp.season}E${activeEp.episode}`;
      setWatched((prev) => {
        if (prev.includes(epKey)) return prev;
        const next = [...prev, epKey];
        try {
          localStorage.setItem(`ts_watched_${slug}`, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
    void saveContinueWatching(
      {
        slug: item.slug,
        kind: item.kind,
        title: item.meta.title,
        poster: item.poster ?? "",
        season: activeEp?.season ?? 1,
        episode: activeEp?.episode ?? 1,
      },
      user?.id,
    );
  }, [item, kind, slug, activeEp?.season, activeEp?.episode, user?.id]);

  useEffect(() => {
    if (kind !== "series" || episodes.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((document.activeElement?.tagName ?? ""))) return;
      if (e.key.toLowerCase() === "n" && epIdx < episodes.length - 1) setEpIdx((i) => i + 1);
      if (e.key.toLowerCase() === "p" && epIdx > 0) setEpIdx((i) => i - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [kind, episodes.length, epIdx]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-10 sm:px-8">
        <div className="aspect-video w-full animate-pulse rounded-2xl bg-surface-elevated" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-ink">Title not found</h1>
        <Link to={kind === "movie" ? "/movies" : "/series"} className="mt-4 inline-block text-sm text-apple-blue hover:underline">
          Back to catalog
        </Link>
      </div>
    );
  }

  const isSaved = watchlist.some((w) => w.slug === item.slug && w.kind === item.kind);
  const sources = kind === "series" ? activeEp?.sources ?? [] : movie?.sources ?? [];
  const playerTitle =
    kind === "series" && activeEp ? `${item.meta.title} S${activeEp.season}E${activeEp.episode}` : item.meta.title;

  async function handleWatchlist() {
    if (!item) return;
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
    toast.success(res.saved ? "Saved to Library" : "Removed from Library");
  }

  async function handleRate(score: number) {
    await setUserRating(slug, kind, score, user?.id);
    void qc.invalidateQueries({ queryKey: ["rating", kind, slug] });
    toast.success(`Rated ${score}/5`);
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    const body = commentText.trim();
    if (!body) return;
    const author = user?.email?.split("@")[0] || authorName.trim() || "Guest";
    await addComment({ slug, kind, author_name: author, body }, user?.id);
    setCommentText("");
    void qc.invalidateQueries({ queryKey: ["comments", kind, slug] });
    toast.success("Comment posted");
  }

  return (
    <div className="space-y-12 pb-20">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-8 sm:px-8">
        <Link
          to={kind === "movie" ? "/movies" : "/series"}
          className="inline-flex items-center gap-2 text-sm text-ink-muted transition hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {kind === "movie" ? "Movies" : "Series"}
        </Link>

        <div className={`grid gap-6 ${kind === "series" ? "lg:grid-cols-[1fr_340px]" : ""}`}>
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{item.meta.title}</h1>
                {kind === "series" && activeEp ? (
                  <p className="text-sm text-ink-muted">
                    Season {activeEp.season} · Episode {activeEp.episode} — {activeEp.title}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {item.trailer ? (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-ink transition hover:bg-white/15"
                  >
                    <Video className="h-3.5 w-3.5 text-apple-blue" />
                    Trailer
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleWatchlist()}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                    isSaved
                      ? "bg-apple-green/20 text-apple-green border border-apple-green/40"
                      : "bg-ink text-black hover:bg-white/85"
                  }`}
                >
                  {isSaved ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {isSaved ? "In Library" : "Add to Library"}
                </button>
              </div>
            </div>

            <SourcePlayer
              slug={slug}
              kind={kind}
              title={playerTitle}
              sources={sources}
              userId={user?.id}
              onNextEpisode={
                kind === "series" && epIdx < episodes.length - 1
                  ? () => setEpIdx((i) => Math.min(episodes.length - 1, i + 1))
                  : undefined
              }
            />

            {kind === "series" && episodes.length > 1 ? (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={epIdx <= 0}
                  onClick={() => setEpIdx((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink transition hover:bg-white/10 disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev Episode (P)
                </button>
                <button
                  type="button"
                  disabled={epIdx >= episodes.length - 1}
                  onClick={() => setEpIdx((i) => Math.min(episodes.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/85 disabled:opacity-35"
                >
                  Next Episode (N)
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : null}
          </div>

          {kind === "series" ? (
            <aside className="flex max-h-[640px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-elevated">
              <div className="space-y-3 border-b border-white/10 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <Layers className="h-4 w-4 text-apple-blue" />
                    Episodes
                  </div>
                  <div className="flex gap-1 rounded-lg bg-black/40 p-0.5">
                    <button
                      type="button"
                      onClick={() => setEpView("list")}
                      aria-label="List view"
                      className={`rounded p-1 ${epView === "list" ? "bg-white/15 text-ink" : "text-ink-muted"}`}
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEpView("grid")}
                      aria-label="Grid view"
                      className={`rounded p-1 ${epView === "grid" ? "bg-white/15 text-ink" : "text-ink-muted"}`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
                  {(series?.seasons ?? []).map((s) => (
                    <button
                      key={s.season}
                      type="button"
                      onClick={() => {
                        setSeasonNum(s.season);
                        setEpIdx(0);
                      }}
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                        s.season === activeSeason?.season ? "bg-ink text-black" : "bg-white/[0.06] text-ink-muted hover:text-ink"
                      }`}
                    >
                      S{s.season}
                    </button>
                  ))}
                </div>
              </div>

              <div className={epView === "grid" ? "grid flex-1 grid-cols-2 gap-2 overflow-y-auto p-3" : "flex-1 space-y-1.5 overflow-y-auto p-3"}>
                {episodes.map((ep, i) => {
                  const selected = i === epIdx;
                  const isWatched = watched.includes(`S${ep.season}E${ep.episode}`);
                  if (epView === "grid") {
                    return (
                      <button
                        key={`${ep.season}-${ep.episode}`}
                        type="button"
                        onClick={() => setEpIdx(i)}
                        className={`overflow-hidden rounded-xl border text-left transition ${
                          selected ? "border-apple-blue bg-white/15" : "border-white/10 bg-black/30 hover:border-white/30"
                        }`}
                      >
                        <div className="relative aspect-video w-full bg-black">
                          {ep.image || item.backdrop ? (
                            <img src={ep.image || item.backdrop || ""} alt="" loading="lazy" className="h-full w-full object-cover" />
                          ) : null}
                          <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-ink">
                            E{ep.episode}
                          </span>
                          {isWatched ? (
                            <span className="absolute right-1.5 top-1.5 rounded-full bg-apple-green p-0.5 text-black">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          ) : null}
                        </div>
                        <p className="line-clamp-1 p-1.5 text-[11px] font-medium text-ink">{ep.title}</p>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={`${ep.season}-${ep.episode}`}
                      type="button"
                      onClick={() => setEpIdx(i)}
                      className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${
                        selected ? "bg-white/15 text-ink" : "hover:bg-white/[0.06] text-ink-muted"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                          selected ? "bg-ink text-black" : isWatched ? "bg-apple-green/20 text-apple-green" : "bg-white/10 text-ink"
                        }`}
                      >
                        {selected ? <Play className="h-3.5 w-3.5 fill-current" /> : isWatched ? <Check className="h-3.5 w-3.5" /> : ep.episode}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">{ep.title}</p>
                        <p className="text-[11px] text-ink-muted">{ep.sources.length} servers</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          ) : null}
        </div>

        {/* Details & Rating */}
        <section className="grid gap-6 rounded-3xl border border-white/10 bg-surface-elevated p-6 md:grid-cols-[200px_1fr]">
          {item.poster ? (
            <img src={item.poster} alt={item.meta.title} className="aspect-[2/3] w-full rounded-2xl object-cover" />
          ) : null}

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              {item.meta.rating > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-apple-amber">
                  <Star className="h-3 w-3 fill-current" />
                  {item.meta.rating.toFixed(1)} TMDB
                </span>
              ) : null}
              {item.meta.year ? <span className="rounded-full bg-white/10 px-2.5 py-1 text-ink">{item.meta.year}</span> : null}
              {item.meta.running_time ? (
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-ink">{item.meta.running_time}</span>
              ) : null}
              {item.meta.languages ? (
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-ink">{item.meta.languages}</span>
              ) : null}
            </div>

            {item.meta.story ? <p className="max-w-3xl text-sm leading-relaxed text-ink/85">{item.meta.story}</p> : null}

            <div className="flex flex-wrap gap-2">
              {item.meta.genres.map((g) => (
                <Link
                  key={g}
                  to={`/${kind === "movie" ? "movies" : "series"}?genre=${encodeURIComponent(g)}`}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-ink-muted hover:border-white/30 hover:text-ink"
                >
                  {g}
                </Link>
              ))}
            </div>

            {/* Interactive 1-5 Star Rating */}
            <div className="flex items-center gap-2 pt-2">
              <span className="text-xs font-medium text-ink-muted">Your Rating:</span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => void handleRate(star)}
                    aria-label={`Rate ${star} stars`}
                    className="p-0.5 transition hover:scale-110"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        star <= userRating ? "fill-apple-amber text-apple-amber" : "text-white/25"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {item.meta.cast.length > 0 ? (
              <p className="text-xs text-ink-muted">
                <span className="font-semibold text-ink">Cast:</span> {item.meta.cast.join(", ")}
              </p>
            ) : null}
          </div>
        </section>

        {/* Comments */}
        <section className="space-y-4 rounded-3xl border border-white/10 bg-surface-elevated p-6">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-apple-blue" />
            <h2 className="text-lg font-semibold text-ink">Comments ({comments.length})</h2>
          </div>

          <form onSubmit={handleComment} className="space-y-3">
            {!user ? (
              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name (optional)"
                className="h-10 w-full max-w-xs rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
            ) : null}
            <div className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Share your thoughts..."
                className="h-11 flex-1 rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-ink placeholder:text-ink-muted focus:border-apple-blue focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-ink px-5 text-sm font-semibold text-black transition hover:bg-white/85"
              >
                Post
              </button>
            </div>
          </form>

          <div className="space-y-2.5 pt-2">
            {comments.length === 0 ? (
              <p className="text-xs text-ink-muted">No comments yet. Be the first!</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="rounded-xl border border-white/5 bg-black/35 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink">{c.author_name}</span>
                    <span className="text-ink-muted">{new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-ink/85">{c.body}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {related.length > 0 ? <MediaRow title="More Like This" items={related} /> : null}

      {trailerOpen && item.trailer ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setTrailerOpen(false)}
        >
          <div className="relative w-full max-w-4xl overflow-hidden rounded-3xl border border-white/15 bg-black shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setTrailerOpen(false)}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-ink hover:bg-black"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="aspect-video w-full">
              <iframe src={item.trailer} title={`${item.meta.title} Trailer`} allowFullScreen className="h-full w-full border-0" />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
