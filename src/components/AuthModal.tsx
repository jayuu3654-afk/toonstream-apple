import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const { signIn, signUp, cloudReady } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const err = mode === "signin" ? await signIn(email, password) : await signUp(email, password, name);
    setBusy(false);
    if (err) {
      toast.error(err);
      return;
    }
    toast.success(mode === "signin" ? "Signed in!" : "Account created! Check your email if confirmation is enabled.");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md rounded-3xl border border-white/15 bg-surface-elevated p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-ink-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="text-2xl font-bold text-ink">{mode === "signin" ? "Sign In" : "Create Account"}</h2>
        <p className="mt-1 text-xs text-ink-muted">
          {cloudReady
            ? "Connected to Lovable Cloud / Supabase Auth."
            : "Preview mode: add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env to enable cloud login."}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          {mode === "signup" ? (
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              className="h-11 w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-ink placeholder:text-ink-muted focus:border-apple-blue focus:outline-none"
            />
          ) : null}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="h-11 w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-ink placeholder:text-ink-muted focus:border-apple-blue focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="h-11 w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-ink placeholder:text-ink-muted focus:border-apple-blue focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy}
            className="mt-2 h-11 w-full rounded-full bg-ink text-sm font-semibold text-black transition hover:bg-white/85 disabled:opacity-50"
          >
            {busy ? "Please wait..." : mode === "signin" ? "Continue" : "Sign Up"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="mt-4 w-full text-center text-xs text-ink-muted hover:text-ink"
        >
          {mode === "signin" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
        </button>
      </div>
    </div>
  );
}
