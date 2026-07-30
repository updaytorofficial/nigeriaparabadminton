-- Site-wide SEO metadata managed from Admin → SEO
alter table if exists settings
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists seo_keywords text,
  add column if not exists seo_og_image_url text,
  add column if not exists seo_canonical_url text,
  add column if not exists seo_robots text;
