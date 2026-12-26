import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { firebaseAuth, firestoreDb, googleProvider, isFirebaseConfigured } from "../lib/firebase";
import { isCloudConfigured, supabase } from "../lib/supabase";

export interface AppUser {
  id: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  provider: "firebase" | "supabase";
}

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  cloudReady: boolean;
  signInWithGoogle: () => Promise<string | null>;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, displayName: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function syncFirebaseUserDoc(u: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}) {
  try {
    await setDoc(
      doc(firestoreDb, "users", u.uid),
      {
        displayName: u.displayName || u.email?.split("@")[0] || "Viewer",
        email: u.email || "",
        photoURL: u.photoURL || "",
        updatedAt: new Date().toISOString(),
      },
      { merge: true },
    );
  } catch {
    // Non-blocking if rules aren't deployed yet
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(isFirebaseConfigured || isCloudConfigured);

  useEffect(() => {
    const unsubFb = onAuthStateChanged(firebaseAuth, (fbUser) => {
      if (fbUser) {
        setUser({
          id: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
          provider: "firebase",
        });
        void syncFirebaseUserDoc(fbUser);
        setLoading(false);
        return;
      }
      if (!supabase) {
        setUser(null);
        setLoading(false);
      }
    });

    let unsubSupa: (() => void) | undefined;
    if (supabase) {
      supabase.auth.getSession().then(({ data }) => {
        if (!firebaseAuth.currentUser && data.session?.user) {
          const su = data.session.user;
          setUser({
            id: su.id,
            email: su.email ?? null,
            displayName: (su.user_metadata?.full_name as string | undefined) ?? null,
            photoURL: null,
            provider: "supabase",
          });
        }
        setLoading(false);
      });
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
        if (firebaseAuth.currentUser) return;
        const su = session?.user;
        setUser(
          su
            ? {
                id: su.id,
                email: su.email ?? null,
                displayName: (su.user_metadata?.full_name as string | undefined) ?? null,
                photoURL: null,
                provider: "supabase",
              }
            : null,
        );
      });
      unsubSupa = () => sub.subscription.unsubscribe();
    }

    return () => {
      unsubFb();
      unsubSupa?.();
    };
  }, []);

  async function signInWithGoogle(): Promise<string | null> {
    try {
      const cred = await signInWithPopup(firebaseAuth, googleProvider);
      await syncFirebaseUserDoc(cred.user);
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : "Google Sign-In failed.";
    }
  }

  async function signIn(email: string, password: string): Promise<string | null> {
    if (isFirebaseConfigured) {
      try {
        const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
        await syncFirebaseUserDoc(cred.user);
        return null;
      } catch (err) {
        if (!supabase) return err instanceof Error ? err.message : "Sign-in failed.";
      }
    }
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error ? error.message : null;
    }
    return "No authentication provider configured.";
  }

  async function signUp(email: string, password: string, displayName: string): Promise<string | null> {
    if (isFirebaseConfigured) {
      try {
        const cred = await createUserWithEmailAndPassword(firebaseAuth, email, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        await syncFirebaseUserDoc({
          uid: cred.user.uid,
          email: cred.user.email,
          displayName: displayName.trim() || cred.user.displayName,
          photoURL: cred.user.photoURL,
        });
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : "Sign-up failed.";
      }
    }
    if (supabase) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: displayName } },
      });
      return error ? error.message : null;
    }
    return "No authentication provider configured.";
  }

  async function signOut() {
    if (firebaseAuth.currentUser) {
      await firebaseSignOut(firebaseAuth);
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        cloudReady: isFirebaseConfigured || isCloudConfigured,
        signInWithGoogle,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
