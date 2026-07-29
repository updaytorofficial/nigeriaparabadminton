-- Grant admin access to Supabase Auth user admin@handballnigeria.info
insert into public.admins (id, slug, full_name, status, featured)
values (
  'c0e13b36-2897-45fd-ac69-0327a871a796',
  'admin-handball-nigeria',
  'Handball Nigeria Admin',
  'published',
  false
)
on conflict (id) do update set
  slug = excluded.slug,
  full_name = excluded.full_name,
  status = excluded.status,
  updated_at = now();
