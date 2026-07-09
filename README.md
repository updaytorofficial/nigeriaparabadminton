# Handball Federation Management System

Production-ready foundation for a federation website + admin CMS using:

- React + Vite + TypeScript
- Tailwind CSS
- React Router, React Query, React Hook Form
- Swiper.js + Helmet
- Supabase (Auth, Postgres, Storage, Realtime)
- Netlify deployment

## Quick Start

1. Install dependencies:
   - `npm install`
2. Create environment file:
   - copy `.env.example` to `.env`
3. Run app:
   - `npm run dev`

## Supabase Setup

1. Create a Supabase project.
2. Run SQL migrations from:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_extended_modules.sql`
3. Create storage buckets:
   - `logos`, `news`, `players`, `teams`, `gallery`, `documents`, `videos`, `sponsors`, `partners`, `events`
4. Add your first admin:
   - Create auth user in Supabase Auth
   - Insert same user id into `admins` table
5. Enable realtime for `fixtures` table (migration includes publication).

## Current Implemented Modules

- Public pages: homepage slider, latest news, president message, players, teams, fixtures, results
- Dynamic routes: `/news/:slug`, `/players/:slug`, `/fixtures/:id`
- Admin auth guard: `/admin/login` and protected `/admin`
- Supabase data services with local fallback when env vars are absent
- SQL schema with RLS for admin/public access pattern

## Deployment (Netlify)

- `netlify.toml` includes SPA redirects.
- Set env vars in Netlify:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Build command: `npm run build`
- Publish directory: `dist`

## Next Expansion (Already Structured)

The architecture is prepared to extend remaining modules quickly:

- Tournaments, sponsors/partners, downloads, events, gallery/video, league table, newsletter, contact, search, audit logs, homepage builder, backup, analytics, notifications, and role/permission UI.
