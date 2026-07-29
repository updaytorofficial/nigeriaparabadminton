-- Fix coach registration RLS: create profile + club claim via auth trigger
-- (signUp often has no session yet, so client inserts fail RLS)

create or replace function public.handle_new_coach_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_club_id uuid;
  v_taken boolean;
begin
  if coalesce(new.raw_user_meta_data->>'is_coach', 'false') <> 'true' then
    return new;
  end if;

  insert into public.coach_profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Coach'),
    lower(coalesce(new.email, '')),
    nullif(trim(coalesce(new.raw_user_meta_data->>'phone', '')), '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    phone = excluded.phone,
    updated_at = now();

  begin
    v_club_id := nullif(trim(coalesce(new.raw_user_meta_data->>'club_id', '')), '')::uuid;
  exception when others then
    v_club_id := null;
  end;

  if v_club_id is null then
    raise exception 'Club selection is required for coach registration.';
  end if;

  select exists (
    select 1 from public.league_registrations where club_id = v_club_id
  ) into v_taken;

  if v_taken then
    raise exception 'This club has already been registered by another coach.';
  end if;

  insert into public.league_registrations (coach_id, club_id, league_season, status)
  values (
    new.id,
    v_club_id,
    'Ardova Handball Premier League 2026',
    'active'
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_coach on auth.users;
create trigger on_auth_user_created_coach
  after insert on auth.users
  for each row
  execute function public.handle_new_coach_user();

-- Allow authenticated coaches to finish registration if profile is missing
create or replace function public.complete_coach_registration(
  p_full_name text,
  p_phone text,
  p_club_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_registration_id uuid;
  v_taken boolean;
begin
  if v_user_id is null then
    raise exception 'You must be signed in to complete coach registration.';
  end if;

  if p_club_id is null then
    raise exception 'Club selection is required.';
  end if;

  select email into v_email from auth.users where id = v_user_id;

  insert into public.coach_profiles (id, full_name, email, phone)
  values (
    v_user_id,
    coalesce(nullif(trim(p_full_name), ''), 'Coach'),
    lower(coalesce(v_email, '')),
    nullif(trim(coalesce(p_phone, '')), '')
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    updated_at = now();

  select id into v_registration_id
  from public.league_registrations
  where coach_id = v_user_id
  limit 1;

  if v_registration_id is not null then
    return v_registration_id;
  end if;

  select exists (
    select 1 from public.league_registrations where club_id = p_club_id
  ) into v_taken;

  if v_taken then
    raise exception 'This club has already been registered by another coach.';
  end if;

  insert into public.league_registrations (coach_id, club_id, league_season, status)
  values (v_user_id, p_club_id, 'Ardova Handball Premier League 2026', 'active')
  returning id into v_registration_id;

  return v_registration_id;
end;
$$;

grant execute on function public.complete_coach_registration(text, text, uuid) to authenticated;
grant execute on function public.complete_coach_registration(text, text, uuid) to anon;
