import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Flag,
  MonitorPlay,
  MoreVertical,
  Server,
  ShieldCheck,
  ShieldOff,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import providersData from "../data/downloadproviders.json";
import { getNetworkInfo, isDataSaverOn, preconnectUrl, setDataSaver } from "../lib/netBoost";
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
  const [serverMenuOpen, setServerMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [dataSaver, setDataSaverState] = useState(false);
  const [netLabel, setNetLabel] = useState("Online");
  const controlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDataSaverState(isDataSaverOn());
    setNetLabel(getNetworkInfo().label);
  }, []);

  useEffect(() => {
    const first = sources[0];
    if (first?.url) preconnectUrl(first.url);
    const second = sources[1];
    if (second?.url) preconnectUrl(second.url);
  }, [sources]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target as Node)) {
        setServerMenuOpen(false);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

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
          referrerPolicy="no-referrer"
          {...(shieldOn
            ? { sandbox: "allow-scripts allow-same-origin allow-forms allow-presentation" }
            : {})}
          className="h-full w-full border-0"
        />
        <span
          className={`pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium backdrop-blur-md ${
            shieldOn ? "text-apple-green" : "text-apple-amber"
          }`}
        >
          {shieldOn ? <ShieldCheck className="h-3 w-3" /> : <ShieldOff className="h-3 w-3" />}
          {shieldOn ? "Shield ON" : "Compat Mode"}
        </span>
        {sleepLeftSec > 0 ? (
          <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-apple-amber backdrop-blur-md">
            <Timer className="h-3 w-3" />
            {formatTimer(sleepLeftSec)}
          </span>
        ) : null}
      </div>

      {/* Sleek Single-Row YouTube / Apple-style Control Bar */}
      <div
        ref={controlsRef}
        className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-white/10 bg-surface-elevated/90 px-3.5 py-2.5 backdrop-blur-xl"
      >
        {/* Left: Compact Server Dropdown + Audio Tag */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setServerMenuOpen((v) => !v);
                setMoreMenuOpen(false);
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:bg-white/15"
            >
              <Server className="h-3.5 w-3.5 text-apple-blue" />
              <span>
                SERVER {idx + 1} · {displayServerName(active, idx)}
              </span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-ink-muted">
                {active.quality}
              </span>
              <ChevronDown className={`h-3.5 w-3.5 text-ink-muted transition ${serverMenuOpen ? "rotate-180" : ""}`} />
            </button>

            {serverMenuOpen ? (
              <div className="absolute left-0 bottom-full z-40 mb-2 w-72 max-h-72 overflow-y-auto rounded-2xl border border-white/15 bg-surface-elevated/95 p-1.5 shadow-2xl backdrop-blur-2xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                <p className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  Select Server ({filteredSources.length})
                </p>
                {filteredSources.map((src, i) => {
                  const selected = i === idx;
                  return (
                    <button
                      key={`${src.url}-${i}`}
                      type="button"
                      onClick={() => {
                        setIdx(i);
                        setServerMenuOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                        selected ? "bg-ink text-black font-semibold" : "text-ink hover:bg-white/10"
                      }`}
                    >
                      <span className="truncate">
                        SERVER {i + 1} · {displayServerName(src, i)}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                            selected ? "bg-black/15 text-black/80" : "bg-white/10 text-ink-muted"
                          }`}
                        >
                          {src.quality}
                        </span>
                        {selected ? <Check className="h-3.5 w-3.5" /> : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <span className="rounded-full bg-white/[0.05] px-2.5 py-1 text-[11px] text-ink-muted">
            {active.language}
          </span>
        </div>

        {/* Right: Quick Actions + YouTube-style 3-dot Menu */}
        <div className="flex items-center gap-2">
          {onNextEpisode ? (
            <button
              type="button"
              onClick={onNextEpisode}
              className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-white/20"
            >
              Next →
            </button>
          ) : null}

          {downloadLinks.length > 0 ? (
            <button
              type="button"
              onClick={() => setDlOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-apple-green/35 bg-apple-green/15 px-3 py-1.5 text-xs font-semibold text-apple-green transition hover:bg-apple-green/25"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download</span>
              <span>({downloadLinks.length})</span>
            </button>
          ) : null}

          <div className="relative">
            <button
              type="button"
              aria-label="More player options"
              onClick={() => {
                setMoreMenuOpen((v) => !v);
                setServerMenuOpen(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-ink transition hover:bg-white/15"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {moreMenuOpen ? (
              <div className="absolute right-0 bottom-full z-40 mb-2 w-64 space-y-1 rounded-2xl border border-white/15 bg-surface-elevated/95 p-2 shadow-2xl backdrop-blur-2xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                {/* Redirect Shield Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !shieldOn;
                    setShieldOn(next);
                    toast.info(
                      next
                        ? "Redirect Shield ON (blocks popups & top redirects)"
                        : "Compatibility Mode ON (use only if a server refuses to connect)",
                    );
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-ink transition hover:bg-white/10"
                >
                  <span className="flex items-center gap-2">
                    {shieldOn ? (
                      <ShieldCheck className="h-4 w-4 text-apple-green" />
                    ) : (
                      <ShieldOff className="h-4 w-4 text-apple-amber" />
                    )}
                    <span className="text-left">
                      <span className="block">Redirect Shield</span>
                      <span className="block text-[10px] text-ink-muted">Blocks popups &amp; redirects</span>
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      shieldOn ? "bg-apple-green/20 text-apple-green" : "bg-apple-amber/20 text-apple-amber"
                    }`}
                  >
                    {shieldOn ? "ON" : "OFF"}
                  </span>
                </button>

                {/* Data Saver / Fast Load Booster */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !dataSaver;
                    setDataSaverState(next);
                    setDataSaver(next);
                    if (next) {
                      const fastQ = qualities.find((q) => /480|360/.test(q)) ?? qualities.find((q) => /720/.test(q));
                      if (fastQ) {
                        setQualityFilter(fastQ);
                        setIdx(0);
                      }
                    } else {
                      setQualityFilter("ALL");
                    }
                    toast.info(next ? "Data Saver ON — auto-picking faster stream" : "Data Saver OFF — full HD mode");
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-ink transition hover:bg-white/10"
                >
                  <span className="flex items-center gap-2">
                    <Zap className={`h-4 w-4 ${dataSaver ? "text-apple-amber" : "text-ink-muted"}`} />
                    <span className="text-left">
                      <span className="block">Fast Load Mode</span>
                      <span className="block text-[10px] text-ink-muted">{netLabel}</span>
                    </span>
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      dataSaver ? "bg-apple-amber/20 text-apple-amber" : "bg-white/10 text-ink-muted"
                    }`}
                  >
                    {dataSaver ? "ON" : "OFF"}
                  </span>
                </button>

                {/* Quality Filter */}
                {qualities.length > 2 ? (
                  <div className="border-t border-white/10 px-3 py-2">
                    <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      Quality Filter
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {qualities.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => {
                            setQualityFilter(q);
                            setIdx(0);
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                            qualityFilter === q
                              ? "bg-apple-blue text-white"
                              : "bg-white/[0.08] text-ink-muted hover:text-ink"
                          }`}
                        >
                          {q === "ALL" ? "All" : q}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Sleep Timer */}
                <div className="border-t border-white/10 px-3 py-2">
                  <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    <Timer className="h-3 w-3" />
                    Sleep Timer
                  </p>
                  <div className="flex gap-1">
                    {[0, 15, 30, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSleepMinutes(m)}
                        className={`flex-1 rounded-full py-1 text-[11px] font-medium transition ${
                          sleepMinutes === m
                            ? "bg-ink text-black"
                            : "bg-white/[0.08] text-ink-muted hover:text-ink"
                        }`}
                      >
                        {m === 0 ? "Off" : `${m}m`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Report & External */}
                <div className="border-t border-white/10 pt-1">
                  <button
                    type="button"
                    disabled={reporting}
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void handleReport();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-ink transition hover:bg-apple-red/15 hover:text-apple-red"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {reporting ? "Sending report..." : "Report broken server"}
                  </button>
                  <a
                    href={active.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMoreMenuOpen(false)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-apple-blue transition hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in new tab
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </div>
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
