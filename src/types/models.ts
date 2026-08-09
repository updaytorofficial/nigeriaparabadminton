export interface BaseModel {
  id: string;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  status: "draft" | "published" | "archived";
  slug: string;
  featured: boolean;
}

export interface News extends BaseModel {
  title: string;
  summary: string;
  content: string;
  category: string;
  featured_image_url: string | null;
  author: string;
  published_at: string | null;
}

export interface PresidentMessage extends BaseModel {
  president_name: string;
  position: string;
  photo_url: string | null;
  message: string;
  signature_url: string | null;
  button_text: string;
  button_link: string;
}

export type ParaSportClass = "WH1" | "WH2" | "SL3" | "SL4" | "SU5" | "SH6";
export type DominantHand = "Right" | "Left";
export type ParaEventType = "Singles" | "Doubles" | "Mixed Doubles";
export type NationalTeamStatus = "Active" | "Reserve" | "Former" | "Prospect" | "Not Applicable";

export interface Player extends BaseModel {
  full_name: string;
  nickname: string | null;
  jersey_number: number | null;
  /** Legacy field — mirrors sport_class for older UI. */
  position: string;
  club: string;
  state: string;
  nationality: string;
  date_of_birth: string | null;
  biography: string | null;
  profile_photo_url: string | null;
  /** Para badminton sport class: WH1, WH2, SL3, SL4, SU5, SH6 */
  sport_class: ParaSportClass | string | null;
  dominant_hand: DominantHand | string | null;
  year_started: number | null;
  /** Comma-separated or array of Singles / Doubles / Mixed Doubles */
  events: string | null;
  doubles_partner: string | null;
  national_team_status: NationalTeamStatus | string | null;
  national_ranking: string | null;
  international_ranking: string | null;
  matches_played: number | null;
  matches_won: number | null;
  matches_lost: number | null;
  win_percentage: number | null;
  singles_record: string | null;
  doubles_record: string | null;
  ranking_points: number | null;
  achievements: string | null;
  gold_medals: number | null;
  silver_medals: number | null;
  bronze_medals: number | null;
  major_championships: string | null;
  best_national_ranking: string | null;
  best_international_ranking: string | null;
  notable_achievements: string | null;
  contact_email: string | null;
  contact_phone: string | null;
}

export interface Team extends BaseModel {
  name: string;
  logo_url: string | null;
  coach: string | null;
  assistant_coach: string | null;
  team_manager: string | null;
  captain: string | null;
  description: string | null;
  stadium: string | null;
  state: string | null;
}

export interface Fixture extends BaseModel {
  competition: string;
  match_day: string | null;
  kickoff_at: string;
  venue: string;
  home_team_id: string;
  away_team_id: string;
  referee: string | null;
  match_status: "upcoming" | "live" | "finished" | "postponed" | "cancelled";
  home_score: number;
  away_score: number;
}

export interface SiteSetting extends BaseModel {
  website_name: string;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string | null;
  secondary_color: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  footer_text: string | null;
  footer_about_text: string | null;
  footer_quick_links: string | null;
  announcement_text: string | null;
  facebook_url: string | null;
  twitter_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  linkedin_url: string | null;
  homepage_layout: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  seo_og_image_url: string | null;
  seo_canonical_url: string | null;
  seo_robots: string | null;
}

export interface HeroSlide extends News {}

export interface BoardMember extends BaseModel {
  full_name: string;
  position: string;
  bio: string | null;
  photo_url: string | null;
  sort_order: number;
}

export interface Sponsor extends News {}

export interface Gallery extends News {}

export type GalleryLayoutSlot = "bento-large" | "bento-small-top" | "bento-small-bottom" | "bento-tall";

export interface Event extends News {
  venue: string | null;
  organizer: string | null;
  registration_url: string | null;
  event_end_at: string | null;
}
