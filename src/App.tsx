import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { Swiper, SwiperSlide } from "swiper/react";
import { Autoplay, Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import {
  createBoardMember,
  createEvent,
  createFixture,
  createGallery,
  createHeroSlide,
  createNews,
  createPlayer,
  createSponsor,
  createTeam,
  deleteBoardMember,
  deleteEvent,
  deleteHeroSlide,
  deleteFixture,
  deleteGallery,
  deleteNews,
  deletePlayer,
  deleteSponsor,
  deleteTeam,
  formatGalleryDate,
  getAllBoardMembers,
  getAllEvents,
  getAllGalleries,
  getAllNews,
  getAllSponsors,
  getBoardMembers,
  getFeaturedGalleries,
  getEvents,
  getFixtures,
  getGalleries,
  getHeroSlides,
  getNewsletterSubscriberCount,
  getPlayers,
  getPublishedPlayers,
  getPlayerBySlug,
  registerPlayerPublic,
  getPresidentMessage,
  getPublishedNews,
  runLocalHeroSlidesToNewsMigration,
  getSettings,
  getSponsors,
  GALLERY_LAYOUT_SLOTS,
  parseFooterQuickLinks,
  parseGalleryImages,
  normalizeSocialUrl,
  socialUrlToHandle,
  isActiveSocialUrl,
  getEventTimingStatus,
  seedSampleTeams,
  subscribeNewsletter,
  getTeams,
  updateBoardMember,
  updateEvent,
  updateFixture,
  updateGallery,
  updateHeroSlide,
  updateNews,
  updatePlayer,
  updateSponsor,
  updateTeam,
  upsertPresidentMessage,
  upsertSettings,
} from "./lib/api";
import { isSupabaseConfigured } from "./lib/supabase";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { ADMIN_LOGIN_EMAIL, useAuth } from "./auth/AuthContext";
import type { BoardMember, Event as FederationEvent, Fixture, Gallery, GalleryLayoutSlot, HeroSlide, News, Player, PresidentMessage, SiteSetting, Sponsor, Team } from "./types/models";
import type { FooterQuickLink, EventTimingStatus } from "./lib/api";
import { FaBars, FaBell, FaEnvelope, FaFacebookF, FaInstagram, FaLinkedinIn, FaPlay, FaRedditAlien, FaSearch, FaTelegramPlane, FaTwitter, FaWhatsapp, FaYoutube } from "react-icons/fa";
import { HiOutlineUsers } from "react-icons/hi2";
import { FiActivity, FiCalendar, FiCheckCircle, FiCopy, FiFileText, FiImage, FiInfo, FiX, FiXCircle } from "react-icons/fi";

type ToastType = "success" | "error" | "info";
type ToastPayload = { message: string; type?: ToastType };

function showToast(payload: ToastPayload) {
  window.dispatchEvent(new CustomEvent<ToastPayload>("hfn:toast", { detail: payload }));
}

function notifySuccess(entity: string, action: "saved" | "updated" | "deleted" = "saved") {
  showToast({ type: "success", message: `${entity} ${action}.` });
}

function notifyError(entity: string, action: "save" | "update" | "delete", reason?: string) {
  const normalized = entity.toLowerCase();
  showToast({
    type: "error",
    message: reason ? `Could not ${action} ${normalized}: ${reason}` : `Could not ${action} ${normalized}.`,
  });
}

function toAbsoluteSeoUrl(url: string | null | undefined) {
  if (!url?.trim()) return null;
  const value = url.trim();
  if (value.startsWith("data:")) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (typeof window === "undefined") return value;
  return value.startsWith("/") ? `${window.location.origin}${value}` : `${window.location.origin}/${value}`;
}

function SiteSeoTags({
  settings,
  title,
  description,
  image,
  path,
  type = "website",
}: {
  settings?: SiteSetting | null;
  title?: string | null;
  description?: string | null;
  image?: string | null;
  path?: string | null;
  type?: "website" | "article";
}) {
  const siteName = settings?.website_name?.trim() || "Nigeria Parabadminton Federation";
  const defaultTitle = settings?.seo_title?.trim() || siteName;
  const pageTitle = title?.trim() || defaultTitle;
  const fullTitle =
    title?.trim() && !pageTitle.toLowerCase().includes(siteName.toLowerCase())
      ? `${pageTitle} | ${siteName}`
      : pageTitle;
  const metaDescription =
    description?.trim() ||
    settings?.seo_description?.trim() ||
    "Official website of the Nigeria Parabadminton Federation.";
  const keywords = settings?.seo_keywords?.trim() || "";
  const ogImage = toAbsoluteSeoUrl(image || settings?.seo_og_image_url || settings?.logo_url || "/npbf-logo.png");
  const robots = settings?.seo_robots?.trim() || "index, follow";
  const canonicalBase = (settings?.seo_canonical_url?.trim() || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "");
  const canonicalPath = path?.startsWith("/")
    ? path
    : path
      ? `/${path}`
      : typeof window !== "undefined"
        ? window.location.pathname
        : "/";
  const canonical = canonicalBase ? `${canonicalBase}${canonicalPath}` : undefined;
  const favicon = settings?.favicon_url?.trim() || "/npbf-logo.png";

  return (
    <Helmet>
      <html lang="en" />
      <title>{fullTitle}</title>
      <meta name="description" content={metaDescription} />
      {keywords ? <meta name="keywords" content={keywords} /> : null}
      <meta name="robots" content={robots} />
      <link rel="icon" type="image/png" href={favicon} />
      {canonical ? <link rel="canonical" href={canonical} /> : null}
      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={siteName} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={metaDescription} />
      {ogImage ? <meta property="og:image" content={ogImage} /> : null}
      {canonical ? <meta property="og:url" content={canonical} /> : null}
      <meta name="twitter:card" content={ogImage ? "summary_large_image" : "summary"} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={metaDescription} />
      {ogImage ? <meta name="twitter:image" content={ogImage} /> : null}
    </Helmet>
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null && "message" in error && typeof (error as { message: unknown }).message === "string") {
    return (error as { message: string }).message;
  }
  return undefined;
}

function handleMutationError(entity: string, action: "save" | "update" | "delete") {
  return (error: unknown) => {
    const reason = getErrorMessage(error);
    notifyError(entity, action, reason);
  };
}

function ToastViewport() {
  const [toasts, setToasts] = useState<Array<{ id: string; message: string; type: ToastType; entering: boolean; leaving: boolean }>>([]);
  const removeToast = (id: string) => setToasts((prev) => prev.filter((item) => item.id !== id));
  const dismissToast = (id: string) => {
    setToasts((prev) => prev.map((item) => (item.id === id ? { ...item, leaving: true } : item)));
    window.setTimeout(() => removeToast(id), 280);
  };

  useEffect(() => {
    const handler = (event: CustomEvent<ToastPayload>) => {
      const id = crypto.randomUUID();
      const type = event.detail?.type ?? "info";
      const message = event.detail?.message ?? "Done.";
      setToasts((prev) => [...prev, { id, message, type, entering: true, leaving: false }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.map((item) => (item.id === id ? { ...item, entering: false } : item)));
      }, 20);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3500);
    };
    window.addEventListener("hfn:toast", handler as EventListener);
    return () => window.removeEventListener("hfn:toast", handler as EventListener);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[1000] space-y-2 sm:inset-auto sm:right-4 sm:top-4 sm:bottom-auto sm:w-[360px]">
      {toasts.map((toast, index) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-2 rounded-xl border px-3.5 py-3 text-sm text-white shadow-lg backdrop-blur-sm transition-all duration-300 ease-out ${
            toast.leaving
              ? "translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
              : toast.entering
                ? "translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
                : "translate-y-0 opacity-100"
          } ${
            toast.type === "success"
              ? "border-emerald-300/50 bg-emerald-700/95"
              : toast.type === "error"
                ? "border-red-300/50 bg-red-700/95"
                : "border-sky-300/50 bg-sky-700/95"
          }`}
          style={{ transitionDelay: toast.entering && !toast.leaving ? `${Math.min(index, 5) * 35}ms` : "0ms" }}
        >
          <span className="mt-0.5 shrink-0">
            {toast.type === "success" ? <FiCheckCircle /> : toast.type === "error" ? <FiXCircle /> : <FiInfo />}
          </span>
          <p className="flex-1 font-medium leading-5">{toast.message}</p>
          <button
            type="button"
            aria-label="Dismiss notification"
            className="pointer-events-auto inline-flex shrink-0 rounded-md p-0.5 text-white/90 transition hover:bg-black/20 hover:text-white"
            onClick={() => dismissToast(toast.id)}
          >
            <FiX />
          </button>
        </div>
      ))}
    </div>
  );
}

function toSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function buildNewsShareLinks(title: string, summary: string, path: string) {
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${path}`
      : `https://nigeriaparabadminton.org${path}`;
  const shareText = `${title}${summary ? ` - ${summary}` : ""}`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  return {
    shareUrl,
    shareText,
    links: [
      { id: "facebook", label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, icon: FaFacebookF, className: "bg-[#1877F2] text-white hover:bg-[#166fe5]" },
      { id: "twitter", label: "X", href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`, icon: FaTwitter, className: "bg-black text-white hover:bg-[#222]" },
      { id: "whatsapp", label: "WhatsApp", href: `https://wa.me/?text=${encodedText}%20${encodedUrl}`, icon: FaWhatsapp, className: "bg-[#25D366] text-white hover:bg-[#1ebe57]" },
      { id: "linkedin", label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`, icon: FaLinkedinIn, className: "bg-[#0A66C2] text-white hover:bg-[#0958a8]" },
      { id: "telegram", label: "Telegram", href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`, icon: FaTelegramPlane, className: "bg-[#0088cc] text-white hover:bg-[#0077b5]" },
      { id: "reddit", label: "Reddit", href: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodeURIComponent(title)}`, icon: FaRedditAlien, className: "bg-[#FF4500] text-white hover:bg-[#e03d00]" },
      { id: "email", label: "Email", href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodedText}%0A%0A${encodedUrl}`, icon: FaEnvelope, className: "bg-[#006b3f] text-white hover:bg-[#008751]" },
    ],
  };
}

function NewsShareBar({
  title,
  summary,
  path,
  compact = false,
}: {
  title: string;
  summary: string;
  path: string;
  compact?: boolean;
}) {
  const { shareUrl, shareText, links } = buildNewsShareLinks(title, summary, path);

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? "" : "border-y border-slate-200 py-3"}`}>
      {!compact ? <span className="text-xs font-bold uppercase tracking-wide text-slate-600">Share:</span> : null}
      {links.map((link) => {
        const Icon = link.icon;
        return (
          <a
            key={link.id}
            href={link.href}
            target={link.id === "email" ? undefined : "_blank"}
            rel={link.id === "email" ? undefined : "noopener noreferrer"}
            aria-label={`Share on ${link.label}`}
            title={`Share on ${link.label}`}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full transition ${
              compact ? "h-9 w-9" : "px-3 py-1.5 text-xs font-semibold"
            } ${link.className}`}
          >
            <Icon className={compact ? "text-sm" : "text-[12px]"} />
            {!compact ? <span>{link.label}</span> : null}
          </a>
        );
      })}
      <button
        type="button"
        onClick={async () => {
          try {
            if (typeof navigator !== "undefined" && navigator.share) {
              await navigator.share({ title, text: shareText, url: shareUrl });
              showToast({ type: "success", message: "Post shared." });
              return;
            }
            await navigator.clipboard.writeText(shareUrl);
            showToast({ type: "success", message: "Post link copied." });
          } catch {
            showToast({ type: "error", message: "Could not share post." });
          }
        }}
        className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#0f172a] text-white transition hover:bg-[#006b3f] ${
          compact ? "h-9 w-9" : "px-3 py-1.5 text-xs font-semibold"
        }`}
        title="Copy link"
        aria-label="Copy link"
      >
        <FiCopy className={compact ? "text-sm" : "text-[12px]"} />
        {!compact ? <span>Copy Link</span> : null}
      </button>
    </div>
  );
}

async function compressImageFile(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Could not process image."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Could not load image."));
      img.src = typeof reader.result === "string" ? reader.result : "";
    };
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });
}

const HERO_FALLBACK_BACKGROUNDS = [
  "linear-gradient(135deg, #004d2c 0%, #006b3f 42%, #008751 100%)",
  "linear-gradient(145deg, #003820 0%, #006b3f 50%, #1a9b5c 100%)",
  "linear-gradient(160deg, #002816 0%, #004d2c 45%, #008751 100%)",
];

function HeroBanner({ slides, newsSlugs }: { slides: (News | HeroSlide)[]; newsSlugs?: Set<string> }) {
  if (!slides.length) return null;

  return (
    <div className="hero-swiper relative w-full overflow-hidden bg-[#0b1f14]">
      <Swiper
        modules={[Autoplay, Navigation, Pagination]}
        autoplay={{ delay: 5500, disableOnInteraction: false }}
        loop={slides.length > 1}
        navigation
        pagination={{ clickable: true }}
        className="hero-swiper-inner"
      >
        {slides.map((item, index) => {
          const imageUrl = item.featured_image_url;
          const canOpenNewsDetail = Boolean(item.slug && newsSlugs?.has(item.slug));
          const readMoreTo = canOpenNewsDetail ? `/news/${item.slug}` : "/news";

          return (
            <SwiperSlide key={item.id}>
              <div className="relative min-h-[420px] md:min-h-[520px] lg:min-h-[560px]">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className="absolute inset-0"
                    style={{ background: HERO_FALLBACK_BACKGROUNDS[index % HERO_FALLBACK_BACKGROUNDS.length] }}
                  />
                )}
                {!imageUrl && (
                  <div
                    className="absolute inset-0 opacity-[0.12]"
                    style={{
                      backgroundImage:
                        "repeating-linear-gradient(-45deg, transparent, transparent 12px, rgba(255,255,255,0.15) 12px, rgba(255,255,255,0.15) 24px)",
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-black/45" />
                <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />

                <div className="relative z-10 flex min-h-[420px] items-center px-12 py-16 md:min-h-[520px] md:px-20 lg:min-h-[560px] lg:px-28">
                  <div className="max-w-3xl">
                    <h2 className="text-2xl font-black uppercase leading-[1.12] tracking-tight text-white sm:text-3xl md:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">
                      {item.title}
                    </h2>
                    {item.summary ? (
                      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/90 md:text-[15px] md:leading-7">
                        {item.summary}
                      </p>
                    ) : null}
                    <Link
                      to={readMoreTo}
                      className="mt-7 inline-flex items-center rounded-md bg-[#008751] px-8 py-3 text-sm font-bold text-white shadow-lg shadow-black/25 transition hover:bg-[#007a45]"
                    >
                      Read More
                    </Link>
                  </div>
                </div>
              </div>
            </SwiperSlide>
          );
        })}
      </Swiper>
    </div>
  );
}

function formatEventDayMonth(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { day: "--", month: "---" };
  return {
    day: String(date.getDate()).padStart(2, "0"),
    month: date.toLocaleString("en-US", { month: "short" }).toUpperCase(),
  };
}

type CalendarCell = { date: Date | null; day: number | null };

function buildMonthCalendar(reference = new Date()): CalendarCell[] {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < firstDay.getDay(); i += 1) {
    cells.push({ date: null, day: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ date: new Date(year, month, day), day });
  }
  while (cells.length % 7 !== 0) {
    cells.push({ date: null, day: null });
  }
  return cells;
}

function collectEventDayStatusesInMonth(events: FederationEvent[], year: number, month: number) {
  const dayStatuses = new Map<number, EventTimingStatus>();
  const rank: Record<EventTimingStatus, number> = { ongoing: 3, upcoming: 2, past: 1 };
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  events.forEach((event) => {
    if (!event.published_at) return;
    const start = new Date(event.published_at);
    const end = event.event_end_at ? new Date(event.event_end_at) : start;
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const endDate = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    while (cursor <= endDate) {
      if (cursor.getFullYear() === year && cursor.getMonth() === month) {
        const day = cursor.getDate();
        let status: EventTimingStatus;
        if (cursor.getTime() < today.getTime()) status = "past";
        else if (cursor.getTime() > today.getTime()) status = "upcoming";
        else status = "ongoing";

        // Prefer event-level status when the calendar day is "today" within the event range
        const eventStatus = getEventTimingStatus(event);
        if (isSameCalendarDay(cursor, today)) status = eventStatus;
        else if (eventStatus === "ongoing" && cursor >= today && cursor <= endDate) status = "ongoing";

        const existing = dayStatuses.get(day);
        if (!existing || rank[status] > rank[existing]) {
          dayStatuses.set(day, status);
        }
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  });
  return dayStatuses;
}

function eventStatusLabel(status: EventTimingStatus) {
  if (status === "ongoing") return "Ongoing";
  if (status === "past") return "Past";
  return "Upcoming";
}

function eventStatusBadgeClass(status: EventTimingStatus) {
  if (status === "ongoing") return "bg-amber-500 text-white";
  if (status === "past") return "bg-slate-500 text-white";
  return "bg-[#006b3f] text-white";
}

function calendarDayStatusClass(status: EventTimingStatus | undefined, isToday: boolean) {
  if (isToday && !status) return "bg-[#006b3f] font-bold text-white";
  if (status === "ongoing") return isToday ? "bg-amber-500 font-bold text-white ring-2 ring-amber-200" : "bg-amber-100 font-semibold text-amber-800 ring-1 ring-amber-400";
  if (status === "upcoming") return isToday ? "bg-[#006b3f] font-bold text-white ring-2 ring-emerald-200" : "bg-[#ecfdf3] font-semibold text-[#006b3f] ring-1 ring-[#86efac]";
  if (status === "past") return isToday ? "bg-slate-600 font-bold text-white" : "bg-slate-100 font-semibold text-slate-600 ring-1 ring-slate-300";
  return "bg-white/70 text-[#006b3f]";
}

function isSameCalendarDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function EventCountdown({ target }: { target: string | null }) {
  const [parts, setParts] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, done: true });

  useEffect(() => {
    if (!target) return;
    const tick = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) {
        setParts({ days: 0, hours: 0, minutes: 0, seconds: 0, done: true });
        return;
      }
      setParts({
        days: Math.floor(diff / 86400000),
        hours: Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
        done: false,
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);

  if (!target || parts.done) {
    return <p className="text-sm font-semibold text-[#008751]">Event has started</p>;
  }

  return (
    <div className="grid grid-cols-4 gap-3 text-center">
      {[
        { label: "Days", value: parts.days },
        { label: "Hours", value: parts.hours },
        { label: "Minutes", value: parts.minutes },
        { label: "Seconds", value: parts.seconds },
      ].map((item) => (
        <div key={item.label} className="rounded-xl border border-white/20 bg-[#006b3f]/80 px-3 py-4 text-white">
          <p className="text-2xl font-black">{String(item.value).padStart(2, "0")}</p>
          <p className="mt-1 text-[10px] uppercase tracking-wide text-white/75">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

function UpcomingEventsSection() {
  const { data: allEvents = [] } = useQuery({ queryKey: ["events"], queryFn: getEvents });
  const calendarMonth = useMemo(() => new Date(), []);
  const monthLabel = calendarMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const calendarCells = useMemo(() => buildMonthCalendar(calendarMonth), [calendarMonth]);
  const eventDayStatuses = useMemo(
    () => collectEventDayStatusesInMonth(allEvents, calendarMonth.getFullYear(), calendarMonth.getMonth()),
    [allEvents, calendarMonth],
  );
  const today = useMemo(() => new Date(), []);
  const ongoingEvents = useMemo(
    () =>
      allEvents
        .filter((event) => getEventTimingStatus(event) === "ongoing")
        .sort((a, b) => new Date(a.published_at ?? a.created_at).getTime() - new Date(b.published_at ?? b.created_at).getTime()),
    [allEvents],
  );
  const upcomingOnlyEvents = useMemo(
    () =>
      allEvents
        .filter((event) => getEventTimingStatus(event) === "upcoming")
        .sort((a, b) => new Date(a.published_at ?? a.created_at).getTime() - new Date(b.published_at ?? b.created_at).getTime()),
    [allEvents],
  );
  const activeEvents = useMemo(() => [...ongoingEvents, ...upcomingOnlyEvents], [ongoingEvents, upcomingOnlyEvents]);
  const pastEvents = useMemo(
    () =>
      allEvents
        .filter((event) => getEventTimingStatus(event) === "past")
        .sort((a, b) => new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime())
        .slice(0, 3),
    [allEvents],
  );

  if (!activeEvents.length && !pastEvents.length && !allEvents.length) return null;

  const renderEventCard = (event: FederationEvent) => {
    const start = formatEventDayMonth(event.published_at ?? event.created_at);
    const end = formatEventDayMonth(event.event_end_at ?? event.published_at ?? event.created_at);
    const status = getEventTimingStatus(event);
    return (
      <Link
        key={event.id}
        to={`/events/${event.slug}`}
        className="group flex overflow-hidden rounded-xl border border-[#86efac] bg-white/70 transition hover:bg-white hover:shadow-sm"
      >
        <div className="relative h-28 w-[38%] min-w-[120px] max-w-[200px] shrink-0 bg-[#ecfdf3] sm:h-32">
          {event.featured_image_url ? (
            <img src={event.featured_image_url} alt={event.title} className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <div className="flex h-full items-center justify-center px-2 text-center text-[10px] font-bold uppercase tracking-wide text-[#007a45]/70">
              {event.category || "Event"}
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5 p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="inline-flex rounded-sm bg-[#008751] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              {event.category || "Event"}
            </p>
            <span className={`inline-flex rounded-sm px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${eventStatusBadgeClass(status)}`}>
              {eventStatusLabel(status)}
            </span>
          </div>
          <div className="flex items-end gap-1.5 text-[#006b3f]">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-light leading-none sm:text-3xl">{start.day}</span>
              <span className="text-[10px] uppercase text-[#007a45]/80">{start.month}</span>
            </div>
            <span className="pb-0.5 text-base text-[#007a45]/45">/</span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-light leading-none sm:text-3xl">{end.day}</span>
              <span className="text-[10px] uppercase text-[#007a45]/80">{end.month}</span>
            </div>
          </div>
          <p className="line-clamp-2 text-sm font-semibold leading-5 text-[#006b3f] group-hover:text-[#0f172a]">{event.title}</p>
          <p className="truncate text-xs text-[#007a45]/85">📍 {event.venue || event.summary || "Venue TBA"}</p>
        </div>
      </Link>
    );
  };

  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-[#86efac] bg-[linear-gradient(135deg,#dcfce7_0%,#bbf7d0_45%,#86efac_100%)] text-[#006b3f] shadow-[0_16px_40px_-20px_rgba(0,135,81,0.28)]">
      <div className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:p-6">
        <div className="min-w-0">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-[#006b3f]">Events</p>
            <Link to="/events" className="text-xs font-bold uppercase tracking-wide text-[#b45309] hover:text-[#d97706]">
              Full Events
            </Link>
          </div>

          {ongoingEvents.length ? (
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-amber-700">Ongoing</p>
              <div className="grid gap-3">{ongoingEvents.map(renderEventCard)}</div>
            </div>
          ) : null}

          {upcomingOnlyEvents.length ? (
            <div className={ongoingEvents.length ? "mt-5" : undefined}>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#007a45]">Upcoming</p>
              <div className="grid gap-3">{upcomingOnlyEvents.map(renderEventCard)}</div>
            </div>
          ) : null}

          {pastEvents.length ? (
            <div className={activeEvents.length ? "mt-5" : undefined}>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-600">Past Events</p>
              <div className="grid gap-3">{pastEvents.map(renderEventCard)}</div>
            </div>
          ) : null}

          {!activeEvents.length && !pastEvents.length ? (
            <p className="rounded-xl border border-dashed border-[#86efac] bg-white/50 p-4 text-sm text-[#007a45]">
              No events scheduled yet. Check back soon.
            </p>
          ) : null}
        </div>
        <aside className="rounded-xl border border-[#86efac] bg-white/50 p-4 md:w-[280px]">
          <p className="text-center text-sm font-semibold text-[#006b3f]">{monthLabel}</p>
          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] uppercase text-[#007a45]/70">
            {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
              <span key={`${label}-${index}`}>{label}</span>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px]">
            {calendarCells.map((cell, index) => {
              if (!cell.date || cell.day === null) {
                return <span key={`empty-${index}`} className="min-h-[34px] rounded py-1" aria-hidden="true" />;
              }
              const status = eventDayStatuses.get(cell.day);
              const isToday = isSameCalendarDay(cell.date, today);
              return (
                <span
                  key={cell.date.toISOString()}
                  className={`flex min-h-[34px] flex-col items-center justify-center rounded py-0.5 ${calendarDayStatusClass(status, isToday)}`}
                  title={status ? `${eventStatusLabel(status)} event` : isToday ? "Today" : undefined}
                >
                  <span>{cell.day}</span>
                  {status ? (
                    <span
                      className={`text-[10px] leading-none ${
                        status === "ongoing" ? "text-amber-700" : status === "past" ? "text-slate-500" : "text-[#008751]"
                      }`}
                    >
                      *
                    </span>
                  ) : (
                    <span className="h-[10px]" aria-hidden="true" />
                  )}
                </span>
              );
            })}
          </div>
          <div className="mt-3 grid gap-1 text-[10px] text-[#007a45]/90">
            <p className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-[#86efac] ring-1 ring-[#006b3f]/30" /> Upcoming</p>
            <p className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" /> Ongoing</p>
            <p className="flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-400" /> Past</p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function parseHomepageLayout(settings: SiteSetting | null | undefined) {
  try {
    return JSON.parse(settings?.homepage_layout ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

function isLayoutVisible(layout: Record<string, unknown>, key: string, fallback = true) {
  const value = layout[key];
  return typeof value === "boolean" ? value : fallback;
}

function resolvePresidentButtonLink(buttonLink: string | null | undefined) {
  const link = buttonLink?.trim();
  // Treat empty, hash, or home as the dedicated About the President page
  if (!link || link === "#" || link === "/" || link.toLowerCase() === "/home") {
    return "/president-message";
  }
  return link;
}

function isInternalAppLink(url: string) {
  return url.startsWith("/") && !url.startsWith("//");
}

function SponsorsSection({ fullWidth = true }: { fullWidth?: boolean }) {
  const { data: sponsors = [] } = useQuery({ queryKey: ["sponsors"], queryFn: getSponsors });

  return (
    <section className={`mt-8 ${fullWidth ? "w-full" : "w-full lg:w-1/2"}`}>
      <div className="rounded-2xl border border-[#d4e8dc] bg-white p-4 md:p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-[#004d2c]">Sponsors & Partners</p>
        {sponsors.length ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4">
            {sponsors.map((sponsor) => {
              const website = sponsor.summary?.trim();
              const content = (
                <div className="flex h-20 items-center justify-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 md:h-24">
                  {sponsor.featured_image_url ? (
                    <img
                      src={sponsor.featured_image_url}
                      alt={sponsor.title}
                      className="max-h-full max-w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-xs font-semibold text-[#004d2c]">{sponsor.title}</span>
                  )}
                </div>
              );
              return website ? (
                <a key={sponsor.id} href={website} target="_blank" rel="noopener noreferrer" className="transition hover:opacity-80">
                  {content}
                </a>
              ) : (
                <div key={sponsor.id}>{content}</div>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">Sponsor logos will appear here once added in Admin &gt; Sponsors.</p>
        )}
      </div>
    </section>
  );
}

const BENTO_SLOT_CLASS: Record<GalleryLayoutSlot, string> = {
  "bento-large": "md:col-start-1 md:row-start-1 md:row-span-2 min-h-[260px] md:min-h-0",
  "bento-small-top": "md:col-start-2 md:row-start-1 min-h-[200px] md:min-h-0",
  "bento-small-bottom": "md:col-start-2 md:row-start-2 min-h-[200px] md:min-h-0",
  "bento-tall": "md:col-start-3 md:row-start-1 md:row-span-2 min-h-[260px] md:min-h-0",
};

function assignGalleriesToBento(galleries: Gallery[]) {
  const slots = GALLERY_LAYOUT_SLOTS;
  const assigned = new Map<GalleryLayoutSlot, Gallery>();
  const remaining = [...galleries];

  for (const slot of slots) {
    const index = remaining.findIndex((item) => item.category === slot);
    if (index >= 0) {
      assigned.set(slot, remaining[index]);
      remaining.splice(index, 1);
    }
  }

  for (const slot of slots) {
    if (!assigned.has(slot) && remaining.length) {
      assigned.set(slot, remaining.shift()!);
    }
  }

  return assigned;
}

function GalleryTile({ item, className }: { item: Gallery; className: string }) {
  return (
    <Link
      to={`/gallery/${item.slug}`}
      className={`group relative block overflow-hidden bg-[#004d2c] ${className}`}
    >
      {item.featured_image_url ? (
        <img
          src={item.featured_image_url}
          alt={item.title}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />
      ) : (
        <div className="h-full w-full bg-[linear-gradient(135deg,#004d2c,#008751)]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
      <div className="absolute bottom-0 left-0 right-0 p-4 text-white md:p-5">
        <p className="text-[11px] font-medium tracking-wide text-white/90">{formatGalleryDate(item.published_at)}</p>
        <p className="mt-1 text-sm font-bold leading-snug md:text-[15px]">{item.title}</p>
        {item.summary ? <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-white/85">{item.summary}</p> : null}
        <p className="mt-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-sm bg-[#008751] text-[8px] text-white">
            <FaPlay className="ml-0.5" aria-hidden />
          </span>
          View Gallery
        </p>
      </div>
    </Link>
  );
}

function GallerySection() {
  const { data: galleries = [] } = useQuery({ queryKey: ["featured-galleries"], queryFn: () => getFeaturedGalleries(4) });
  const bento = useMemo(() => assignGalleriesToBento(galleries), [galleries]);

  if (!galleries.length) {
    return (
      <section className="bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 md:px-10">
          <div className="rounded-2xl border border-[#d4e8dc] bg-[#f5f9f6] p-5">
            <p className="text-sm font-black uppercase tracking-wide text-[#0f172a]">Gallery</p>
            <p className="mt-2 text-sm text-slate-500">Photo galleries will appear here once added in Admin &gt; Gallery.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white py-8 md:py-10">
      <div className="mx-auto max-w-7xl px-4 md:px-10">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-base font-black uppercase tracking-wide text-[#0f172a] md:text-lg">Gallery</h2>
          <Link to="/gallery" className="text-xs font-bold text-[#0f172a] transition hover:text-[#008751] md:text-sm">
            View All Galleries
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-2 overflow-hidden rounded-2xl md:h-[560px] md:grid-cols-3 md:grid-rows-2 md:gap-2">
          {GALLERY_LAYOUT_SLOTS.map((slot) => {
            const item = bento.get(slot);
            if (!item) return null;
            return <GalleryTile key={item.id} item={item} className={`${BENTO_SLOT_CLASS[slot]} rounded-xl md:rounded-lg`} />;
          })}
        </div>
      </div>
    </section>
  );
}

function SiteFooter({ settings }: { settings?: SiteSetting | null }) {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterFeedback, setNewsletterFeedback] = useState<string | null>(null);
  const quickLinks = useMemo(() => parseFooterQuickLinks(settings?.footer_quick_links), [settings?.footer_quick_links]);
  const aboutText =
    settings?.footer_about_text?.trim() ||
    "The Nigeria Parabadminton Federation is dedicated to promoting para badminton at all levels across the country.";
  const copyrightText =
    settings?.footer_text?.trim() ||
    `© ${new Date().getFullYear()} ${settings?.website_name ?? "Nigeria Parabadminton Federation"}. All Rights Reserved.`;
  const subscribeMutation = useMutation({
    mutationFn: subscribeNewsletter,
    onSuccess: () => {
      setNewsletterFeedback("Thanks for subscribing to our newsletter.");
      setNewsletterEmail("");
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" && error !== null && "message" in error && typeof (error as { message: unknown }).message === "string"
            ? (error as { message: string }).message
            : "Subscription failed. Please try again.";
      setNewsletterFeedback(message);
    },
  });

  return (
    <footer className="mt-4 rounded-2xl bg-[#006b3f] p-5 text-xs text-[#d9f2de] md:p-6">
      <div className="grid gap-4 md:grid-cols-4">
        <div>
          <p className="font-bold text-white">About Us</p>
          <p className="mt-2 leading-relaxed">{aboutText}</p>
        </div>
        <div>
          <p className="font-bold text-white">Quick Links</p>
          <p className="mt-2 leading-relaxed">
            {quickLinks.map((link) =>
              link.url.startsWith("http") ? (
                <a key={`${link.label}-${link.url}`} href={link.url} className="block hover:text-white" target="_blank" rel="noopener noreferrer">
                  {link.label}
                </a>
              ) : (
                <Link key={`${link.label}-${link.url}`} to={link.url} className="block hover:text-white">
                  {link.label}
                </Link>
              ),
            )}
          </p>
        </div>
        <div>
          <p className="font-bold text-white">Contact Us</p>
          <p className="mt-2 leading-relaxed">
            {settings?.address ?? "Abuja, Nigeria"}
            <br />
            {settings?.phone ?? "+234 123 456 7890"}
            <br />
            {settings?.email ?? "info@federation.com"}
          </p>
        </div>
        <div>
          <p className="font-bold text-white">Newsletter</p>
          <form
            className="mt-2"
            onSubmit={(e) => {
              e.preventDefault();
              setNewsletterFeedback(null);
              void subscribeMutation.mutateAsync(newsletterEmail);
            }}
          >
            <div className="flex">
              <input
                className="w-full rounded-l bg-white px-2 py-2 text-[#006b3f]"
                placeholder="Enter your email"
                type="email"
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                required
              />
              <button
                type="submit"
                disabled={subscribeMutation.isPending}
                className="rounded-r bg-[#008751] px-3 text-[10px] font-bold text-white disabled:opacity-70"
              >
                {subscribeMutation.isPending ? "Submitting..." : "Subscribe"}
              </button>
            </div>
            {newsletterFeedback && (
              <p className="mt-2 text-[11px] text-white/90">{newsletterFeedback}</p>
            )}
          </form>
        </div>
      </div>
      <p className="mt-5 border-t border-white/10 pt-4 text-center text-[10px] text-[#ccead2]">{copyrightText}</p>
    </footer>
  );
}

function PublicLayout({
  children,
  topContent,
}: {
  children: React.ReactNode;
  topContent?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const layout = useMemo(() => parseHomepageLayout(settings), [settings]);
  const blockWidths = (layout.blockWidths ?? {}) as Record<string, string>;
  const showSponsors = isLayoutVisible(layout, "showSponsorsPanel", true);
  const showFooter = isLayoutVisible(layout, "showFooter", true);
  const sponsorsFullWidth = blockWidths.sponsorsPanel !== "half";
  return (
    <div className="min-h-screen bg-[#f5f9f6]">
      <SiteSeoTags settings={settings} path={location.pathname} />
      <div className="bg-[#004d2c] px-4 py-2 text-[11px] text-white md:px-10">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <p>Announcement: {settings?.announcement_text}</p>
          <div className="hidden items-center gap-3 md:flex">
            {isActiveSocialUrl(settings?.facebook_url) && (
              <a href={settings!.facebook_url!} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><FaFacebookF /></a>
            )}
            {isActiveSocialUrl(settings?.twitter_url) && (
              <a href={settings!.twitter_url!} target="_blank" rel="noopener noreferrer" aria-label="X"><FaTwitter /></a>
            )}
            {isActiveSocialUrl(settings?.instagram_url) && (
              <a href={settings!.instagram_url!} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><FaInstagram /></a>
            )}
            {isActiveSocialUrl(settings?.youtube_url) && (
              <a href={settings!.youtube_url!} target="_blank" rel="noopener noreferrer" aria-label="YouTube"><FaYoutube /></a>
            )}
            {isActiveSocialUrl(settings?.linkedin_url) && (
              <a href={settings!.linkedin_url!} target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><FaLinkedinIn /></a>
            )}
          </div>
        </div>
      </div>
      <header className="border-b border-[#d9e7da] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-10">
          <Link to="/" className="text-xl font-black tracking-tight text-[#006b3f]">
            <img
              src={settings?.logo_url || "/npbf-logo.png"}
              alt={settings?.website_name || "Nigeria Parabadminton Federation"}
              className="h-14 w-auto"
            />
          </Link>
          <button
            type="button"
            className="rounded border border-[#d9e7da] p-2 text-[#006b3f] md:hidden"
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            <FaBars />
          </button>
          <nav className="hidden items-center gap-5 text-xs font-bold uppercase tracking-wide text-[#006b3f] md:flex">
            <Link to="/">Home</Link><Link to="/news">News</Link><Link to="/fixtures">Fixtures</Link><Link to="/teams">Teams</Link><Link to="/players">Players</Link><Link to="/register">Register</Link><Link to="/board-members">Board Members</Link><Link to="/results">Results</Link><Link to="/standings">Standings</Link>
            <form
              className="flex items-center gap-2 rounded border border-[#d9e7da] px-2 py-1"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/search?q=${encodeURIComponent(search.trim())}`);
              }}
            >
              <FaSearch />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-28 bg-transparent text-[10px] font-semibold uppercase outline-none"
                placeholder="Search..."
              />
            </form>
          </nav>
        </div>
        {mobileMenuOpen && (
          <div className="border-t border-[#d9e7da] bg-white px-4 py-3 md:hidden">
            <nav className="grid gap-3 text-sm font-bold uppercase text-[#006b3f]">
              <Link to="/" onClick={() => setMobileMenuOpen(false)}>Home</Link>
              <Link to="/news" onClick={() => setMobileMenuOpen(false)}>News</Link>
              <Link to="/fixtures" onClick={() => setMobileMenuOpen(false)}>Fixtures</Link>
              <Link to="/teams" onClick={() => setMobileMenuOpen(false)}>Teams</Link>
              <Link to="/players" onClick={() => setMobileMenuOpen(false)}>Players</Link>
              <Link to="/register" onClick={() => setMobileMenuOpen(false)}>Register</Link>
              <Link to="/board-members" onClick={() => setMobileMenuOpen(false)}>Board Members</Link>
              <Link to="/results" onClick={() => setMobileMenuOpen(false)}>Results</Link>
              <Link to="/standings" onClick={() => setMobileMenuOpen(false)}>Standings</Link>
              <form
                className="mt-1 flex items-center gap-2 rounded border border-[#d9e7da] px-2 py-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  setMobileMenuOpen(false);
                  navigate(`/search?q=${encodeURIComponent(search.trim())}`);
                }}
              >
                <FaSearch />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-transparent text-xs font-semibold uppercase outline-none"
                  placeholder="Search..."
                />
              </form>
            </nav>
          </div>
        )}
      </header>
      {topContent}
      <main className="mx-auto max-w-7xl px-4 py-4 md:px-10">
      {children}
      </main>
      <div className="mx-auto max-w-7xl px-4 pb-8 md:px-10">
        {showSponsors && <SponsorsSection fullWidth={sponsorsFullWidth} />}
        {showFooter && <SiteFooter settings={settings} />}
      </div>
    </div>
  );
}

function HomePage() {
  const { data: news = [] } = useQuery({ queryKey: ["news"], queryFn: getPublishedNews });
  const { data: heroSlides = [] } = useQuery({ queryKey: ["hero-slides"], queryFn: getHeroSlides });
  const { data: president } = useQuery({ queryKey: ["president"], queryFn: getPresidentMessage });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  const { data: players = [] } = useQuery({ queryKey: ["published-players"], queryFn: getPublishedPlayers });
  const ordered = useMemo(() => [...(heroSlides.length ? heroSlides : news)].sort((a, b) => Number(b.featured) - Number(a.featured)), [heroSlides, news]);
  const newsSlugs = useMemo(() => new Set(news.map((item) => item.slug)), [news]);
  const nextFixture = fixtures.find((f) => f.match_status === "upcoming") ?? fixtures[0];
  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? "Team";
  const topPlayers = players.slice(0, 5);
  const homepageStandings = useMemo(() => buildLeagueStandings(fixtures, teams).slice(0, 5), [fixtures, teams]);
  const layout = useMemo(() => parseHomepageLayout(settings), [settings]);
  const sectionOrder = useMemo(() => {
    const fallback = ["heroArea", "galleryPanel", "upcomingEvents", "presidentAndNews", "fixturesStrip", "leagueTablePanel", "featuredPlayers"];
    const raw = Array.isArray(layout.sectionOrder) ? (layout.sectionOrder as string[]) : fallback;
    const filtered = raw.filter((key) => key !== "sponsorsPanel" && key !== "footer" && key !== "heroArea" && key !== "galleryPanel");
    let next = [...filtered];

    const pIdx = next.indexOf("presidentAndNews");
    const lIdx = next.indexOf("leagueTablePanel");
    if (pIdx !== -1 && lIdx !== -1 && pIdx > lIdx) {
      const [item] = next.splice(pIdx, 1);
      next.splice(lIdx, 0, item);
    }

    const fi = next.indexOf("fixturesStrip");
    const li = next.indexOf("leagueTablePanel");
    if (fi !== -1 && li !== -1 && li < fi) {
      const [league] = next.splice(li, 1);
      const fixtureIndex = next.indexOf("fixturesStrip");
      next.splice(fixtureIndex + 1, 0, league);
    }

    return next;
  }, [layout]);
  const isVisible = (key: string, fallback = true) => {
    const value = layout[key];
    return typeof value === "boolean" ? value : fallback;
  };
  const blockWidths = (layout.blockWidths ?? {}) as Record<string, string>;
  const sectionWidthClass = (key: string) => {
    const width = blockWidths[key];
    return width === "half" ? "w-full lg:w-1/2" : "w-full";
  };
  const orderOf = (key: string) => {
    const idx = sectionOrder.indexOf(key);
    return idx >= 0 ? idx : 99;
  };

  const showHero = isVisible("showHeroArea", true);
  const showGallery = isVisible("showGalleryPanel", true);

  return (
    <PublicLayout
      topContent={
        <>
          {showHero ? <HeroBanner slides={ordered} newsSlugs={newsSlugs} /> : null}
          {showGallery ? <GallerySection /> : null}
        </>
      }
    >
      <div className="flex flex-col">
      {isVisible("showUpcomingEvents", true) && (
        <div style={{ order: orderOf("upcomingEvents") }}>
          <UpcomingEventsSection />
        </div>
      )}
      {isVisible("showFixturesStrip", true) && <section style={{ order: orderOf("fixturesStrip") }} className="mt-4 rounded-2xl border border-[#d9e7da] bg-[#006b3f] p-4 text-white">
        <p className="text-xs uppercase text-[#ccead2]">{nextFixture?.match_status === "live" ? "Live Match" : "Upcoming Match"}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="text-lg font-bold">
            {teamName(nextFixture?.home_team_id ?? "")} <span className="mx-2 text-[#008751]">VS</span> {teamName(nextFixture?.away_team_id ?? "")}
            <span className="ml-3 rounded bg-white/20 px-2 py-1 text-xs">{nextFixture?.home_score ?? 0} - {nextFixture?.away_score ?? 0}</span>
          </div>
          <div className="text-sm">{nextFixture ? `${new Date(nextFixture.kickoff_at).toLocaleString()} · ${nextFixture.venue}` : "No scheduled fixture yet"}</div>
          <Link to="/fixtures" className="rounded bg-[#008751] px-4 py-2 text-xs font-bold">View Fixtures</Link>
        </div>
      </section>}

      <section style={{ order: orderOf("presidentAndNews") }} className="mt-4 grid gap-4 lg:grid-cols-[1fr_2fr]">
        {isVisible("showPresidentSection", true) && president && (
          <article className="relative overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white">
            <div className="absolute inset-y-0 left-0 w-1 bg-[#008751]" aria-hidden />
            <div className="bg-[linear-gradient(135deg,#f5f9f6_0%,#ffffff_55%)] p-5 md:p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#006b3f]">About the President</p>
              <div className="mt-4 flex gap-4">
                <div className="h-32 w-24 shrink-0 overflow-hidden rounded-xl bg-[#e8f5ee] shadow-sm ring-1 ring-[#d4e8dc]">
                  {president.photo_url ? (
                    <img
                      src={president.photo_url}
                      alt={president.president_name}
                      className="h-full w-full object-cover object-[center_20%]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-[linear-gradient(160deg,#004d2c,#008751)] text-[10px] font-bold uppercase tracking-wide text-white/80">
                      Photo
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-black leading-tight text-[#0f172a]">{president.president_name}</h3>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-[#008751]">{president.position}</p>
                  <p className="mt-3 text-xs leading-6 text-slate-600">
                    {president.message.length > 150 ? `${president.message.slice(0, 150).trim()}…` : president.message}
                  </p>
                </div>
              </div>
              {isInternalAppLink(resolvePresidentButtonLink(president.button_link)) ? (
                <Link
                  to="/president-message"
                  className="mt-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#006b3f] transition hover:text-[#008751]"
                >
                  {president.button_text?.trim() || "About the President"}
                  <span aria-hidden>→</span>
                </Link>
              ) : (
                <a
                  className="mt-5 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[#006b3f] transition hover:text-[#008751]"
                  href={resolvePresidentButtonLink(president.button_link)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {president.button_text?.trim() || "About the President"}
                  <span aria-hidden>→</span>
                </a>
              )}
            </div>
          </article>
        )}
        {isVisible("showLatestNews", true) && <article className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold uppercase text-[#006b3f]">Latest News</p>
            <Link to="/news" className="text-xs font-bold text-[#006b3f]">View All News</Link>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {news.slice(0, 3).map((item) => (
              <article key={item.id} className="rounded-xl border border-[#e2e8f0] p-3">
                {item.featured_image_url ? (
                  <img
                    src={item.featured_image_url}
                    alt={item.title}
                    className="h-20 w-full rounded object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="h-20 rounded bg-[linear-gradient(120deg,#008751,#2bb673)]" />
                )}
                <p className="mt-2 text-[10px] font-bold uppercase text-[#2b8a3e]">{item.category}</p>
                <h3 className="mt-1 text-sm font-bold text-[#006b3f]">{item.title}</h3>
                <Link to={`/news/${item.slug}`} className="mt-2 inline-block text-xs font-bold text-[#008751]">Read More</Link>
              </article>
            ))}
          </div>
        </article>}
      </section>

      {isVisible("showFeaturedPlayers", true) && <section style={{ order: orderOf("featuredPlayers") }} className="mt-4 rounded-2xl border border-[#d4e8dc] bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-xs font-bold uppercase text-[#006b3f]">National Players</p>
          <Link to="/players" className="text-xs font-bold text-[#006b3f]">View All Players</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-5">
          {topPlayers.map((player) => (
            <Link key={player.id} to={`/players/${encodeURIComponent(player.slug)}`} className="group rounded-xl border border-[#e2e8f0] p-3 text-center transition hover:border-[#008751]/50 hover:shadow-sm">
              <div className="mx-auto aspect-[4/5] w-full overflow-hidden rounded-xl border border-[#ccead2] bg-[#f0f4f0]">
                {player.profile_photo_url ? (
                  <img src={player.profile_photo_url} alt={player.full_name} className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105" loading="lazy" />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[linear-gradient(120deg,#004d2c,#008751)] text-[10px] font-bold uppercase tracking-wide text-white/80">
                    No photo
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs font-black text-[#006b3f]">{player.full_name}</p>
              <p className="text-[10px] text-slate-500">{player.sport_class || player.position} · {player.state}</p>
              {player.club ? <p className="text-[11px] text-slate-500">{player.club}</p> : null}
              <span className="mt-2 inline-block text-[10px] font-bold uppercase tracking-wide text-[#008751]">View Profile →</span>
            </Link>
          ))}
        </div>
      </section>}

      {isVisible("showLeagueTablePanel", true) && <section style={{ order: orderOf("leagueTablePanel") }} className={`mt-4 ${sectionWidthClass("leagueTablePanel")}`}>
        <div className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
          <p className="text-xs font-bold uppercase text-[#006b3f]">League Table</p>
          {homepageStandings.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {homepageStandings.map((row, index) => (
                <li key={row.teamId} className="flex justify-between border-b pb-1">
                  <span>{index + 1}. {row.teamName}</span>
                  <span>{row.points} pts</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No active league standings yet. Teams listed under Teams are separate from the league table.</p>
          )}
          <Link to="/standings" className="mt-3 block rounded bg-[#008751] py-2 text-center text-xs font-bold text-white">View Full Table</Link>
        </div>
      </section>}
      </div>
    </PublicLayout>
  );
}

function NewsPage() {
  const { data: news = [] } = useQuery({ queryKey: ["news"], queryFn: getPublishedNews });
  return (
    <PublicLayout>
      <section className="rounded-2xl border border-[#d4e8dc] bg-white p-5">
        <h1 className="text-2xl font-black text-[#006b3f]">Latest News</h1>
        <p className="mt-1 text-sm text-slate-600">Official updates, league coverage, and federation announcements.</p>
      </section>
      <div className="mt-4 space-y-4">
        {news.map((item) => (
          <article key={item.id} className="overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white shadow-sm">
            <div className="grid md:grid-cols-[280px_1fr]">
              <div className="min-h-[180px] bg-[linear-gradient(135deg,#006b3f,#008751)] md:min-h-full">
                {item.featured_image_url ? (
                  <img
                    src={item.featured_image_url}
                    alt={item.title}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full min-h-[180px] items-center justify-center px-4 text-center text-xs font-bold uppercase tracking-wide text-white/80">
                    Nigeria Parabadminton Federation
                  </div>
                )}
              </div>
              <div className="flex flex-col p-5">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#008751]">{item.category || "News"}</p>
                <h2 className="mt-1 text-xl font-bold text-[#0f172a] md:text-2xl">{item.title}</h2>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{item.summary}</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <Link to={`/news/${item.slug}`} className="text-sm font-bold text-[#006b3f] hover:text-[#008751]">
                    Read more →
                  </Link>
                  <NewsShareBar title={item.title} summary={item.summary} path={`/news/${item.slug}`} compact />
                </div>
              </div>
            </div>
          </article>
        ))}
        {!news.length ? (
          <p className="rounded-2xl border border-dashed border-[#d4e8dc] bg-white p-8 text-center text-sm text-slate-500">
            No published news yet.
          </p>
        ) : null}
      </div>
    </PublicLayout>
  );
}

function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim().toLowerCase();
  const { data: news = [] } = useQuery({ queryKey: ["news"], queryFn: getPublishedNews });
  const { data: players = [] } = useQuery({ queryKey: ["published-players"], queryFn: getPublishedPlayers });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });

  const newsResults = q ? news.filter((n) => `${n.title} ${n.summary} ${n.category}`.toLowerCase().includes(q)) : [];
  const playerResults = q ? players.filter((p) => `${p.full_name} ${p.sport_class ?? ""} ${p.position} ${p.club} ${p.state}`.toLowerCase().includes(q)) : [];
  const teamResults = q ? teams.filter((t) => `${t.name} ${t.coach ?? ""} ${t.state ?? ""}`.toLowerCase().includes(q)) : [];
  const fixtureResults = q ? fixtures.filter((f) => `${f.competition} ${f.venue} ${f.match_status}`.toLowerCase().includes(q)) : [];

  return (
    <PublicLayout>
      <section className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
        <h1 className="text-2xl font-black text-[#004d2c]">Search Results</h1>
        <p className="mt-1 text-sm text-slate-600">
          {q ? `Showing results for "${params.get("q")}"` : "Enter a term in the top search bar."}
        </p>
      </section>

      {q && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
            <h2 className="text-sm font-bold uppercase text-[#004d2c]">News ({newsResults.length})</h2>
            <div className="mt-2 space-y-2">
              {newsResults.map((item) => (
                <Link key={item.id} to={`/news/${item.slug}`} className="block rounded border p-2 text-sm hover:bg-slate-50">
                  {item.title}
                </Link>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
            <h2 className="text-sm font-bold uppercase text-[#004d2c]">Players ({playerResults.length})</h2>
            <div className="mt-2 space-y-2">
              {playerResults.map((item) => (
                <Link key={item.id} to={`/players/${encodeURIComponent(item.slug)}`} className="block rounded border p-2 text-sm hover:bg-slate-50">
                  <p className="font-medium">{item.full_name}</p>
                  <p className="text-xs text-slate-500">{item.sport_class || item.position} · {item.state}</p>
                </Link>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
            <h2 className="text-sm font-bold uppercase text-[#004d2c]">Teams ({teamResults.length})</h2>
            <div className="mt-2 space-y-2">
              {teamResults.map((item) => (
                <Link key={item.id} to="/teams" className="block rounded border p-2 text-sm hover:bg-slate-50">
                  {item.name}
                </Link>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-[#d4e8dc] bg-white p-4">
            <h2 className="text-sm font-bold uppercase text-[#004d2c]">Fixtures ({fixtureResults.length})</h2>
            <div className="mt-2 space-y-2">
              {fixtureResults.map((item) => (
                <Link key={item.id} to={`/fixtures/${item.id}`} className="block rounded border p-2 text-sm hover:bg-slate-50">
                  {item.competition} - {item.venue}
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
    </PublicLayout>
  );
}

function GalleryPage() {
  const { data: galleries = [] } = useQuery({ queryKey: ["galleries"], queryFn: getGalleries });
  return (
    <PublicLayout>
      <section className="rounded-2xl border border-[#d4e8dc] bg-white p-5">
        <h1 className="text-2xl font-black text-[#006b3f]">Photo Galleries</h1>
        <p className="mt-1 text-sm text-slate-600">Browse highlights and moments from Nigeria Parabadminton Federation events.</p>
      </section>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {galleries.map((item) => (
          <Link key={item.id} to={`/gallery/${item.slug}`} className="group overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white">
            <div className="relative h-52 overflow-hidden">
              {item.featured_image_url ? (
                <img src={item.featured_image_url} alt={item.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
              ) : (
                <div className="h-full bg-[linear-gradient(135deg,#004d2c,#008751)]" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <div className="absolute bottom-0 left-0 p-4 text-white">
                <p className="text-[11px]">{formatGalleryDate(item.published_at)}</p>
                <p className="mt-1 font-bold">{item.title}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </PublicLayout>
  );
}

function GalleryDetailPage() {
  const { slug } = useParams();
  const { data: galleries = [], isLoading } = useQuery({ queryKey: ["galleries"], queryFn: getGalleries });
  const current = galleries.find((item) => item.slug === slug);
  const images = useMemo(() => {
    if (!current) return [];
    const extras = parseGalleryImages(current.content);
    return [current.featured_image_url, ...extras].filter((url): url is string => Boolean(url));
  }, [current]);

  if (isLoading) {
    return (
      <PublicLayout>
        <div className="rounded-2xl border border-[#d4e8dc] bg-white p-6 text-sm text-slate-500">Loading gallery...</div>
      </PublicLayout>
    );
  }
  if (!current) return <Navigate to="/gallery" replace />;

  return (
    <PublicLayout>
      <article className="rounded-2xl border border-[#d4e8dc] bg-white p-6 md:p-8">
        <p className="text-[11px] font-medium text-slate-500">{formatGalleryDate(current.published_at)}</p>
        <h1 className="mt-1 text-2xl font-bold text-[#006b3f] md:text-3xl">{current.title}</h1>
        {current.summary ? <p className="mt-2 text-sm text-slate-600">{current.summary}</p> : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {images.map((image, index) => (
            <img
              key={`${current.id}-${index}`}
              src={image}
              alt={`${current.title} ${index + 1}`}
              className="h-56 w-full rounded-xl object-cover md:h-64"
              loading="lazy"
            />
          ))}
        </div>
        <Link to="/gallery" className="mt-8 inline-block text-xs font-bold text-[#006b3f] hover:text-[#008751]">
          ← Back to Galleries
        </Link>
      </article>
    </PublicLayout>
  );
}

function PresidentMessagePage() {
  const { data: president, isLoading, isError } = useQuery({ queryKey: ["president"], queryFn: getPresidentMessage });
  if (isLoading) {
    return (
      <PublicLayout>
        <div className="rounded-2xl border border-[#d4e8dc] bg-white p-6 text-sm text-slate-500">Loading about the president…</div>
      </PublicLayout>
    );
  }
  if (isError || !president) {
    return (
      <PublicLayout>
        <div className="rounded-2xl border border-[#d4e8dc] bg-white px-6 py-12 text-center">
          <h1 className="text-xl font-black text-[#0f172a]">About the President</h1>
          <p className="mt-2 text-sm text-slate-600">The president profile could not be loaded right now.</p>
          <Link to="/" className="mt-5 inline-block text-xs font-bold text-[#006b3f] hover:text-[#008751]">
            ← Back to Home
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const paragraphs = president.message
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const lead = paragraphs[0] ?? "";
  const rest = paragraphs.slice(1);

  return (
    <PublicLayout>
      <article className="overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white shadow-sm">
        <div className="relative overflow-hidden bg-[linear-gradient(120deg,#004d2c_0%,#008751_55%,#2bb673_100%)] px-6 py-10 text-white md:px-10 md:py-14">
          <div className="pointer-events-none absolute -right-16 top-0 h-64 w-64 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/80">About the President</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-black leading-tight md:text-5xl">{president.president_name}</h1>
          <p className="mt-3 text-sm font-medium text-[#ccead2] md:text-base">{president.position}</p>
        </div>

        <div className="grid gap-8 p-6 md:grid-cols-[280px_1fr] md:gap-10 md:p-10">
          <div>
            <div className="mx-auto aspect-[4/5] w-full max-w-[280px] overflow-hidden rounded-2xl bg-[#e8f5ee] shadow-md ring-1 ring-[#d4e8dc]">
              {president.photo_url ? (
                <img
                  src={president.photo_url}
                  alt={president.president_name}
                  className="h-full w-full object-cover object-[center_18%]"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-[linear-gradient(160deg,#004d2c,#008751)] text-xs font-bold uppercase tracking-wide text-white/80">
                  President photo
                </div>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#006b3f]">Leadership profile</p>
            {lead ? (
              <div className="mt-4 border-l-4 border-[#008751] pl-4">
                <p className="text-base font-medium leading-8 text-[#0f172a] md:text-lg md:leading-9">{lead}</p>
              </div>
            ) : null}
            {rest.length ? (
              <div className="mt-6 space-y-4 text-sm leading-7 text-slate-700 md:text-[15px] md:leading-8">
                {rest.map((paragraph) => (
                  <p key={paragraph.slice(0, 48)}>{paragraph}</p>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="border-t border-[#d4e8dc] px-6 py-4 md:px-10">
          <Link to="/" className="text-xs font-bold text-[#006b3f] hover:text-[#008751]">
            ← Back to Home
          </Link>
        </div>
      </article>
    </PublicLayout>
  );
}

function NewsDetailPage() {
  const { slug } = useParams();
  const { data: news = [] } = useQuery({ queryKey: ["news"], queryFn: getPublishedNews });
  const { data: heroSlides = [] } = useQuery({ queryKey: ["hero-slides"], queryFn: getHeroSlides });
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const current = news.find((n) => n.slug === slug);
  if (!current) return <Navigate to="/news" replace />;
  const matchingSlide = heroSlides.find((slide) => slide.slug === current.slug);
  const displayImage = current.featured_image_url || matchingSlide?.featured_image_url || null;

  return (
    <PublicLayout>
      <SiteSeoTags
        settings={settings}
        title={current.title}
        description={current.summary || current.content?.slice(0, 160)}
        image={displayImage}
        path={`/news/${current.slug}`}
        type="article"
      />
      <article className="overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white">
        {displayImage ? (
          <img
            src={displayImage}
            alt={current.title}
            className="h-56 w-full object-cover md:h-80"
          />
        ) : (
          <div className="flex h-40 items-center justify-center bg-[linear-gradient(135deg,#006b3f,#008751)] text-sm font-bold uppercase tracking-wide text-white/85 md:h-56">
            Nigeria Parabadminton Federation
          </div>
        )}
        <div className="p-6">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#008751]">{current.category || "News"}</p>
          <h1 className="mt-2 text-3xl font-bold text-[#0f172a]">{current.title}</h1>
          <p className="mt-2 text-sm text-slate-500">{current.author}</p>
          <div className="mt-4">
            <NewsShareBar title={current.title} summary={current.summary} path={`/news/${current.slug}`} />
          </div>
          <div className="prose mt-5 max-w-none whitespace-pre-wrap text-slate-700">{current.content}</div>
          <Link to="/news" className="mt-8 inline-block text-xs font-bold text-[#006b3f] hover:text-[#008751]">
            ← Back to News
          </Link>
        </div>
      </article>
    </PublicLayout>
  );
}

function PlayersPage() {
  const { data: players = [], isPending } = useQuery({ queryKey: ["published-players"], queryFn: getPublishedPlayers });
  return (
    <PublicLayout>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-[#004d2c]">National Players</h1>
          <p className="mt-1 text-sm text-slate-600">Click any athlete to open their full profile.</p>
        </div>
        <Link
          to="/register"
          className="inline-flex items-center justify-center rounded-md bg-[#008751] px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#007a45]"
        >
          Register as a Player
        </Link>
      </div>
      {isPending ? (
        <p className="py-12 text-center text-sm text-slate-500">Loading players…</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {players.map((p) => (
            <Link
              key={p.id}
              to={`/players/${encodeURIComponent(p.slug)}`}
              className="group overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white text-center transition hover:border-[#008751]/40 hover:shadow-md"
            >
              <div className="mx-auto aspect-[4/5] w-full overflow-hidden bg-[#f0f4f0]">
                {p.profile_photo_url ? (
                  <img
                    src={p.profile_photo_url}
                    alt={p.full_name}
                    className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-[linear-gradient(120deg,#004d2c,#008751)] text-xs font-bold uppercase tracking-wide text-white/80">
                    No photo
                  </div>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-semibold text-[#0f172a] group-hover:text-[#006b3f]">{p.full_name}</h3>
                <p className="mt-1 text-sm text-slate-600">
                  {p.sport_class || p.position || "—"} · {p.state}
                </p>
                {p.club ? <p className="text-xs text-slate-500">{p.club}</p> : null}
                <span className="mt-3 inline-flex rounded-md bg-[#008751] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white">
                  View Profile
                </span>
              </div>
            </Link>
          ))}
          {!players.length ? <p className="col-span-full text-sm text-slate-500">No published players yet.</p> : null}
        </div>
      )}
    </PublicLayout>
  );
}

function PlayerRegistrationPage() {
  const form = useForm<Partial<Player>>({
    defaultValues: {
      full_name: "",
      nickname: "",
      state: "",
      club: "",
      nationality: "Nigeria",
      sport_class: "",
      dominant_hand: "",
      year_started: undefined,
      events: "",
      doubles_partner: "",
      national_team_status: "Prospect",
      biography: "",
      contact_email: "",
      contact_phone: "",
      date_of_birth: "",
    },
  });
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const mutation = useMutation({
    mutationFn: registerPlayerPublic,
    onSuccess: () => {
      setSubmitted(true);
      form.reset();
      setSelectedEvents([]);
      setPhoto(null);
      showToast({ type: "success", message: "Registration submitted. The federation will review your profile." });
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Registration failed. Please try again.";
      showToast({ type: "error", message });
    },
  });

  const toggleEvent = (eventName: string) => {
    setSelectedEvents((prev) => (prev.includes(eventName) ? prev.filter((item) => item !== eventName) : [...prev, eventName]));
  };

  if (submitted) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#d4e8dc] bg-white px-6 py-12 text-center shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#006b3f]">Registration received</p>
          <h1 className="mt-3 text-2xl font-black text-[#0f172a]">Thank you for registering</h1>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            Your player details have been synced to the federation for review. Once approved by an administrator, your profile will appear on the national players page.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              className="rounded-md bg-[#008751] px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white"
              onClick={() => setSubmitted(false)}
            >
              Submit another
            </button>
            <Link to="/players" className="rounded-md border border-[#d4e8dc] px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-[#006b3f]">
              View players
            </Link>
          </div>
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white shadow-sm">
        <div className="bg-[linear-gradient(120deg,#004d2c,#008751)] px-6 py-8 text-white md:px-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">Nigeria Parabadminton Federation</p>
          <h1 className="mt-2 text-2xl font-black md:text-3xl">Player Registration</h1>
          <p className="mt-2 max-w-xl text-sm text-[#ccead2]">
            Submit your athlete details. Registrations sync to Admin → Players as drafts until published.
          </p>
        </div>

        <form
          className="grid gap-4 p-6 md:grid-cols-2 md:p-8"
          onSubmit={form.handleSubmit(async (values) => {
            await mutation.mutateAsync({
              full_name: values.full_name ?? "",
              state: values.state ?? "",
              sport_class: values.sport_class ?? "",
              nickname: values.nickname,
              club: values.club,
              nationality: values.nationality,
              dominant_hand: values.dominant_hand,
              year_started: values.year_started,
              events: selectedEvents.join(", "),
              doubles_partner: values.doubles_partner,
              national_team_status: values.national_team_status,
              biography: values.biography,
              contact_email: values.contact_email ?? "",
              contact_phone: values.contact_phone,
              date_of_birth: values.date_of_birth || null,
              profile_photo_url: photo,
            });
          })}
        >
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Profile photo</label>
            <input
              type="file"
              accept="image/*"
              className="block w-full text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void compressImageFile(file, 640)
                  .then((compressed) => setPhoto(compressed))
                  .catch((error: unknown) => {
                    const message = error instanceof Error ? error.message : "Could not process image.";
                    showToast({ type: "error", message });
                  });
              }}
            />
            {photo ? <img src={photo} alt="Preview" className="mt-3 h-28 w-28 rounded-xl border object-cover object-top" /> : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Full name *</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("full_name", { required: true })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Nickname</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("nickname")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">State represented *</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("state", { required: true })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Club / academy</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("club")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Nationality</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("nationality")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Date of birth</label>
            <input type="date" className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("date_of_birth")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Sport class *</label>
            <select className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("sport_class", { required: true })}>
              <option value="">Select class</option>
              {["WH1", "WH2", "SL3", "SL4", "SU5", "SH6"].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Dominant hand</label>
            <select className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("dominant_hand")}>
              <option value="">Select</option>
              <option value="Right">Right</option>
              <option value="Left">Left</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Year started</label>
            <input type="number" min={1980} max={2100} className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("year_started")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">National team status</label>
            <select className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("national_team_status")}>
              {["Prospect", "Active", "Reserve", "Former", "Not Applicable"].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="mb-2 block text-xs font-semibold text-slate-600">Events</label>
            <div className="flex flex-wrap gap-3">
              {["Singles", "Doubles", "Mixed Doubles"].map((eventName) => (
                <label key={eventName} className="inline-flex items-center gap-2 rounded border border-[#d4e8dc] px-3 py-2 text-sm">
                  <input type="checkbox" checked={selectedEvents.includes(eventName)} onChange={() => toggleEvent(eventName)} />
                  {eventName}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Doubles partner</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("doubles_partner")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Contact phone</label>
            <input className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("contact_phone")} />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Contact email *</label>
            <input type="email" className="w-full rounded border border-[#d4e8dc] p-2.5" {...form.register("contact_email", { required: true })} />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Short biography</label>
            <textarea className="w-full rounded border border-[#d4e8dc] p-2.5" rows={4} {...form.register("biography")} />
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center gap-3 border-t border-[#d4e8dc] pt-4">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="rounded-md bg-[#008751] px-6 py-2.5 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-[#007a45] disabled:opacity-70"
            >
              {mutation.isPending ? "Submitting…" : "Submit registration"}
            </button>
            <p className="text-xs text-slate-500">Saved as draft for admin review — not published immediately.</p>
          </div>
        </form>
      </div>
    </PublicLayout>
  );
}

function PlayerDetailPage() {
  const { slug } = useParams();
  const decodedSlug = slug ? decodeURIComponent(slug) : "";
  const {
    data: current,
    isPending,
    isError,
  } = useQuery({
    queryKey: ["player", decodedSlug],
    queryFn: () => getPlayerBySlug(decodedSlug),
    enabled: Boolean(decodedSlug),
  });

  if (isPending) {
    return (
      <PublicLayout>
        <p className="py-16 text-center text-sm text-slate-500">Loading player profile…</p>
      </PublicLayout>
    );
  }

  if (isError || !current) {
    return (
      <PublicLayout>
        <div className="rounded-2xl border border-[#d4e8dc] bg-white px-6 py-12 text-center">
          <h1 className="text-xl font-black text-[#0f172a]">Player not found</h1>
          <p className="mt-2 text-sm text-slate-600">This profile may have been removed or is not published yet.</p>
          <Link to="/players" className="mt-5 inline-block rounded-md bg-[#008751] px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white">
            Back to players
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const winPct =
    current.win_percentage != null
      ? Number(current.win_percentage)
      : current.matches_played && current.matches_played > 0
        ? Number((((current.matches_won ?? 0) / current.matches_played) * 100).toFixed(1))
        : 0;

  const detailRow = (label: string, value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === "") return null;
    return (
      <div className="rounded-lg border border-[#d4e8dc] bg-[#f5f9f6] px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wide text-[#006b3f]">{label}</p>
        <p className="mt-0.5 text-sm font-semibold text-[#0f172a]">{value}</p>
      </div>
    );
  };

  return (
    <PublicLayout>
      <SiteSeoTags
        title={current.full_name}
        description={current.biography || `${current.full_name} — Nigeria Parabadminton Federation athlete profile.`}
        image={current.profile_photo_url}
        path={`/players/${current.slug}`}
        type="article"
      />
      <article className="overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white">
        <div className="grid gap-6 p-6 md:grid-cols-[240px_1fr] md:p-8">
          <div>
            <div className="mx-auto aspect-[4/5] w-full max-w-[240px] overflow-hidden rounded-2xl bg-[#e8f5ee] shadow-sm">
              {current.profile_photo_url ? (
                <img src={current.profile_photo_url} alt={current.full_name} className="h-full w-full object-cover object-top" />
              ) : (
                <div className="flex h-full items-center justify-center bg-[linear-gradient(135deg,#004d2c,#008751)] text-xs font-bold uppercase tracking-wide text-white/80">
                  No photo
                </div>
              )}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#006b3f]">Athlete Profile</p>
            <h1 className="mt-1 text-3xl font-black text-[#0f172a] md:text-4xl">{current.full_name}</h1>
            <p className="mt-2 text-sm text-slate-600">
              {[current.sport_class || current.position, current.state, current.nationality || "Nigeria"].filter(Boolean).join(" · ")}
            </p>
            {current.national_team_status ? (
              <p className="mt-3 inline-flex rounded-full border border-[#86efac] bg-[#e8f5ee] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#006b3f]">
                {current.national_team_status}
              </p>
            ) : null}
            {current.biography ? (
              <div className="mt-5">
                <h2 className="text-sm font-black uppercase tracking-wide text-[#004d2c]">Biography</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">{current.biography}</p>
              </div>
            ) : (
              <p className="mt-5 text-sm text-slate-500">Full biography will appear here once added by the federation.</p>
            )}
          </div>
        </div>

        <div className="border-t border-[#d4e8dc] px-6 py-5 md:px-8">
          <h2 className="text-sm font-black uppercase tracking-wide text-[#004d2c]">Basic Profile</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {detailRow("Club / Academy", current.club)}
            {detailRow("Sport class", current.sport_class || current.position)}
            {detailRow("Dominant hand", current.dominant_hand)}
            {detailRow("Year started", current.year_started)}
            {detailRow("Date of birth", current.date_of_birth ? new Date(current.date_of_birth).toLocaleDateString() : null)}
            {detailRow("State", current.state)}
            {detailRow("Nationality", current.nationality || "Nigeria")}
          </div>
        </div>

        <div className="border-t border-[#d4e8dc] px-6 py-5 md:px-8">
          <h2 className="text-sm font-black uppercase tracking-wide text-[#004d2c]">Playing Information</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {detailRow("Events", current.events)}
            {detailRow("Doubles partner", current.doubles_partner)}
            {detailRow("National team status", current.national_team_status)}
            {detailRow("National ranking", current.national_ranking)}
            {detailRow("International ranking", current.international_ranking)}
          </div>
        </div>

        <div className="border-t border-[#d4e8dc] px-6 py-5 md:px-8">
          <h2 className="text-sm font-black uppercase tracking-wide text-[#004d2c]">Career Statistics</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {detailRow("Matches played", current.matches_played ?? 0)}
            {detailRow("Matches won", current.matches_won ?? 0)}
            {detailRow("Matches lost", current.matches_lost ?? 0)}
            {detailRow("Win percentage", `${winPct}%`)}
            {detailRow("Singles record", current.singles_record)}
            {detailRow("Doubles record", current.doubles_record)}
            {detailRow("Ranking points", current.ranking_points ?? 0)}
            {detailRow("Gold medals", current.gold_medals ?? 0)}
            {detailRow("Silver medals", current.silver_medals ?? 0)}
            {detailRow("Bronze medals", current.bronze_medals ?? 0)}
            {detailRow("Best national ranking", current.best_national_ranking)}
            {detailRow("Best international ranking", current.best_international_ranking)}
          </div>
          {current.achievements ? (
            <div className="mt-4 rounded-lg border border-[#d4e8dc] bg-[#f5f9f6] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#006b3f]">Achievements</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#0f172a]">{current.achievements}</p>
            </div>
          ) : null}
          {current.major_championships ? (
            <div className="mt-3 rounded-lg border border-[#d4e8dc] bg-[#f5f9f6] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#006b3f]">Major championships / tournaments</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#0f172a]">{current.major_championships}</p>
            </div>
          ) : null}
          {current.notable_achievements ? (
            <div className="mt-3 rounded-lg border border-[#d4e8dc] bg-[#f5f9f6] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-[#006b3f]">Notable achievements</p>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[#0f172a]">{current.notable_achievements}</p>
            </div>
          ) : null}
        </div>

        <div className="border-t border-[#d4e8dc] px-6 py-4 md:px-8">
          <Link to="/players" className="text-xs font-bold text-[#006b3f] hover:text-[#008751]">
            ← Back to players
          </Link>
        </div>
      </article>
    </PublicLayout>
  );
}

function TeamsPage() {
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  return <PublicLayout><div className="grid gap-4 md:grid-cols-3">{teams.map((t) => <article key={t.id} className="glass p-4"><h3 className="font-semibold">{t.name}</h3><p>{t.coach}</p></article>)}</div></PublicLayout>;
}

function EventsPage() {
  const { data: events = [] } = useQuery({ queryKey: ["events"], queryFn: getEvents });
  const upcoming = events.filter((event) => getEventTimingStatus(event) === "upcoming");
  const ongoing = events.filter((event) => getEventTimingStatus(event) === "ongoing");
  const past = events
    .filter((event) => getEventTimingStatus(event) === "past")
    .sort((a, b) => new Date(b.published_at ?? b.created_at).getTime() - new Date(a.published_at ?? a.created_at).getTime());

  const renderEventCards = (items: FederationEvent[]) => (
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      {items.map((event) => {
        const status = getEventTimingStatus(event);
        return (
          <Link key={event.id} to={`/events/${event.slug}`} className="overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white transition hover:border-[#008751]/40 hover:shadow-sm">
            {event.featured_image_url ? (
              <img src={event.featured_image_url} alt={event.title} className="h-40 w-full object-cover" loading="lazy" />
            ) : (
              <div className="flex h-40 items-center justify-center bg-[#004d2c] text-sm font-bold uppercase tracking-wide text-white/80">
                {event.category || "Event"}
              </div>
            )}
            <div className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#006b3f]">
                  {new Date(event.published_at ?? event.created_at).toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" })}
                </p>
                <span className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${eventStatusBadgeClass(status)}`}>
                  {eventStatusLabel(status)}
                </span>
              </div>
              <h3 className="mt-1 text-lg font-bold text-[#004d2c]">{event.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{event.venue || event.summary || "Venue TBA"}</p>
              {event.organizer ? <p className="mt-1 text-xs text-slate-500">Organizer: {event.organizer}</p> : null}
              <p className="mt-3 text-xs font-bold text-[#006b3f]">View details →</p>
            </div>
          </Link>
        );
      })}
    </div>
  );

  return (
    <PublicLayout>
      <section className="rounded-2xl border border-[#d4e8dc] bg-white p-5">
        <h1 className="text-2xl font-black text-[#006b3f]">Events</h1>
        <p className="mt-1 text-sm text-slate-600">Browse upcoming, ongoing, and past federation events.</p>
      </section>

      {ongoing.length ? (
        <section className="mt-4">
          <h2 className="text-lg font-bold text-amber-700">Ongoing</h2>
          {renderEventCards(ongoing)}
        </section>
      ) : null}

      <section className="mt-6">
        <h2 className="text-lg font-bold text-[#006b3f]">Upcoming</h2>
        {upcoming.length ? renderEventCards(upcoming) : (
          <p className="mt-4 rounded-xl border border-dashed border-[#d4e8dc] bg-white p-6 text-center text-sm text-slate-500">
            No upcoming events published yet.
          </p>
        )}
      </section>

      {past.length ? (
        <section className="mt-6">
          <h2 className="text-lg font-bold text-slate-600">Past</h2>
          {renderEventCards(past)}
        </section>
      ) : null}
    </PublicLayout>
  );
}

function EventDetailPage() {
  const { slug } = useParams();
  const { data: events = [] } = useQuery({ queryKey: ["events"], queryFn: getEvents });
  const current = events.find((item) => item.slug === slug);
  if (!current) return <Navigate to="/events" replace />;

  const startLabel = new Date(current.published_at ?? current.created_at).toLocaleString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const endLabel = current.event_end_at
    ? new Date(current.event_end_at).toLocaleString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

  return (
    <PublicLayout>
      <article className="overflow-hidden rounded-2xl border border-[#d4e8dc] bg-white">
        {current.featured_image_url ? (
          <img src={current.featured_image_url} alt={current.title} className="h-56 w-full object-cover md:h-80" />
        ) : null}
        <div className="p-6">
          <p className="inline-flex rounded-sm bg-[#d6a50b] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#004d2c]">
            {current.category || "Event"}
          </p>
          <h1 className="mt-3 text-3xl font-black text-[#004d2c]">{current.title}</h1>
          <div className="mt-4 grid gap-3 text-sm text-slate-600 md:grid-cols-2">
            <p><span className="font-semibold text-[#006b3f]">Starts:</span> {startLabel}</p>
            {endLabel ? <p><span className="font-semibold text-[#006b3f]">Ends:</span> {endLabel}</p> : null}
            <p><span className="font-semibold text-[#006b3f]">Venue:</span> {current.venue || current.summary || "TBA"}</p>
            {current.organizer ? <p><span className="font-semibold text-[#006b3f]">Organizer:</span> {current.organizer}</p> : null}
          </div>

          <div className="mt-6 rounded-xl border border-[#d4e8dc] bg-[#f8fafc] p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-[#004d2c]">Countdown to event</p>
            <div className="mt-4">
              <EventCountdown target={current.published_at} />
            </div>
          </div>

          {current.content ? (
            <div className="mt-6 whitespace-pre-wrap text-sm leading-7 text-slate-700 md:text-base">{current.content}</div>
          ) : null}

          {current.registration_url ? (
            <a
              href={current.registration_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex rounded-lg bg-[#006b3f] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#008751]"
            >
              Register for this event →
            </a>
          ) : null}

          <Link to="/events" className="mt-8 inline-block text-xs font-bold text-[#006b3f] hover:text-[#008751]">
            ← Back to Events
          </Link>
        </div>
      </article>
    </PublicLayout>
  );
}

function BoardMembersPage() {
  const { data: members = [] } = useQuery({ queryKey: ["board-members"], queryFn: getBoardMembers });
  return (
    <PublicLayout>
      <section className="rounded-2xl border border-[#d4e8dc] bg-white p-5">
        <h1 className="text-2xl font-black text-[#006b3f]">Board Members</h1>
        <p className="mt-1 text-sm text-slate-600">Meet the leadership team of Nigeria Parabadminton Federation.</p>
      </section>
      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {members.map((member) => (
          <article key={member.id} className="rounded-2xl border border-[#d4e8dc] bg-white p-5 text-center">
            <div className="mx-auto mb-4 h-44 w-44 overflow-hidden rounded-full border-4 border-[#ccead2] bg-[#f0f4f0] shadow-sm">
              {member.photo_url ? (
                <img
                  src={member.photo_url}
                  alt={member.full_name}
                  className="h-full w-full object-cover object-[center_20%]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(120deg,#008751,#2bb673)] text-3xl font-black text-white">
                  {member.full_name.charAt(0)}
                </div>
              )}
            </div>
            <h3 className="font-bold text-[#006b3f]">{member.full_name}</h3>
            <p className="text-xs font-semibold uppercase text-[#2b8a3e]">{member.position}</p>
            <p className="mt-2 text-left text-sm text-slate-600">{member.bio ?? "Board member profile."}</p>
          </article>
        ))}
      </div>
    </PublicLayout>
  );
}

function FixturesPage() {
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  return <PublicLayout><div className="space-y-4">{fixtures.map((f) => <Link key={f.id} to={`/fixtures/${f.id}`} className="glass block p-4"><h3 className="font-semibold">{f.competition}</h3><p>{new Date(f.kickoff_at).toLocaleString()} · {f.venue}</p></Link>)}</div></PublicLayout>;
}

function FixtureDetailPage() {
  const { id } = useParams();
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  const current = fixtures.find((f) => f.id === id);
  if (!current) return <Navigate to="/fixtures" replace />;
  return <PublicLayout><div className="glass p-6"><h1 className="text-2xl font-bold">{current.competition}</h1><p>{current.home_score} - {current.away_score}</p><p>{current.match_status}</p></div></PublicLayout>;
}

function ResultsPage() {
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  const [competition, setCompetition] = useState("all");
  const [season, setSeason] = useState("all");
  const [month, setMonth] = useState("all");
  const [teamId, setTeamId] = useState("all");

  const competitions = useMemo(() => Array.from(new Set(fixtures.map((f) => f.competition))), [fixtures]);
  const seasons = useMemo(() => Array.from(new Set(fixtures.map((f) => new Date(f.kickoff_at).getFullYear().toString()))), [fixtures]);
  const months = useMemo(() => Array.from(new Set(fixtures.map((f) => (new Date(f.kickoff_at).getMonth() + 1).toString()))), [fixtures]);

  const done = fixtures.filter((f) => {
    if (f.match_status !== "finished") return false;
    if (competition !== "all" && f.competition !== competition) return false;
    if (season !== "all" && new Date(f.kickoff_at).getFullYear().toString() !== season) return false;
    if (month !== "all" && (new Date(f.kickoff_at).getMonth() + 1).toString() !== month) return false;
    if (teamId !== "all" && f.home_team_id !== teamId && f.away_team_id !== teamId) return false;
    return true;
  });

  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? "Unknown Team";

  return (
    <PublicLayout>
      <div className="glass mb-4 grid gap-2 p-4 md:grid-cols-4">
        <select className="rounded border p-2" value={competition} onChange={(e) => setCompetition(e.target.value)}>
          <option value="all">All Competitions</option>
          {competitions.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className="rounded border p-2" value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="all">All Seasons</option>
          {seasons.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className="rounded border p-2" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="all">All Months</option>
          {months.map((item) => <option key={item} value={item}>Month {item}</option>)}
        </select>
        <select className="rounded border p-2" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          <option value="all">All Teams</option>
          {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
        </select>
      </div>
      <div className="space-y-3">
        {done.map((f) => (
          <div key={f.id} className="glass p-4">
            {f.competition}: {teamName(f.home_team_id)} {f.home_score} - {f.away_score} {teamName(f.away_team_id)}
          </div>
        ))}
      </div>
    </PublicLayout>
  );
}

type StandingRow = {
  teamId: string;
  teamName: string;
  played: number;
  won: number;
  draw: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
};

/** League standings come only from finished fixtures — not from the Teams directory. */
function buildLeagueStandings(fixtures: Fixture[], teams: Team[]): StandingRow[] {
  const teamName = (id: string) => teams.find((t) => t.id === id)?.name ?? "Team";
  const table = new Map<string, StandingRow>();

  const ensureRow = (teamId: string) => {
    let row = table.get(teamId);
    if (!row) {
      row = {
        teamId,
        teamName: teamName(teamId),
        played: 0,
        won: 0,
        draw: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        goalDiff: 0,
        points: 0,
      };
      table.set(teamId, row);
    }
    return row;
  };

  for (const fixture of fixtures) {
    if (fixture.match_status !== "finished") continue;
    const home = ensureRow(fixture.home_team_id);
    const away = ensureRow(fixture.away_team_id);

    home.played += 1;
    away.played += 1;
    home.goalsFor += fixture.home_score;
    home.goalsAgainst += fixture.away_score;
    away.goalsFor += fixture.away_score;
    away.goalsAgainst += fixture.home_score;

    if (fixture.home_score > fixture.away_score) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
    } else if (fixture.home_score < fixture.away_score) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
    } else {
      home.draw += 1;
      away.draw += 1;
      home.points += 1;
      away.points += 1;
    }
  }

  return [...table.values()]
    .map((row) => ({ ...row, goalDiff: row.goalsFor - row.goalsAgainst }))
    .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor);
}

function LeagueStandingsPage() {
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });

  const standings = useMemo(() => buildLeagueStandings(fixtures, teams), [fixtures, teams]);

  return (
    <PublicLayout>
      <h1 className="mb-4 text-3xl font-bold text-[#006b3f]">League Table</h1>
      <p className="mb-4 text-sm text-slate-600">
        Standings are built from completed fixtures only. National teams in the Teams directory do not appear here until they play in a league match.
      </p>
      <div className="glass overflow-x-auto p-4">
        {standings.length ? (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-2">#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GF</th><th>GA</th><th>GD</th><th>Pts</th>
              </tr>
            </thead>
            <tbody>
              {standings.map((row, index) => (
                <tr key={row.teamId} className="border-b last:border-0">
                  <td className="py-2">{index + 1}</td>
                  <td>{row.teamName}</td>
                  <td>{row.played}</td>
                  <td>{row.won}</td>
                  <td>{row.draw}</td>
                  <td>{row.lost}</td>
                  <td>{row.goalsFor}</td>
                  <td>{row.goalsAgainst}</td>
                  <td>{row.goalDiff}</td>
                  <td className="font-semibold">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            No league standings yet. When a competition starts and finished fixtures are published, the table will appear here.
          </p>
        )}
      </div>
    </PublicLayout>
  );
}

function AdminLayout({ children }: { children: React.ReactNode }) {
  const { signOut } = useAuth();
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#f5f9f6] md:grid-cols-[230px_1fr]">
      <aside className="bg-[#004d2c] p-4 text-[#c8e6d4]">
        <div className="mb-6 flex items-center gap-2 text-white">
          <div className="rounded-lg bg-[#008751] p-2 text-sm">🏸</div>
          <p className="text-[11px] font-black uppercase leading-tight tracking-wide">Parabadminton Portal</p>
        </div>
        <nav className="space-y-1 text-xs">
          <Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin">Dashboard</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/news">News</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/players">Players</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/teams">Teams</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/fixtures">Fixtures</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/events">Events</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/board-members">Board Members</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/sponsors">Sponsors</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/gallery">Gallery</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/president-message">President Message</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/homepage-cms">Homepage CMS</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/social-media">Social Media</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/footer">Footer</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/seo">SEO</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/settings">Settings</Link><Link className="block rounded px-3 py-2 hover:bg-[#006b3f] hover:text-white" to="/admin/account">Account</Link>
        </nav>
        <button onClick={() => void signOut()} className="mt-6 w-full rounded bg-[#008751] px-3 py-2 text-xs font-bold text-white">Logout</button>
      </aside>
      <main>
        <div className="flex items-center justify-between border-b bg-white px-6 py-4">
          <h1 className="text-lg font-bold text-[#0f172a]">Dashboard</h1>
          <div className="flex items-center gap-4 text-[#0f172a]"><FaBell /><FaBars /><div className="rounded-full bg-[#e8f5ee] px-3 py-1 text-xs font-bold">Admin</div></div>
        </div>
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
}

function AdminLogin() {
  const { register, handleSubmit } = useForm<{ email: string; password: string }>({
    defaultValues: { email: ADMIN_LOGIN_EMAIL, password: "" },
  });
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [loginError, setLoginError] = useState<string | null>(null);
  return (
    <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-6 shadow">
      <h1 className="text-2xl font-bold text-navy">Admin Login</h1>
      {isSupabaseConfigured ? (
        <p className="mt-2 text-xs text-slate-600">
          Sign in with your admin account. Default: <span className="font-semibold">{ADMIN_LOGIN_EMAIL}</span>
        </p>
      ) : (
        <p className="mt-2 text-xs text-slate-600">
          Default local admin: <span className="font-semibold">{ADMIN_LOGIN_EMAIL}</span>
        </p>
      )}
      <form
        onSubmit={handleSubmit(async (values) => {
          setLoginError(null);
          try {
            await signIn(values.email, values.password);
            navigate("/admin");
          } catch (error) {
            const message = error instanceof Error ? error.message : "Login failed.";
            setLoginError(message);
            showToast({ type: "error", message });
          }
        })}
        className="mt-4 space-y-4"
      >
        <input className="w-full rounded border p-2" placeholder="Email" {...register("email")} />
        <input className="w-full rounded border p-2" type="password" placeholder="Password" {...register("password")} />
        {loginError ? <p className="text-xs font-medium text-red-600">{loginError}</p> : null}
        <button className="w-full rounded bg-orange py-2 font-semibold text-white">Login</button>
      </form>
    </div>
  );
}

function AdminDashboard() {
  const { data: news = [] } = useQuery({ queryKey: ["admin-news"], queryFn: getAllNews });
  const { data: players = [] } = useQuery({ queryKey: ["players"], queryFn: getPlayers });
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  const { data: subscriberCount = 0 } = useQuery({ queryKey: ["newsletter-subscriber-count"], queryFn: getNewsletterSubscriberCount });
  const { data: events = [] } = useQuery({ queryKey: ["admin-events"], queryFn: getAllEvents });
  const { data: galleries = [] } = useQuery({ queryKey: ["admin-galleries"], queryFn: getAllGalleries });

  const publishedNews = news.filter((item) => item.status === "published").length;
  const upcomingFixtures = fixtures.filter((item) => item.match_status === "upcoming").length;
  const recentNews = [...news]
    .sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime())
    .slice(0, 4);

  const overviewBars = [
    { label: "News", value: news.length, color: "bg-[#1f5fab]" },
    { label: "Players", value: players.length, color: "bg-[#11a36b]" },
    { label: "Fixtures", value: fixtures.length, color: "bg-[#008751]" },
    { label: "Events", value: events.length, color: "bg-[#006b3f]" },
    { label: "Galleries", value: galleries.length, color: "bg-[#6b7280]" },
    { label: "Subscribers", value: subscriberCount, color: "bg-[#0f172a]" },
  ];
  const maxBar = Math.max(...overviewBars.map((item) => item.value), 1);

  return (
    <AdminLayout>
      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs text-slate-500">News</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{news.length.toLocaleString()}</p>
          <p className="mt-1 text-[11px] text-slate-400">{publishedNews} published</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs text-slate-500">Players</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{players.length.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs text-slate-500">Fixtures</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{fixtures.length.toLocaleString()}</p>
          <p className="mt-1 text-[11px] text-slate-400">{upcomingFixtures} upcoming</p>
        </div>
        <div className="rounded-xl border bg-white p-4">
          <p className="text-xs text-slate-500">Subscribers</p>
          <p className="mt-1 text-2xl font-black text-[#0f172a]">{subscriberCount.toLocaleString()}</p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-xl border bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-bold text-[#0f172a]">Content Overview</p>
            <span className="rounded border px-3 py-1 text-xs text-slate-500">Live counts</span>
          </div>
          <div className="h-52 rounded bg-[linear-gradient(180deg,#eff4fc,#fff)] p-4">
            <div className="flex h-full items-end gap-2">
              {overviewBars.map((item) => (
                <div key={item.label} className="flex h-full w-full flex-col justify-end">
                  <div
                    className={`w-full rounded-t ${item.color}`}
                    style={{ height: `${Math.max(8, (item.value / maxBar) * 100)}%` }}
                    title={`${item.label}: ${item.value}`}
                  />
                  <p className="mt-1 truncate text-center text-[9px] text-slate-500">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="rounded-xl border bg-white p-4">
            <p className="mb-3 font-bold text-[#0f172a]">Quick Actions</p>
            <div className="space-y-2 text-xs">
              <Link to="/admin/news" className="flex w-full items-center gap-2 rounded bg-[#1f5fab] px-3 py-2 text-white"><FiFileText />Add News</Link>
              <Link to="/admin/players" className="flex w-full items-center gap-2 rounded bg-[#11a36b] px-3 py-2 text-white"><HiOutlineUsers />Add Player</Link>
              <Link to="/admin/fixtures" className="flex w-full items-center gap-2 rounded bg-[#008751] px-3 py-2 text-white"><FiCalendar />Add Fixture</Link>
              <Link to="/admin/gallery" className="flex w-full items-center gap-2 rounded bg-[#6b7280] px-3 py-2 text-white"><FiImage />Upload Gallery</Link>
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 rounded-xl border bg-white p-4">
        <p className="mb-3 font-bold text-[#0f172a]">Recent News Updates</p>
        <div className="space-y-2 text-sm text-slate-600">
          {recentNews.map((item) => (
            <p key={item.id} className="flex items-center gap-2">
              <FiActivity />
              <span>
                {item.status === "published" ? "Published" : "Updated"}: {item.title}
              </span>
            </p>
          ))}
          {!recentNews.length ? <p className="text-slate-400">No news activity yet.</p> : null}
        </div>
      </div>
    </AdminLayout>
  );
}

function AdminNewsPage() {
  const qc = useQueryClient();
  const { data: news = [] } = useQuery({ queryKey: ["admin-news"], queryFn: getAllNews });
  const [editing, setEditing] = useState<News | null>(null);
  const [selectedNewsImage, setSelectedNewsImage] = useState<string | null>(null);
  const form = useForm<Partial<News>>({
    defaultValues: { title: "", summary: "", category: "General", author: "NPBF Media", content: "", status: "draft", featured: false },
  });

  useEffect(() => {
    if (!editing) return;
    form.reset(editing);
    setSelectedNewsImage(editing.featured_image_url ?? null);
  }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createNews,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-news"] });
      void qc.invalidateQueries({ queryKey: ["news"] });
      notifySuccess("News");
    },
    onError: handleMutationError("News", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<News> }) => updateNews(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-news"] });
      void qc.invalidateQueries({ queryKey: ["news"] });
      notifySuccess("News", "updated");
    },
    onError: handleMutationError("News", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteNews,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-news"] });
      void qc.invalidateQueries({ queryKey: ["news"] });
      notifySuccess("News", "deleted");
    },
    onError: handleMutationError("News", "delete"),
  });

  const resetForm = () => {
    setEditing(null);
    setSelectedNewsImage(null);
    form.reset({ title: "", summary: "", category: "General", author: "NPBF Media", content: "", status: "draft", featured: false });
  };

  return (
    <AdminLayout>
      <div className="grid gap-4 xl:grid-cols-[1.2fr_1fr]">
      <div className="rounded-xl border bg-white p-4">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-lg font-bold text-[#0f172a]">News</h1>
        <button type="button" className="rounded bg-[#1f5fab] px-3 py-2 text-xs font-bold text-white" onClick={resetForm}>
          Add News
        </button>
      </div>
      <div className="overflow-hidden rounded border">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f5f9f6]">
            <tr>
              <th className="p-2">Image</th>
              <th className="p-2">Title</th>
              <th className="p-2">Category</th>
              <th className="p-2">Status</th>
              <th className="p-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {news.map((item) => (
              <tr key={item.id} className="border-t">
                <td className="p-2">
                  <div className="h-12 w-16 overflow-hidden rounded border bg-[#f8fafc]">
                    {item.featured_image_url ? (
                      <img src={item.featured_image_url} alt={item.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] text-slate-400">No image</div>
                    )}
                  </div>
                </td>
                <td className="p-2">{item.title}</td>
                <td className="p-2">{item.category}</td>
                <td className="p-2">{item.status}</td>
                <td className="p-2">
                  <button type="button" className="mr-2 text-[#1f5fab]" onClick={() => setEditing(item)}>Edit</button>
                  <button type="button" className="text-red-600" onClick={() => void deleteMutation.mutateAsync(item.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      <form
        className="grid gap-3 rounded-xl border bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          const payload: Partial<News> = {
            ...values,
            slug: values.slug || toSlug(values.title ?? ""),
            featured_image_url: selectedNewsImage ?? values.featured_image_url ?? null,
            published_at: values.status === "published" ? new Date().toISOString() : null,
          };
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
          resetForm();
        })}
      >
        <h2 className="text-sm font-bold text-[#0f172a]">{editing ? "Edit News" : "Create News"}</h2>
        <input className="rounded border p-2" placeholder="Title" {...form.register("title")} />
        <input className="rounded border p-2" placeholder="Category" {...form.register("category")} />
        <textarea className="rounded border p-2" placeholder="Summary" {...form.register("summary")} />
        <textarea className="rounded border p-2" placeholder="Content" rows={6} {...form.register("content")} />
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Featured Image</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file, 1200)
                .then((compressed) => setSelectedNewsImage(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process news image.";
                  showToast({ type: "error", message });
                });
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">Upload a cover image for the news article (recommended landscape).</p>
        </div>
        {selectedNewsImage ? (
          <div className="overflow-hidden rounded-lg border">
            <img src={selectedNewsImage} alt="News preview" className="h-40 w-full object-cover" />
            <button
              type="button"
              className="w-full border-t px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              onClick={() => setSelectedNewsImage(null)}
            >
              Remove image
            </button>
          </div>
        ) : null}
        <div className="grid gap-2 md:grid-cols-3">
          <input className="rounded border p-2" placeholder="Author" {...form.register("author")} />
          <select className="rounded border p-2" {...form.register("status")}>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
          <label className="flex items-center gap-2 rounded border p-2"><input type="checkbox" {...form.register("featured")} /> Featured</label>
        </div>
        <button className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white">{editing ? "Update" : "Create"}</button>
        {editing ? (
          <button type="button" className="rounded border px-4 py-2 text-sm" onClick={resetForm}>
            Cancel Edit
          </button>
        ) : null}
      </form>
      </div>
    </AdminLayout>
  );
}

function AdminPlayersPage() {
  const qc = useQueryClient();
  const { data: players = [] } = useQuery({ queryKey: ["players"], queryFn: getPlayers });
  const [editing, setEditing] = useState<Player | null>(null);
  const [selectedPlayerPhoto, setSelectedPlayerPhoto] = useState<string | null>(null);
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);

  const defaultPlayerValues: Partial<Player> = {
    full_name: "",
    state: "",
    club: "",
    nationality: "Nigeria",
    sport_class: "",
    dominant_hand: "",
    year_started: undefined,
    events: "",
    doubles_partner: "",
    national_team_status: "",
    national_ranking: "",
    international_ranking: "",
    matches_played: 0,
    matches_won: 0,
    matches_lost: 0,
    win_percentage: 0,
    singles_record: "",
    doubles_record: "",
    ranking_points: 0,
    achievements: "",
    gold_medals: 0,
    silver_medals: 0,
    bronze_medals: 0,
    major_championships: "",
    best_national_ranking: "",
    best_international_ranking: "",
    notable_achievements: "",
    biography: "",
    contact_email: "",
    contact_phone: "",
    status: "published",
    featured: false,
  };

  const form = useForm<Partial<Player>>({ defaultValues: defaultPlayerValues });
  const watchedPlayed = Number(form.watch("matches_played") ?? 0);
  const watchedWon = Number(form.watch("matches_won") ?? 0);
  const liveWinPct = watchedPlayed > 0 ? ((watchedWon / watchedPlayed) * 100).toFixed(1) : "0.0";

  useEffect(() => {
    if (editing) {
      form.reset({
        ...defaultPlayerValues,
        ...editing,
        club: editing.club ?? "",
        sport_class: editing.sport_class || editing.position || "",
      });
      setSelectedPlayerPhoto(editing.profile_photo_url ?? null);
      setSelectedEvents(
        (editing.events ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
      );
    }
  }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createPlayer,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["players"] });
      void qc.invalidateQueries({ queryKey: ["published-players"] });
      void qc.invalidateQueries({ queryKey: ["player"] });
      notifySuccess("Player");
    },
    onError: handleMutationError("Player", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Player> }) => updatePlayer(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["players"] });
      void qc.invalidateQueries({ queryKey: ["published-players"] });
      void qc.invalidateQueries({ queryKey: ["player"] });
      notifySuccess("Player", "updated");
    },
    onError: handleMutationError("Player", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deletePlayer,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["players"] });
      void qc.invalidateQueries({ queryKey: ["published-players"] });
      void qc.invalidateQueries({ queryKey: ["player"] });
      notifySuccess("Player", "deleted");
    },
    onError: handleMutationError("Player", "delete"),
  });

  const resetForm = () => {
    setEditing(null);
    setSelectedPlayerPhoto(null);
    setSelectedEvents([]);
    form.reset(defaultPlayerValues);
  };

  const toggleEvent = (eventName: string) => {
    setSelectedEvents((prev) =>
      prev.includes(eventName) ? prev.filter((item) => item !== eventName) : [...prev, eventName],
    );
  };

  const sectionTitle = (title: string) => (
    <h2 className="col-span-full mt-2 border-b border-[#d4e8dc] pb-2 text-sm font-black uppercase tracking-wide text-[#004d2c]">
      {title}
    </h2>
  );

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Player Management</h1>
      <p className="mt-1 text-sm text-slate-600">Register and manage national para badminton athlete profiles.</p>
      <form
        className="mt-4 grid gap-3 rounded-xl bg-white p-4 md:grid-cols-2"
        onSubmit={form.handleSubmit(async (values) => {
          const payload: Partial<Player> = {
            ...values,
            events: selectedEvents.join(", "),
            sport_class: values.sport_class || values.position || "",
            position: values.sport_class || values.position || "",
            slug: values.slug || toSlug(values.full_name ?? ""),
            profile_photo_url: selectedPlayerPhoto ?? values.profile_photo_url ?? null,
          };
          if (editing) await updateMutation.mutateAsync({ id: editing.id, payload });
          else await createMutation.mutateAsync(payload);
          resetForm();
        })}
      >
        {sectionTitle("Basic Profile")}
        <div className="col-span-full rounded border border-[#d4e8dc] p-3 md:col-span-1">
          <label className="mb-2 block text-xs font-semibold text-slate-600">1. Player photograph</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file, 640)
                .then((compressed) => setSelectedPlayerPhoto(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process player photo.";
                  showToast({ type: "error", message });
                });
            }}
          />
          {selectedPlayerPhoto ? (
            <img src={selectedPlayerPhoto} alt="Player preview" className="mt-3 h-28 w-28 rounded-full border object-cover object-[center_20%]" />
          ) : null}
        </div>
        <div className="grid gap-3 md:col-span-1">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">2. Full name *</label>
            <input className="w-full rounded border p-2" placeholder="Full name" {...form.register("full_name", { required: true })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">3. State represented *</label>
            <input className="w-full rounded border p-2" placeholder="State" {...form.register("state", { required: true })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">4. Club / academy</label>
            <input className="w-full rounded border p-2" placeholder="Club or academy (if applicable)" {...form.register("club")} />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">5. Nationality</label>
          <input className="w-full rounded border p-2" defaultValue="Nigeria" {...form.register("nationality")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">6. Sport class *</label>
          <select className="w-full rounded border p-2" {...form.register("sport_class", { required: true })}>
            <option value="">Select class</option>
            {["WH1", "WH2", "SL3", "SL4", "SU5", "SH6"].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">7. Dominant hand</label>
          <select className="w-full rounded border p-2" {...form.register("dominant_hand")}>
            <option value="">Select</option>
            <option value="Right">Right</option>
            <option value="Left">Left</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">8. Year started para badminton</label>
          <input className="w-full rounded border p-2" type="number" min={1980} max={2100} placeholder="e.g. 2018" {...form.register("year_started")} />
        </div>

        {sectionTitle("Playing Information")}
        <div className="col-span-full">
          <label className="mb-2 block text-xs font-semibold text-slate-600">9. Events</label>
          <div className="flex flex-wrap gap-3">
            {["Singles", "Doubles", "Mixed Doubles"].map((eventName) => (
              <label key={eventName} className="inline-flex items-center gap-2 rounded border border-[#d4e8dc] px-3 py-2 text-sm">
                <input type="checkbox" checked={selectedEvents.includes(eventName)} onChange={() => toggleEvent(eventName)} />
                {eventName}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">10. Doubles partner</label>
          <input className="w-full rounded border p-2" placeholder="Partner name (where applicable)" {...form.register("doubles_partner")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">11. National team status</label>
          <select className="w-full rounded border p-2" {...form.register("national_team_status")}>
            <option value="">Select</option>
            {["Active", "Reserve", "Former", "Prospect", "Not Applicable"].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">12. Current national ranking</label>
          <input className="w-full rounded border p-2" placeholder="e.g. 3" {...form.register("national_ranking")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">13. Current international ranking</label>
          <input className="w-full rounded border p-2" placeholder="Where applicable" {...form.register("international_ranking")} />
        </div>

        {sectionTitle("Career Statistics")}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">14. Matches played</label>
          <input className="w-full rounded border p-2" type="number" min={0} {...form.register("matches_played")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">15. Matches won</label>
          <input className="w-full rounded border p-2" type="number" min={0} {...form.register("matches_won")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">16. Matches lost</label>
          <input className="w-full rounded border p-2" type="number" min={0} {...form.register("matches_lost")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">17. Win percentage</label>
          <input className="w-full rounded border bg-slate-50 p-2" value={`${liveWinPct}%`} readOnly />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">18. Singles record</label>
          <input className="w-full rounded border p-2" placeholder="e.g. 12-4" {...form.register("singles_record")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">19. Doubles record</label>
          <input className="w-full rounded border p-2" placeholder="e.g. 8-3" {...form.register("doubles_record")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">20. Ranking points</label>
          <input className="w-full rounded border p-2" type="number" min={0} step="0.01" {...form.register("ranking_points")} />
        </div>
        <div className="col-span-full">
          <label className="mb-1 block text-xs font-semibold text-slate-600">21. Achievements</label>
          <textarea className="w-full rounded border p-2" rows={3} placeholder="Career achievements summary" {...form.register("achievements")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">22. Gold medals</label>
          <input className="w-full rounded border p-2" type="number" min={0} {...form.register("gold_medals")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">23. Silver medals</label>
          <input className="w-full rounded border p-2" type="number" min={0} {...form.register("silver_medals")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">24. Bronze medals</label>
          <input className="w-full rounded border p-2" type="number" min={0} {...form.register("bronze_medals")} />
        </div>
        <div className="col-span-full">
          <label className="mb-1 block text-xs font-semibold text-slate-600">25. Major championships / tournaments</label>
          <textarea className="w-full rounded border p-2" rows={2} placeholder="List major events" {...form.register("major_championships")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">26. Best national ranking</label>
          <input className="w-full rounded border p-2" {...form.register("best_national_ranking")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">27. Best international ranking</label>
          <input className="w-full rounded border p-2" {...form.register("best_international_ranking")} />
        </div>
        <div className="col-span-full">
          <label className="mb-1 block text-xs font-semibold text-slate-600">28. Notable achievements</label>
          <textarea className="w-full rounded border p-2" rows={3} {...form.register("notable_achievements")} />
        </div>

        {sectionTitle("Short Biography")}
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Contact email</label>
          <input type="email" className="w-full rounded border p-2" {...form.register("contact_email")} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Contact phone</label>
          <input className="w-full rounded border p-2" {...form.register("contact_phone")} />
        </div>
        <div className="col-span-full">
          <label className="mb-1 block text-xs font-semibold text-slate-600">50–100 word career description</label>
          <textarea
            className="w-full rounded border p-2"
            rows={4}
            maxLength={800}
            placeholder="A short 50–100 word description of the athlete's career and achievements"
            {...form.register("biography")}
          />
        </div>

        <div className="col-span-full flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("featured")} /> Featured player
          </label>
          <select className="rounded border p-2 text-sm" {...form.register("status")}>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="col-span-full flex flex-wrap gap-2">
          <button className="rounded bg-navy px-4 py-2 text-white" disabled={createMutation.isPending || updateMutation.isPending}>
            {editing ? "Update Player Profile" : "Register Player"}
          </button>
          {editing ? (
            <button type="button" className="rounded border px-4 py-2 text-sm" onClick={resetForm}>
              Cancel Edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {players.map((item) => (
          <article key={item.id} className="rounded-xl bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-slate-200">
                {item.profile_photo_url ? (
                  <img src={item.profile_photo_url} alt={item.full_name} className="h-full w-full object-cover object-top" />
                ) : null}
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{item.full_name}</h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      item.status === "published"
                        ? "bg-[#e8f5ee] text-[#006b3f]"
                        : item.status === "draft"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  {item.sport_class || item.position || "—"} · {item.state}
                  {item.club ? ` · ${item.club}` : ""}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {[item.events, item.national_team_status].filter(Boolean).join(" · ") || "No playing info yet"}
                </p>
                {item.contact_email || item.contact_phone ? (
                  <p className="mt-1 text-xs text-slate-500">
                    {[item.contact_email, item.contact_phone].filter(Boolean).join(" · ")}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(item)}>Edit</button>
              <button type="button" className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(item.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminTeamsPage() {
  const qc = useQueryClient();
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  const [editing, setEditing] = useState<Team | null>(null);
  const form = useForm<Partial<Team>>({ defaultValues: { name: "", coach: "", state: "", status: "published", featured: false } });
  useEffect(() => { if (editing) form.reset(editing); }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createTeam,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["teams"] });
      notifySuccess("Team");
    },
    onError: handleMutationError("Team", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Team> }) => updateTeam(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["teams"] });
      notifySuccess("Team", "updated");
    },
    onError: handleMutationError("Team", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteTeam,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["teams"] });
      notifySuccess("Team", "deleted");
    },
    onError: handleMutationError("Team", "delete"),
  });
  const seedTeamsMutation = useMutation({
    mutationFn: seedSampleTeams,
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ["teams"] });
      if (result.created > 0) {
        showToast({ type: "success", message: `${result.created} sample team${result.created === 1 ? "" : "s"} added.` });
      } else {
        showToast({ type: "info", message: "Sample teams already exist." });
      }
    },
    onError: handleMutationError("Sample teams", "save"),
  });

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy">Team Management</h1>
        <button
          type="button"
          disabled={seedTeamsMutation.isPending}
          onClick={() => void seedTeamsMutation.mutateAsync()}
          className="rounded bg-[#11a36b] px-4 py-2 text-sm font-bold text-white disabled:opacity-70"
        >
          {seedTeamsMutation.isPending ? "Seeding..." : "Seed Sample Teams"}
        </button>
      </div>
      <form className="mt-4 grid gap-3 rounded-xl bg-white p-4" onSubmit={form.handleSubmit(async (values) => {
        const payload = { ...values, slug: values.slug || toSlug(values.name ?? "") };
        if (editing) await updateMutation.mutateAsync({ id: editing.id, payload }); else await createMutation.mutateAsync(payload);
        setEditing(null);
        form.reset({ name: "", coach: "", state: "", status: "published", featured: false });
      })}>
        <input className="rounded border p-2" placeholder="Team Name" {...form.register("name")} />
        <div className="grid gap-2 md:grid-cols-3">
          <input className="rounded border p-2" placeholder="Coach" {...form.register("coach")} />
          <input className="rounded border p-2" placeholder="Assistant Coach" {...form.register("assistant_coach")} />
          <input className="rounded border p-2" placeholder="State" {...form.register("state")} />
        </div>
        <textarea className="rounded border p-2" placeholder="Description" {...form.register("description")} />
        <button className="rounded bg-navy px-4 py-2 text-white">{editing ? "Update Team" : "Create Team"}</button>
      </form>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {teams.map((item) => (
          <article key={item.id} className="rounded-xl bg-white p-4">
            <h3 className="font-semibold">{item.name}</h3>
            <p className="text-sm">{item.coach}</p>
            <div className="mt-2 flex gap-2">
              <button className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(item)}>Edit</button>
              <button className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(item.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminFixturesPage() {
  const qc = useQueryClient();
  const { data: fixtures = [] } = useQuery({ queryKey: ["fixtures"], queryFn: getFixtures });
  const { data: teams = [] } = useQuery({ queryKey: ["teams"], queryFn: getTeams });
  const [editing, setEditing] = useState<Fixture | null>(null);
  const form = useForm<Partial<Fixture>>({
    defaultValues: { competition: "", venue: "", kickoff_at: new Date().toISOString().slice(0, 16), match_status: "upcoming", home_score: 0, away_score: 0 },
  });
  useEffect(() => { if (editing) form.reset({ ...editing, kickoff_at: editing.kickoff_at.slice(0, 16) }); }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createFixture,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["fixtures"] });
      notifySuccess("Fixture");
    },
    onError: handleMutationError("Fixture", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Fixture> }) => updateFixture(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["fixtures"] });
      notifySuccess("Fixture", "updated");
    },
    onError: handleMutationError("Fixture", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteFixture,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["fixtures"] });
      notifySuccess("Fixture", "deleted");
    },
    onError: handleMutationError("Fixture", "delete"),
  });
  const seedTeamsMutation = useMutation({
    mutationFn: seedSampleTeams,
    onSuccess: (result) => {
      void qc.invalidateQueries({ queryKey: ["teams"] });
      if (result.created > 0) {
        showToast({ type: "success", message: `${result.created} sample team${result.created === 1 ? "" : "s"} added.` });
      } else {
        showToast({ type: "info", message: "Sample teams already exist." });
      }
    },
    onError: handleMutationError("Sample teams", "save"),
  });

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Fixture Management</h1>
      {teams.length === 0 ? (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          <p>No teams found. Create at least two teams in <Link to="/admin/teams" className="font-semibold underline">Admin &gt; Teams</Link> before creating or updating fixtures.</p>
          <button
            type="button"
            disabled={seedTeamsMutation.isPending}
            onClick={() => void seedTeamsMutation.mutateAsync()}
            className="mt-2 rounded bg-[#11a36b] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-70"
          >
            {seedTeamsMutation.isPending ? "Seeding..." : "Seed Sample Teams"}
          </button>
        </div>
      ) : null}
      <form className="mt-4 grid gap-3 rounded-xl bg-white p-4" onSubmit={form.handleSubmit(async (values) => {
        const homeTeamId = values.home_team_id || editing?.home_team_id || "";
        const awayTeamId = values.away_team_id || editing?.away_team_id || "";
        const payload: Partial<Fixture> = {
          ...values,
          home_team_id: homeTeamId,
          away_team_id: awayTeamId,
          slug: values.slug || editing?.slug || toSlug(`${values.competition}-${values.kickoff_at}`),
          status: values.status || editing?.status || "published",
          kickoff_at: values.kickoff_at ? new Date(values.kickoff_at).toISOString() : new Date().toISOString(),
          home_score: Number(values.home_score ?? 0),
          away_score: Number(values.away_score ?? 0),
        };
        if (editing) await updateMutation.mutateAsync({ id: editing.id, payload }); else await createMutation.mutateAsync(payload);
        setEditing(null);
        form.reset({ competition: "", venue: "", kickoff_at: new Date().toISOString().slice(0, 16), match_status: "upcoming", home_score: 0, away_score: 0 });
      })}>
        <input className="rounded border p-2" placeholder="Competition" {...form.register("competition", { required: true })} />
        <div className="grid gap-2 md:grid-cols-3">
          <select className="rounded border p-2" {...form.register("home_team_id", { required: true })} defaultValue="">
            <option value="" disabled>Home Team</option>
            {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
          <select className="rounded border p-2" {...form.register("away_team_id", { required: true })} defaultValue="">
            <option value="" disabled>Away Team</option>
            {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
          <input className="rounded border p-2" type="datetime-local" {...form.register("kickoff_at")} />
        </div>
        <div className="grid gap-2 md:grid-cols-4">
          <input className="rounded border p-2" placeholder="Venue" {...form.register("venue")} />
          <select className="rounded border p-2" {...form.register("match_status")}>
            <option value="upcoming">Upcoming</option><option value="live">Live</option><option value="finished">Finished</option><option value="postponed">Postponed</option><option value="cancelled">Cancelled</option>
          </select>
          <input className="rounded border p-2" type="number" placeholder="Home Score" {...form.register("home_score")} />
          <input className="rounded border p-2" type="number" placeholder="Away Score" {...form.register("away_score")} />
        </div>
        <button className="rounded bg-navy px-4 py-2 text-white">{editing ? "Update Fixture" : "Create Fixture"}</button>
      </form>
      <div className="mt-6 space-y-3">
        {fixtures.length === 0 ? (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">No fixtures yet. Create your first fixture above.</p>
        ) : fixtures.map((item) => (
          <article key={item.id} className="rounded-xl bg-white p-4">
            <h3 className="font-semibold">{item.competition}</h3>
            <p className="text-sm">{new Date(item.kickoff_at).toLocaleString()} · {item.match_status} · {item.home_score}:{item.away_score}</p>
            <div className="mt-2 flex gap-2">
              <button className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(item)}>Edit</button>
              <button className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(item.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminBoardMembersPage() {
  const qc = useQueryClient();
  const { data: members = [] } = useQuery({ queryKey: ["admin-board-members"], queryFn: getAllBoardMembers });
  const [editing, setEditing] = useState<BoardMember | null>(null);
  const [selectedMemberPhoto, setSelectedMemberPhoto] = useState<string | null>(null);
  const form = useForm<Partial<BoardMember>>({
    defaultValues: {
      full_name: "",
      position: "",
      bio: "",
      photo_url: "",
      sort_order: 0,
      status: "published",
      featured: false,
    },
  });

  useEffect(() => {
    if (editing) {
      form.reset(editing);
      setSelectedMemberPhoto(editing.photo_url ?? null);
    }
  }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createBoardMember,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-board-members"] });
      notifySuccess("Board member");
    },
    onError: handleMutationError("Board member", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<BoardMember> }) => updateBoardMember(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-board-members"] });
      notifySuccess("Board member", "updated");
    },
    onError: handleMutationError("Board member", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteBoardMember,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-board-members"] });
      notifySuccess("Board member", "deleted");
    },
    onError: handleMutationError("Board member", "delete"),
  });

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Board Members Management</h1>
      <form
        className="mt-4 grid gap-3 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          const payload: Partial<BoardMember> = {
            ...values,
            slug: values.slug || toSlug(values.full_name ?? ""),
            sort_order: Number(values.sort_order ?? 0),
            photo_url: selectedMemberPhoto ?? values.photo_url ?? null,
          };
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
          setEditing(null);
          setSelectedMemberPhoto(null);
          form.reset({ full_name: "", position: "", bio: "", photo_url: "", sort_order: 0, status: "published", featured: false });
        })}
      >
        <input className="rounded border p-2" placeholder="Full Name" {...form.register("full_name")} />
        <div className="grid gap-2 md:grid-cols-2">
          <input className="rounded border p-2" placeholder="Position" {...form.register("position")} />
          <input className="rounded border p-2" type="number" placeholder="Sort Order" {...form.register("sort_order")} />
        </div>
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Profile Picture</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                setSelectedMemberPhoto(typeof reader.result === "string" ? reader.result : null);
              };
              reader.readAsDataURL(file);
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">Choose a profile photo from your device.</p>
        </div>
        {selectedMemberPhoto ? (
          <img src={selectedMemberPhoto} alt="Profile preview" className="h-32 w-32 rounded-full border object-cover" />
        ) : null}
        <textarea className="rounded border p-2" rows={4} placeholder="Biography" {...form.register("bio")} />
        <button className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white">{editing ? "Update Member" : "Create Member"}</button>
      </form>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {members.map((member) => (
          <article key={member.id} className="rounded-xl bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-slate-200">
                {member.photo_url ? (
                  <img src={member.photo_url} alt={member.full_name} className="h-full w-full object-cover" />
                ) : null}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">{member.full_name}</h3>
                <p className="text-sm">{member.position}</p>
                <p className="mt-1 text-xs text-slate-500">Order: {member.sort_order}</p>
              </div>
            </div>
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(member)}>Edit</button>
              <button type="button" className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(member.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminSponsorsPage() {
  const qc = useQueryClient();
  const { data: sponsors = [] } = useQuery({ queryKey: ["admin-sponsors"], queryFn: getAllSponsors });
  const [editing, setEditing] = useState<Sponsor | null>(null);
  const [selectedLogo, setSelectedLogo] = useState<string | null>(null);
  const form = useForm<Partial<Sponsor>>({
    defaultValues: {
      title: "",
      summary: "",
      status: "published",
      featured: false,
    },
  });

  useEffect(() => {
    if (editing) {
      form.reset(editing);
      setSelectedLogo(editing.featured_image_url ?? null);
    }
  }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createSponsor,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-sponsors"] });
      void qc.invalidateQueries({ queryKey: ["sponsors"] });
      notifySuccess("Sponsor");
    },
    onError: handleMutationError("Sponsor", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Sponsor> }) => updateSponsor(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-sponsors"] });
      void qc.invalidateQueries({ queryKey: ["sponsors"] });
      notifySuccess("Sponsor", "updated");
    },
    onError: handleMutationError("Sponsor", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteSponsor,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-sponsors"] });
      void qc.invalidateQueries({ queryKey: ["sponsors"] });
      notifySuccess("Sponsor", "deleted");
    },
    onError: handleMutationError("Sponsor", "delete"),
  });

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Sponsors Management</h1>
      <p className="mt-1 text-sm text-slate-600">Upload sponsor logos to display on the homepage Sponsors &amp; Partners section.</p>
      <form
        className="mt-4 grid gap-3 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          const payload: Partial<Sponsor> = {
            title: values.title?.trim(),
            summary: values.summary?.trim() || "",
            featured_image_url: selectedLogo ?? values.featured_image_url ?? null,
            status: values.status ?? "published",
            featured: values.featured ?? false,
          };
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
          setEditing(null);
          setSelectedLogo(null);
          form.reset({ title: "", summary: "", status: "published", featured: false });
        })}
      >
        <input className="rounded border p-2" placeholder="Sponsor Name" {...form.register("title", { required: true })} />
        <input className="rounded border p-2" placeholder="Website URL (optional)" {...form.register("summary")} />
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Sponsor Logo</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file, 512)
                .then((compressed) => setSelectedLogo(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process logo image.";
                  showToast({ type: "error", message });
                });
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">Choose a logo image from your device. Recommended: transparent PNG on white background.</p>
        </div>
        {selectedLogo ? (
          <img src={selectedLogo} alt="Logo preview" className="h-20 w-auto max-w-full rounded border bg-[#f8fafc] p-2 object-contain" />
        ) : null}
        <button className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white">{editing ? "Update Sponsor" : "Add Sponsor"}</button>
      </form>

      <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {sponsors.map((sponsor) => (
          <article key={sponsor.id} className="rounded-xl bg-white p-4">
            <div className="flex h-24 items-center justify-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
              {sponsor.featured_image_url ? (
                <img src={sponsor.featured_image_url} alt={sponsor.title} className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-sm font-semibold text-[#004d2c]">{sponsor.title}</span>
              )}
            </div>
            <h3 className="mt-2 font-semibold">{sponsor.title}</h3>
            {sponsor.summary ? <p className="text-xs text-slate-500 truncate">{sponsor.summary}</p> : null}
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(sponsor)}>Edit</button>
              <button type="button" className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(sponsor.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminGalleryPage() {
  const qc = useQueryClient();
  const { data: galleries = [] } = useQuery({ queryKey: ["admin-galleries"], queryFn: getAllGalleries });
  const [editing, setEditing] = useState<Gallery | null>(null);
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [extraImages, setExtraImages] = useState<string[]>([]);
  const form = useForm<Partial<Gallery>>({
    defaultValues: {
      title: "",
      summary: "",
      category: "bento-large",
      status: "published",
      featured: true,
      published_at: new Date().toISOString().slice(0, 10),
    },
  });

  useEffect(() => {
    if (editing) {
      form.reset({
        ...editing,
        published_at: editing.published_at?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      });
      setCoverImage(editing.featured_image_url ?? null);
      setExtraImages(parseGalleryImages(editing.content));
    }
  }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createGallery,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-galleries"] });
      void qc.invalidateQueries({ queryKey: ["galleries"] });
      void qc.invalidateQueries({ queryKey: ["featured-galleries"] });
      notifySuccess("Gallery");
    },
    onError: handleMutationError("Gallery", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<Gallery> }) => updateGallery(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-galleries"] });
      void qc.invalidateQueries({ queryKey: ["galleries"] });
      void qc.invalidateQueries({ queryKey: ["featured-galleries"] });
      notifySuccess("Gallery", "updated");
    },
    onError: handleMutationError("Gallery", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteGallery,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-galleries"] });
      void qc.invalidateQueries({ queryKey: ["galleries"] });
      void qc.invalidateQueries({ queryKey: ["featured-galleries"] });
      notifySuccess("Gallery", "deleted");
    },
    onError: handleMutationError("Gallery", "delete"),
  });

  const resetForm = () => {
    setEditing(null);
    setCoverImage(null);
    setExtraImages([]);
    form.reset({
      title: "",
      summary: "",
      category: "bento-large",
      status: "published",
      featured: true,
      published_at: new Date().toISOString().slice(0, 10),
    });
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Gallery Management</h1>
      <p className="mt-1 text-sm text-slate-600">
        Upload gallery items for the homepage mosaic. Use layout slots to control tile size (large left, small middle, tall right).
      </p>
      <form
        className="mt-4 grid gap-3 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          if (!coverImage) {
            showToast({ type: "error", message: "Cover image is required." });
            return;
          }
          const payload: Partial<Gallery> = {
            title: values.title?.trim(),
            summary: values.summary?.trim() || "",
            category: values.category || "bento-large",
            featured_image_url: coverImage,
            content: JSON.stringify(extraImages),
            status: values.status ?? "published",
            featured: values.featured ?? true,
            published_at: values.published_at ? new Date(values.published_at).toISOString() : new Date().toISOString(),
          };
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
          resetForm();
        })}
      >
        <input className="rounded border p-2" placeholder="Gallery Title" {...form.register("title", { required: true })} />
        <input className="rounded border p-2" placeholder="Caption (e.g. Medal ceremony | Lagos 2026)" {...form.register("summary")} />
        <div className="grid gap-2 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Event Date</label>
            <input className="w-full rounded border p-2" type="date" {...form.register("published_at")} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Homepage Tile Layout</label>
            <select className="w-full rounded border p-2" {...form.register("category")}>
              <option value="bento-large">Large (left)</option>
              <option value="bento-small-top">Small top (middle)</option>
              <option value="bento-small-bottom">Small bottom (middle)</option>
              <option value="bento-tall">Tall (right)</option>
            </select>
          </div>
        </div>
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Cover Image</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file, 900)
                .then((compressed) => setCoverImage(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process image.";
                  showToast({ type: "error", message });
                });
            }}
          />
        </div>
        {coverImage ? <img src={coverImage} alt="Cover preview" className="h-40 w-full max-w-sm rounded border object-cover" /> : null}
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Additional Gallery Images (optional)</label>
          <input
            type="file"
            accept="image/*"
            multiple
            className="block w-full text-xs"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (!files.length) return;
              void Promise.all(files.map((file) => compressImageFile(file, 900)))
                .then((compressed) => setExtraImages((prev) => [...prev, ...compressed]))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process images.";
                  showToast({ type: "error", message });
                });
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">These images appear on the full gallery page when users click View Gallery.</p>
        </div>
        {extraImages.length ? (
          <div className="grid grid-cols-3 gap-2 md:grid-cols-4">
            {extraImages.map((image, index) => (
              <div key={`extra-${index}`} className="relative">
                <img src={image} alt={`Extra ${index + 1}`} className="h-20 w-full rounded border object-cover" />
                <button
                  type="button"
                  className="absolute right-1 top-1 rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
                  onClick={() => setExtraImages((prev) => prev.filter((_, idx) => idx !== index))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" {...form.register("featured")} />
          Show on homepage gallery mosaic
        </label>
        <button className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white">{editing ? "Update Gallery" : "Add Gallery"}</button>
        {editing ? (
          <button type="button" className="rounded border px-4 py-2 text-sm" onClick={resetForm}>
            Cancel Edit
          </button>
        ) : null}
      </form>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {galleries.map((gallery) => (
          <article key={gallery.id} className="rounded-xl bg-white p-4">
            <div className="h-36 overflow-hidden rounded-lg border">
              {gallery.featured_image_url ? (
                <img src={gallery.featured_image_url} alt={gallery.title} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full bg-slate-200" />
              )}
            </div>
            <h3 className="mt-2 font-semibold">{gallery.title}</h3>
            <p className="text-xs text-slate-500">{gallery.summary || "No caption"}</p>
            <p className="text-[11px] text-slate-400">Layout: {gallery.category}</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(gallery)}>Edit</button>
              <button type="button" className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(gallery.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminEventsPage() {
  const qc = useQueryClient();
  const { data: events = [] } = useQuery({ queryKey: ["admin-events"], queryFn: getAllEvents });
  const [editing, setEditing] = useState<FederationEvent | null>(null);
  const [posterImage, setPosterImage] = useState<string | null>(null);
  const form = useForm<Partial<FederationEvent>>({
    defaultValues: {
      title: "",
      summary: "",
      content: "",
      category: "EVENT",
      venue: "",
      organizer: "",
      registration_url: "",
      status: "published",
      featured: true,
      published_at: new Date().toISOString().slice(0, 16),
      event_end_at: "",
    },
  });

  useEffect(() => {
    if (editing) {
      form.reset({
        ...editing,
        published_at: editing.published_at?.slice(0, 16) ?? new Date().toISOString().slice(0, 16),
        event_end_at: editing.event_end_at?.slice(0, 16) ?? "",
      });
      setPosterImage(editing.featured_image_url ?? null);
    }
  }, [editing, form]);

  const createMutation = useMutation({
    mutationFn: createEvent,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-events"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: ["upcoming-events"] });
      notifySuccess("Event");
    },
    onError: handleMutationError("Event", "save"),
  });
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<FederationEvent> }) => updateEvent(id, payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-events"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: ["upcoming-events"] });
      notifySuccess("Event", "updated");
    },
    onError: handleMutationError("Event", "update"),
  });
  const deleteMutation = useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-events"] });
      void qc.invalidateQueries({ queryKey: ["events"] });
      void qc.invalidateQueries({ queryKey: ["upcoming-events"] });
      notifySuccess("Event", "deleted");
    },
    onError: handleMutationError("Event", "delete"),
  });

  const resetForm = () => {
    setEditing(null);
    setPosterImage(null);
    form.reset({
      title: "",
      summary: "",
      content: "",
      category: "EVENT",
      venue: "",
      organizer: "",
      registration_url: "",
      status: "published",
      featured: true,
      published_at: new Date().toISOString().slice(0, 16),
      event_end_at: "",
    });
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Events Management</h1>
      <p className="mt-1 text-sm text-slate-600">
        Manage federation events separately from match fixtures. Upload a poster, set organizer details, registration link, and countdown dates.
      </p>
      <form
        className="mt-4 grid gap-3 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          if (!posterImage) {
            showToast({ type: "error", message: "Event poster is required." });
            return;
          }
          const payload: Partial<FederationEvent> = {
            title: values.title?.trim(),
            summary: values.summary?.trim() || values.venue?.trim() || "",
            content: values.content?.trim() || "",
            category: values.category || "EVENT",
            featured_image_url: posterImage,
            venue: values.venue?.trim() || null,
            organizer: values.organizer?.trim() || null,
            registration_url: values.registration_url?.trim() || null,
            status: values.status ?? "published",
            featured: values.featured ?? true,
            published_at: values.published_at ? new Date(values.published_at).toISOString() : new Date().toISOString(),
            event_end_at: values.event_end_at ? new Date(values.event_end_at).toISOString() : null,
          };
          if (editing) {
            await updateMutation.mutateAsync({ id: editing.id, payload });
          } else {
            await createMutation.mutateAsync(payload);
          }
          resetForm();
        })}
      >
        <input className="rounded border p-2" placeholder="Event Title" {...form.register("title", { required: true })} />
        <div className="grid gap-2 md:grid-cols-2">
          <input className="rounded border p-2" placeholder="Venue" {...form.register("venue")} />
          <input className="rounded border p-2" placeholder="Organizer" {...form.register("organizer")} />
        </div>
        <input className="rounded border p-2" placeholder="Registration URL (https://...)" {...form.register("registration_url")} />
        <input className="rounded border p-2" placeholder="Short tagline (optional)" {...form.register("summary")} />
        <textarea className="min-h-28 rounded border p-2" placeholder="Event description" {...form.register("content")} />
        <div className="grid gap-2 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
            <select className="w-full rounded border p-2" {...form.register("category")}>
              <option value="EVENT">Event</option>
              <option value="COMPETITION">Competition</option>
              <option value="WORKSHOP">Workshop</option>
              <option value="TOURNAMENT">Tournament</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Start Date &amp; Time</label>
            <input className="w-full rounded border p-2" type="datetime-local" {...form.register("published_at", { required: true })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">End Date &amp; Time (optional)</label>
            <input className="w-full rounded border p-2" type="datetime-local" {...form.register("event_end_at")} />
          </div>
        </div>
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Event Poster</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file, 900)
                .then((compressed) => setPosterImage(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process poster image.";
                  showToast({ type: "error", message });
                });
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">Upload a promotional poster for the event listing and detail page.</p>
        </div>
        {posterImage ? (
          <img src={posterImage} alt="Poster preview" className="h-40 w-auto max-w-full rounded border object-cover" />
        ) : null}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...form.register("featured")} />
          Feature on homepage upcoming events
        </label>
        <button className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white">{editing ? "Update Event" : "Add Event"}</button>
        {editing ? (
          <button type="button" className="rounded border px-4 py-2 text-sm" onClick={resetForm}>
            Cancel Edit
          </button>
        ) : null}
      </form>

      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {events.map((event) => (
          <article key={event.id} className="rounded-xl bg-white p-4">
            <div className="h-36 overflow-hidden rounded-lg border">
              {event.featured_image_url ? (
                <img src={event.featured_image_url} alt={event.title} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center bg-slate-200 text-xs text-slate-500">No poster</div>
              )}
            </div>
            <h3 className="mt-2 font-semibold">{event.title}</h3>
            <p className="text-xs text-slate-500">{event.venue || "No venue"}</p>
            <p className="mt-1">
              <span className={`inline-flex rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${eventStatusBadgeClass(getEventTimingStatus(event))}`}>
                {eventStatusLabel(getEventTimingStatus(event))}
              </span>
            </p>
            <p className="text-[11px] text-slate-400">
              {event.published_at ? new Date(event.published_at).toLocaleString() : "No start date"}
              {event.event_end_at ? ` → ${new Date(event.event_end_at).toLocaleString()}` : ""}
            </p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="rounded bg-orange px-3 py-1 text-sm text-white" onClick={() => setEditing(event)}>Edit</button>
              <button type="button" className="rounded bg-red-600 px-3 py-1 text-sm text-white" onClick={() => void deleteMutation.mutateAsync(event.id)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </AdminLayout>
  );
}

function AdminPresidentPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["president"], queryFn: getPresidentMessage });
  const [selectedPresidentPhoto, setSelectedPresidentPhoto] = useState<string | null>(null);
  const form = useForm<Partial<PresidentMessage>>({
    defaultValues: { president_name: "", position: "", message: "", button_text: "About the President", button_link: "/president-message", status: "published", featured: true, slug: "president-message" },
  });
  useEffect(() => {
    if (data) {
      form.reset({
        ...data,
        button_text: data.button_text?.trim() || "About the President",
        button_link: data.button_link?.trim() || "/president-message",
      });
      setSelectedPresidentPhoto(data.photo_url ?? null);
    }
  }, [data, form]);
  const mutation = useMutation({
    mutationFn: upsertPresidentMessage,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["president"] });
      notifySuccess("President profile");
    },
    onError: handleMutationError("President profile", "save"),
  });
  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-[#0f172a]">About the President</h1>
      <p className="mt-1 text-sm text-slate-600">Manage the public leadership profile shown on the homepage and About the President page.</p>
      <form className="mt-4 grid gap-3 rounded-xl bg-white p-4" onSubmit={form.handleSubmit(async (values) => {
        await mutation.mutateAsync({
          president_name: values.president_name,
          position: values.position,
          message: values.message,
          button_text: values.button_text?.trim() || "About the President",
          button_link: values.button_link,
          status: values.status,
          featured: values.featured,
          slug: values.slug || "president-message",
          photo_url: selectedPresidentPhoto ?? values.photo_url ?? null,
        });
      })}>
        <input className="rounded border p-2" placeholder="President Name" {...form.register("president_name")} />
        <input className="rounded border p-2" placeholder="Position" {...form.register("position")} />
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">President Photo</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file)
                .then((compressed) => setSelectedPresidentPhoto(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process image.";
                  showToast({ type: "error", message });
                });
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">Choose the president&apos;s photo from your device.</p>
        </div>
        {selectedPresidentPhoto ? (
          <img src={selectedPresidentPhoto} alt="President preview" className="h-40 w-32 rounded border object-cover object-[center_20%]" />
        ) : null}
        <textarea className="rounded border p-2" placeholder="About / welcome message" rows={6} {...form.register("message")} />
        <div className="grid gap-2 md:grid-cols-2">
          <input className="rounded border p-2" placeholder="Button Text" {...form.register("button_text")} />
          <input className="rounded border p-2" placeholder="Button Link (default: /president-message)" {...form.register("button_link")} />
        </div>
        <button className="rounded bg-[#008751] px-4 py-2 text-white">Save President Profile</button>
      </form>
    </AdminLayout>
  );
}

function AdminSocialMediaPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const form = useForm({
    defaultValues: {
      facebook: "",
      twitter: "",
      instagram: "",
      youtube: "",
      linkedin: "",
    },
  });

  useEffect(() => {
    if (!data) return;
    form.reset({
      facebook: socialUrlToHandle("facebook", data.facebook_url),
      twitter: socialUrlToHandle("twitter", data.twitter_url),
      instagram: socialUrlToHandle("instagram", data.instagram_url),
      youtube: socialUrlToHandle("youtube", data.youtube_url),
      linkedin: socialUrlToHandle("linkedin", data.linkedin_url),
    });
  }, [data, form]);

  const mutation = useMutation({
    mutationFn: upsertSettings,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      notifySuccess("Social media links");
    },
    onError: handleMutationError("Social media links", "save"),
  });

  const socialFields = [
    { key: "facebook" as const, label: "Facebook", placeholder: "e.g. nigeriaparabadminton or @nigeriaparabadminton" },
    { key: "twitter" as const, label: "X (Twitter)", placeholder: "e.g. nigeriaparabadminton or @nigeriaparabadminton" },
    { key: "instagram" as const, label: "Instagram", placeholder: "e.g. nigeriaparabadminton or @nigeriaparabadminton" },
    { key: "youtube" as const, label: "YouTube", placeholder: "e.g. @NigeriaParabadminton or channel URL" },
    { key: "linkedin" as const, label: "LinkedIn", placeholder: "e.g. nigeria-parabadminton or company page URL" },
  ];

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Social Media</h1>
      <p className="mt-1 text-sm text-slate-600">
        Add your social media handles or full profile URLs. Handles appear as icons in the top announcement bar.
      </p>
      <form
        className="mt-4 grid gap-4 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          await mutation.mutateAsync({
            facebook_url: normalizeSocialUrl("facebook", values.facebook),
            twitter_url: normalizeSocialUrl("twitter", values.twitter),
            instagram_url: normalizeSocialUrl("instagram", values.instagram),
            youtube_url: normalizeSocialUrl("youtube", values.youtube),
            linkedin_url: normalizeSocialUrl("linkedin", values.linkedin),
            slug: data?.slug ?? "website-settings",
            status: data?.status ?? "published",
            featured: data?.featured ?? true,
          });
        })}
      >
        {socialFields.map((field) => (
          <div key={field.key}>
            <label className="mb-1 block text-xs font-semibold text-slate-600">{field.label}</label>
            <input className="w-full rounded border p-2" placeholder={field.placeholder} {...form.register(field.key)} />
          </div>
        ))}
        <p className="text-xs text-slate-500">Leave a field blank to hide that icon from the website header.</p>
        <button className="rounded bg-navy px-4 py-2 text-white">Save Social Links</button>
      </form>
    </AdminLayout>
  );
}

function AdminFooterPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const [quickLinks, setQuickLinks] = useState<FooterQuickLink[]>([
    { label: "Home", url: "/" },
    { label: "News", url: "/news" },
    { label: "Fixtures", url: "/fixtures" },
    { label: "Standings", url: "/standings" },
  ]);
  const form = useForm<Partial<SiteSetting>>({
    defaultValues: {
      footer_about_text: "",
      footer_text: "",
      address: "",
      phone: "",
      email: "",
      slug: "website-settings",
      status: "published",
      featured: true,
    },
  });

  useEffect(() => {
    if (!data) return;
    form.reset({
      footer_about_text:
        data.footer_about_text ??
        (data.footer_text && !data.footer_text.trim().startsWith("©") ? data.footer_text : ""),
      footer_text: data.footer_text?.trim().startsWith("©") ? data.footer_text : "",
      address: data.address ?? "",
      phone: data.phone ?? "",
      email: data.email ?? "",
      slug: data.slug ?? "website-settings",
      status: data.status,
      featured: data.featured,
    });
    setQuickLinks(parseFooterQuickLinks(data.footer_quick_links));
  }, [data, form]);

  const mutation = useMutation({
    mutationFn: upsertSettings,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      notifySuccess("Footer content");
    },
    onError: handleMutationError("Footer content", "save"),
  });

  const addQuickLink = () => setQuickLinks((prev) => [...prev, { label: "", url: "" }]);
  const updateQuickLink = (index: number, field: keyof FooterQuickLink, value: string) => {
    setQuickLinks((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  };
  const removeQuickLink = (index: number) => {
    setQuickLinks((prev) => prev.filter((_, idx) => idx !== index));
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Footer Content</h1>
      <p className="mt-1 text-sm text-slate-600">Update the About Us, Quick Links, Contact, and copyright text shown in the site footer.</p>
      <form
        className="mt-4 grid gap-4 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          const validLinks = quickLinks.filter((link) => link.label.trim() && link.url.trim());
          await mutation.mutateAsync({
            footer_about_text: values.footer_about_text?.trim() || null,
            footer_text: values.footer_text?.trim() || null,
            footer_quick_links: JSON.stringify(validLinks.length ? validLinks : parseFooterQuickLinks(null)),
            address: values.address?.trim() || null,
            phone: values.phone?.trim() || null,
            email: values.email?.trim() || null,
            slug: values.slug || "website-settings",
            status: values.status,
            featured: values.featured,
          });
        })}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">About Us</label>
          <textarea className="w-full rounded border p-2" rows={4} placeholder="About the federation..." {...form.register("footer_about_text")} />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-600">Quick Links</label>
            <button type="button" className="rounded bg-[#1f5fab] px-3 py-1 text-xs font-bold text-white" onClick={addQuickLink}>
              Add Link
            </button>
          </div>
          <div className="space-y-2">
            {quickLinks.map((link, index) => (
              <div key={`footer-link-${index}`} className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                <input
                  className="rounded border p-2"
                  placeholder="Link label"
                  value={link.label}
                  onChange={(e) => updateQuickLink(index, "label", e.target.value)}
                />
                <input
                  className="rounded border p-2"
                  placeholder="URL (e.g. /news or https://...)"
                  value={link.url}
                  onChange={(e) => updateQuickLink(index, "url", e.target.value)}
                />
                <button type="button" className="rounded bg-red-600 px-3 py-2 text-xs font-bold text-white" onClick={() => removeQuickLink(index)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
            <textarea className="w-full rounded border p-2" rows={3} placeholder="Federation address" {...form.register("address")} />
          </div>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
              <input className="w-full rounded border p-2" placeholder="Phone number" {...form.register("phone")} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
              <input className="w-full rounded border p-2" type="email" placeholder="Contact email" {...form.register("email")} />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Copyright Text</label>
          <input
            className="w-full rounded border p-2"
            placeholder="Leave blank to use default: © YEAR Website Name. All Rights Reserved."
            {...form.register("footer_text")}
          />
        </div>

        <button className="rounded bg-navy px-4 py-2 text-white">Save Footer</button>
      </form>
    </AdminLayout>
  );
}

function AdminSeoPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const [ogImagePreview, setOgImagePreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
  const form = useForm<Partial<SiteSetting>>({
    defaultValues: {
      seo_title: "",
      seo_description: "",
      seo_keywords: "",
      seo_og_image_url: "",
      seo_canonical_url: "",
      seo_robots: "index, follow",
      favicon_url: "",
      slug: "website-settings",
      status: "published",
      featured: true,
    },
  });

  useEffect(() => {
    if (!data) return;
    form.reset({
      seo_title: data.seo_title ?? "",
      seo_description: data.seo_description ?? "",
      seo_keywords: data.seo_keywords ?? "",
      seo_og_image_url: data.seo_og_image_url ?? "",
      seo_canonical_url: data.seo_canonical_url ?? "",
      seo_robots: data.seo_robots ?? "index, follow",
      favicon_url: data.favicon_url ?? "",
      slug: data.slug ?? "website-settings",
      status: data.status ?? "published",
      featured: data.featured ?? true,
    });
    setOgImagePreview(data.seo_og_image_url ?? null);
    setFaviconPreview(data.favicon_url ?? null);
  }, [data, form]);

  const mutation = useMutation({
    mutationFn: upsertSettings,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      notifySuccess("SEO settings");
    },
    onError: handleMutationError("SEO settings", "save"),
  });

  const titleValue = form.watch("seo_title") || "";
  const descriptionValue = form.watch("seo_description") || "";

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">SEO Metadata</h1>
      <p className="mt-1 text-sm text-slate-600">
        Control how the site appears in Google, Bing, and social media previews (title, description, keywords, Open Graph image).
      </p>
      <form
        className="mt-4 grid gap-4 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          await mutation.mutateAsync({
            seo_title: values.seo_title?.trim() || null,
            seo_description: values.seo_description?.trim() || null,
            seo_keywords: values.seo_keywords?.trim() || null,
            seo_og_image_url: (ogImagePreview ?? values.seo_og_image_url)?.trim() || null,
            seo_canonical_url: values.seo_canonical_url?.trim() || null,
            seo_robots: values.seo_robots?.trim() || "index, follow",
            favicon_url: (faviconPreview ?? values.favicon_url)?.trim() || null,
            slug: values.slug || "website-settings",
            status: values.status ?? "published",
            featured: values.featured ?? true,
          });
        })}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">SEO Title</label>
          <input
            className="w-full rounded border p-2"
            maxLength={70}
            placeholder="Nigeria Parabadminton Federation"
            {...form.register("seo_title")}
          />
          <p className="mt-1 text-xs text-slate-500">{titleValue.length}/70 characters · appears in browser tabs and search results</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Meta Description</label>
          <textarea
            className="w-full rounded border p-2"
            rows={3}
            maxLength={160}
            placeholder="Official website of the Nigeria Parabadminton Federation — news, fixtures, teams, and more."
            {...form.register("seo_description")}
          />
          <p className="mt-1 text-xs text-slate-500">{descriptionValue.length}/160 characters · Google snippet text</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Keywords</label>
          <input
            className="w-full rounded border p-2"
            placeholder="nigeria para badminton, NPBF, para badminton fixtures, nigeria parabadminton federation"
            {...form.register("seo_keywords")}
          />
          <p className="mt-1 text-xs text-slate-500">Comma-separated keywords related to the federation</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Canonical Site URL</label>
          <input
            className="w-full rounded border p-2"
            placeholder="https://your-domain.com"
            {...form.register("seo_canonical_url")}
          />
          <p className="mt-1 text-xs text-slate-500">Preferred public domain (no trailing slash). Used for canonical and Open Graph URLs.</p>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Robots Directive</label>
          <select className="w-full rounded border p-2" {...form.register("seo_robots")}>
            <option value="index, follow">Index, Follow (recommended)</option>
            <option value="noindex, follow">Noindex, Follow</option>
            <option value="index, nofollow">Index, Nofollow</option>
            <option value="noindex, nofollow">Noindex, Nofollow</option>
          </select>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Open Graph Image URL</label>
            <input
              className="w-full rounded border p-2"
              placeholder="https://.../share-image.jpg"
              value={ogImagePreview?.startsWith("data:") ? "" : (ogImagePreview ?? "")}
              onChange={(e) => {
                setOgImagePreview(e.target.value);
                form.setValue("seo_og_image_url", e.target.value);
              }}
            />
            <input
              type="file"
              accept="image/*"
              className="mt-2 w-full text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void compressImageFile(file, 1200).then((dataUrl) => {
                  setOgImagePreview(dataUrl);
                  form.setValue("seo_og_image_url", dataUrl);
                });
              }}
            />
            <p className="mt-1 text-xs text-slate-500">
              Prefer a public https image URL (1200×630 recommended) so Facebook/X/Google can fetch it.
            </p>
            {ogImagePreview ? (
              <img src={ogImagePreview} alt="OG preview" className="mt-2 h-28 w-full rounded border object-cover" />
            ) : null}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Favicon</label>
            <input
              className="w-full rounded border p-2"
              placeholder="https://.../favicon.png or leave blank for logo"
              value={faviconPreview?.startsWith("data:") ? "" : (faviconPreview ?? "")}
              onChange={(e) => {
                setFaviconPreview(e.target.value);
                form.setValue("favicon_url", e.target.value);
              }}
            />
            <input
              type="file"
              accept="image/*"
              className="mt-2 w-full text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                void compressImageFile(file, 128).then((dataUrl) => {
                  setFaviconPreview(dataUrl);
                  form.setValue("favicon_url", dataUrl);
                });
              }}
            />
            {faviconPreview ? (
              <img src={faviconPreview} alt="Favicon preview" className="mt-2 h-12 w-12 rounded border object-contain" />
            ) : null}
          </div>
        </div>

        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          <p className="font-semibold text-[#0f172a]">Search preview</p>
          <p className="mt-2 text-[#1a0dab]">{titleValue || "Nigeria Parabadminton Federation"}</p>
          <p className="text-xs text-[#006621]">{form.watch("seo_canonical_url") || "https://your-domain.com"}</p>
          <p className="mt-1 text-slate-600">{descriptionValue || "Your meta description will appear here."}</p>
        </div>

        <button className="rounded bg-navy px-4 py-2 text-white" disabled={mutation.isPending}>
          {mutation.isPending ? "Saving..." : "Save SEO Settings"}
        </button>
      </form>
    </AdminLayout>
  );
}

function AdminSettingsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const form = useForm<Partial<SiteSetting>>({
    defaultValues: {
      website_name: "Nigeria Parabadminton Federation",
      primary_color: "#008751",
      secondary_color: "#004D2C",
      status: "published",
      featured: true,
      slug: "website-settings",
    },
  });
  useEffect(() => { if (data) form.reset(data); }, [data, form]);

  const mutation = useMutation({
    mutationFn: upsertSettings,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      notifySuccess("Website settings");
    },
    onError: handleMutationError("Website settings", "save"),
  });
  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Website Settings</h1>
      <form className="mt-4 grid gap-3 rounded-xl bg-white p-4" onSubmit={form.handleSubmit(async (values) => {
        await mutation.mutateAsync({
          website_name: values.website_name,
          primary_color: values.primary_color,
          secondary_color: values.secondary_color,
          slug: values.slug || "website-settings",
          status: values.status,
          featured: values.featured,
        });
      })}>
        <input className="rounded border p-2" placeholder="Website Name" {...form.register("website_name")} />
        <div className="grid gap-2 md:grid-cols-2">
          <input className="rounded border p-2" placeholder="Primary Color" {...form.register("primary_color")} />
          <input className="rounded border p-2" placeholder="Secondary Color" {...form.register("secondary_color")} />
        </div>
        <p className="text-xs text-slate-500">Footer content is managed in Admin &gt; Footer. SEO metadata is managed in Admin &gt; SEO.</p>
        <p className="text-xs text-slate-500">Change your login password in Admin &gt; Account.</p>
        <button className="rounded bg-navy px-4 py-2 text-white">Save Settings</button>
      </form>
    </AdminLayout>
  );
}

function AdminAccountPage() {
  const { changePassword } = useAuth();
  const form = useForm<{ currentPassword: string; newPassword: string; confirmPassword: string }>({
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <AdminLayout>
      <h1 className="text-2xl font-bold text-navy">Account</h1>
      <p className="mt-1 text-sm text-slate-600">
        Signed in as <span className="font-semibold">{ADMIN_LOGIN_EMAIL}</span>. Update your admin password below.
      </p>
      <form
        className="mt-4 grid max-w-md gap-3 rounded-xl bg-white p-4"
        onSubmit={form.handleSubmit(async (values) => {
          setFeedback(null);
          setError(null);
          if (values.newPassword !== values.confirmPassword) {
            setError("New password and confirmation do not match.");
            return;
          }
          setSaving(true);
          try {
            await changePassword(values.currentPassword, values.newPassword);
            form.reset({ currentPassword: "", newPassword: "", confirmPassword: "" });
            setFeedback("Password updated successfully.");
            showToast({ type: "success", message: "Password updated successfully." });
          } catch (err) {
            const message = err instanceof Error ? err.message : "Could not update password.";
            setError(message);
            showToast({ type: "error", message });
          } finally {
            setSaving(false);
          }
        })}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Current password</label>
          <input
            className="w-full rounded border p-2"
            type="password"
            autoComplete="current-password"
            {...form.register("currentPassword", { required: true })}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">New password</label>
          <input
            className="w-full rounded border p-2"
            type="password"
            autoComplete="new-password"
            {...form.register("newPassword", { required: true, minLength: 8 })}
          />
          <p className="mt-1 text-[11px] text-slate-500">Minimum 8 characters.</p>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Confirm new password</label>
          <input
            className="w-full rounded border p-2"
            type="password"
            autoComplete="new-password"
            {...form.register("confirmPassword", { required: true, minLength: 8 })}
          />
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        {feedback ? <p className="text-sm text-emerald-700">{feedback}</p> : null}
        <button className="rounded bg-navy px-4 py-2 text-white" disabled={saving}>
          {saving ? "Updating..." : "Change Password"}
        </button>
      </form>
    </AdminLayout>
  );
}

function AdminHomepageCmsPage() {
  const qc = useQueryClient();
  const { data: settings } = useQuery({ queryKey: ["settings"], queryFn: getSettings });
  const { data: slides = [] } = useQuery({ queryKey: ["hero-slides"], queryFn: getHeroSlides });
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [selectedSlideImage, setSelectedSlideImage] = useState<string | null>(null);
  const [selectedLogoImage, setSelectedLogoImage] = useState<string | null>(null);
  const [sectionOrder, setSectionOrder] = useState<string[]>([
    "heroArea",
    "galleryPanel",
    "upcomingEvents",
    "presidentAndNews",
    "fixturesStrip",
    "leagueTablePanel",
    "featuredPlayers",
  ]);
  const [draggingSection, setDraggingSection] = useState<string | null>(null);
  const [visibility, setVisibility] = useState({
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
  });
  const [blockWidths, setBlockWidths] = useState({
    leagueTablePanel: "full",
    sponsorsPanel: "full",
  });

  const settingsForm = useForm<Partial<SiteSetting>>({
    defaultValues: {
      website_name: "Nigeria Parabadminton Federation",
      announcement_text: "",
      logo_url: "",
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
          "galleryPanel",
          "upcomingEvents",
          "presidentAndNews",
          "fixturesStrip",
          "leagueTablePanel",
          "featuredPlayers",
        ],
      }),
      slug: "website-settings",
      status: "published",
      featured: true,
    },
  });
  const slideForm = useForm<Partial<HeroSlide>>({
    defaultValues: {
      title: "",
      summary: "",
      category: "Featured",
      author: "NPBF Media",
      content: "",
      status: "published",
      featured: false,
    },
  });

  useEffect(() => {
    if (settings) {
      settingsForm.reset(settings);
      setSelectedLogoImage(settings.logo_url ?? null);
      try {
        const layout = JSON.parse(settings.homepage_layout ?? "{}") as Record<string, unknown>;
        if (Array.isArray(layout.sectionOrder)) {
          const keys = (layout.sectionOrder as string[]).filter(
            (key) => key !== "sponsorsPanel" && key !== "footer" && key !== "heroArea" && key !== "galleryPanel",
          );
          setSectionOrder(["heroArea", "galleryPanel", ...keys]);
        }
        setVisibility({
          showHeroArea: typeof layout.showHeroArea === "boolean" ? layout.showHeroArea : true,
          showUpcomingEvents: typeof layout.showUpcomingEvents === "boolean" ? layout.showUpcomingEvents : true,
          showLeagueTablePanel: typeof layout.showLeagueTablePanel === "boolean" ? layout.showLeagueTablePanel : true,
          showSponsorsPanel: typeof layout.showSponsorsPanel === "boolean" ? layout.showSponsorsPanel : true,
          showFixturesStrip: typeof layout.showFixturesStrip === "boolean" ? layout.showFixturesStrip : true,
          showPresidentSection: typeof layout.showPresidentSection === "boolean" ? layout.showPresidentSection : true,
          showLatestNews: typeof layout.showLatestNews === "boolean" ? layout.showLatestNews : true,
          showFeaturedPlayers: typeof layout.showFeaturedPlayers === "boolean" ? layout.showFeaturedPlayers : true,
          showGalleryPanel: typeof layout.showGalleryPanel === "boolean" ? layout.showGalleryPanel : true,
          showFooter: typeof layout.showFooter === "boolean" ? layout.showFooter : true,
        });
        const parsedWidths = (layout.blockWidths ?? {}) as Record<string, string>;
        setBlockWidths({
          leagueTablePanel: parsedWidths.leagueTablePanel === "half" ? "half" : "full",
          sponsorsPanel: parsedWidths.sponsorsPanel === "half" ? "half" : "full",
        });
      } catch {
        // keep defaults
      }
    }
  }, [settings, settingsForm]);
  useEffect(() => {
    if (editingSlide) {
      slideForm.reset(editingSlide);
      setSelectedSlideImage(editingSlide.featured_image_url ?? null);
    }
  }, [editingSlide, slideForm]);

  const syncSlideToNews = async (slidePayload: Partial<HeroSlide>) => {
    const slug = slidePayload.slug ?? toSlug(slidePayload.title ?? "");
    const title = slidePayload.title?.trim();
    if (!slug || !title) return;

    const newsPayload: Partial<News> = {
      slug,
      title,
      summary: slidePayload.summary ?? "",
      content: slidePayload.content ?? slidePayload.summary ?? "",
      category: slidePayload.category ?? "Featured",
      featured_image_url: slidePayload.featured_image_url ?? null,
      author: slidePayload.author ?? "NPBF Media",
      status: slidePayload.status ?? "published",
      featured: slidePayload.featured ?? false,
      published_at: slidePayload.published_at ?? new Date().toISOString(),
    };

    const existingNews = await getAllNews();
    const matched = existingNews.find((item) => item.slug === slug);
    if (matched) {
      await updateNews(matched.id, newsPayload);
    } else {
      await createNews(newsPayload);
    }
    await qc.invalidateQueries({ queryKey: ["news"] });
    await qc.invalidateQueries({ queryKey: ["admin-news"] });
  };

  const settingsMutation = useMutation({
    mutationFn: upsertSettings,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["settings"] });
      notifySuccess("Homepage settings");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to save homepage settings.";
      notifyError("Homepage settings", "save", message);
    },
  });
  const createSlideMutation = useMutation({
    mutationFn: async (payload: Partial<HeroSlide>) => {
      await syncSlideToNews(payload);
      return createHeroSlide(payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["hero-slides"] });
      notifySuccess("Slide");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to save slide.";
      notifyError("Slide", "save", message);
    },
  });
  const updateSlideMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Partial<HeroSlide> }) => {
      await syncSlideToNews(payload);
      return updateHeroSlide(id, payload);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["hero-slides"] });
      notifySuccess("Slide", "updated");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to update slide.";
      notifyError("Slide", "update", message);
    },
  });
  const deleteSlideMutation = useMutation({
    mutationFn: deleteHeroSlide,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["hero-slides"] });
      notifySuccess("Slide", "deleted");
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message : "Failed to delete slide.";
      notifyError("Slide", "delete", message);
    },
  });

  return (
    <AdminLayout>
      <h1 className="text-xl font-black text-[#0f172a]">Homepage CMS</h1>
      <p className="mt-1 text-sm text-slate-600">Control announcement, branding, section visibility and hero slider from this screen.</p>

      <form
        className="mt-4 grid gap-3 rounded-xl border bg-white p-4"
        onSubmit={settingsForm.handleSubmit(async (values) => {
          const pinnedOrder = [
            "heroArea",
            "galleryPanel",
            ...sectionOrder.filter((key) => key !== "heroArea" && key !== "galleryPanel"),
          ];
          const homepageLayoutWithWidths = JSON.stringify({ ...visibility, sectionOrder: pinnedOrder, blockWidths });
          await settingsMutation.mutateAsync({
            website_name: values.website_name,
            announcement_text: values.announcement_text,
            logo_url: selectedLogoImage ?? values.logo_url ?? null,
            homepage_layout: homepageLayoutWithWidths,
            slug: values.slug || "website-settings",
            status: values.status,
            featured: values.featured,
          });
        })}
      >
        <h2 className="font-bold text-[#0f172a]">Branding and Announcement</h2>
        <input className="rounded border p-2" placeholder="Website Name" {...settingsForm.register("website_name")} />
        <input className="rounded border p-2" placeholder="Announcement Text" {...settingsForm.register("announcement_text")} />
        <div className="rounded border p-2">
          <label className="mb-2 block text-xs font-semibold text-slate-600">Site Logo File</label>
          <input
            type="file"
            accept="image/*"
            className="block w-full text-xs"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              void compressImageFile(file, 512)
                .then((compressed) => setSelectedLogoImage(compressed))
                .catch((error: unknown) => {
                  const message = error instanceof Error ? error.message : "Could not process logo image.";
                  showToast({ type: "error", message });
                });
            }}
          />
          <p className="mt-1 text-[11px] text-slate-500">Choose logo image from your device.</p>
        </div>
        {selectedLogoImage && (
          <img src={selectedLogoImage} alt="Logo preview" className="h-16 w-auto rounded border p-1" />
        )}
        <p className="text-xs text-slate-500">Social media handles are managed in Admin &gt; Social Media.</p>
        <div className="rounded border p-3">
          <p className="mb-2 text-xs font-bold uppercase text-[#0f172a]">Visual Homepage Builder (Drag & Drop)</p>
          <p className="mb-3 text-xs text-slate-500">
            Hero and Gallery stay fixed at the top. Sponsors & Footer stay fixed at the bottom.
          </p>
          <div className="space-y-2">
            {sectionOrder.filter((section) => section !== "sponsorsPanel" && section !== "footer").map((section) => {
              const pinned = section === "heroArea" || section === "galleryPanel";
              return (
              <div
                key={section}
                draggable={!pinned}
                onDragStart={() => {
                  if (pinned) return;
                  setDraggingSection(section);
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (pinned || !draggingSection || draggingSection === section) return;
                  if (draggingSection === "heroArea" || draggingSection === "galleryPanel") return;
                  const next = [...sectionOrder];
                  const from = next.indexOf(draggingSection);
                  const to = next.indexOf(section);
                  if (from < 0 || to < 0) return;
                  next.splice(from, 1);
                  next.splice(to, 0, draggingSection);
                  const rest = next.filter((key) => key !== "heroArea" && key !== "galleryPanel");
                  setSectionOrder(["heroArea", "galleryPanel", ...rest]);
                  setDraggingSection(null);
                }}
                className={`flex items-center justify-between rounded border px-3 py-2 text-sm ${
                  pinned ? "cursor-default bg-[#e8f5ee]" : "cursor-move bg-[#f7f9fd]"
                }`}
              >
                <span>
                  {section === "heroArea" && "Hero Banner"}
                  {section === "upcomingEvents" && "Upcoming Events"}
                  {section === "leagueTablePanel" && "League Table"}
                  {section === "fixturesStrip" && "Fixture/Score Strip"}
                  {section === "presidentAndNews" && "President + Latest News"}
                  {section === "featuredPlayers" && "National Players"}
                  {section === "galleryPanel" && "Photo Gallery"}
                </span>
                <span className="text-xs text-slate-500">{pinned ? "Fixed" : "Drag"}</span>
              </div>
              );
            })}
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showHeroArea} onChange={(e) => setVisibility((v) => ({ ...v, showHeroArea: e.target.checked }))} /> Show Hero Banner</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showUpcomingEvents} onChange={(e) => setVisibility((v) => ({ ...v, showUpcomingEvents: e.target.checked }))} /> Show Upcoming Events</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showLeagueTablePanel} onChange={(e) => setVisibility((v) => ({ ...v, showLeagueTablePanel: e.target.checked }))} /> Show League Table</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showSponsorsPanel} onChange={(e) => setVisibility((v) => ({ ...v, showSponsorsPanel: e.target.checked }))} /> Show Sponsors Panel</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showFixturesStrip} onChange={(e) => setVisibility((v) => ({ ...v, showFixturesStrip: e.target.checked }))} /> Show Fixture Strip</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showPresidentSection} onChange={(e) => setVisibility((v) => ({ ...v, showPresidentSection: e.target.checked }))} /> Show President Section</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showLatestNews} onChange={(e) => setVisibility((v) => ({ ...v, showLatestNews: e.target.checked }))} /> Show Latest News</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showFeaturedPlayers} onChange={(e) => setVisibility((v) => ({ ...v, showFeaturedPlayers: e.target.checked }))} /> Show National Players</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showGalleryPanel} onChange={(e) => setVisibility((v) => ({ ...v, showGalleryPanel: e.target.checked }))} /> Show Photo Gallery</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={visibility.showFooter} onChange={(e) => setVisibility((v) => ({ ...v, showFooter: e.target.checked }))} /> Show Footer + Newsletter</label>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <label className="text-xs">
              <span className="mb-1 block font-semibold">League Table Width</span>
              <select
                className="w-full rounded border p-2 text-xs"
                value={blockWidths.leagueTablePanel}
                onChange={(e) => setBlockWidths((v) => ({ ...v, leagueTablePanel: e.target.value as "full" | "half" }))}
              >
                <option value="full">Full Width</option>
                <option value="half">Half Width</option>
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-1 block font-semibold">Sponsors Width</span>
              <select
                className="w-full rounded border p-2 text-xs"
                value={blockWidths.sponsorsPanel}
                onChange={(e) => setBlockWidths((v) => ({ ...v, sponsorsPanel: e.target.value as "full" | "half" }))}
              >
                <option value="full">Full Width</option>
                <option value="half">Half Width</option>
              </select>
            </label>
          </div>
        </div>
        <button type="submit" disabled={settingsMutation.isPending} className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white disabled:opacity-70">
          {settingsMutation.isPending ? "Saving..." : "Save Homepage Settings"}
        </button>
      </form>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.2fr_1fr]">
        <div className="rounded-xl border bg-white p-4">
          <h2 className="mb-3 font-bold text-[#0f172a]">Hero Slides</h2>
          <div className="space-y-2">
            {slides.map((slide) => (
              <div key={slide.id} className="flex items-center justify-between rounded border p-3">
                <div>
                  <p className="font-semibold">{slide.title}</p>
                  <p className="text-xs text-slate-500">{slide.category} · {slide.status}</p>
                </div>
                <div className="space-x-2">
                  <button type="button" className="text-xs text-[#1f5fab]" onClick={() => setEditingSlide(slide)}>Edit</button>
                  <button type="button" className="text-xs text-red-600" onClick={() => void deleteSlideMutation.mutateAsync(slide.id)}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </div>
        <form
          className="grid gap-3 rounded-xl border bg-white p-4"
          onSubmit={slideForm.handleSubmit(async (values) => {
            const payload = {
              ...values,
              slug: values.slug || toSlug(values.title ?? ""),
              published_at: new Date().toISOString(),
              featured_image_url: selectedSlideImage ?? values.featured_image_url ?? null,
            };
            if (editingSlide) {
              await updateSlideMutation.mutateAsync({ id: editingSlide.id, payload });
            } else {
              await createSlideMutation.mutateAsync(payload);
            }
            setEditingSlide(null);
            setSelectedSlideImage(null);
            slideForm.reset({ title: "", summary: "", category: "Featured", author: "NPBF Media", content: "", status: "published", featured: false });
          })}
        >
          <h2 className="font-bold text-[#0f172a]">{editingSlide ? "Edit Slide" : "New Slide"}</h2>
          <input className="rounded border p-2" placeholder="Slide Title" {...slideForm.register("title")} />
          <div className="rounded border p-2">
            <label className="mb-2 block text-xs font-semibold text-slate-600">Featured Image File</label>
            <input
              type="file"
              accept="image/*"
              className="block w-full text-xs"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  setSelectedSlideImage(typeof reader.result === "string" ? reader.result : null);
                };
                reader.readAsDataURL(file);
              }}
            />
            <p className="mt-1 text-[11px] text-slate-500">Choose image from your device instead of pasting URL.</p>
          </div>
          {selectedSlideImage && (
            <img src={selectedSlideImage} alt="Slide preview" className="h-28 w-full rounded border object-cover" />
          )}
          <input className="rounded border p-2" placeholder="Category" {...slideForm.register("category")} />
          <textarea className="rounded border p-2" placeholder="Summary" {...slideForm.register("summary")} />
          <textarea className="rounded border p-2" rows={4} placeholder="Body/Content" {...slideForm.register("content")} />
          <label className="flex items-center gap-2 rounded border p-2"><input type="checkbox" {...slideForm.register("featured")} /> Featured Slide</label>
          <button type="submit" className="rounded bg-[#1f5fab] px-4 py-2 text-sm font-bold text-white">{editingSlide ? "Update Slide" : "Create Slide"}</button>
        </form>
      </div>
    </AdminLayout>
  );
}

function App() {
  useEffect(() => {
    runLocalHeroSlidesToNewsMigration();
  }, []);

  return (
    <>
      <ToastViewport />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:slug" element={<NewsDetailPage />} />
        <Route path="/players" element={<PlayersPage />} />
        <Route path="/players/:slug" element={<PlayerDetailPage />} />
        <Route path="/register" element={<PlayerRegistrationPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/board-members" element={<BoardMembersPage />} />
        <Route path="/president-message" element={<PresidentMessagePage />} />
        <Route path="/gallery" element={<GalleryPage />} />
        <Route path="/gallery/:slug" element={<GalleryDetailPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:slug" element={<EventDetailPage />} />
        <Route path="/fixtures" element={<FixturesPage />} />
        <Route path="/fixtures/:id" element={<FixtureDetailPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/standings" element={<LeagueStandingsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/news" element={<ProtectedRoute><AdminNewsPage /></ProtectedRoute>} />
        <Route path="/admin/players" element={<ProtectedRoute><AdminPlayersPage /></ProtectedRoute>} />
        <Route path="/admin/teams" element={<ProtectedRoute><AdminTeamsPage /></ProtectedRoute>} />
        <Route path="/admin/fixtures" element={<ProtectedRoute><AdminFixturesPage /></ProtectedRoute>} />
        <Route path="/admin/events" element={<ProtectedRoute><AdminEventsPage /></ProtectedRoute>} />
        <Route path="/admin/board-members" element={<ProtectedRoute><AdminBoardMembersPage /></ProtectedRoute>} />
        <Route path="/admin/sponsors" element={<ProtectedRoute><AdminSponsorsPage /></ProtectedRoute>} />
        <Route path="/admin/gallery" element={<ProtectedRoute><AdminGalleryPage /></ProtectedRoute>} />
        <Route path="/admin/president-message" element={<ProtectedRoute><AdminPresidentPage /></ProtectedRoute>} />
        <Route path="/admin/homepage-cms" element={<ProtectedRoute><AdminHomepageCmsPage /></ProtectedRoute>} />
        <Route path="/admin/footer" element={<ProtectedRoute><AdminFooterPage /></ProtectedRoute>} />
        <Route path="/admin/social-media" element={<ProtectedRoute><AdminSocialMediaPage /></ProtectedRoute>} />
        <Route path="/admin/seo" element={<ProtectedRoute><AdminSeoPage /></ProtectedRoute>} />
        <Route path="/admin/settings" element={<ProtectedRoute><AdminSettingsPage /></ProtectedRoute>} />
        <Route path="/admin/account" element={<ProtectedRoute><AdminAccountPage /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
