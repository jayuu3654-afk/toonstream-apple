import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Clock, Send, Upload } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ProfileSwitcher } from "../components/ProfileSwitcher";
import { useAuth } from "../contexts/AuthContext";
import { getContinueWatching, getWatchlist, submitRequest, uploadAvatar } from "../lib/supabase";
import type { MediaKind } from "../lib/types";

export function LibraryPage() {
  const { user, cloudReady } = useAuth();
  const qc = useQueryClient();

  const [reqTitle, setReqTitle] = useState("");
  const [reqKind, setReqKind] = useState<MediaKind>("series");
  const [reqLang, setReqLang] = useState("Hindi");
  const [reqNote, setReqNote] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [libTab, setLibTab] = useState<"all" | "series" | "movie">("all");

  const { data: watchlist = [] } = useQuery({
    queryKey: ["watchlist", user?.id ?? "guest"],
    queryFn: () => getWatchlist(user?.id),
  });

  const { data: continueList = [] } = useQuery({
    queryKey: ["continue", user?.id ?? "guest"],
    queryFn: () => getContinueWatching(user?.id),
  });

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!user) {
      toast.error("Sign in first to upload an avatar to Supabase Storage.");
      return;
    }
    const uploaded = await uploadAvatar(file, user.id);
    if (!uploaded) {
      toast.error("Avatar upload failed (check Storage bucket policies).");
      return;
    }
    setAvatarUrl(uploaded);
    toast.success("Avatar uploaded to Lovable Cloud Storage!");
  }

  async function handleRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqTitle.trim()) return;
    const res = await submitRequest(
      { title: reqTitle.trim(), kind: reqKind, language: reqLang.trim(), note: reqNote.trim() },
      user?.id,
    );
    setReqTitle("");
    setReqNote("");
    void qc.invalidateQueries({ queryKey: ["requests"] });
    toast.success(
      res.mode === "cloud"
        ? "Request saved to PostgreSQL!"
        : "Request captured (connect Lovable Cloud .env to save to Postgres).",
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-10 px-4 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-ink">My Library</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {cloudReady && user
              ? `Synced to PostgreSQL as ${user.email}`
              : "Using local browser storage. Connect Lovable Cloud .env for cross-device Postgres sync."}
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-surface-elevated px-4 py-2 text-xs font-medium text-ink hover:bg-white/10">
          {avatarUrl ? <img src={avatarUrl} alt="" className="h-5 w-5 rounded-full object-cover" /> : <Upload className="h-3.5 w-3.5" />}
          Upload Avatar
          <input type="file" accept="image/*" onChange={(e) => void handleAvatarChange(e)} className="hidden" />
        </label>
      </div>

      {/* Continue Watching */}
      <ProfileSwitcher />

      {/* Separate All / Series / Movies Library Filter */}
      <div className="inline-flex rounded-full border border-white/10 bg-surface-elevated p-1">
        {(["all", "series", "movie"] as const).map((t) => {
          const wlCount = t === "all" ? watchlist.length : watchlist.filter((w) => w.kind === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setLibTab(t)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                libTab === t ? "bg-ink text-black" : "text-ink-muted hover:text-ink"
              }`}
            >
              {t === "all" ? `All (${wlCount})` : t === "series" ? `Series (${wlCount})` : `Movies (${wlCount})`}
            </button>
          );
        })}
      </div>

      <section className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Clock className="h-4 w-4 text-apple-blue" />
          Continue Watching
        </div>
        {continueList.filter((c) => libTab === "all" || c.kind === libTab).length === 0 ? (
          <p className="text-sm text-ink-muted">Nothing started in this tab yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {continueList
              .filter((c) => libTab === "all" || c.kind === libTab)
              .map((c) => (
              <Link
                key={`${c.kind}-${c.slug}`}
                to={c.kind === "movie" ? `/movies/${c.slug}` : `/series/${c.slug}`}
                className="overflow-hidden rounded-[14px] border border-white/10 bg-surface-elevated transition hover:border-white/30"
              >
                <div className="aspect-[2/3] bg-black">
                  {c.poster ? <img src={c.poster} alt={c.title} className="h-full w-full object-cover" /> : null}
                </div>
                <div className="p-2.5">
                  <p className="line-clamp-1 text-xs font-semibold text-ink">{c.title}</p>
                  <p className="text-[11px] text-ink-muted">
                    {c.kind === "series" ? `S${c.season} E${c.episode}` : "Resume movie"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Watchlist */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Bookmark className="h-4 w-4 text-apple-green" />
          Saved Watchlist ({watchlist.filter((w) => libTab === "all" || w.kind === libTab).length})
        </div>
        {watchlist.filter((w) => libTab === "all" || w.kind === libTab).length === 0 ? (
          <p className="text-sm text-ink-muted">No saved titles in this tab yet.</p>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {watchlist
              .filter((w) => libTab === "all" || w.kind === libTab)
              .map((w) => (
              <Link
                key={`${w.kind}-${w.slug}`}
                to={w.kind === "movie" ? `/movies/${w.slug}` : `/series/${w.slug}`}
                className="overflow-hidden rounded-[14px] border border-white/10 bg-surface-elevated transition hover:border-white/30"
              >
                <div className="aspect-[2/3] bg-black">
                  {w.poster ? <img src={w.poster} alt={w.title} className="h-full w-full object-cover" /> : null}
                </div>
                <div className="p-2.5">
                  <p className="line-clamp-1 text-xs font-semibold text-ink">{w.title}</p>
                  <p className="text-[11px] text-ink-muted">{w.year || w.kind}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Request Anime / Movie */}
      <section className="max-w-xl space-y-4 rounded-3xl border border-white/10 bg-surface-elevated p-6">
        <div className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Send className="h-4 w-4 text-apple-blue" />
          Request Anime or Movie
        </div>
        <form onSubmit={handleRequest} className="space-y-3">
          <input
            type="text"
            required
            value={reqTitle}
            onChange={(e) => setReqTitle(e.target.value)}
            placeholder="Title (e.g. Solo Leveling Season 2)"
            className="h-11 w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-ink placeholder:text-ink-muted focus:border-apple-blue focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={reqKind}
              onChange={(e) => setReqKind(e.target.value as MediaKind)}
              className="h-11 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-ink focus:outline-none"
            >
              <option value="series">Series</option>
              <option value="movie">Movie</option>
            </select>
            <input
              type="text"
              value={reqLang}
              onChange={(e) => setReqLang(e.target.value)}
              placeholder="Language"
              className="h-11 rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </div>
          <textarea
            rows={3}
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            placeholder="Optional note..."
            className="w-full rounded-xl border border-white/15 bg-black/50 p-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 rounded-full bg-ink px-6 text-sm font-semibold text-black transition hover:bg-white/85"
          >
            Submit Request
          </button>
        </form>
      </section>
    </div>
  );
}
