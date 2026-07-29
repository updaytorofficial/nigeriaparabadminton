-- Keep a single settings row to avoid PostgREST .single() failures
-- (JSON object requested, multiple or no rows returned)

with ranked as (
  select id,
         row_number() over (order by updated_at desc nulls last, created_at desc nulls last) as rn
  from public.settings
)
delete from public.settings
where id in (select id from ranked where rn > 1);

-- Ensure at least one settings row exists for the CMS
insert into public.settings (slug, website_name, status, featured)
select 'website-settings', 'Handball Federation Of Nigeria', 'published', true
where not exists (select 1 from public.settings);
