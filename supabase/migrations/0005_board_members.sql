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
