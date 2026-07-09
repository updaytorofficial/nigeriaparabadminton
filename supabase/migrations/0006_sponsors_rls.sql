alter table if exists sponsors enable row level security;

drop policy if exists "Public can read published sponsors" on sponsors;
create policy "Public can read published sponsors" on sponsors
for select using (status = 'published');

drop policy if exists "Admins full access sponsors" on sponsors;
create policy "Admins full access sponsors" on sponsors
for all using (is_admin()) with check (is_admin());
