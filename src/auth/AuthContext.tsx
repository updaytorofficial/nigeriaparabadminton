import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  authenticateLocalCoach,
  getCoachRegistrationByCoachId,
  getLocalCoachProfile,
  registerCoachAccount,
} from "../lib/leagueApi";
import type { CoachSignUpPayload } from "../types/league";

const LOCAL_ADMIN_EMAIL = "admin@handballnigeria.info";
const LOCAL_ADMIN_PASSWORD = "Naijaadminhandball_2026!!!@$";
const LOCAL_ADMIN_SESSION_KEY = "hfn_local_admin_session";
const LOCAL_COACH_SESSION_KEY = "hfn_local_coach_session";

interface AuthState {
  loading: boolean;
  userId: string | null;
  isAdmin: boolean;
  isCoach: boolean;
  coachRegistrationId: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInCoach: (email: string, password: string) => Promise<void>;
  signUpCoach: (payload: CoachSignUpPayload) => Promise<string>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isCoach, setIsCoach] = useState(false);
  const [coachRegistrationId, setCoachRegistrationId] = useState<string | null>(null);

  const clearCoachState = () => {
    setIsCoach(false);
    setCoachRegistrationId(null);
    if (!isAdmin) setUserId(null);
  };

  const clearAdminState = () => {
    setIsAdmin(false);
    if (!isCoach) setUserId(null);
  };

  const hydrateCoachState = async (coachId: string) => {
    const registration = await getCoachRegistrationByCoachId(coachId);
    setUserId(coachId);
    setIsCoach(true);
    setCoachRegistrationId(registration?.id ?? null);
  };

  useEffect(() => {
    const sync = async () => {
      if (!supabase) {
        const hasAdminSession = localStorage.getItem(LOCAL_ADMIN_SESSION_KEY) === "1";
        const coachSessionId = localStorage.getItem(LOCAL_COACH_SESSION_KEY);
        setIsAdmin(hasAdminSession);
        if (coachSessionId) {
          await hydrateCoachState(coachSessionId);
        } else {
          setIsCoach(false);
          setCoachRegistrationId(null);
          if (!hasAdminSession) setUserId(null);
        }
        setLoading(false);
        return;
      }

      const client = supabase;
      const { data } = await client.auth.getSession();
      const sessionUserId = data.session?.user.id ?? null;
      if (!sessionUserId) {
        setUserId(null);
        setIsAdmin(false);
        setIsCoach(false);
        setCoachRegistrationId(null);
        setLoading(false);
        return;
      }

      const [{ data: admin }, { data: coach }] = await Promise.all([
        client.from("admins").select("id").eq("id", sessionUserId).maybeSingle(),
        client.from("coach_profiles").select("id").eq("id", sessionUserId).maybeSingle(),
      ]);

      setUserId(sessionUserId);
      setIsAdmin(Boolean(admin));
      if (coach) {
        const registration = await getCoachRegistrationByCoachId(sessionUserId);
        setIsCoach(true);
        setCoachRegistrationId(registration?.id ?? null);
      } else {
        setIsCoach(false);
        setCoachRegistrationId(null);
      }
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
      isCoach,
      coachRegistrationId,
      async signIn(email: string, password: string) {
        if (!supabase) {
          if (email.trim().toLowerCase() !== LOCAL_ADMIN_EMAIL || password !== LOCAL_ADMIN_PASSWORD) {
            throw new Error("Invalid admin credentials.");
          }
          localStorage.setItem(LOCAL_ADMIN_SESSION_KEY, "1");
          localStorage.removeItem(LOCAL_COACH_SESSION_KEY);
          setUserId("local-admin");
          setIsAdmin(true);
          setIsCoach(false);
          setCoachRegistrationId(null);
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
        setIsCoach(false);
        setCoachRegistrationId(null);
      },
      async signInCoach(email: string, password: string) {
        if (!supabase) {
          const result = await authenticateLocalCoach(email, password);
          localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
          localStorage.setItem(LOCAL_COACH_SESSION_KEY, result.coachId);
          await hydrateCoachState(result.coachId);
          setIsAdmin(false);
          return;
        }
        const client = supabase;
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const sessionUserId = data.user?.id;
        if (!sessionUserId) throw new Error("Invalid coach account.");
        const { data: coach } = await client.from("coach_profiles").select("id").eq("id", sessionUserId).maybeSingle();
        if (!coach) {
          await client.auth.signOut();
          throw new Error("This account is not registered as a coach.");
        }
        const registration = await getCoachRegistrationByCoachId(sessionUserId);
        setUserId(sessionUserId);
        setIsCoach(true);
        setCoachRegistrationId(registration?.id ?? null);
        setIsAdmin(false);
      },
      async signUpCoach(payload: CoachSignUpPayload) {
        const result = await registerCoachAccount(payload);
        if (!supabase) {
          localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
          localStorage.setItem(LOCAL_COACH_SESSION_KEY, result.coachId);
          await hydrateCoachState(result.coachId);
          setIsAdmin(false);
          return result.registrationId;
        }
        const client = supabase;
        const { error } = await client.auth.signInWithPassword({ email: payload.email.trim().toLowerCase(), password: payload.password });
        if (error) throw error;
        setUserId(result.coachId);
        setIsCoach(true);
        setCoachRegistrationId(result.registrationId);
        setIsAdmin(false);
        return result.registrationId;
      },
      async signOut() {
        if (!supabase) {
          localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
          localStorage.removeItem(LOCAL_COACH_SESSION_KEY);
          setUserId(null);
          setIsAdmin(false);
          setIsCoach(false);
          setCoachRegistrationId(null);
          return;
        }
        await supabase.auth.signOut();
        setUserId(null);
        clearAdminState();
        clearCoachState();
      },
    }),
    [coachRegistrationId, isAdmin, isCoach, loading, userId],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}

export const ADMIN_LOGIN_EMAIL = LOCAL_ADMIN_EMAIL;

export async function getCoachDisplayName(coachId: string) {
  if (!supabase) {
    const profile = await getLocalCoachProfile(coachId);
    return profile?.full_name ?? "Coach";
  }
  const { data } = await supabase.from("coach_profiles").select("full_name").eq("id", coachId).maybeSingle();
  return data?.full_name ?? "Coach";
}
