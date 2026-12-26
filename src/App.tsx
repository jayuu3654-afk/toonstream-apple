import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Component, useEffect, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthModal } from "./components/AuthModal";
import { CommandPalette } from "./components/CommandPalette";
import { Navbar } from "./components/Navbar";
import { AuthProvider } from "./contexts/AuthContext";
import { AdminPage } from "./pages/AdminPage";
import { BrowsePage } from "./pages/BrowsePage";
import { CatalogPage } from "./pages/CatalogPage";
import { DetailPage } from "./pages/DetailPage";
import { HomePage } from "./pages/HomePage";
import { LibraryPage } from "./pages/LibraryPage";
import { SchedulePage } from "./pages/SchedulePage";
import { SearchPage } from "./pages/SearchPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60_000,
      gcTime: 15 * 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  override state = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Unexpected rendering error" };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI ErrorBoundary caught:", error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
          <h1 className="text-xl font-bold text-ink">Something went wrong</h1>
          <p className="mt-2 text-xs text-ink-muted">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-full bg-ink px-5 py-2 text-xs font-semibold text-black transition hover:bg-white/85"
          >
            Reload App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [authOpen, setAuthOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((p) => !p);
      } else if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName ?? "")
      ) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <div className="flex min-h-screen flex-col bg-black text-ink">
            <Navbar onOpenAuth={() => setAuthOpen(true)} onOpenSearch={() => setPaletteOpen(true)} />
            <main className="flex-1">
              <ErrorBoundary>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/series" element={<CatalogPage kind="series" />} />
                  <Route path="/movies" element={<CatalogPage kind="movie" />} />
                  <Route path="/series/:slug" element={<DetailPage kind="series" />} />
                  <Route path="/movies/:slug" element={<DetailPage kind="movie" />} />
                  <Route path="/browse" element={<BrowsePage />} />
                  <Route path="/schedule" element={<SchedulePage />} />
                  <Route path="/admin" element={<AdminPage />} />
                  <Route path="/search" element={<SearchPage />} />
                  <Route path="/library" element={<LibraryPage />} />
                </Routes>
              </ErrorBoundary>
            </main>
            <footer className="border-t border-white/10 px-4 py-8 text-center text-xs text-ink-muted">
              ToonStream+ · Apple-style Anime &amp; Animated Streaming · Live data from toonstream.us
            </footer>
            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
            <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
            <Toaster theme="dark" position="bottom-right" />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
export default App;
