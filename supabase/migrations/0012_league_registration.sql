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
