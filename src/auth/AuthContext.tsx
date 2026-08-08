import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const LOCAL_ADMIN_EMAIL = "admin@nigeriaparabadminton.com";
const DEFAULT_LOCAL_ADMIN_PASSWORD = "Naijaadminparabadminton_2026!!!@$";
const LOCAL_ADMIN_SESSION_KEY = "npbf_local_admin_session";
const LOCAL_ADMIN_PASSWORD_KEY = "npbf_local_admin_password";

function getLocalAdminPassword() {
  return localStorage.getItem(LOCAL_ADMIN_PASSWORD_KEY) || DEFAULT_LOCAL_ADMIN_PASSWORD;
}

interface AuthState {
  loading: boolean;
  userId: string | null;
  isAdmin: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const sync = async () => {
      if (!supabase) {
        const hasAdminSession = localStorage.getItem(LOCAL_ADMIN_SESSION_KEY) === "1";
        setIsAdmin(hasAdminSession);
        setUserId(hasAdminSession ? "local-admin" : null);
        setLoading(false);
        return;
      }

      const client = supabase;
      const { data } = await client.auth.getSession();
      const sessionUserId = data.session?.user.id ?? null;
      if (!sessionUserId) {
        setUserId(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }

      const { data: admin } = await client.from("admins").select("id").eq("id", sessionUserId).maybeSingle();
      setUserId(sessionUserId);
      setIsAdmin(Boolean(admin));
      setLoading(false);
    };

    void sync();
    if (!supabase) return;
    const client = supabase;
    const { data: authListener } = client.auth.onAuthStateChange(() => {
      void sync();
    });
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      userId,
      isAdmin,
      async signIn(email: string, password: string) {
        if (!supabase) {
          if (email.trim().toLowerCase() !== LOCAL_ADMIN_EMAIL || password !== getLocalAdminPassword()) {
            throw new Error("Invalid admin credentials.");
          }
          localStorage.setItem(LOCAL_ADMIN_SESSION_KEY, "1");
          setUserId("local-admin");
          setIsAdmin(true);
          return;
        }
        const client = supabase;
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const sessionUserId = data.user?.id;
        if (!sessionUserId) throw new Error("Invalid admin account.");
        const { data: admin } = await client.from("admins").select("id").eq("id", sessionUserId).maybeSingle();
        if (!admin) {
          await client.auth.signOut();
          throw new Error("This account is not authorized as admin.");
        }
        setUserId(sessionUserId);
        setIsAdmin(true);
      },
      async changePassword(currentPassword: string, newPassword: string) {
        if (!currentPassword) throw new Error("Current password is required.");
        if (!newPassword || newPassword.length < 8) {
          throw new Error("New password must be at least 8 characters.");
        }
        if (currentPassword === newPassword) {
          throw new Error("New password must be different from the current password.");
        }

        if (!supabase) {
          if (!isAdmin) throw new Error("Only admins can change this password.");
          if (currentPassword !== getLocalAdminPassword()) {
            throw new Error("Current password is incorrect.");
          }
          localStorage.setItem(LOCAL_ADMIN_PASSWORD_KEY, newPassword);
          return;
        }

        const client = supabase;
        const { data: sessionData, error: sessionError } = await client.auth.getSession();
        if (sessionError) throw sessionError;
        const email = sessionData.session?.user.email;
        if (!email) throw new Error("Your session has expired. Please sign in again.");

        const { error: verifyError } = await client.auth.signInWithPassword({
          email,
          password: currentPassword,
        });
        if (verifyError) throw new Error("Current password is incorrect.");

        const { error: updateError } = await client.auth.updateUser({ password: newPassword });
        if (updateError) throw updateError;
      },
      async signOut() {
        if (!supabase) {
          localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
          setUserId(null);
          setIsAdmin(false);
          return;
        }
        await supabase.auth.signOut();
        setUserId(null);
        setIsAdmin(false);
      },
    }),
    [isAdmin, loading, userId],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}

export const ADMIN_LOGIN_EMAIL = LOCAL_ADMIN_EMAIL;
