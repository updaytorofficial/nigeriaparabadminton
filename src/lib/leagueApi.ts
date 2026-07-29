import { supabase } from "./supabase";
import type {
  CoachProfile,
  CoachSignUpPayload,
  LeagueClub,
  LeagueGender,
  LeagueRegistration,
  LeagueRosterOfficial,
  LeagueRosterPlayer,
} from "../types/league";

export const LEAGUE_SEASON = "Ardova Handball Premier League 2026";

const LOCAL_CLUBS_KEY = "hfn_local_league_clubs";
const LOCAL_COACHES_KEY = "hfn_local_coach_accounts";
const LOCAL_REGISTRATIONS_KEY = "hfn_local_league_registrations";
const LOCAL_ROSTER_PLAYERS_KEY = "hfn_local_league_roster_players";
const LOCAL_ROSTER_OFFICIALS_KEY = "hfn_local_league_roster_officials";

const SEED_CLUBS: Array<{ name: string; gender: LeagueGender }> = [
  { name: "Abia", gender: "male" },
  { name: "Air Force", gender: "male" },
  { name: "Benue Buffaloes", gender: "male" },
  { name: "COAS Shooters", gender: "male" },
  { name: "Correction Boys", gender: "male" },
  { name: "De Defenders", gender: "male" },
  { name: "Kano Pillars", gender: "male" },
  { name: "Niger United", gender: "male" },
  { name: "Osun United", gender: "male" },
  { name: "Safety Shooters", gender: "male" },
  { name: "Rima Strikers", gender: "male" },
  { name: "Tojemarine Academy", gender: "male" },
  { name: "Defender Babes", gender: "female" },
  { name: "Ekiti Queens", gender: "female" },
  { name: "Funad Academy", gender: "female" },
  { name: "Imo Grasshoppers", gender: "female" },
  { name: "Omo-Ogiefo Academy", gender: "female" },
  { name: "Peacocks of Jos", gender: "female" },
  { name: "Rivers Queens", gender: "female" },
  { name: "Safety Babes", gender: "female" },
  { name: "Rima Queens", gender: "female" },
  { name: "Soof HC Benin City", gender: "female" },
];

interface LocalCoachAccount extends CoachProfile {
  password: string;
}

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "object" && error !== null && "message" in error && typeof (error as { message: unknown }).message === "string") {
    return new Error((error as { message: string }).message);
  }
  return new Error("An unexpected error occurred.");
}

function readJson<T>(key: string, fallback: T): T {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

function ensureLocalClubs(): LeagueClub[] {
  const existing = readJson<LeagueClub[]>(LOCAL_CLUBS_KEY, []);
  const now = new Date().toISOString();
  const byKey = new Map(existing.map((club) => [`${club.gender}:${club.name}`, club]));
  let changed = false;

  for (const seed of SEED_CLUBS) {
    const key = `${seed.gender}:${seed.name}`;
    if (!byKey.has(key)) {
      byKey.set(key, {
        id: crypto.randomUUID(),
        name: seed.name,
        gender: seed.gender,
        league_season: LEAGUE_SEASON,
        created_at: now,
      });
      changed = true;
    }
  }

  const clubs = Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name));
  if (changed || !existing.length) writeJson(LOCAL_CLUBS_KEY, clubs);
  return clubs;
}

function attachClub(registration: LeagueRegistration, clubs: LeagueClub[]): LeagueRegistration {
  return { ...registration, club: clubs.find((club) => club.id === registration.club_id) };
}

function attachCoach(registration: LeagueRegistration, coaches: CoachProfile[]): LeagueRegistration {
  return { ...registration, coach: coaches.find((coach) => coach.id === registration.coach_id) };
}

export async function getLeagueClubs(gender?: LeagueGender) {
  if (!supabase) {
    const clubs = ensureLocalClubs();
    return gender ? clubs.filter((club) => club.gender === gender) : clubs;
  }
  let query = supabase.from("league_clubs").select("*").eq("league_season", LEAGUE_SEASON).order("name");
  if (gender) query = query.eq("gender", gender);
  const { data, error } = await query;
  if (error) throw toError(error);
  return (data ?? []) as LeagueClub[];
}

export async function getTakenClubIds() {
  if (!supabase) {
    return readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []).map((item) => item.club_id);
  }
  const { data, error } = await supabase.from("league_registrations").select("club_id");
  if (error) throw toError(error);
  return (data ?? []).map((item) => item.club_id as string);
}

export async function getAvailableLeagueClubs(gender?: LeagueGender) {
  const [clubs, takenIds] = await Promise.all([getLeagueClubs(gender), getTakenClubIds()]);
  const taken = new Set(takenIds);
  return clubs.filter((club) => !taken.has(club.id));
}

export async function getCoachRegistrationByCoachId(coachId: string) {
  if (!supabase) {
    const registrations = readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []);
    const clubs = ensureLocalClubs();
    const coaches = readJson<LocalCoachAccount[]>(LOCAL_COACHES_KEY, []).map(({ password: _password, ...coach }) => coach);
    const registration = registrations.find((item) => item.coach_id === coachId);
    return registration ? attachCoach(attachClub(registration, clubs), coaches) : null;
  }
  const { data, error } = await supabase
    .from("league_registrations")
    .select("*, club:league_clubs(*), coach:coach_profiles(*)")
    .eq("coach_id", coachId)
    .maybeSingle();
  if (error) throw toError(error);
  return data as LeagueRegistration | null;
}

export async function getLeagueRegistrationById(registrationId: string) {
  if (!supabase) {
    const registrations = readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []);
    const clubs = ensureLocalClubs();
    const coaches = readJson<LocalCoachAccount[]>(LOCAL_COACHES_KEY, []).map(({ password: _password, ...coach }) => coach);
    const registration = registrations.find((item) => item.id === registrationId);
    return registration ? attachCoach(attachClub(registration, clubs), coaches) : null;
  }
  const { data, error } = await supabase
    .from("league_registrations")
    .select("*, club:league_clubs(*), coach:coach_profiles(*)")
    .eq("id", registrationId)
    .maybeSingle();
  if (error) throw toError(error);
  return data as LeagueRegistration | null;
}

export async function getAllLeagueRegistrations() {
  if (!supabase) {
    const registrations = readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []);
    const clubs = ensureLocalClubs();
    const coaches = readJson<LocalCoachAccount[]>(LOCAL_COACHES_KEY, []).map(({ password: _password, ...coach }) => coach);
    return registrations
      .map((registration) => attachCoach(attachClub(registration, clubs), coaches))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  const { data, error } = await supabase
    .from("league_registrations")
    .select("*, club:league_clubs(*), coach:coach_profiles(*)")
    .order("created_at", { ascending: false });
  if (error) throw toError(error);
  return (data ?? []) as LeagueRegistration[];
}

export async function deleteLeagueRegistration(registrationId: string) {
  if (!registrationId) throw new Error("Registration id is required.");

  if (!supabase) {
    const registrations = readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []);
    const target = registrations.find((item) => item.id === registrationId);
    if (!target) throw new Error("Registration not found.");

    writeJson(
      LOCAL_REGISTRATIONS_KEY,
      registrations.filter((item) => item.id !== registrationId),
    );
    writeJson(
      LOCAL_ROSTER_PLAYERS_KEY,
      readJson<LeagueRosterPlayer[]>(LOCAL_ROSTER_PLAYERS_KEY, []).filter((item) => item.registration_id !== registrationId),
    );
    writeJson(
      LOCAL_ROSTER_OFFICIALS_KEY,
      readJson<LeagueRosterOfficial[]>(LOCAL_ROSTER_OFFICIALS_KEY, []).filter((item) => item.registration_id !== registrationId),
    );
    return;
  }

  const { error } = await supabase.from("league_registrations").delete().eq("id", registrationId);
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("row-level security")) {
      throw new Error("Permission denied. Ensure you are signed in as an admin.");
    }
    throw toError(error);
  }
}

export async function registerCoachAccount(payload: CoachSignUpPayload) {
  const email = payload.email.trim().toLowerCase();
  if (!payload.fullName.trim()) throw new Error("Full name is required.");
  if (!email) throw new Error("Email is required.");
  if (!payload.password) throw new Error("Password is required.");
  if (!payload.clubId) throw new Error("Please select a club.");

  const takenIds = await getTakenClubIds();
  if (takenIds.includes(payload.clubId)) {
    throw new Error("This club has already been registered by another coach.");
  }

  const now = new Date().toISOString();

  if (!supabase) {
    const coaches = readJson<LocalCoachAccount[]>(LOCAL_COACHES_KEY, []);
    if (coaches.some((coach) => coach.email === email)) {
      throw new Error("A coach account with this email already exists.");
    }
    const coachId = crypto.randomUUID();
    const coach: LocalCoachAccount = {
      id: coachId,
      full_name: payload.fullName.trim(),
      email,
      phone: payload.phone?.trim() || null,
      password: payload.password,
      created_at: now,
      updated_at: now,
    };
    const registration: LeagueRegistration = {
      id: crypto.randomUUID(),
      coach_id: coachId,
      club_id: payload.clubId,
      team_logo_url: null,
      league_season: LEAGUE_SEASON,
      status: "active",
      created_at: now,
      updated_at: now,
    };
    writeJson(LOCAL_COACHES_KEY, [...coaches, coach]);
    writeJson(LOCAL_REGISTRATIONS_KEY, [...readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []), registration]);
    return { coachId, registrationId: registration.id };
  }

  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password: payload.password,
    options: {
      data: {
        is_coach: "true",
        full_name: payload.fullName.trim(),
        phone: payload.phone?.trim() || "",
        club_id: payload.clubId,
      },
    },
  });
  if (authError) throw toError(authError);
  const coachId = authData.user?.id;
  if (!coachId) throw new Error("Could not create coach account.");

  // Prefer session path: complete registration via security-definer RPC (bypasses RLS safely).
  if (authData.session) {
    const { data: registrationId, error: rpcError } = await supabase.rpc("complete_coach_registration", {
      p_full_name: payload.fullName.trim(),
      p_phone: payload.phone?.trim() || null,
      p_club_id: payload.clubId,
    });
    if (rpcError) throw toError(rpcError);
    return { coachId, registrationId: registrationId as string };
  }

  // No session yet (email confirmation enabled): auth trigger should create rows.
  // Wait briefly, then fetch registration created by the trigger.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const registration = await getCoachRegistrationByCoachId(coachId);
    if (registration?.id) {
      return { coachId, registrationId: registration.id };
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  // Fallback for projects where trigger is not yet applied but session can be established.
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: payload.password });
  if (!signInError) {
    const { data: registrationId, error: rpcError } = await supabase.rpc("complete_coach_registration", {
      p_full_name: payload.fullName.trim(),
      p_phone: payload.phone?.trim() || null,
      p_club_id: payload.clubId,
    });
    if (rpcError) throw toError(rpcError);
    return { coachId, registrationId: registrationId as string };
  }

  throw new Error(
    "Account created, but coach profile could not be finalized. Apply migration 0015_coach_signup_rls_fix.sql in Supabase, then try Coach Login.",
  );
}

export async function authenticateLocalCoach(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const coach = readJson<LocalCoachAccount[]>(LOCAL_COACHES_KEY, []).find((item) => item.email === normalizedEmail);
  if (!coach || coach.password !== password) {
    throw new Error("Invalid coach credentials.");
  }
  const registration = readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []).find((item) => item.coach_id === coach.id);
  if (!registration) throw new Error("Coach registration not found.");
  return { coachId: coach.id, registrationId: registration.id };
}

export async function getLocalCoachProfile(coachId: string) {
  const coach = readJson<LocalCoachAccount[]>(LOCAL_COACHES_KEY, []).find((item) => item.id === coachId);
  if (!coach) return null;
  const { password: _password, ...profile } = coach;
  return profile;
}

export async function updateLeagueRegistration(registrationId: string, payload: Partial<LeagueRegistration>) {
  const now = new Date().toISOString();
  if (!supabase) {
    const registrations = readJson<LeagueRegistration[]>(LOCAL_REGISTRATIONS_KEY, []);
    const next = registrations.map((item) =>
      item.id === registrationId ? { ...item, ...payload, updated_at: now } : item,
    );
    writeJson(LOCAL_REGISTRATIONS_KEY, next);
    return next.find((item) => item.id === registrationId) ?? null;
  }
  const { data, error } = await supabase
    .from("league_registrations")
    .update({ ...payload, updated_at: now })
    .eq("id", registrationId)
    .select("*")
    .single();
  if (error) throw toError(error);
  return data as LeagueRegistration;
}

export async function getRosterPlayers(registrationId: string) {
  if (!supabase) {
    return readJson<LeagueRosterPlayer[]>(LOCAL_ROSTER_PLAYERS_KEY, [])
      .filter((item) => item.registration_id === registrationId)
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }
  const { data, error } = await supabase
    .from("league_roster_players")
    .select("*")
    .eq("registration_id", registrationId)
    .order("full_name");
  if (error) throw toError(error);
  return (data ?? []) as LeagueRosterPlayer[];
}

export async function getRosterOfficials(registrationId: string) {
  if (!supabase) {
    return readJson<LeagueRosterOfficial[]>(LOCAL_ROSTER_OFFICIALS_KEY, [])
      .filter((item) => item.registration_id === registrationId)
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
  }
  const { data, error } = await supabase
    .from("league_roster_officials")
    .select("*")
    .eq("registration_id", registrationId)
    .order("full_name");
  if (error) throw toError(error);
  return (data ?? []) as LeagueRosterOfficial[];
}

export async function saveRosterPlayer(registrationId: string, payload: Partial<LeagueRosterPlayer>, playerId?: string) {
  const now = new Date().toISOString();
  if (!payload.full_name?.trim()) throw new Error("Player name is required.");

  if (!supabase) {
    const players = readJson<LeagueRosterPlayer[]>(LOCAL_ROSTER_PLAYERS_KEY, []);
    if (playerId) {
      const next = players.map((item) =>
        item.id === playerId
          ? {
              ...item,
              ...payload,
              full_name: payload.full_name?.trim() ?? item.full_name,
              updated_at: now,
            }
          : item,
      );
      writeJson(LOCAL_ROSTER_PLAYERS_KEY, next);
      return next.find((item) => item.id === playerId) ?? null;
    }
    const player: LeagueRosterPlayer = {
      id: crypto.randomUUID(),
      registration_id: registrationId,
      full_name: payload.full_name.trim(),
      date_of_birth: payload.date_of_birth ?? null,
      sex: payload.sex ?? null,
      position: payload.position ?? null,
      former_club: payload.former_club ?? null,
      present_club: payload.present_club ?? null,
      height: payload.height ?? null,
      weight: payload.weight ?? null,
      jersey_number: payload.jersey_number ?? null,
      profile_photo_url: payload.profile_photo_url ?? null,
      created_at: now,
      updated_at: now,
    };
    writeJson(LOCAL_ROSTER_PLAYERS_KEY, [...players, player]);
    return player;
  }

  const normalized = {
    ...payload,
    full_name: payload.full_name.trim(),
    updated_at: now,
  };
  if (playerId) {
    const { data, error } = await supabase
      .from("league_roster_players")
      .update(normalized)
      .eq("id", playerId)
      .select("*")
      .single();
    if (error) throw toError(error);
    return data as LeagueRosterPlayer;
  }
  const { data, error } = await supabase
    .from("league_roster_players")
    .insert({ ...normalized, registration_id: registrationId })
    .select("*")
    .single();
  if (error) throw toError(error);
  return data as LeagueRosterPlayer;
}

export async function deleteRosterPlayer(playerId: string) {
  if (!supabase) {
    writeJson(
      LOCAL_ROSTER_PLAYERS_KEY,
      readJson<LeagueRosterPlayer[]>(LOCAL_ROSTER_PLAYERS_KEY, []).filter((item) => item.id !== playerId),
    );
    return;
  }
  const { error } = await supabase.from("league_roster_players").delete().eq("id", playerId);
  if (error) throw toError(error);
}

export async function saveRosterOfficial(registrationId: string, payload: Partial<LeagueRosterOfficial>, officialId?: string) {
  const now = new Date().toISOString();
  if (!payload.full_name?.trim()) throw new Error("Official name is required.");

  if (!supabase) {
    const officials = readJson<LeagueRosterOfficial[]>(LOCAL_ROSTER_OFFICIALS_KEY, []);
    if (officialId) {
      const next = officials.map((item) =>
        item.id === officialId
          ? {
              ...item,
              ...payload,
              full_name: payload.full_name?.trim() ?? item.full_name,
              updated_at: now,
            }
          : item,
      );
      writeJson(LOCAL_ROSTER_OFFICIALS_KEY, next);
      return next.find((item) => item.id === officialId) ?? null;
    }
    const official: LeagueRosterOfficial = {
      id: crypto.randomUUID(),
      registration_id: registrationId,
      full_name: payload.full_name.trim(),
      position: payload.position ?? null,
      gender: payload.gender ?? null,
      created_at: now,
      updated_at: now,
    };
    writeJson(LOCAL_ROSTER_OFFICIALS_KEY, [...officials, official]);
    return official;
  }

  const normalized = {
    ...payload,
    full_name: payload.full_name.trim(),
    updated_at: now,
  };
  if (officialId) {
    const { data, error } = await supabase
      .from("league_roster_officials")
      .update(normalized)
      .eq("id", officialId)
      .select("*")
      .single();
    if (error) throw toError(error);
    return data as LeagueRosterOfficial;
  }
  const { data, error } = await supabase
    .from("league_roster_officials")
    .insert({ ...normalized, registration_id: registrationId })
    .select("*")
    .single();
  if (error) throw toError(error);
  return data as LeagueRosterOfficial;
}

export async function deleteRosterOfficial(officialId: string) {
  if (!supabase) {
    writeJson(
      LOCAL_ROSTER_OFFICIALS_KEY,
      readJson<LeagueRosterOfficial[]>(LOCAL_ROSTER_OFFICIALS_KEY, []).filter((item) => item.id !== officialId),
    );
    return;
  }
  const { error } = await supabase.from("league_roster_officials").delete().eq("id", officialId);
  if (error) throw toError(error);
}
