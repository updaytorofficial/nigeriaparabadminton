export type LeagueGender = "male" | "female";

export interface LeagueClub {
  id: string;
  name: string;
  gender: LeagueGender;
  league_season: string;
  created_at: string;
}

export interface CoachProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeagueRegistration {
  id: string;
  coach_id: string;
  club_id: string;
  team_logo_url: string | null;
  league_season: string;
  status: string;
  created_at: string;
  updated_at: string;
  club?: LeagueClub;
  coach?: CoachProfile;
}

export interface LeagueRosterPlayer {
  id: string;
  registration_id: string;
  full_name: string;
  date_of_birth: string | null;
  sex: string | null;
  position: string | null;
  former_club: string | null;
  present_club: string | null;
  height: string | null;
  weight: string | null;
  jersey_number: string | null;
  profile_photo_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface LeagueRosterOfficial {
  id: string;
  registration_id: string;
  full_name: string;
  position: string | null;
  gender: string | null;
  created_at: string;
  updated_at: string;
}

export interface CoachSignUpPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  clubId: string;
}
