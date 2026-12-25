import { Download, ExternalLink, Flag, MonitorPlay, Server, ShieldCheck, ShieldOff, Timer, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import providersData from "../data/downloadproviders.json";
import { submitReport } from "../lib/supabase";
import type { MediaKind, StreamSource } from "../lib/types";

interface DownloadProvider {
  name: string;
  match: string;
  embed: string;
  download: string;
  enabled?: boolean;
  position?: number;
}

const PROVIDERS = (providersData as DownloadProvider[])
  .filter((p) => p.enabled !== false)
  .sort((a, b) => (a.position ?? 99) - (b.position ?? 99));

function extractDownloadLinks(sources: StreamSource[]): Array<{ name: string; url: string; quality: string }> {
  const results: Array<{ name: string; url: string; quality: string }> = [];
  const seen = new Set<string>();
  for (const s of sources) {
    for (const p of PROVIDERS) {
      if (!s.url.includes(p.match)) continue;
      const parts = p.embed.split("{id}");
      const start = parts[0] ?? "";
      const end = parts[1] ?? "";
      let id = s.url;
      if (start && id.startsWith(start)) {
        id = id.slice(start.length);
      } else if (start) {
        const idx = id.indexOf(start);
        if (idx >= 0) id = id.slice(idx + start.length);
        else continue;
      }
      if (end && id.endsWith(end)) {
        id = id.slice(0, id.length - end.length);
      }
      id = id.split("?")[0] ?? id;
      if (!id) continue;
      const dlUrl = p.download.replace("{id}", id);
      if (seen.has(dlUrl)) continue;
      seen.add(dlUrl);
      results.push({ name: p.name, url: dlUrl, quality: s.quality || "HD" });
    }
  }
  return results;
}

interface SourcePlayerProps {
  slug: string;
  kind: MediaKind;
  title: string;
  sources: StreamSource[];
  userId?: string | null;
  onNextEpisode?: () => void;
}

function hostLabel(url: string, idx: number): string {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "").split(".")[0];
    return h ? h.charAt(0).toUpperCase() + h.slice(1) : `Server ${idx + 1}`;
  } catch {
    return `Server ${idx + 1}`;
  }
}

function displayServerName(src: StreamSource, idx: number): string {
  if (src.serverName && src.serverName.trim()) {
    return src.serverName.trim().toUpperCase();
  }
  return hostLabel(src.url, idx).toUpperCase();
}

export function SourcePlayer({ slug, kind, title, sources, userId, onNextEpisode }: SourcePlayerProps) {
  const [idx, setIdx] = useState(0);
  const [qualityFilter, setQualityFilter] = useState("ALL");
  const [reporting, setReporting] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);
  const [shieldOn, setShieldOn] = useState(true);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepLeftSec, setSleepLeftSec] = useState(0);

  useEffect(() => {
    if (sleepMinutes <= 0) {
      setSleepLeftSec(0);
      return;
    }
    setSleepLeftSec(sleepMinutes * 60);
    const interval = setInterval(() => {
      setSleepLeftSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setSleepMinutes(0);
          toast.info("Sleep timer finished — stopping playback.");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [sleepMinutes]);

  function formatTimer(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  const qualities = useMemo(() => {
    const set = new Set<string>();
    for (const s of sources) {
      if (s.quality) set.add(s.quality);
    }
    return ["ALL", ...Array.from(set)];
  }, [sources]);

  const filteredSources = useMemo(() => {
    if (qualityFilter === "ALL") return sources;
    return sources.filter((s) => s.quality === qualityFilter);
  }, [sources, qualityFilter]);

  const downloadLinks = useMemo(() => extractDownloadLinks(sources), [sources]);

  useEffect(() => {
    setIdx(0);
    setQualityFilter("ALL");
  }, [title, sources]);

  const active = filteredSources[idx] ?? filteredSources[0] ?? sources[0] ?? null;

  async function handleReport() {
    if (!active) return;
    setReporting(true);
    const res = await submitReport(
      {
        slug,
        kind,
        title,
        server_label: displayServerName(active, idx),
        reason: "Stream not playing / broken link",
      },
      userId,
    );
    setReporting(false);
    toast.success(
      res.mode === "cloud"
        ? "Report saved to PostgreSQL database."
        : "Report noted! Connect Lovable Cloud .env to persist to Postgres.",
    );
  }

  if (!active) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-surface-elevated text-center">
        <MonitorPlay className="h-10 w-10 text-ink-muted" />
        <p className="text-sm font-medium text-ink">No stream sources available</p>
        <p className="text-xs text-ink-muted">Try another episode or check back later.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl">
        <iframe
          key={`${active.url}-${shieldOn ? "shield" : "compat"}`}
          src={active.url}
          title={`${title} — ${displayServerName(active, idx)}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          {...(shieldOn
            ? { sandbox: "allow-scripts allow-same-origin allow-forms allow-presentation" }
            : {})}
          className="h-full w-full border-0"
        />
        {shieldOn ? (
          <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-apple-green backdrop-blur-md">
            <ShieldCheck className="h-3 w-3" />
            Redirect Shield ON
          </span>
        ) : null}
        {sleepLeftSec > 0 ? (
          <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-apple-amber backdrop-blur-md">
            <Timer className="h-3 w-3" />
            {formatTimer(sleepLeftSec)}
          </span>
        ) : null}
      </div>

      <div className="rounded-2xl border border-white/10 bg-surface-elevated p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Server className="h-4 w-4 text-apple-blue" />
            <span>Servers</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShieldOn((v) => !v);
                toast.info(
                  !shieldOn
                    ? "Redirect Shield ON (blocks popups & top redirects)"
                    : "Compatibility Mode ON (use only if a server refuses to play)",
                );
              }}
              title="Toggle anti-redirect sandbox shield"
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                shieldOn
                  ? "border-apple-green/40 bg-apple-green/15 text-apple-green"
                  : "border-apple-amber/40 bg-apple-amber/15 text-apple-amber"
              }`}
            >
              {shieldOn ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
              {shieldOn ? "Shield ON" : "Compat Mode"}
            </button>
            <select
              value={sleepMinutes}
              onChange={(e) => setSleepMinutes(Number(e.target.value))}
              aria-label="Sleep timer"
              className="h-7 rounded-full border border-white/15 bg-black/40 px-2.5 text-[11px] font-medium text-ink focus:outline-none"
            >
              <option value={0}>Timer: Off</option>
              <option value={15}>Sleep: 15m</option>
              <option value={30}>Sleep: 30m</option>
              <option value={60}>Sleep: 60m</option>
            </select>
            {onNextEpisode ? (
              <button
                type="button"
                onClick={onNextEpisode}
                className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-ink hover:bg-white/20"
              >
                Skip → Next
              </button>
            ) : null}
            {downloadLinks.length > 0 ? (
              <button
                type="button"
                onClick={() => setDlOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-apple-green/15 border border-apple-green/40 px-3 py-1 text-xs font-semibold text-apple-green transition hover:bg-apple-green/25"
              >
                <Download className="h-3 w-3" />
                Download ({downloadLinks.length})
              </button>
            ) : null}
            <button
              type="button"
              disabled={reporting}
              onClick={() => void handleReport()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1 text-xs font-medium text-ink-muted transition hover:border-apple-red/60 hover:text-apple-red"
            >
              <Flag className="h-3 w-3" />
              {reporting ? "Sending..." : "Report"}
            </button>
            <a
              href={active.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-apple-blue hover:underline"
            >
              Open
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {qualities.length > 2 ? (
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {qualities.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setQualityFilter(q);
                  setIdx(0);
                }}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  qualityFilter === q ? "bg-apple-blue text-white" : "bg-white/[0.06] text-ink-muted hover:text-ink"
                }`}
              >
                {q === "ALL" ? "All Quality" : q}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {filteredSources.map((src, i) => {
            const selected = i === idx;
            return (
              <button
                key={`${src.url}-${i}`}
                type="button"
                onClick={() => setIdx(i)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  selected
                    ? "bg-ink text-black"
                    : "border border-white/10 bg-white/[0.05] text-ink hover:bg-white/15"
                }`}
              >
                <span>
                  SERVER {i + 1} · {displayServerName(src, i)}
                </span>
                <span className={selected ? "text-black/70" : "text-ink-muted"}>{src.quality}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2.5 text-xs text-ink-muted">
          Audio: <span className="text-ink">{active.language}</span>
        </p>
      </div>

      {/* Download Hub Modal */}
      {dlOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setDlOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/15 bg-surface-elevated p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-ink">Download Hub</h3>
                <p className="line-clamp-1 text-xs text-ink-muted">{title}</p>
              </div>
              <button
                type="button"
                onClick={() => setDlOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {downloadLinks.map((dl, i) => (
                <a
                  key={`${dl.url}-${i}`}
                  href={dl.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-sm text-ink transition hover:border-apple-green/60 hover:bg-apple-green/10"
                >
                  <span className="flex items-center gap-2.5 font-medium">
                    <Download className="h-4 w-4 text-apple-green" />
                    {dl.name}
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-ink-muted">
                    {dl.quality}
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
