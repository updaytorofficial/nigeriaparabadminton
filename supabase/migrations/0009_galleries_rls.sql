alter table if exists galleries enable row level security;

drop policy if exists "Public can read published galleries" on galleries;
create policy "Public can read published galleries" on galleries
for select using (status = 'published');

drop policy if exists "Admins full access galleries" on galleries;
create policy "Admins full access galleries" on galleries
for all using (is_admin()) with check (is_admin());
