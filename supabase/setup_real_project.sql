-- Nigeria Parabadminton Federation — full backend setup
-- Run once in Supabase SQL Editor for project nnyzfpugxjhafbquhfmk
-- Idempotent where possible (IF NOT EXISTS / ON CONFLICT).


-- ============================================================
-- 0001_initial_schema.sql
-- ============================================================
create extension if not exists "uuid-ossp";

create table if not exists roles (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  name text not null unique
);

create table if not exists admins (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  role_id uuid references roles(id),
  full_name text
);

create table if not exists news (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'draft',
  slug text unique not null,
  featured boolean not null default false,
  title text not null,
  summary text not null,
  content text not null,
  category text not null,
  featured_image_url text,
  author text not null default 'HFN Media',
  published_at timestamptz
);

create table if not exists president_messages (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default true,
  president_name text not null,
  position text not null,
  photo_url text,
  message text not null,
  signature_url text,
  button_text text not null default 'Read More',
  button_link text not null default '#'
);

create table if not exists players (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  full_name text not null,
  nickname text,
  jersey_number int,
  position text not null,
  club text not null,
  state text not null,
  nationality text not null,
  date_of_birth date,
  biography text,
  profile_photo_url text
);

create table if not exists teams (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  logo_url text,
  name text not null unique,
  coach text,
  assistant_coach text,
  team_manager text,
  captain text,
  description text,
  stadium text,
  state text
);

create table if not exists fixtures (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  competition text not null,
  match_day text,
  kickoff_at timestamptz not null,
  venue text not null,
  home_team_id uuid not null references teams(id),
  away_team_id uuid not null references teams(id),
  referee text,
  match_status text not null default 'upcoming' check (match_status in ('upcoming','live','finished','postponed','cancelled')),
  home_score int not null default 0,
  away_score int not null default 0
);

create table if not exists settings (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default true,
  website_name text not null default 'Handball Federation',
  logo_url text,
  favicon_url text,
  primary_color text default '#0B1F3A',
  secondary_color text default '#FF7A00',
  email text,
  phone text,
  address text,
  footer_text text
);

alter publication supabase_realtime add table fixtures;

alter table admins enable row level security;
alter table news enable row level security;
alter table president_messages enable row level security;
alter table players enable row level security;
alter table teams enable row level security;
alter table fixtures enable row level security;
alter table settings enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists(select 1 from admins where id = auth.uid());
$$;

create policy "Public can read published news" on news
for select using (status = 'published');
create policy "Admins full access news" on news
for all using (is_admin()) with check (is_admin());

create policy "Public can read players" on players
for select using (status = 'published');
create policy "Admins full access players" on players
for all using (is_admin()) with check (is_admin());

create policy "Public can read teams" on teams
for select using (status = 'published');
create policy "Admins full access teams" on teams
for all using (is_admin()) with check (is_admin());

create policy "Public can read fixtures" on fixtures
for select using (status = 'published');
create policy "Admins full access fixtures" on fixtures
for all using (is_admin()) with check (is_admin());

create policy "Public can read president message" on president_messages
for select using (status = 'published');
create policy "Admins full access president message" on president_messages
for all using (is_admin()) with check (is_admin());

create policy "Public can read settings" on settings
for select using (status = 'published');
create policy "Admins full access settings" on settings
for all using (is_admin()) with check (is_admin());

create policy "Admins read admins table" on admins
for select using (is_admin());


-- ============================================================
-- 0002_extended_modules.sql
-- ============================================================
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  full_name text,
  avatar_url text
);

create table if not exists permissions (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  name text unique not null
);

create table if not exists categories (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid,
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  name text not null unique
);

create table if not exists hero_slides (like news including all);
create table if not exists scores (like fixtures including all);
create table if not exists league_tables (like fixtures including all);
create table if not exists galleries (like news including all);
create table if not exists gallery_images (like news including all);
create table if not exists videos (like news including all);
create table if not exists events (like news including all);
create table if not exists downloads (like news including all);
create table if not exists sponsors (like news including all);
create table if not exists partners (like news including all);
create table if not exists homepage_sections (like news including all);
create table if not exists newsletter_subscribers (like news including all);
create table if not exists contact_messages (like news including all);
create table if not exists audit_logs (like news including all);


-- ============================================================
-- 0003_homepage_cms.sql
-- ============================================================
alter table if exists settings
  add column if not exists announcement_text text,
  add column if not exists facebook_url text,
  add column if not exists twitter_url text,
  add column if not exists instagram_url text,
  add column if not exists youtube_url text,
  add column if not exists homepage_layout text;

alter table if exists hero_slides enable row level security;

drop policy if exists "Public can read published hero slides" on hero_slides;
create policy "Public can read published hero slides" on hero_slides
for select using (status = 'published');

drop policy if exists "Admins full access hero slides" on hero_slides;
create policy "Admins full access hero slides" on hero_slides
for all using (is_admin()) with check (is_admin());


-- ============================================================
-- 0004_newsletter_subscribers_email.sql
-- ============================================================
alter table if exists newsletter_subscribers
  add column if not exists email text;

create unique index if not exists newsletter_subscribers_email_unique_idx
  on newsletter_subscribers (email);


-- ============================================================
-- 0005_board_members.sql
-- ============================================================
create table if not exists board_members (
  id uuid primary key default uuid_generate_v4(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references admins(id),
  status text not null default 'published',
  slug text unique not null,
  featured boolean not null default false,
  full_name text not null,
  position text not null,
  bio text,
  photo_url text,
  sort_order int not null default 0
);

alter table if exists board_members enable row level security;

drop policy if exists "Public can read board members" on board_members;
create policy "Public can read board members" on board_members
for select using (status = 'published');

drop policy if exists "Admins full access board members" on board_members;
create policy "Admins full access board members" on board_members
for all using (is_admin()) with check (is_admin());


-- ============================================================
-- 0006_sponsors_rls.sql
-- ============================================================
alter table if exists sponsors enable row level security;

drop policy if exists "Public can read published sponsors" on sponsors;
create policy "Public can read published sponsors" on sponsors
for select using (status = 'published');

drop policy if exists "Admins full access sponsors" on sponsors;
create policy "Admins full access sponsors" on sponsors
for all using (is_admin()) with check (is_admin());


-- ============================================================
-- 0007_footer_cms.sql
-- ============================================================
alter table if exists settings
  add column if not exists footer_about_text text,
  add column if not exists footer_quick_links text;


-- ============================================================
-- 0008_social_media_linkedin.sql
-- ============================================================
alter table if exists settings
  add column if not exists linkedin_url text;


-- ============================================================
-- 0009_galleries_rls.sql
-- ============================================================
alter table if exists galleries enable row level security;

drop policy if exists "Public can read published galleries" on galleries;
create policy "Public can read published galleries" on galleries
for select using (status = 'published');

drop policy if exists "Admins full access galleries" on galleries;
create policy "Admins full access galleries" on galleries
for all using (is_admin()) with check (is_admin());


-- ============================================================
-- 0010_events_cms.sql
-- ============================================================
alter table if exists events
  add column if not exists venue text,
  add column if not exists organizer text,
  add column if not exists registration_url text,
  add column if not exists event_end_at timestamptz;

alter table if exists events enable row level security;

drop policy if exists "Public can read published events" on events;
create policy "Public can read published events" on events
for select using (status = 'published');

drop policy if exists "Admins full access events" on events;
create policy "Admins full access events" on events
for all using (is_admin()) with check (is_admin());


-- ============================================================
-- 0011_newsletter_subscribers_rls.sql
-- ============================================================
alter table if exists newsletter_subscribers enable row level security;

drop policy if exists "Anyone can subscribe to newsletter" on newsletter_subscribers;
create policy "Anyone can subscribe to newsletter" on newsletter_subscribers
for insert
with check (
  email is not null
  and length(trim(email)) > 0
  and status = 'published'
);

drop policy if exists "Admins full access newsletter subscribers" on newsletter_subscribers;
create policy "Admins full access newsletter subscribers" on newsletter_subscribers
for all using (is_admin()) with check (is_admin());


-- ============================================================
-- 0012_league_registration.sql
-- ============================================================
-- Ardova Handball Premier League 2026 registration

create table if not exists league_clubs (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  gender text not null check (gender in ('male', 'female')),
  league_season text not null default 'Ardova Handball Premier League 2026',
  created_at timestamptz not null default now(),
  unique (name, gender, league_season)
);

create table if not exists coach_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists league_registrations (
  id uuid primary key default uuid_generate_v4(),
  coach_id uuid not null unique references coach_profiles(id) on delete cascade,
  club_id uuid not null unique references league_clubs(id),
  team_logo_url text,
  league_season text not null default 'Ardova Handball Premier League 2026',
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists league_roster_players (
  id uuid primary key default uuid_generate_v4(),
  registration_id uuid not null references league_registrations(id) on delete cascade,
  full_name text not null,
  date_of_birth date,
  sex text,
  position text,
  former_club text,
  present_club text,
  height text,
  weight text,
  jersey_number text,
  profile_photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists league_roster_officials (
  id uuid primary key default uuid_generate_v4(),
  registration_id uuid not null references league_registrations(id) on delete cascade,
  full_name text not null,
  position text,
  gender text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into league_clubs (name, gender) values
  ('Abia', 'male'),
  ('Air Force', 'male'),
  ('Benue Buffaloes', 'male'),
  ('COAS Shooters', 'male'),
  ('Correction Boys', 'male'),
  ('De Defenders', 'male'),
  ('Kano Pillars', 'male'),
  ('Niger United', 'male'),
  ('Osun United', 'male'),
  ('Safety Shooters', 'male'),
  ('Rima Strikers', 'male'),
  ('Tojemarine Academy', 'male'),
  ('Defender Babes', 'female'),
  ('Ekiti Queens', 'female'),
  ('Funad Academy', 'female'),
  ('Imo Grasshoppers', 'female'),
  ('Omo-Ogiefo Academy', 'female'),
  ('Peacocks of Jos', 'female'),
  ('Rivers Queens', 'female'),
  ('Safety Babes', 'female'),
  ('Rima Queens', 'female'),
  ('Soof HC Benin City', 'female')
on conflict (name, gender, league_season) do nothing;

create or replace function public.is_coach()
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists(select 1 from coach_profiles where id = auth.uid());
$$;

alter table league_clubs enable row level security;
alter table coach_profiles enable row level security;
alter table league_registrations enable row level security;
alter table league_roster_players enable row level security;
alter table league_roster_officials enable row level security;

drop policy if exists "Public can read league clubs" on league_clubs;
create policy "Public can read league clubs" on league_clubs for select using (true);
drop policy if exists "Admins manage league clubs" on league_clubs;
create policy "Admins manage league clubs" on league_clubs for all using (is_admin()) with check (is_admin());

drop policy if exists "Coaches read own profile" on coach_profiles;
create policy "Coaches read own profile" on coach_profiles for select using (id = auth.uid() or is_admin());
drop policy if exists "Users create own coach profile" on coach_profiles;
create policy "Users create own coach profile" on coach_profiles for insert with check (id = auth.uid());
drop policy if exists "Coaches update own profile" on coach_profiles;
create policy "Coaches update own profile" on coach_profiles for update using (id = auth.uid() or is_admin());

drop policy if exists "Public can read registrations for availability" on league_registrations;
create policy "Public can read registrations for availability" on league_registrations for select using (true);
drop policy if exists "Coaches insert own registration" on league_registrations;
create policy "Coaches insert own registration" on league_registrations for insert with check (coach_id = auth.uid());
drop policy if exists "Coaches update own registration" on league_registrations;
create policy "Coaches update own registration" on league_registrations for update using (coach_id = auth.uid() or is_admin());
drop policy if exists "Admins delete registrations" on league_registrations;
create policy "Admins delete registrations" on league_registrations for delete using (is_admin());

drop policy if exists "Coaches manage own roster players" on league_roster_players;
create policy "Coaches manage own roster players" on league_roster_players
for all using (
  exists (
    select 1 from league_registrations r
    where r.id = registration_id and (r.coach_id = auth.uid() or is_admin())
  )
) with check (
  exists (
    select 1 from league_registrations r
    where r.id = registration_id and (r.coach_id = auth.uid() or is_admin())
  )
);

drop policy if exists "Coaches manage own roster officials" on league_roster_officials;
create policy "Coaches manage own roster officials" on league_roster_officials
for all using (
  exists (
    select 1 from league_registrations r
    where r.id = registration_id and (r.coach_id = auth.uid() or is_admin())
  )
) with check (
  exists (
    select 1 from league_registrations r
    where r.id = registration_id and (r.coach_id = auth.uid() or is_admin())
  )
);


-- ============================================================
-- 0013_add_admin_user.sql
-- ============================================================
-- Default admin for Nigeria Parabadminton Federation
-- Email: admin@nigeriaparabadminton.com
-- Password: Naijaadminparabadminton_2026!!!@$
-- Safe to re-run: creates auth user if missing, then ensures admins row.

do $$
declare
  v_email text := 'admin@nigeriaparabadminton.com';
  v_password text := 'Naijaadminparabadminton_2026!!!@$';
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower(v_email)
  limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      is_super_admin
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf')),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', 'Site Admin', 'is_admin', 'true'),
      now(),
      now(),
      '',
      '',
      '',
      '',
      false
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    );
  else
    -- Keep password in sync when re-running this seed on an existing user.
    update auth.users
    set
      encrypted_password = crypt(v_password, gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      updated_at = now()
    where id = v_user_id;
  end if;

  insert into public.admins (id, slug, full_name, status, featured)
  values (
    v_user_id,
    'admin-nigeria-parabadminton',
    'Site Admin',
    'published',
    false
  )
  on conflict (id) do update set
    slug = excluded.slug,
    full_name = excluded.full_name,
    status = excluded.status,
    updated_at = now();
end $$;


-- ============================================================
-- 0014_seed_female_league_clubs.sql
-- ============================================================
-- Ensure all Ardova 2026 clubs exist (especially female teams)
insert into league_clubs (name, gender) values
  ('Abia', 'male'),
  ('Air Force', 'male'),
  ('Benue Buffaloes', 'male'),
  ('COAS Shooters', 'male'),
  ('Correction Boys', 'male'),
  ('De Defenders', 'male'),
  ('Kano Pillars', 'male'),
  ('Niger United', 'male'),
  ('Osun United', 'male'),
  ('Safety Shooters', 'male'),
  ('Rima Strikers', 'male'),
  ('Tojemarine Academy', 'male'),
  ('Defender Babes', 'female'),
  ('Ekiti Queens', 'female'),
  ('Funad Academy', 'female'),
  ('Imo Grasshoppers', 'female'),
  ('Omo-Ogiefo Academy', 'female'),
  ('Peacocks of Jos', 'female'),
  ('Rivers Queens', 'female'),
  ('Safety Babes', 'female'),
  ('Rima Queens', 'female'),
  ('Soof HC Benin City', 'female')
on conflict (name, gender, league_season) do nothing;


-- ============================================================
-- 0015_coach_signup_rls_fix.sql
-- ============================================================
-- Fix coach registration RLS: create profile + club claim via auth trigger
-- (signUp often has no session yet, so client inserts fail RLS)

create or replace function public.handle_new_coach_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club_id uuid;
  v_taken boolean;
begin
  if coalesce(new.raw_user_meta_data->>'is_coach', 'false') <> 'true' then
    return new;
  end if;

  insert into public.coach_profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Coach'),
    lower(coalesce(new.email, '')),
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone,
    updated_at = now();

  begin
    v_club_id := nullif(trim(coalesce(new.raw_user_meta_data->>'club_id', '')), '')::uuid;
  exception when others then
    v_club_id := null;
  end;

  if v_club_id is null then
    raise exception 'Club selection is required for coach registration.';
  end if;

  select exists (
    select 1 from public.league_registrations where club_id = v_club_id
  ) into v_taken;

  if v_taken then
    raise exception 'This club has already been registered by another coach.';
  end if;

  insert into public.league_registrations (coach_id, club_id, league_season, status)
  values (
    new.id,
    v_club_id,
    'Ardova Handball Premier League 2026',
    'active'
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_coach on auth.users;
create trigger on_auth_user_created_coach
  after insert on auth.users
  for each row
  execute function public.handle_new_coach_user();

-- Allow authenticated coaches to finish registration if profile is missing
create or replace function public.complete_coach_registration(
  p_full_name text,
  p_phone text,
  p_club_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_registration_id uuid;
  v_taken boolean;
begin
  if v_user_id is null then
    raise exception 'You must be signed in to complete coach registration.';
  end if;

  if p_club_id is null then
    raise exception 'Club selection is required.';
  end if;

  select email into v_email from auth.users where id = v_user_id;

  insert into public.coach_profiles (id, full_name, email, phone)
  values (
    v_user_id,
    coalesce(nullif(trim(p_full_name), ''), 'Coach'),
    lower(coalesce(v_email, '')),
    nullif(trim(coalesce(p_phone, '')), '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    updated_at = now();

  select id into v_registration_id
  from public.league_registrations
  where coach_id = v_user_id
  limit 1;

  if v_registration_id is not null then
    return v_registration_id;
  end if;

  select exists (
    select 1 from public.league_registrations where club_id = p_club_id
  ) into v_taken;

  if v_taken then
    raise exception 'This club has already been registered by another coach.';
  end if;

  insert into public.league_registrations (coach_id, club_id, league_season, status)
  values (v_user_id, p_club_id, 'Ardova Handball Premier League 2026', 'active')
  returning id into v_registration_id;

  return v_registration_id;
end;
$$;

grant execute on function public.complete_coach_registration(text, text, uuid) to authenticated;
grant execute on function public.complete_coach_registration(text, text, uuid) to anon;


-- ============================================================
-- 0016_auto_confirm_coach_emails.sql
-- ============================================================
-- Allow coaches to log in without email confirmation

-- Auto-confirm new coach signups (metadata is_coach = true)
create or replace function public.auto_confirm_coach_user()
returns trigger
language plpgsql
security definer
set search_path = auth, public
as $$
begin
  if coalesce(new.raw_user_meta_data->>'is_coach', 'false') = 'true' then
    new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists auto_confirm_coach_before_insert on auth.users;
create trigger auto_confirm_coach_before_insert
  before insert on auth.users
  for each row
  execute function public.auto_confirm_coach_user();

-- Confirm any existing unconfirmed coach / league users so they can sign in now
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now())
where email_confirmed_at is null
  and (
    coalesce(raw_user_meta_data->>'is_coach', 'false') = 'true'
    or id in (select id from public.coach_profiles)
    or lower(email) = lower('ugbedeahmed@gmail.com')
  );


-- ============================================================
-- 0017_dedupe_settings.sql
-- ============================================================
-- Keep a single settings row to avoid PostgREST .single() failures
-- (JSON object requested, multiple or no rows returned)

with ranked as (
  select id,
         row_number() over (order by updated_at desc nulls last, created_at desc nulls last) as rn
  from public.settings
)
delete from public.settings
where id in (select id from ranked where rn > 1);

-- Ensure at least one settings row exists for the CMS
insert into public.settings (slug, website_name, status, featured)
select 'website-settings', 'Handball Federation Of Nigeria', 'published', true
where not exists (select 1 from public.settings);


-- ============================================================
-- 0018_seo_settings.sql
-- ============================================================
-- Site-wide SEO metadata managed from Admin â†’ SEO
alter table if exists settings
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists seo_keywords text,
  add column if not exists seo_og_image_url text,
  add column if not exists seo_canonical_url text,
  add column if not exists seo_robots text;


-- ============================================================
-- Storage buckets + media policies
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('logos', 'logos', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
  ('news', 'news', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif']),
  ('players', 'players', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']),
  ('teams', 'teams', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
  ('gallery', 'gallery', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif']),
  ('documents', 'documents', true, 20971520, array['application/pdf','image/jpeg','image/png']),
  ('videos', 'videos', true, 104857600, array['video/mp4','video/webm']),
  ('sponsors', 'sponsors', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
  ('partners', 'partners', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']),
  ('events', 'events', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read media buckets" on storage.objects;
create policy "Public read media buckets" on storage.objects
for select using (
  bucket_id in ('logos','news','players','teams','gallery','documents','videos','sponsors','partners','events')
);

drop policy if exists "Admins upload media" on storage.objects;
create policy "Admins upload media" on storage.objects
for insert with check (
  bucket_id in ('logos','news','players','teams','gallery','documents','videos','sponsors','partners','events')
  and public.is_admin()
);

drop policy if exists "Admins update media" on storage.objects;
create policy "Admins update media" on storage.objects
for update using (
  bucket_id in ('logos','news','players','teams','gallery','documents','videos','sponsors','partners','events')
  and public.is_admin()
);

drop policy if exists "Admins delete media" on storage.objects;
create policy "Admins delete media" on storage.objects
for delete using (
  bucket_id in ('logos','news','players','teams','gallery','documents','videos','sponsors','partners','events')
  and public.is_admin()
);

drop policy if exists "Coaches upload team logos" on storage.objects;
create policy "Coaches upload team logos" on storage.objects
for insert with check (
  bucket_id in ('logos','teams','players')
  and public.is_coach()
);

drop policy if exists "Coaches update team media" on storage.objects;
create policy "Coaches update team media" on storage.objects
for update using (
  bucket_id in ('logos','teams','players')
  and public.is_coach()
);

-- Branding defaults
update public.settings
set
  website_name = 'Nigeria Parabadminton Federation',
  logo_url = '/npbf-logo.png',
  favicon_url = '/npbf-logo.png',
  footer_about_text = 'The Nigeria Parabadminton Federation is dedicated to promoting para badminton at all levels across the country.',
  announcement_text = 'Welcome to the official website of the Nigeria Parabadminton Federation.',
  seo_title = 'Nigeria Parabadminton Federation',
  seo_description = 'Official website of the Nigeria Parabadminton Federation — news, fixtures, teams, players, and national para badminton updates.',
  seo_keywords = 'nigeria para badminton, nigeria parabadminton federation, NPBF, para badminton fixtures, para badminton news',
  updated_at = now()
where slug = 'website-settings'
   or id = (select id from public.settings order by updated_at desc nulls last limit 1);


-- ============================================================
-- 0019_para_badminton_players.sql
-- ============================================================

-- Para badminton player profile fields for national player management

alter table public.players
  alter column position drop not null,
  alter column club drop not null;

alter table public.players
  add column if not exists sport_class text,
  add column if not exists dominant_hand text,
  add column if not exists year_started int,
  add column if not exists events text,
  add column if not exists doubles_partner text,
  add column if not exists national_team_status text,
  add column if not exists national_ranking text,
  add column if not exists international_ranking text,
  add column if not exists matches_played int default 0,
  add column if not exists matches_won int default 0,
  add column if not exists matches_lost int default 0,
  add column if not exists win_percentage numeric(5,2),
  add column if not exists singles_record text,
  add column if not exists doubles_record text,
  add column if not exists ranking_points numeric(10,2) default 0,
  add column if not exists achievements text,
  add column if not exists gold_medals int default 0,
  add column if not exists silver_medals int default 0,
  add column if not exists bronze_medals int default 0,
  add column if not exists major_championships text,
  add column if not exists best_national_ranking text,
  add column if not exists best_international_ranking text,
  add column if not exists notable_achievements text;

-- Backfill sport_class from legacy position when empty
update public.players
set sport_class = position
where sport_class is null
  and position is not null
  and position <> '';

comment on column public.players.sport_class is 'Para badminton sport class: WH1, WH2, SL3, SL4, SU5, SH6';
comment on column public.players.events is 'Comma-separated events: Singles, Doubles, Mixed Doubles';

-- 0020_player_registration.sql
alter table public.players
  add column if not exists contact_email text,
  add column if not exists contact_phone text;

comment on column public.players.contact_email is 'Contact email from self-registration or admin entry';
comment on column public.players.contact_phone is 'Contact phone from self-registration or admin entry';

drop policy if exists "Anyone can submit draft player registration" on public.players;
create policy "Anyone can submit draft player registration"
on public.players
for insert
with check (
  status = 'draft'
  and featured = false
  and full_name is not null
  and length(btrim(full_name)) >= 2
  and state is not null
  and length(btrim(state)) >= 2
  and (
    (sport_class is not null and length(btrim(sport_class)) > 0)
    or (position is not null and length(btrim(position)) > 0)
  )
);
