import { createClient } from "@supabase/supabase-js";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit as fbLimit,
  orderBy,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { firebaseAuth, firestoreDb } from "./firebase";
import type { CommentEntry, ContinueEntry, MediaKind, WatchlistEntry } from "./types";

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const isCloudConfigured = Boolean(url && anonKey);
export const supabase = isCloudConfigured && url && anonKey ? createClient(url, anonKey) : null;

const LS_WATCHLIST = "ts_apple_watchlist_v1";
const LS_CONTINUE = "ts_apple_continue_v1";
const LS_COMMENTS = "ts_apple_comments_v1";
const LS_RATINGS = "ts_apple_ratings_v1";

function readLS<T>(key: string, fb: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fb;
  } catch {
    return fb;
  }
}

function writeLS(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

function fbActive(userId?: string | null): userId is string {
  return Boolean(userId && firebaseAuth.currentUser && firebaseAuth.currentUser.uid === userId);
}

function itemDocId(kind: MediaKind, slug: string): string {
  return `${kind}_${slug}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 140);
}

// ---- Watchlist (Firebase Firestore -> Supabase Postgres -> localStorage) ----
export async function getWatchlist(userId?: string | null): Promise<WatchlistEntry[]> {
  if (fbActive(userId)) {
    try {
      const q = query(
        collection(firestoreDb, "users", userId, "watchlist"),
        orderBy("created_at", "desc"),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as WatchlistEntry);
    } catch {
      // fall through to local cache
    }
  }
  if (supabase && userId) {
    const { data, error } = await supabase
      .from("watchlist")
      .select("slug, kind, title, poster, year, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (!error && data) return data as WatchlistEntry[];
  }
  return readLS<WatchlistEntry[]>(LS_WATCHLIST, []);
}

export async function toggleWatchlistItem(
  item: Omit<WatchlistEntry, "created_at">,
  userId?: string | null,
): Promise<{ saved: boolean; items: WatchlistEntry[] }> {
  const current = await getWatchlist(userId);
  const exists = current.some((x) => x.slug === item.slug && x.kind === item.kind);
  const now = new Date().toISOString();

  if (fbActive(userId)) {
    try {
      const ref = doc(firestoreDb, "users", userId, "watchlist", itemDocId(item.kind, item.slug));
      if (exists) {
        await deleteDoc(ref);
      } else {
        await setDoc(ref, { ...item, created_at: now });
      }
      return { saved: !exists, items: await getWatchlist(userId) };
    } catch {
      // fallback below
    }
  }

  if (supabase && userId) {
    if (exists) {
      await supabase.from("watchlist").delete().match({ user_id: userId, slug: item.slug, kind: item.kind });
    } else {
      await supabase.from("watchlist").upsert({ user_id: userId, ...item });
    }
    return { saved: !exists, items: await getWatchlist(userId) };
  }

  const next = exists
    ? current.filter((x) => !(x.slug === item.slug && x.kind === item.kind))
    : [{ ...item, created_at: now }, ...current];
  writeLS(LS_WATCHLIST, next.slice(0, 100));
  return { saved: !exists, items: next };
}

// ---- Continue Watching ----
export async function getContinueWatching(userId?: string | null): Promise<ContinueEntry[]> {
  if (fbActive(userId)) {
    try {
      const q = query(
        collection(firestoreDb, "users", userId, "continue_watching"),
        orderBy("updated_at", "desc"),
        fbLimit(20),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as ContinueEntry);
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    const { data, error } = await supabase
      .from("continue_watching")
      .select("slug, kind, title, poster, season, episode, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(20);
    if (!error && data) return data as ContinueEntry[];
  }
  return readLS<ContinueEntry[]>(LS_CONTINUE, []);
}

export async function saveContinueWatching(
  entry: Omit<ContinueEntry, "updated_at">,
  userId?: string | null,
) {
  const now = new Date().toISOString();
  if (fbActive(userId)) {
    try {
      const ref = doc(firestoreDb, "users", userId, "continue_watching", itemDocId(entry.kind, entry.slug));
      await setDoc(ref, { ...entry, updated_at: now }, { merge: true });
      return;
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    await supabase.from("continue_watching").upsert(
      { user_id: userId, ...entry, updated_at: now },
      { onConflict: "user_id,slug,kind" },
    );
    return;
  }
  const list = readLS<ContinueEntry[]>(LS_CONTINUE, []).filter(
    (x) => !(x.slug === entry.slug && x.kind === entry.kind),
  );
  list.unshift({ ...entry, updated_at: now });
  writeLS(LS_CONTINUE, list.slice(0, 20));
}

// ---- Comments ----
export async function getComments(slug: string, kind: MediaKind): Promise<CommentEntry[]> {
  try {
    const q = query(
      collection(firestoreDb, "comments"),
      where("slug", "==", slug),
      where("kind", "==", kind),
      orderBy("created_at", "desc"),
      fbLimit(50),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentEntry, "id">) }));
    }
  } catch {
    // fallback if index or rules not deployed yet
  }
  if (supabase) {
    const { data, error } = await supabase
      .from("comments")
      .select("id, slug, kind, author_name, body, created_at, user_id")
      .match({ slug, kind })
      .order("created_at", { ascending: false })
      .limit(50);
    if (!error && data) return data as CommentEntry[];
  }
  const all = readLS<CommentEntry[]>(LS_COMMENTS, []);
  return all.filter((c) => c.slug === slug && c.kind === kind);
}

export async function addComment(
  payload: { slug: string; kind: MediaKind; author_name: string; body: string },
  userId?: string | null,
): Promise<CommentEntry> {
  const now = new Date().toISOString();
  if (fbActive(userId)) {
    try {
      const ref = await addDoc(collection(firestoreDb, "comments"), {
        user_id: userId,
        ...payload,
        created_at: now,
      });
      return { id: ref.id, user_id: userId, ...payload, created_at: now };
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    const { data, error } = await supabase
      .from("comments")
      .insert({ user_id: userId, ...payload })
      .select("id, slug, kind, author_name, body, created_at, user_id")
      .single();
    if (!error && data) return data as CommentEntry;
  }
  const entry: CommentEntry = {
    id: crypto.randomUUID(),
    ...payload,
    created_at: now,
  };
  const all = readLS<CommentEntry[]>(LS_COMMENTS, []);
  writeLS(LS_COMMENTS, [entry, ...all].slice(0, 200));
  return entry;
}

// ---- Ratings ----
export async function getUserRating(slug: string, kind: MediaKind, userId?: string | null): Promise<number> {
  if (fbActive(userId)) {
    try {
      const ref = doc(firestoreDb, "users", userId, "ratings", itemDocId(kind, slug));
      const snap = await getDoc(ref);
      if (snap.exists()) return Number(snap.data().score) || 0;
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    const { data } = await supabase
      .from("ratings")
      .select("score")
      .match({ user_id: userId, slug, kind })
      .maybeSingle();
    return Number(data?.score) || 0;
  }
  const map = readLS<Record<string, number>>(LS_RATINGS, {});
  return map[`${kind}:${slug}`] ?? 0;
}

export async function setUserRating(
  slug: string,
  kind: MediaKind,
  score: number,
  userId?: string | null,
) {
  const now = new Date().toISOString();
  if (fbActive(userId)) {
    try {
      const ref = doc(firestoreDb, "users", userId, "ratings", itemDocId(kind, slug));
      await setDoc(ref, { slug, kind, score, updated_at: now }, { merge: true });
      return;
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    await supabase
      .from("ratings")
      .upsert({ user_id: userId, slug, kind, score, updated_at: now }, { onConflict: "user_id,slug,kind" });
    return;
  }
  const map = readLS<Record<string, number>>(LS_RATINGS, {});
  map[`${kind}:${slug}`] = score;
  writeLS(LS_RATINGS, map);
}

// ---- Reports & Requests ----
export async function submitReport(
  payload: { slug: string; kind: MediaKind; title: string; server_label: string; reason: string },
  userId?: string | null,
): Promise<{ mode: "cloud" | "local" }> {
  if (fbActive(userId)) {
    try {
      await addDoc(collection(firestoreDb, "dead_reports"), {
        user_id: userId,
        ...payload,
        status: "open",
        created_at: new Date().toISOString(),
      });
      return { mode: "cloud" };
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    const { error } = await supabase.from("dead_reports").insert({ user_id: userId, ...payload });
    if (!error) return { mode: "cloud" };
  }
  return { mode: "local" };
}

export async function submitRequest(
  payload: { title: string; kind: MediaKind; language: string; note: string },
  userId?: string | null,
): Promise<{ mode: "cloud" | "local" }> {
  if (fbActive(userId)) {
    try {
      await addDoc(collection(firestoreDb, "content_requests"), {
        user_id: userId,
        ...payload,
        status: "pending",
        created_at: new Date().toISOString(),
      });
      return { mode: "cloud" };
    } catch {
      // fallback below
    }
  }
  if (supabase && userId) {
    const { error } = await supabase.from("content_requests").insert({ user_id: userId, ...payload });
    if (!error) return { mode: "cloud" };
  }
  return { mode: "local" };
}

// ---- Avatar Upload (Supabase Storage) ----
export async function uploadAvatar(file: File, userId: string): Promise<string | null> {
  if (!supabase) return null;
  const ext = file.name.split(".").pop()?.toLowerCase() || "png";
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
  if (error) return null;
  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  await supabase.from("profiles").update({ avatar_url: data.publicUrl, updated_at: new Date().toISOString() }).eq("id", userId);
  return data.publicUrl;
}
