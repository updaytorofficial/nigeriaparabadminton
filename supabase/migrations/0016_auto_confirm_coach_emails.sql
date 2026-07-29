-- Allow coaches to log in without email confirmation

-- Auto-confirm new coach signups (metadata is_coach = true)
create or replace function public.auto_confirm_coach_user()
returns trigger
language plpgsql
security definer
set search_path = auth, public
as $$
begin
  if coalesce(new.raw_user_meta_data->>'is_coach', 'false') = 'true' then
    new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists auto_confirm_coach_before_insert on auth.users;
create trigger auto_confirm_coach_before_insert
  before insert on auth.users
  for each row
  execute function public.auto_confirm_coach_user();

-- Confirm any existing unconfirmed coach / league users so they can sign in now
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now())
where email_confirmed_at is null
  and (
    coalesce(raw_user_meta_data->>'is_coach', 'false') = 'true'
    or id in (select id from public.coach_profiles)
    or lower(email) = lower('ugbedeahmed@gmail.com')
  );
