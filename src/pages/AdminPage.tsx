import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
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

export function AdminPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"reports" | "requests">("reports");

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

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-10 sm:px-8">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-apple-green">
          <ShieldCheck className="h-4 w-4" />
          Moderation
        </div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink">Cloud Dashboard</h1>
      </div>

      {!isCloudConfigured ? (
        <div className="rounded-2xl border border-apple-amber/30 bg-apple-amber/10 p-5 text-sm text-ink">
          Connect <code>VITE_SUPABASE_URL</code> &amp; <code>VITE_SUPABASE_ANON_KEY</code> (from Lovable Cloud / Supabase)
          and run <code>supabase/migrations/001_init.sql</code> to load live Postgres reports &amp; requests here.
        </div>
      ) : !user ? (
        <div className="rounded-2xl border border-white/10 bg-surface-elevated p-8 text-center text-sm text-ink-muted">
          Please sign in to view and manage your reports &amp; requests.
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("reports")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                tab === "reports" ? "bg-ink text-black" : "bg-white/[0.06] text-ink-muted"
              }`}
            >
              Link Reports ({reports.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("requests")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
                tab === "requests" ? "bg-ink text-black" : "bg-white/[0.06] text-ink-muted"
              }`}
            >
              Requests ({requests.length})
            </button>
          </div>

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
            ) : (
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
            )}
          </div>
        </>
      )}
    </div>
  );
}
