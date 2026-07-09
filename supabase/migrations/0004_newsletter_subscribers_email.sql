alter table if exists newsletter_subscribers
  add column if not exists email text;

create unique index if not exists newsletter_subscribers_email_unique_idx
  on newsletter_subscribers (email);
