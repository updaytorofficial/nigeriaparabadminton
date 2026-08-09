import { supabase } from "./supabase";
import type { BoardMember, Event, Fixture, Gallery, HeroSlide, News, Player, PresidentMessage, SiteSetting, Sponsor, Team } from "../types/models";

const LOCAL_SETTINGS_KEY = "hfn_local_settings";
const LOCAL_HERO_SLIDES_KEY = "hfn_local_hero_slides";
const LOCAL_NEWS_KEY = "hfn_local_news";
const LOCAL_SPONSORS_KEY = "hfn_local_sponsors";
const LOCAL_GALLERIES_KEY = "hfn_local_galleries";
const LOCAL_EVENTS_KEY = "hfn_local_events";
const LOCAL_HERO_TO_NEWS_MIGRATION_KEY = "hfn_local_hero_to_news_migrated_v1";

const fallbackNews: News[] = [
  {
    id: "1",
    slug: "national-league-kickoff",
    title: "National League Kicks Off This Weekend",
    summary: "Top clubs begin the race for the federation title in Abuja.",
    content: "Full rich-text article body goes here.",
    category: "League",
    featured_image_url: null,
    author: "NPBF Media",
    published_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    created_by: null,
    status: "published",
    featured: true,
  },
];

const fallbackPresidentMessage: PresidentMessage = {
  id: "president-1",
  slug: "president-message",
  president_name: "John Doe",
  position: "Nigeria Parabadminton Federation President",
  photo_url: null,
  message:
    "It is with great pride and honor that I welcome you to our official platform. Together, let's continue to grow para badminton and inspire the next generation of champions.",
  signature_url: null,
  button_text: "About the President",
  button_link: "/president-message",
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  created_by: null,
  status: "published",
  featured: true,
};

const fallbackFixture: Fixture = {
  id: "fixture-1",
  slug: "national-league-warriors-vs-titans",
  competition: "National League",
  match_day: "Match Day 1",
  kickoff_at: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString(),
  venue: "Indoor Stadium, Abuja City",
  home_team_id: "team-warriors",
  away_team_id: "team-titans",
  referee: "Ref. Samuel Ade",
  match_status: "upcoming",
  home_score: 0,
  away_score: 0,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  created_by: null,
  status: "published",
  featured: true,
};

const DEFAULT_FOOTER_QUICK_LINKS = [
  { label: "Home", url: "/" },
  { label: "News", url: "/news" },
  { label: "Fixtures", url: "/fixtures" },
  { label: "Standings", url: "/standings" },
];

const fallbackSettings: SiteSetting = {
  id: "settings-1",
  slug: "website-settings",
  website_name: "Nigeria Parabadminton Federation",
  logo_url: "/npbf-logo.png",
  favicon_url: "/npbf-logo.png",
  primary_color: "#008751",
  secondary_color: "#004D2C",
  email: "info@federation.com",
  phone: "+234 123 456 7890",
  address: "Abuja, Nigeria",
  footer_text: null,
  footer_about_text: "The Nigeria Parabadminton Federation is dedicated to promoting para badminton at all levels across the country.",
  footer_quick_links: JSON.stringify(DEFAULT_FOOTER_QUICK_LINKS),
  announcement_text: "Welcome to the official website of the Nigeria Parabadminton Federation.",
  facebook_url: null,
  twitter_url: null,
  instagram_url: null,
  youtube_url: null,
  linkedin_url: null,
  seo_title: "Nigeria Parabadminton Federation",
  seo_description:
    "Official website of the Nigeria Parabadminton Federation — news, fixtures, teams, players, and national para badminton updates.",
  seo_keywords: "nigeria para badminton, nigeria parabadminton federation, NPBF, para badminton fixtures, para badminton news",
  seo_og_image_url: null,
  seo_canonical_url: null,
  seo_robots: "index, follow",
  homepage_layout: JSON.stringify({
    showHeroArea: true,
    showUpcomingEvents: true,
    showLeagueTablePanel: true,
    showSponsorsPanel: true,
    showFixturesStrip: true,
    showPresidentSection: true,
    showLatestNews: true,
    showFeaturedPlayers: true,
    showGalleryPanel: true,
    showFooter: true,
    blockWidths: {
      leagueTablePanel: "full",
      sponsorsPanel: "full",
    },
    sectionOrder: [
      "heroArea",
      "upcomingEvents",
      "presidentAndNews",
      "fixturesStrip",
      "leagueTablePanel",
      "featuredPlayers",
      "galleryPanel",
    ],
  }),
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  created_by: null,
  status: "published",
  featured: true,
};

function readLocalNews(): News[] {
  const raw = localStorage.getItem(LOCAL_NEWS_KEY);
  if (!raw) return fallbackNews;
  try {
    const parsed = JSON.parse(raw) as News[];
    return parsed.length ? parsed : fallbackNews;
  } catch {
    return fallbackNews;
  }
}

function writeLocalNews(news: News[]) {
  localStorage.setItem(LOCAL_NEWS_KEY, JSON.stringify(news));
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export type FooterQuickLink = { label: string; url: string };

export function parseFooterQuickLinks(raw: string | null | undefined): FooterQuickLink[] {
  if (!raw?.trim()) return DEFAULT_FOOTER_QUICK_LINKS;
  try {
    const parsed = JSON.parse(raw) as FooterQuickLink[];
    if (!Array.isArray(parsed)) return DEFAULT_FOOTER_QUICK_LINKS;
    const links = parsed
      .filter((item) => item?.label?.trim() && item?.url?.trim())
      .map((item) => ({ label: item.label.trim(), url: item.url.trim() }));
    return links.length ? links : DEFAULT_FOOTER_QUICK_LINKS;
  } catch {
    return DEFAULT_FOOTER_QUICK_LINKS;
  }
}

export type SocialPlatform = "facebook" | "twitter" | "instagram" | "youtube" | "linkedin";

export function socialUrlToHandle(platform: SocialPlatform, url: string | null | undefined): string {
  const value = url?.trim();
  if (!value || value === "#") return "";
  if (!value.startsWith("http://") && !value.startsWith("https://")) {
    return value.replace(/^@/, "");
  }
  try {
    const parsed = new URL(value);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (!parts.length) return "";
    if (platform === "youtube") {
      if (parts[0] === "channel" && parts[1]) return parts[1];
      if (parts[0]?.startsWith("@")) return parts[0];
      if (parts[0] === "user" && parts[1]) return parts[1];
      return parts[parts.length - 1] ?? "";
    }
    if (platform === "linkedin" && parts[0] === "company" && parts[1]) return parts[1];
    if (platform === "linkedin" && parts[0] === "in" && parts[1]) return parts[1];
    return parts[parts.length - 1] ?? "";
  } catch {
    return value.replace(/^@/, "");
  }
}

export function normalizeSocialUrl(platform: SocialPlatform, input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  if (value.startsWith("http://") || value.startsWith("https://")) return value;
  const handle = value.replace(/^@/, "").replace(/^\//, "");
  if (!handle) return null;
  switch (platform) {
    case "facebook":
      return `https://facebook.com/${handle}`;
    case "twitter":
      return `https://twitter.com/${handle}`;
    case "instagram":
      return `https://instagram.com/${handle}`;
    case "youtube":
      if (handle.startsWith("UC") || handle.includes("/")) {
        return `https://youtube.com/${handle}`;
      }
      return `https://youtube.com/@${handle}`;
    case "linkedin":
      return handle.includes("/")
        ? `https://linkedin.com/${handle}`
        : `https://linkedin.com/company/${handle}`;
    default:
      return value;
  }
}

export function isActiveSocialUrl(url: string | null | undefined): boolean {
  const value = url?.trim();
  return Boolean(value && value !== "#");
}

function toError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (typeof error === "object" && error !== null && "message" in error && typeof (error as { message: unknown }).message === "string") {
    return new Error((error as { message: string }).message);
  }
  return new Error("An unexpected error occurred.");
}

async function requireAdminId(): Promise<string | null> {
  if (!supabase) return null;
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw toError(sessionError);
  if (!session) {
    throw new Error("Your admin session has expired. Please log out and sign in again.");
  }
  const { data: admin, error: adminError } = await supabase.from("admins").select("id").eq("id", session.user.id).maybeSingle();
  if (adminError) throw toError(adminError);
  if (!admin) {
    throw new Error("Your account is not in the admins table. Sign in with a Supabase admin account.");
  }
  return admin.id;
}

function prepareFixturePayload(payload: Partial<Fixture>): Partial<Fixture> {
  const homeTeamId = payload.home_team_id?.trim();
  const awayTeamId = payload.away_team_id?.trim();
  if (!homeTeamId || !awayTeamId) {
    throw new Error("Please select both home and away teams. Add teams in Admin > Teams first.");
  }
  if (homeTeamId === awayTeamId) {
    throw new Error("Home and away teams must be different.");
  }
  if (!payload.competition?.trim()) {
    throw new Error("Competition is required.");
  }
  if (!payload.venue?.trim()) {
    throw new Error("Venue is required.");
  }

  return {
    ...payload,
    competition: payload.competition.trim(),
    venue: payload.venue.trim(),
    slug: payload.slug?.trim() || slugify(`${payload.competition}-${payload.kickoff_at ?? Date.now()}`),
    status: payload.status ?? "published",
    home_team_id: homeTeamId,
    away_team_id: awayTeamId,
    kickoff_at: payload.kickoff_at ?? new Date().toISOString(),
    home_score: Number(payload.home_score ?? 0),
    away_score: Number(payload.away_score ?? 0),
    updated_at: new Date().toISOString(),
  };
}

export function runLocalHeroSlidesToNewsMigration() {
  if (supabase) return;
  if (localStorage.getItem(LOCAL_HERO_TO_NEWS_MIGRATION_KEY) === "1") return;

  const rawSlides = localStorage.getItem(LOCAL_HERO_SLIDES_KEY);
  if (!rawSlides) {
    localStorage.setItem(LOCAL_HERO_TO_NEWS_MIGRATION_KEY, "1");
    return;
  }

  let slides: HeroSlide[] = [];
  try {
    const parsed = JSON.parse(rawSlides) as HeroSlide[];
    slides = Array.isArray(parsed) ? parsed : [];
  } catch {
    localStorage.setItem(LOCAL_HERO_TO_NEWS_MIGRATION_KEY, "1");
    return;
  }

  const existingNews = readLocalNews();
  const existingBySlug = new Set(existingNews.map((item) => item.slug));
  const now = new Date().toISOString();
  const backfilled: News[] = slides
    .filter((slide) => slide.slug && !existingBySlug.has(slide.slug))
    .map((slide) => ({
      id: crypto.randomUUID(),
      slug: slide.slug,
      title: slide.title ?? "Untitled",
      summary: slide.summary ?? "",
      content: slide.content ?? slide.summary ?? "",
      category: slide.category ?? "Featured",
      featured_image_url: slide.featured_image_url ?? null,
      author: slide.author ?? "NPBF Media",
      published_at: slide.published_at ?? slide.created_at ?? now,
      created_at: slide.created_at ?? now,
      updated_at: now,
      created_by: null,
      status: slide.status ?? "published",
      featured: slide.featured ?? false,
    }));

  if (backfilled.length) {
    writeLocalNews([...backfilled, ...existingNews]);
  }
  localStorage.setItem(LOCAL_HERO_TO_NEWS_MIGRATION_KEY, "1");
}

export async function getPublishedNews() {
  if (!supabase) {
    return readLocalNews()
      .filter((item) => item.status === "published")
      .sort((a, b) => new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime());
  }
  const { data, error } = await supabase
    .from("news")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as News[];
}

export async function getAllNews() {
  if (!supabase) {
    return readLocalNews().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  const { data, error } = await supabase.from("news").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as News[];
}

export async function getPlayers() {
  if (!supabase) return [] as Player[];
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .neq("status", "archived")
    .order("full_name");
  if (error) throw error;
  return (data ?? []) as Player[];
}

export async function getPublishedPlayers() {
  if (!supabase) return [] as Player[];
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .eq("status", "published")
    .order("full_name");
  if (error) throw error;
  return (data ?? []) as Player[];
}

export async function getPlayerBySlug(slug: string) {
  if (!supabase || !slug.trim()) return null;
  const normalized = decodeURIComponent(slug.trim());
  const { data, error } = await supabase
    .from("players")
    .select("*")
    .eq("slug", normalized)
    .eq("status", "published")
    .maybeSingle();
  if (error) throw error;
  return (data as Player | null) ?? null;
}

export async function getTeams() {
  if (!supabase) return [] as Team[];
  const { data, error } = await supabase.from("teams").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as Team[];
}

export async function getFixtures() {
  if (!supabase) return [fallbackFixture];
  const { data, error } = await supabase
    .from("fixtures")
    .select("*")
    .order("kickoff_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Fixture[];
}

export async function getPresidentMessage() {
  if (!supabase) return fallbackPresidentMessage;
  const { data, error } = await supabase
    .from("president_messages")
    .select("*")
    .eq("status", "published")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data ?? fallbackPresidentMessage) as PresidentMessage;
}

export async function getSettings() {
  if (!supabase) {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    if (!raw) return fallbackSettings;
    try {
      const parsed = JSON.parse(raw) as Partial<SiteSetting>;
      return { ...fallbackSettings, ...parsed };
    } catch {
      return fallbackSettings;
    }
  }
  const { data, error } = await supabase
    .from("settings")
    .select("*")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw toError(error);
  return (data ?? fallbackSettings) as SiteSetting;
}

export async function getHeroSlides() {
  if (!supabase) {
    const raw = localStorage.getItem(LOCAL_HERO_SLIDES_KEY);
    if (!raw) return fallbackNews;
    try {
      const parsed = JSON.parse(raw) as HeroSlide[];
      return parsed.length ? parsed : fallbackNews;
    } catch {
      return fallbackNews;
    }
  }
  const { data, error } = await supabase
    .from("hero_slides")
    .select("*")
    .eq("status", "published")
    .order("featured", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data?.length ? data : fallbackNews) ?? []) as HeroSlide[];
}

export async function createHeroSlide(payload: Partial<HeroSlide>) {
  if (!supabase) {
    const existing = await getHeroSlides();
    const slide: HeroSlide = {
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      created_by: null,
      status: "published",
      featured: false,
      slug: payload.slug ?? `slide-${Date.now()}`,
      title: payload.title ?? "New Slide",
      summary: payload.summary ?? "",
      content: payload.content ?? "",
      category: payload.category ?? "Featured",
      featured_image_url: payload.featured_image_url ?? null,
      author: payload.author ?? "NPBF Media",
      published_at: payload.published_at ?? new Date().toISOString(),
      ...payload,
    };
    const next = [slide, ...existing];
    localStorage.setItem(LOCAL_HERO_SLIDES_KEY, JSON.stringify(next));
    return slide;
  }
  const { data, error } = await supabase.from("hero_slides").insert(payload).select("*").single();
  if (error) throw error;
  return data as HeroSlide;
}

export async function updateHeroSlide(id: string, payload: Partial<HeroSlide>) {
  if (!supabase) {
    const existing = await getHeroSlides();
    const next = existing.map((item) => (item.id === id ? { ...item, ...payload, updated_at: new Date().toISOString() } : item));
    const updated = next.find((item) => item.id === id);
    if (!updated) throw new Error("Slide not found.");
    localStorage.setItem(LOCAL_HERO_SLIDES_KEY, JSON.stringify(next));
    return updated;
  }
  const { data, error } = await supabase.from("hero_slides").update(payload).eq("id", id).select("*").single();
  if (error) throw error;
  return data as HeroSlide;
}

export async function deleteHeroSlide(id: string) {
  if (!supabase) {
    const existing = await getHeroSlides();
    const next = existing.filter((item) => item.id !== id);
    localStorage.setItem(LOCAL_HERO_SLIDES_KEY, JSON.stringify(next));
    return;
  }
  const { error } = await supabase.from("hero_slides").delete().eq("id", id);
  if (error) throw error;
}

export async function createNews(payload: Partial<News>) {
  if (!payload.title?.trim()) throw new Error("Title is required.");
  if (!payload.summary?.trim()) throw new Error("Summary is required.");
  if (!payload.content?.trim()) throw new Error("Content is required.");
  const normalized: Partial<News> = {
    ...payload,
    title: payload.title.trim(),
    summary: payload.summary.trim(),
    content: payload.content.trim(),
    category: payload.category?.trim() || "General",
    author: payload.author?.trim() || "NPBF Media",
    slug: payload.slug?.trim() || slugify(payload.title),
    status: payload.status ?? "draft",
  };
  if (!supabase) {
    const now = new Date().toISOString();
    const existing = readLocalNews();
    const nextItem: News = {
      id: crypto.randomUUID(),
      slug: normalized.slug ?? `news-${Date.now()}`,
      title: normalized.title ?? "Untitled",
      summary: normalized.summary ?? "",
      content: normalized.content ?? normalized.summary ?? "",
      category: normalized.category ?? "General",
      featured_image_url: normalized.featured_image_url ?? null,
      author: normalized.author ?? "NPBF Media",
      published_at: normalized.published_at ?? now,
      created_at: now,
      updated_at: now,
      created_by: null,
      status: normalized.status ?? "published",
      featured: normalized.featured ?? false,
    };
    const next = [nextItem, ...existing];
    writeLocalNews(next);
    return nextItem;
  }
  const { data, error } = await supabase.from("news").insert(normalized).select("*").single();
  if (error) throw error;
  return data as News;
}

export async function updateNews(id: string, payload: Partial<News>) {
  const normalized: Partial<News> = {
    ...payload,
    updated_at: new Date().toISOString(),
    ...(payload.title ? { slug: payload.slug?.trim() || slugify(payload.title) } : {}),
  };
  if (!supabase) {
    const existing = readLocalNews();
    const next = existing.map((item) => (item.id === id ? { ...item, ...normalized, updated_at: new Date().toISOString() } : item));
    const updated = next.find((item) => item.id === id);
    if (!updated) throw new Error("News item not found.");
    writeLocalNews(next);
    return updated;
  }
  const { data, error } = await supabase.from("news").update(normalized).eq("id", id).select("*").single();
  if (error) throw error;
  return data as News;
}

export async function deleteNews(id: string) {
  if (!supabase) {
    const existing = readLocalNews();
    writeLocalNews(existing.filter((item) => item.id !== id));
    return;
  }
  const { error } = await supabase.from("news").delete().eq("id", id);
  if (error) throw error;
}

export async function createPlayer(payload: Partial<Player>) {
  if (!payload.full_name?.trim()) throw new Error("Full name is required.");
  if (!payload.state?.trim()) throw new Error("State represented is required.");
  const sportClass = payload.sport_class?.trim() || payload.position?.trim() || "";
  if (!sportClass) throw new Error("Para badminton sport class is required.");

  const matchesPlayed = Number(payload.matches_played ?? 0);
  const matchesWon = Number(payload.matches_won ?? 0);
  const matchesLost = Number(payload.matches_lost ?? 0);
  const computedWinPct =
    matchesPlayed > 0 ? Number(((matchesWon / matchesPlayed) * 100).toFixed(2)) : Number(payload.win_percentage ?? 0);

  const normalized: Partial<Player> = {
    ...payload,
    full_name: payload.full_name.trim(),
    sport_class: sportClass,
    position: sportClass,
    club: payload.club?.trim() || "",
    state: payload.state.trim(),
    nationality: payload.nationality?.trim() || "Nigeria",
    dominant_hand: payload.dominant_hand?.trim() || null,
    year_started: payload.year_started != null && payload.year_started !== ("" as unknown as number)
      ? Number(payload.year_started)
      : null,
    events: payload.events?.trim() || null,
    doubles_partner: payload.doubles_partner?.trim() || null,
    national_team_status: payload.national_team_status?.trim() || null,
    national_ranking: payload.national_ranking?.trim() || null,
    international_ranking: payload.international_ranking?.trim() || null,
    matches_played: matchesPlayed,
    matches_won: matchesWon,
    matches_lost: matchesLost,
    win_percentage: computedWinPct,
    singles_record: payload.singles_record?.trim() || null,
    doubles_record: payload.doubles_record?.trim() || null,
    ranking_points: Number(payload.ranking_points ?? 0),
    achievements: payload.achievements?.trim() || null,
    gold_medals: Number(payload.gold_medals ?? 0),
    silver_medals: Number(payload.silver_medals ?? 0),
    bronze_medals: Number(payload.bronze_medals ?? 0),
    major_championships: payload.major_championships?.trim() || null,
    best_national_ranking: payload.best_national_ranking?.trim() || null,
    best_international_ranking: payload.best_international_ranking?.trim() || null,
    notable_achievements: payload.notable_achievements?.trim() || null,
    biography: payload.biography?.trim() || null,
    profile_photo_url: payload.profile_photo_url ?? null,
    contact_email: payload.contact_email?.trim() || null,
    contact_phone: payload.contact_phone?.trim() || null,
    slug: payload.slug?.trim() || slugify(payload.full_name),
    status: payload.status ?? "published",
    featured: payload.featured ?? false,
  };
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.from("players").insert(normalized).select("*").single();
  if (error) throw error;
  return data as Player;
}

/** Public self-registration — always saved as draft for admin review/publish. */
export async function registerPlayerPublic(
  payload: Partial<Player> & { full_name: string; state: string; sport_class: string },
) {
  if (!payload.full_name?.trim()) throw new Error("Full name is required.");
  if (!payload.state?.trim()) throw new Error("State represented is required.");
  const sportClass = payload.sport_class?.trim() || "";
  if (!sportClass) throw new Error("Para badminton sport class is required.");
  if (!payload.contact_email?.trim()) throw new Error("Contact email is required.");

  const baseSlug = slugify(payload.full_name);
  const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

  const normalized: Partial<Player> = {
    full_name: payload.full_name.trim(),
    sport_class: sportClass,
    position: sportClass,
    club: payload.club?.trim() || "",
    state: payload.state.trim(),
    nationality: payload.nationality?.trim() || "Nigeria",
    nickname: payload.nickname?.trim() || null,
    date_of_birth: payload.date_of_birth || null,
    dominant_hand: payload.dominant_hand?.trim() || null,
    year_started:
      payload.year_started != null && String(payload.year_started).trim() !== ""
        ? Number(payload.year_started)
        : null,
    events: payload.events?.trim() || null,
    doubles_partner: payload.doubles_partner?.trim() || null,
    national_team_status: payload.national_team_status?.trim() || "Prospect",
    biography: payload.biography?.trim() || null,
    profile_photo_url: payload.profile_photo_url ?? null,
    contact_email: payload.contact_email.trim(),
    contact_phone: payload.contact_phone?.trim() || null,
    matches_played: 0,
    matches_won: 0,
    matches_lost: 0,
    win_percentage: 0,
    ranking_points: 0,
    gold_medals: 0,
    silver_medals: 0,
    bronze_medals: 0,
    slug: uniqueSlug,
    status: "draft",
    featured: false,
  };

  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.from("players").insert(normalized).select("id, full_name, status, slug").single();
  if (error) throw error;
  return data as Pick<Player, "id" | "full_name" | "status" | "slug">;
}

export async function updatePlayer(id: string, payload: Partial<Player>) {
  if (!supabase) throw new Error("Supabase is not configured.");

  const sportClass = payload.sport_class?.trim() || payload.position?.trim();
  const matchesPlayed = payload.matches_played != null ? Number(payload.matches_played) : undefined;
  const matchesWon = payload.matches_won != null ? Number(payload.matches_won) : undefined;
  const matchesLost = payload.matches_lost != null ? Number(payload.matches_lost) : undefined;
  const computedWinPct =
    matchesPlayed != null && matchesWon != null && matchesPlayed > 0
      ? Number(((matchesWon / matchesPlayed) * 100).toFixed(2))
      : payload.win_percentage != null
        ? Number(payload.win_percentage)
        : undefined;

  const normalized: Partial<Player> = {
    ...payload,
    updated_at: new Date().toISOString(),
    ...(payload.full_name ? { slug: payload.slug?.trim() || slugify(payload.full_name) } : {}),
    ...(sportClass ? { sport_class: sportClass, position: sportClass } : {}),
    ...(matchesPlayed != null ? { matches_played: matchesPlayed } : {}),
    ...(matchesWon != null ? { matches_won: matchesWon } : {}),
    ...(matchesLost != null ? { matches_lost: matchesLost } : {}),
    ...(computedWinPct != null ? { win_percentage: computedWinPct } : {}),
    ...(payload.ranking_points != null ? { ranking_points: Number(payload.ranking_points) } : {}),
    ...(payload.gold_medals != null ? { gold_medals: Number(payload.gold_medals) } : {}),
    ...(payload.silver_medals != null ? { silver_medals: Number(payload.silver_medals) } : {}),
    ...(payload.bronze_medals != null ? { bronze_medals: Number(payload.bronze_medals) } : {}),
    ...(payload.year_started != null && String(payload.year_started).trim() !== ""
      ? { year_started: Number(payload.year_started) }
      : {}),
  };
  const { data, error } = await supabase.from("players").update(normalized).eq("id", id).select("*").single();
  if (error) throw error;
  return data as Player;
}

export async function deletePlayer(id: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("players").delete().eq("id", id);
  if (error) throw error;
}

export async function createTeam(payload: Partial<Team>) {
  if (!payload.name?.trim()) throw new Error("Team name is required.");
  const normalized: Partial<Team> = {
    ...payload,
    name: payload.name.trim(),
    slug: payload.slug?.trim() || slugify(payload.name),
    status: payload.status ?? "published",
  };
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.from("teams").insert(normalized).select("*").single();
  if (error) throw error;
  return data as Team;
}

export async function updateTeam(id: string, payload: Partial<Team>) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const normalized: Partial<Team> = {
    ...payload,
    updated_at: new Date().toISOString(),
    ...(payload.name ? { slug: payload.slug?.trim() || slugify(payload.name) } : {}),
  };
  const { data, error } = await supabase.from("teams").update(normalized).eq("id", id).select("*").single();
  if (error) throw error;
  return data as Team;
}

export async function deleteTeam(id: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("teams").delete().eq("id", id);
  if (error) throw error;
}

const SAMPLE_TEAMS: Array<Partial<Team>> = [
  { name: "Lagos Warriors", coach: "Coach Adebayo", state: "Lagos", stadium: "Teslim Balogun Stadium", status: "published" },
  { name: "Abuja Titans", coach: "Coach Musa", state: "FCT", stadium: "MKO Abiola Stadium", status: "published" },
  { name: "Kano Gladiators", coach: "Coach Ibrahim", state: "Kano", stadium: "Sanusi Stadium", status: "published" },
  { name: "Rivers Kings", coach: "Coach Eze", state: "Rivers", stadium: "Adokiye Amiesimaka Stadium", status: "published" },
  { name: "Enugu Stampede", coach: "Coach Okafor", state: "Enugu", stadium: "Nnamdi Azikiwe Stadium", status: "published" },
];

export async function seedSampleTeams() {
  if (!supabase) throw new Error("Supabase is not configured.");
  const existing = await getTeams();
  const existingNames = new Set(existing.map((team) => team.name.toLowerCase()));
  const toCreate = SAMPLE_TEAMS.filter((team) => team.name && !existingNames.has(team.name.toLowerCase()));

  for (const team of toCreate) {
    await createTeam(team);
  }

  return {
    created: toCreate.length,
    skipped: SAMPLE_TEAMS.length - toCreate.length,
  };
}

export async function createFixture(payload: Partial<Fixture>) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const normalized = prepareFixturePayload(payload);
  const { data, error } = await supabase.from("fixtures").insert(normalized).select("*").single();
  if (error) throw error;
  return data as Fixture;
}

export async function updateFixture(id: string, payload: Partial<Fixture>) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const normalized = prepareFixturePayload(payload);
  const { data, error } = await supabase.from("fixtures").update(normalized).eq("id", id).select("*").single();
  if (error) throw error;
  return data as Fixture;
}

export async function deleteFixture(id: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("fixtures").delete().eq("id", id);
  if (error) throw error;
}

export async function upsertPresidentMessage(payload: Partial<PresidentMessage>) {
  if (!supabase) throw new Error("Supabase is not configured.");

  if (!payload.president_name?.trim()) throw new Error("President name is required.");
  if (!payload.position?.trim()) throw new Error("Position is required.");
  if (!payload.message?.trim()) throw new Error("Message is required.");

  const normalized: Partial<PresidentMessage> = {
    president_name: payload.president_name.trim(),
    position: payload.position.trim(),
    message: payload.message.trim(),
    photo_url: payload.photo_url ?? null,
    signature_url: payload.signature_url ?? null,
    button_text: payload.button_text?.trim() || "Read More",
    button_link: payload.button_link?.trim() || "/president-message",
    slug: payload.slug?.trim() || "president-message",
    status: payload.status ?? "published",
    featured: payload.featured ?? true,
    updated_at: new Date().toISOString(),
  };

  const { data: existing, error: fetchError } = await supabase
    .from("president_messages")
    .select("id")
    .eq("status", "published")
    .limit(1)
    .maybeSingle();
  if (fetchError) throw fetchError;

  if (existing?.id) {
    const { data, error } = await supabase
      .from("president_messages")
      .update(normalized)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw error;
    return data as PresidentMessage;
  }

  const { data, error } = await supabase.from("president_messages").insert(normalized).select("*").single();
  if (error) throw error;
  return data as PresidentMessage;
}

export async function upsertSettings(payload: Partial<SiteSetting>) {
  const existing = await getSettings();
  const base = existing?.id && existing.id !== "settings-1" ? existing : { ...fallbackSettings, ...existing };
  const merged: SiteSetting = {
    ...base,
    ...payload,
    website_name: payload.website_name?.trim() || base.website_name || fallbackSettings.website_name,
    slug: payload.slug?.trim() || (existing?.id && existing.id !== "settings-1" ? existing.slug : "website-settings"),
    updated_at: new Date().toISOString(),
  };

  if (!supabase) {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(merged));
    return merged;
  }

  const normalized: Partial<SiteSetting> = {
    website_name: merged.website_name,
    slug: merged.slug || "website-settings",
    logo_url: merged.logo_url ?? null,
    favicon_url: merged.favicon_url ?? null,
    primary_color: merged.primary_color ?? "#008751",
    secondary_color: merged.secondary_color ?? "#004D2C",
    email: merged.email ?? null,
    phone: merged.phone ?? null,
    address: merged.address ?? null,
    footer_text: merged.footer_text ?? null,
    footer_about_text: merged.footer_about_text ?? null,
    footer_quick_links: merged.footer_quick_links ?? null,
    announcement_text: merged.announcement_text ?? null,
    facebook_url: merged.facebook_url ?? null,
    twitter_url: merged.twitter_url ?? null,
    instagram_url: merged.instagram_url ?? null,
    youtube_url: merged.youtube_url ?? null,
    linkedin_url: merged.linkedin_url ?? null,
    homepage_layout: merged.homepage_layout ?? null,
    seo_title: merged.seo_title ?? null,
    seo_description: merged.seo_description ?? null,
    seo_keywords: merged.seo_keywords ?? null,
    seo_og_image_url: merged.seo_og_image_url ?? null,
    seo_canonical_url: merged.seo_canonical_url ?? null,
    seo_robots: merged.seo_robots ?? null,
    status: merged.status ?? "published",
    featured: merged.featured ?? true,
    updated_at: merged.updated_at,
  };

  // Prefer the most recently updated settings row (avoid .single() failures when 0/many rows exist).
  const { data: rows, error: listError } = await supabase
    .from("settings")
    .select("id, slug")
    .order("updated_at", { ascending: false })
    .limit(10);
  if (listError) throw toError(listError);

  const targetId =
    rows?.find((row) => row.slug === normalized.slug)?.id ??
    rows?.[0]?.id ??
    (existing.id && existing.id !== "settings-1" ? existing.id : null);

  if (targetId) {
    const { data, error } = await supabase
      .from("settings")
      .update(normalized)
      .eq("id", targetId)
      .select("*")
      .maybeSingle();
    if (error) throw toError(error);
    if (!data) {
      throw new Error("Could not update settings. Ensure your account is in the admins table and settings RLS policies allow admin updates.");
    }
    return data as SiteSetting;
  }

  const { data, error } = await supabase
    .from("settings")
    .insert(normalized)
    .select("*")
    .maybeSingle();
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("duplicate") || error.code === "23505") {
      // Race: another row was created — update the latest one instead.
      const { data: retryRows, error: retryListError } = await supabase
        .from("settings")
        .select("id")
        .order("updated_at", { ascending: false })
        .limit(1);
      if (retryListError) throw toError(retryListError);
      const retryId = retryRows?.[0]?.id;
      if (!retryId) throw toError(error);
      const { data: retryData, error: retryError } = await supabase
        .from("settings")
        .update(normalized)
        .eq("id", retryId)
        .select("*")
        .maybeSingle();
      if (retryError) throw toError(retryError);
      if (!retryData) throw toError(error);
      return retryData as SiteSetting;
    }
    throw toError(error);
  }
  if (!data) {
    throw new Error("Could not create settings. Ensure your account is in the admins table.");
  }
  return data as SiteSetting;
}

export async function getBoardMembers() {
  if (!supabase) return [] as BoardMember[];
  const { data, error } = await supabase
    .from("board_members")
    .select("*")
    .eq("status", "published")
    .order("sort_order", { ascending: true })
    .order("full_name", { ascending: true });
  if (error) throw error;
  return (data ?? []) as BoardMember[];
}

export async function getAllBoardMembers() {
  if (!supabase) return [] as BoardMember[];
  const { data, error } = await supabase
    .from("board_members")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as BoardMember[];
}

export async function createBoardMember(payload: Partial<BoardMember>) {
  if (!payload.full_name?.trim()) throw new Error("Full name is required.");
  if (!payload.position?.trim()) throw new Error("Position is required.");
  const normalized: Partial<BoardMember> = {
    ...payload,
    full_name: payload.full_name.trim(),
    position: payload.position.trim(),
    slug: payload.slug?.trim() || slugify(payload.full_name),
    status: payload.status ?? "published",
    sort_order: Number(payload.sort_order ?? 0),
  };
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.from("board_members").insert(normalized).select("*").single();
  if (error) throw error;
  return data as BoardMember;
}

export async function updateBoardMember(id: string, payload: Partial<BoardMember>) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const normalized: Partial<BoardMember> = {
    ...payload,
    updated_at: new Date().toISOString(),
    sort_order: payload.sort_order !== undefined ? Number(payload.sort_order) : undefined,
    ...(payload.full_name ? { slug: payload.slug?.trim() || slugify(payload.full_name) } : {}),
  };
  const { data, error } = await supabase.from("board_members").update(normalized).eq("id", id).select("*").single();
  if (error) throw error;
  return data as BoardMember;
}

export async function deleteBoardMember(id: string) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("board_members").delete().eq("id", id);
  if (error) throw error;
}

function readLocalSponsors(): Sponsor[] {
  const raw = localStorage.getItem(LOCAL_SPONSORS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Sponsor[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSponsors(sponsors: Sponsor[]) {
  localStorage.setItem(LOCAL_SPONSORS_KEY, JSON.stringify(sponsors));
}

export async function getSponsors() {
  if (!supabase) {
    return readLocalSponsors()
      .filter((item) => item.status === "published")
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }
  const { data, error } = await supabase
    .from("sponsors")
    .select("*")
    .eq("status", "published")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Sponsor[];
}

export async function getAllSponsors() {
  if (!supabase) {
    return readLocalSponsors().sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }
  const { data, error } = await supabase
    .from("sponsors")
    .select("*")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Sponsor[];
}

export async function createSponsor(payload: Partial<Sponsor>) {
  if (!payload.title?.trim()) throw new Error("Sponsor name is required.");
  const now = new Date().toISOString();
  const title = payload.title.trim();
  const normalized: Partial<Sponsor> = {
    title,
    summary: payload.summary?.trim() || "",
    content: payload.content?.trim() || payload.summary?.trim() || title,
    category: "sponsor",
    featured_image_url: payload.featured_image_url ?? null,
    author: "NPBF Media",
    slug: payload.slug?.trim() || `${slugify(title)}-${Date.now()}`,
    status: payload.status ?? "published",
    featured: payload.featured ?? false,
    published_at: payload.published_at ?? now,
  };

  if (!supabase) {
    const sponsor: Sponsor = {
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
      created_by: null,
      ...normalized,
      title: normalized.title ?? "Sponsor",
      summary: normalized.summary ?? "",
      content: normalized.content ?? "",
      category: normalized.category ?? "sponsor",
      author: normalized.author ?? "NPBF Media",
      slug: normalized.slug ?? `sponsor-${Date.now()}`,
      status: normalized.status ?? "published",
      featured: normalized.featured ?? false,
      featured_image_url: normalized.featured_image_url ?? null,
      published_at: normalized.published_at ?? now,
    };
    try {
      const next = [...readLocalSponsors(), sponsor];
      writeLocalSponsors(next);
    } catch {
      throw new Error("Could not save sponsor locally. The logo image may be too large — try a smaller file.");
    }
    return sponsor;
  }

  const adminId = await requireAdminId();
  const { data, error } = await supabase
    .from("sponsors")
    .insert({ ...normalized, created_by: adminId })
    .select("*")
    .single();
  if (error) {
    if (error.message.toLowerCase().includes("row-level security")) {
      throw new Error("Permission denied. Log out, sign in again with your Supabase admin account, and ensure migration 0006_sponsors_rls.sql has been applied.");
    }
    throw toError(error);
  }
  return data as Sponsor;
}

export async function updateSponsor(id: string, payload: Partial<Sponsor>) {
  if (!supabase) {
    const existing = readLocalSponsors();
    const next = existing.map((item) =>
      item.id === id ? { ...item, ...payload, updated_at: new Date().toISOString() } : item,
    );
    const updated = next.find((item) => item.id === id);
    if (!updated) throw new Error("Sponsor not found.");
    try {
      writeLocalSponsors(next);
    } catch {
      throw new Error("Could not update sponsor locally. The logo image may be too large — try a smaller file.");
    }
    return updated;
  }

  await requireAdminId();
  const normalized: Partial<Sponsor> = {
    ...payload,
    updated_at: new Date().toISOString(),
    ...(payload.title ? { slug: payload.slug?.trim() || `${slugify(payload.title)}-${Date.now()}` } : {}),
    ...(payload.title || payload.summary || payload.content
      ? { content: payload.content?.trim() || payload.summary?.trim() || payload.title?.trim() || "" }
      : {}),
  };
  const { data, error } = await supabase.from("sponsors").update(normalized).eq("id", id).select("*").single();
  if (error) throw toError(error);
  return data as Sponsor;
}

export async function deleteSponsor(id: string) {
  if (!supabase) {
    writeLocalSponsors(readLocalSponsors().filter((item) => item.id !== id));
    return;
  }
  await requireAdminId();
  const { error } = await supabase.from("sponsors").delete().eq("id", id);
  if (error) throw toError(error);
}

export const GALLERY_LAYOUT_SLOTS = ["bento-large", "bento-small-top", "bento-small-bottom", "bento-tall"] as const;

export function formatGalleryDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const formatted = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
  return formatted.replace(/(\w{3})\s/, "$1. ");
}

export function parseGalleryImages(content: string | null | undefined): string[] {
  if (!content?.trim()) return [];
  try {
    const parsed = JSON.parse(content) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    }
  } catch {
    // fall through to line-based parsing
  }
  return content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function readLocalGalleries(): Gallery[] {
  const raw = localStorage.getItem(LOCAL_GALLERIES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Gallery[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalGalleries(galleries: Gallery[]) {
  localStorage.setItem(LOCAL_GALLERIES_KEY, JSON.stringify(galleries));
}

export async function getGalleries() {
  if (!supabase) {
    return readLocalGalleries()
      .filter((item) => item.status === "published")
      .sort((a, b) => new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime());
  }
  const { data, error } = await supabase
    .from("galleries")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw toError(error);
  return (data ?? []) as Gallery[];
}

export async function getFeaturedGalleries(limit = 4) {
  const galleries = await getGalleries();
  const featured = galleries.filter((item) => item.featured);
  const source = featured.length ? featured : galleries;
  return source.slice(0, limit);
}

export async function getAllGalleries() {
  if (!supabase) {
    return readLocalGalleries().sort(
      (a, b) => new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime(),
    );
  }
  const { data, error } = await supabase
    .from("galleries")
    .select("*")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (error) throw toError(error);
  return (data ?? []) as Gallery[];
}

export async function getGalleryBySlug(slug: string) {
  const galleries = await getGalleries();
  return galleries.find((item) => item.slug === slug) ?? null;
}

export async function createGallery(payload: Partial<Gallery>) {
  if (!payload.title?.trim()) throw new Error("Gallery title is required.");
  if (!payload.featured_image_url) throw new Error("Cover image is required.");
  const now = new Date().toISOString();
  const title = payload.title.trim();
  const normalized: Partial<Gallery> = {
    title,
    summary: payload.summary?.trim() || "",
    content: payload.content?.trim() || "[]",
    category: payload.category?.trim() || "bento-large",
    featured_image_url: payload.featured_image_url ?? null,
    author: "NPBF Media",
    slug: payload.slug?.trim() || `${slugify(title)}-${Date.now()}`,
    status: payload.status ?? "published",
    featured: payload.featured ?? true,
    published_at: payload.published_at ?? now,
  };

  if (!supabase) {
    const gallery: Gallery = {
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
      created_by: null,
      ...normalized,
      title: normalized.title ?? "Gallery",
      summary: normalized.summary ?? "",
      content: normalized.content ?? "[]",
      category: normalized.category ?? "bento-large",
      author: normalized.author ?? "NPBF Media",
      slug: normalized.slug ?? `gallery-${Date.now()}`,
      status: normalized.status ?? "published",
      featured: normalized.featured ?? true,
      featured_image_url: normalized.featured_image_url ?? null,
      published_at: normalized.published_at ?? now,
    };
    try {
      writeLocalGalleries([...readLocalGalleries(), gallery]);
    } catch {
      throw new Error("Could not save gallery locally. Images may be too large — try smaller files.");
    }
    return gallery;
  }

  const adminId = await requireAdminId();
  const { data, error } = await supabase
    .from("galleries")
    .insert({ ...normalized, created_by: adminId })
    .select("*")
    .single();
  if (error) {
    if (error.message.toLowerCase().includes("row-level security")) {
      throw new Error("Permission denied. Ensure migration 0009_galleries_rls.sql has been applied.");
    }
    throw toError(error);
  }
  return data as Gallery;
}

export async function updateGallery(id: string, payload: Partial<Gallery>) {
  if (!supabase) {
    const existing = readLocalGalleries();
    const next = existing.map((item) =>
      item.id === id ? { ...item, ...payload, updated_at: new Date().toISOString() } : item,
    );
    const updated = next.find((item) => item.id === id);
    if (!updated) throw new Error("Gallery not found.");
    try {
      writeLocalGalleries(next);
    } catch {
      throw new Error("Could not update gallery locally. Images may be too large — try smaller files.");
    }
    return updated;
  }

  await requireAdminId();
  const normalized: Partial<Gallery> = {
    ...payload,
    updated_at: new Date().toISOString(),
    ...(payload.title ? { slug: payload.slug?.trim() || `${slugify(payload.title)}-${Date.now()}` } : {}),
  };
  const { data, error } = await supabase.from("galleries").update(normalized).eq("id", id).select("*").single();
  if (error) throw toError(error);
  return data as Gallery;
}

export async function deleteGallery(id: string) {
  if (!supabase) {
    writeLocalGalleries(readLocalGalleries().filter((item) => item.id !== id));
    return;
  }
  await requireAdminId();
  const { error } = await supabase.from("galleries").delete().eq("id", id);
  if (error) throw toError(error);
}

function readLocalEvents(): Event[] {
  const raw = localStorage.getItem(LOCAL_EVENTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as Event[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalEvents(events: Event[]) {
  localStorage.setItem(LOCAL_EVENTS_KEY, JSON.stringify(events));
}

export type EventTimingStatus = "upcoming" | "ongoing" | "past";

function eventStartMs(event: Event) {
  return event.published_at ? new Date(event.published_at).getTime() : Number.NaN;
}

function eventEndMs(event: Event) {
  if (event.event_end_at) return new Date(event.event_end_at).getTime();
  return eventStartMs(event);
}

export function getEventTimingStatus(event: Event, now = Date.now()): EventTimingStatus {
  const start = eventStartMs(event);
  const end = eventEndMs(event);
  if (!Number.isFinite(start) && !Number.isFinite(end)) return "upcoming";
  const startSafe = Number.isFinite(start) ? start : end;
  const endSafe = Number.isFinite(end) ? end : start;
  if (now < startSafe) return "upcoming";
  if (now > endSafe) return "past";
  return "ongoing";
}

/** True for events that have not finished yet (upcoming or currently ongoing). */
export function isUpcomingEvent(event: Event) {
  const status = getEventTimingStatus(event);
  return status === "upcoming" || status === "ongoing";
}

export async function getEvents() {
  if (!supabase) {
    return readLocalEvents()
      .filter((item) => item.status === "published")
      .sort((a, b) => new Date(a.published_at ?? a.created_at).getTime() - new Date(b.published_at ?? b.created_at).getTime());
  }
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: true, nullsFirst: false });
  if (error) throw toError(error);
  return (data ?? []) as Event[];
}

export async function getUpcomingEvents(limit = 6) {
  const events = await getEvents();
  const byFeaturedThenStart = (a: Event, b: Event) => {
    if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
    return eventStartMs(a) - eventStartMs(b);
  };

  // Keep upcoming and ongoing separate so a featured ongoing event never hides upcoming ones.
  const ongoing = events
    .filter((item) => getEventTimingStatus(item) === "ongoing")
    .sort(byFeaturedThenStart);
  const upcoming = events
    .filter((item) => getEventTimingStatus(item) === "upcoming")
    .sort(byFeaturedThenStart);
  const past = events
    .filter((item) => getEventTimingStatus(item) === "past")
    .sort((a, b) => {
      if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
      return eventEndMs(b) - eventEndMs(a);
    });

  const active = [...ongoing, ...upcoming];
  const pastSlots = Math.max(3, limit - active.length);
  return [...active, ...past.slice(0, pastSlots)];
}

export async function getAllEvents() {
  if (!supabase) {
    return readLocalEvents().sort(
      (a, b) => new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime(),
    );
  }
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("published_at", { ascending: false, nullsFirst: false });
  if (error) throw toError(error);
  return (data ?? []) as Event[];
}

export async function getEventBySlug(slug: string) {
  const events = await getEvents();
  return events.find((item) => item.slug === slug) ?? null;
}

export async function createEvent(payload: Partial<Event>) {
  if (!payload.title?.trim()) throw new Error("Event title is required.");
  if (!payload.published_at) throw new Error("Start date is required.");
  const now = new Date().toISOString();
  const title = payload.title.trim();
  const normalized: Partial<Event> = {
    title,
    summary: payload.summary?.trim() || payload.venue?.trim() || "",
    content: payload.content?.trim() || "",
    category: payload.category?.trim() || "EVENT",
    featured_image_url: payload.featured_image_url ?? null,
    author: "NPBF Media",
    slug: payload.slug?.trim() || `${slugify(title)}-${Date.now()}`,
    status: payload.status ?? "published",
    featured: payload.featured ?? true,
    published_at: payload.published_at,
    venue: payload.venue?.trim() || null,
    organizer: payload.organizer?.trim() || null,
    registration_url: payload.registration_url?.trim() || null,
    event_end_at: payload.event_end_at ?? null,
  };

  if (!supabase) {
    const event: Event = {
      id: crypto.randomUUID(),
      created_at: now,
      updated_at: now,
      created_by: null,
      ...normalized,
      title: normalized.title ?? "Event",
      summary: normalized.summary ?? "",
      content: normalized.content ?? "",
      category: normalized.category ?? "EVENT",
      author: normalized.author ?? "NPBF Media",
      slug: normalized.slug ?? `event-${Date.now()}`,
      status: normalized.status ?? "published",
      featured: normalized.featured ?? true,
      featured_image_url: normalized.featured_image_url ?? null,
      published_at: normalized.published_at ?? now,
      venue: normalized.venue ?? null,
      organizer: normalized.organizer ?? null,
      registration_url: normalized.registration_url ?? null,
      event_end_at: normalized.event_end_at ?? null,
    };
    try {
      writeLocalEvents([...readLocalEvents(), event]);
    } catch {
      throw new Error("Could not save event locally. Poster image may be too large.");
    }
    return event;
  }

  const adminId = await requireAdminId();
  const { data, error } = await supabase
    .from("events")
    .insert({ ...normalized, created_by: adminId })
    .select("*")
    .single();
  if (error) {
    if (error.message.toLowerCase().includes("row-level security")) {
      throw new Error("Permission denied. Ensure migration 0010_events_cms.sql has been applied.");
    }
    throw toError(error);
  }
  return data as Event;
}

export async function updateEvent(id: string, payload: Partial<Event>) {
  if (!supabase) {
    const existing = readLocalEvents();
    const next = existing.map((item) =>
      item.id === id ? { ...item, ...payload, updated_at: new Date().toISOString() } : item,
    );
    const updated = next.find((item) => item.id === id);
    if (!updated) throw new Error("Event not found.");
    try {
      writeLocalEvents(next);
    } catch {
      throw new Error("Could not update event locally. Poster image may be too large.");
    }
    return updated;
  }

  await requireAdminId();
  const normalized: Partial<Event> = {
    ...payload,
    updated_at: new Date().toISOString(),
    ...(payload.title ? { slug: payload.slug?.trim() || `${slugify(payload.title)}-${Date.now()}` } : {}),
  };
  const { data, error } = await supabase.from("events").update(normalized).eq("id", id).select("*").single();
  if (error) throw toError(error);
  return data as Event;
}

export async function deleteEvent(id: string) {
  if (!supabase) {
    writeLocalEvents(readLocalEvents().filter((item) => item.id !== id));
    return;
  }
  await requireAdminId();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw toError(error);
}

export async function subscribeNewsletter(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) throw new Error("Please enter an email address.");
  if (!supabase) return { email: normalizedEmail };

  const slugSafeEmail = normalizedEmail.replace(/[^a-z0-9]+/g, "-");
  const payload = {
    email: normalizedEmail,
    title: `Subscriber ${normalizedEmail}`,
    summary: "Newsletter subscription",
    content: "Subscribed from website footer form.",
    category: "newsletter",
    author: "Website",
    status: "published",
    featured: false,
    slug: `newsletter-${slugSafeEmail}-${Date.now()}`,
  };

  const { data, error } = await supabase.from("newsletter_subscribers").insert(payload).select("*").single();
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("duplicate") || error.code === "23505") {
      throw new Error("This email is already subscribed.");
    }
    if (message.includes("row-level security")) {
      throw new Error("Newsletter signup is temporarily unavailable. Please try again later.");
    }
    throw toError(error);
  }
  return data;
}

export async function getNewsletterSubscriberCount() {
  if (!supabase) {
    // Local mode has no dedicated subscriber store yet.
    return 0;
  }
  const { count, error } = await supabase
    .from("newsletter_subscribers")
    .select("id", { count: "exact", head: true });
  if (error) throw toError(error);
  return count ?? 0;
}
