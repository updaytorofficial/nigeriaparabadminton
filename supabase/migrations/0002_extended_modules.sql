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
