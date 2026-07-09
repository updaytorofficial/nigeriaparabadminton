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
