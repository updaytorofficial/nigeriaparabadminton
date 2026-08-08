# Nigeria Parabadminton Federation

Federation website + admin CMS foundation using:

- React + Vite + TypeScript
- Tailwind CSS
- React Router, React Query, React Hook Form
- Swiper.js + Helmet
- Supabase (Auth, Postgres, Storage, Realtime)
- Netlify deployment

## Quick Start

1. Install dependencies:
   - `npm install`
2. Environment is already configured in `.env.local` (see `.env.example`).
3. Run app:
   - `npm run dev`

## Supabase Setup

App credentials in `.env.local` / `.env.example`:

- Project ref: `nnyzfpugxjhafbquhfmk`
- URL: `https://nnyzfpugxjhafbquhfmk.supabase.co`

Apply SQL from `supabase/migrations/` (or the consolidated `supabase/setup_real_project.sql`) in the Supabase SQL Editor for that project.

Default admin (after running the admin seed migration):

- Email: `admin@nigeriaparabadminton.com`
- Password: `Naijaadminparabadminton_2026!!!@$`

Sign in at `/admin/login`. Change the password anytime from **Admin → Account**.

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
