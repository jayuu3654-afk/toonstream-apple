import { Bookmark, Calendar, Film, Home, LogOut, Menu, Play, Search, SlidersHorizontal, Tv, User as UserIcon, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

interface NavbarProps {
  onOpenAuth: () => void;
  onOpenSearch: () => void;
}

export function Navbar({ onOpenAuth, onOpenSearch }: NavbarProps) {
  const { user, signOut } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all ${
      isActive ? "bg-white/15 text-ink" : "text-ink-muted hover:text-ink"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/70 backdrop-blur-2xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
        <Link to="/" className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-ink">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-ink text-black">
            <Play className="ml-0.5 h-4 w-4 fill-current" />
          </span>
          <span>
            ToonStream<span className="text-ink-muted">+</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            <Home className="h-3.5 w-3.5" />
            Home
          </NavLink>
          <NavLink to="/series" className={navLinkClass}>
            <Tv className="h-3.5 w-3.5" />
            Series
          </NavLink>
          <NavLink to="/movies" className={navLinkClass}>
            <Film className="h-3.5 w-3.5" />
            Movies
          </NavLink>
          <NavLink to="/browse" className={navLinkClass}>
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Browse
          </NavLink>
          <NavLink to="/schedule" className={navLinkClass}>
            <Calendar className="h-3.5 w-3.5" />
            Schedule
          </NavLink>
          <NavLink to="/library" className={navLinkClass}>
            <Bookmark className="h-3.5 w-3.5" />
            Library
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          {searchOpen ? (
            <form onSubmit={submitSearch} className="hidden items-center md:flex">
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onBlur={() => {
                  if (!query.trim()) setSearchOpen(false);
                }}
                placeholder="Search anime, movies..."
                className="h-9 w-56 rounded-full border border-white/20 bg-surface-elevated px-4 text-sm text-ink placeholder:text-ink-muted focus:border-white/50 focus:outline-none"
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Spotlight search"
              className="flex h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3 text-xs text-ink-muted transition hover:bg-white/15 hover:text-ink"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">⌘K</span>
            </button>
          )}

          {user ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link
                to="/library"
                className="flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-white/15"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span className="max-w-[100px] truncate">{user.email?.split("@")[0]}</span>
              </Link>
              <button
                type="button"
                onClick={() => void signOut()}
                aria-label="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-ink-muted transition hover:bg-apple-red/20 hover:text-apple-red"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="hidden rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-black transition hover:bg-white/85 md:inline-flex"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-ink md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="space-y-3 border-t border-white/10 bg-surface px-4 py-4 md:hidden">
          <form onSubmit={submitSearch}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search anime, movies..."
              className="h-10 w-full rounded-xl border border-white/15 bg-surface-elevated px-4 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </form>
          <div className="flex flex-col gap-1">
            <Link to="/" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-ink hover:bg-white/10">
              Home
            </Link>
            <Link to="/series" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-ink hover:bg-white/10">
              Series
            </Link>
            <Link to="/movies" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-ink hover:bg-white/10">
              Movies
            </Link>
            <Link to="/library" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-ink hover:bg-white/10">
              Library &amp; Requests
            </Link>
            <Link to="/browse" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-ink hover:bg-white/10">
              A–Z Browse
            </Link>
            <Link to="/schedule" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm text-ink hover:bg-white/10">
              Schedule
            </Link>
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void signOut();
              }}
              className="w-full rounded-xl border border-white/15 py-2 text-sm font-medium text-apple-red"
            >
              Sign Out ({user.email?.split("@")[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAuth();
              }}
              className="w-full rounded-xl bg-ink py-2.5 text-sm font-semibold text-black"
            >
              Sign In
            </button>
          )}
        </div>
      ) : null}
    </header>
  );
}
