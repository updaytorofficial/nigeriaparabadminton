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
