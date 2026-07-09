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
