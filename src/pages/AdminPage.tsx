import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import serversData from "../data/servers.json";
import { isCloudConfigured, supabase } from "../lib/supabase";

interface ReportRow {
  id: string;
  title: string;
  server_label: string;
  reason: string;
  status: string;
  created_at: string;
}

interface RequestRow {
  id: string;
  title: string;
  kind: string;
  language: string;
  status: string;
  created_at: string;
}

interface CommentRow {
  id: string;
  author_name: string;
  slug: string;
  body: string;
  created_at: string;
}

interface ServerRule {
  name: string;
  oldUrl: string;
  url: string;
  order: number;
  enabled: boolean;
}

export function AdminPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"reports" | "requests" | "comments" | "servers">("servers");
  const serverRules = (serversData as ServerRule[]).slice().sort((a, b) => a.order - b.order);

  const { data: reports = [] } = useQuery({
    queryKey: ["admin-reports", user?.id],
    enabled: Boolean(supabase && user),
    queryFn: async () => {
      if (!supabase) return [];
      const { data } = await supabase.from("dead_reports").select("*").order("created_at", { ascending: false }).limit(100);
      return (data ?? []) as ReportRow[];
    },
  });

  const { data: requests = [] } = useQuery({
    queryKey: ["admin-requests", user?.id],
    enabled: Boolean(supabase && user),
    queryFn: async () => {
      if (!supabase) return [];
      const { data } = await supabase.from("content_requests").select("*").order("created_at", { ascending: false }).limit(100);
      return (data ?? []) as RequestRow[];
    },
  });

  const { data: comments = [] } = useQuery({
    queryKey: ["admin-comments", user?.id],
    enabled: Boolean(supabase && user),
    queryFn: async () => {
      if (!supabase) return [];
      const { data } = await supabase.from("comments").select("*").order("created_at", { ascending: false }).limit(100);
      return (data ?? []) as CommentRow[];
    },
  });

  async function setReportStatus(id: string, status: string) {
    if (!supabase) return;
    await supabase.from("dead_reports").update({ status }).eq("id", id);
    void qc.invalidateQueries({ queryKey: ["admin-reports"] });
    toast.success(`Report marked ${status}`);
  }

  async function setRequestStatus(id: string, status: string) {
    if (!supabase) return;
    await supabase.from("content_requests").update({ status }).eq("id", id);
    void qc.invalidateQueries({ queryKey: ["admin-requests"] });
    toast.success(`Request marked ${status}`);
  }

  async function deleteComment(id: string) {
    if (!supabase) return;
    await supabase.from("comments").delete().eq("id", id);
    void qc.invalidateQueries({ queryKey: ["admin-comments"] });
    toast.success("Comment deleted");
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-10 sm:px-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-apple-green">
          <ShieldCheck className="h-4 w-4" />
          Moderation &amp; Servers
        </div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Cloud Dashboard</h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {(["servers", "reports", "requests", "comments"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
              tab === t ? "bg-ink text-black" : "bg-white/[0.06] text-ink-muted hover:text-ink"
            }`}
          >
            {t === "servers"
              ? `Servers (${serverRules.length})`
              : t === "reports"
                ? `Reports (${reports.length})`
                : t === "requests"
                  ? `Requests (${requests.length})`
                  : `Comments (${comments.length})`}
          </button>
        ))}
      </div>

      {tab === "servers" ? (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface-elevated">
          <table className="w-full text-left text-sm text-ink">
            <thead className="border-b border-white/10 text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Old URL</th>
                <th className="px-4 py-3">Live URL</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {serverRules.map((s, idx) => (
                <tr key={`${s.name}-${idx}`}>
                  <td className="px-4 py-3 font-semibold text-apple-blue">#{s.order}</td>
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{s.oldUrl || "-"}</td>
                  <td className="px-4 py-3 text-xs text-apple-green">{s.url || "(unchanged)"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.enabled ? "bg-apple-green/15 text-apple-green" : "bg-apple-red/15 text-apple-red"}`}>
                      {s.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : !isCloudConfigured ? (
        <div className="rounded-2xl border border-apple-amber/30 bg-apple-amber/10 p-5 text-sm text-ink">
          Connect <code>VITE_SUPABASE_URL</code> &amp; <code>VITE_SUPABASE_ANON_KEY</code> (from Lovable Cloud / Supabase)
          and run <code>supabase/migrations/001_init.sql</code> to load live Postgres data.
        </div>
      ) : !user ? (
        <div className="rounded-2xl border border-white/10 bg-surface-elevated p-8 text-center text-sm text-ink-muted">
          Please sign in to manage reports, requests, and comments.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-surface-elevated">
          {tab === "reports" ? (
            <table className="w-full text-left text-sm text-ink">
              <thead className="border-b border-white/10 text-xs uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Server</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {reports.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-muted">No reports yet.</td></tr>
                ) : reports.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium">{r.title}</td>
                    <td className="px-4 py-3 text-ink-muted">{r.server_label || "-"}</td>
                    <td className="px-4 py-3 text-ink-muted">{r.reason}</td>
                    <td className="px-4 py-3 capitalize">{r.status}</td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => void setReportStatus(r.id, "fixed")} className="text-xs text-apple-green hover:underline">
                        Mark Fixed
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : tab === "requests" ? (
            <table className="w-full text-left text-sm text-ink">
              <thead className="border-b border-white/10 text-xs uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Title</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Language</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {requests.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-ink-muted">No requests yet.</td></tr>
                ) : requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium">{r.title}</td>
                    <td className="px-4 py-3 capitalize text-ink-muted">{r.kind}</td>
                    <td className="px-4 py-3 text-ink-muted">{r.language || "-"}</td>
                    <td className="px-4 py-3 capitalize">{r.status}</td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => void setRequestStatus(r.id, "added")} className="text-xs text-apple-green hover:underline">
                        Mark Added
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm text-ink">
              <thead className="border-b border-white/10 text-xs uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Author</th>
                  <th className="px-4 py-3">Title Slug</th>
                  <th className="px-4 py-3">Comment</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {comments.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-8 text-center text-ink-muted">No comments yet.</td></tr>
                ) : comments.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.author_name}</td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{c.slug}</td>
                    <td className="px-4 py-3 text-ink/85">{c.body}</td>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => void deleteComment(c.id)} className="text-xs text-apple-red hover:underline">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
