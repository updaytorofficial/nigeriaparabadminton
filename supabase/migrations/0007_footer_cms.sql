alter table if exists settings
  add column if not exists footer_about_text text,
  add column if not exists footer_quick_links text;
