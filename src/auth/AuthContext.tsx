import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const LOCAL_ADMIN_EMAIL = "admin@hfn.local";
const LOCAL_ADMIN_PASSWORD = "Admin@12345";
const LOCAL_ADMIN_SESSION_KEY = "hfn_local_admin_session";

interface AuthState {
  loading: boolean;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!supabase) {
      const hasLocalSession = localStorage.getItem(LOCAL_ADMIN_SESSION_KEY) === "1";
      setIsAdmin(hasLocalSession);
      setLoading(false);
      return;
    }
    const client = supabase;
    const syncAdminState = async () => {
      const { data } = await client.auth.getSession();
      const userId = data.session?.user.id;
      if (!userId) {
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      const { data: admin } = await client.from("admins").select("id").eq("id", userId).maybeSingle();
      setIsAdmin(Boolean(admin));
      setLoading(false);
    };
    void syncAdminState();
    const { data: authListener } = client.auth.onAuthStateChange(() => {
      void syncAdminState();
    });
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      isAdmin,
      async signIn(email: string, password: string) {
        if (!supabase) {
          if (email.trim().toLowerCase() !== LOCAL_ADMIN_EMAIL || password !== LOCAL_ADMIN_PASSWORD) {
            throw new Error("Invalid local admin credentials.");
          }
          localStorage.setItem(LOCAL_ADMIN_SESSION_KEY, "1");
          setIsAdmin(true);
          return;
        }
        const client = supabase;
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const userId = data.user?.id;
        if (!userId) throw new Error("Invalid admin account.");
        const { data: admin } = await client.from("admins").select("id").eq("id", userId).maybeSingle();
        if (!admin) {
          await client.auth.signOut();
          throw new Error("This account is not authorized as admin.");
        }
        setIsAdmin(true);
      },
      async signOut() {
        if (!supabase) {
          localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
          setIsAdmin(false);
          return;
        }
        await supabase.auth.signOut();
        setIsAdmin(false);
      },
    }),
    [isAdmin, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
