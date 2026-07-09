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
