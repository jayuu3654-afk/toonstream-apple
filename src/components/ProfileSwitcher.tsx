import { Lock, Shield, UserPlus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface ViewerProfile {
  id: string;
  name: string;
  isKids: boolean;
  pin: string;
}

const LS_PROFILES = "ts_apple_profiles_v1";
const LS_ACTIVE = "ts_apple_active_profile_v1";

const DEFAULT_PROFILES: ViewerProfile[] = [
  { id: "main", name: "Main", isKids: false, pin: "" },
  { id: "kids", name: "Kids", isKids: true, pin: "" },
];

export function ProfileSwitcher() {
  const [profiles, setProfiles] = useState<ViewerProfile[]>(DEFAULT_PROFILES);
  const [activeId, setActiveId] = useState("main");
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [newKids, setNewKids] = useState(false);
  const [newPin, setNewPin] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_PROFILES);
      if (saved) setProfiles(JSON.parse(saved) as ViewerProfile[]);
      const act = localStorage.getItem(LS_ACTIVE);
      if (act) setActiveId(act);
    } catch {
      // ignore
    }
  }, []);

  function selectProfile(p: ViewerProfile) {
    if (p.pin && p.id !== activeId) {
      const entered = window.prompt(`Enter 4-digit PIN for ${p.name}:`);
      if (entered !== p.pin) {
        toast.error("Incorrect PIN");
        return;
      }
    }
    setActiveId(p.id);
    try {
      localStorage.setItem(LS_ACTIVE, p.id);
    } catch {
      // ignore
    }
    toast.success(`Switched to ${p.name}${p.isKids ? " (Kids Mode)" : ""}`);
  }

  function addProfile(e: React.FormEvent) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const p: ViewerProfile = {
      id: `p-${Date.now()}`,
      name,
      isKids: newKids,
      pin: newPin.replace(/\D/g, "").slice(0, 4),
    };
    const next = [...profiles, p];
    setProfiles(next);
    try {
      localStorage.setItem(LS_PROFILES, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNewName("");
    setNewPin("");
    setNewKids(false);
    setAdding(false);
    toast.success(`Created profile "${p.name}"`);
  }

  return (
    <section className="space-y-4 rounded-3xl border border-white/10 bg-surface-elevated p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-lg font-semibold text-ink">
          <Users className="h-4 w-4 text-apple-blue" />
          Viewer Profiles &amp; Parental PIN
        </div>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-white/10"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Add Profile
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        {profiles.map((p) => {
          const active = p.id === activeId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => selectProfile(p)}
              className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-left transition ${
                active
                  ? "border-apple-blue bg-apple-blue/15 text-ink"
                  : "border-white/10 bg-black/40 text-ink-muted hover:border-white/30 hover:text-ink"
              }`}
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-ink">
                {p.name.charAt(0).toUpperCase()}
              </span>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                  {p.name}
                  {p.pin ? <Lock className="h-3 w-3 text-apple-amber" /> : null}
                </p>
                <p className="flex items-center gap-1 text-[11px] text-ink-muted">
                  {p.isKids ? (
                    <>
                      <Shield className="h-3 w-3 text-apple-green" /> Kids
                    </>
                  ) : (
                    "Standard"
                  )}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {adding ? (
        <form onSubmit={addProfile} className="grid gap-3 pt-2 sm:grid-cols-4">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Profile name"
            className="h-10 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <input
            type="password"
            maxLength={4}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="4-digit PIN (optional)"
            className="h-10 rounded-xl border border-white/15 bg-black/50 px-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <label className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 text-xs text-ink">
            <input type="checkbox" checked={newKids} onChange={(e) => setNewKids(e.target.checked)} />
            Kids Mode
          </label>
          <button type="submit" className="h-10 rounded-xl bg-ink text-sm font-semibold text-black hover:bg-white/85">
            Save
          </button>
        </form>
      ) : null}
    </section>
  );
}
