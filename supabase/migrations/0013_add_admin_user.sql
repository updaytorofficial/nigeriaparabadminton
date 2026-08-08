-- Default admin for Nigeria Parabadminton Federation
-- Email: admin@nigeriaparabadminton.com
-- Password: Naijaadminparabadminton_2026!!!@$
-- Safe to re-run: creates auth user if missing, then ensures admins row.

do $$
declare
  v_email text := 'admin@nigeriaparabadminton.com';
  v_password text := 'Naijaadminparabadminton_2026!!!@$';
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = lower(v_email)
  limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      recovery_token,
      email_change_token_new,
      email_change,
      is_super_admin
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      crypt(v_password, gen_salt('bf')),
      now(),
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', 'Site Admin', 'is_admin', 'true'),
      now(),
      now(),
      '',
      '',
      '',
      '',
      false
    );

    insert into auth.identities (
      id,
      user_id,
      identity_data,
      provider,
      provider_id,
      last_sign_in_at,
      created_at,
      updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      jsonb_build_object('sub', v_user_id::text, 'email', v_email, 'email_verified', true),
      'email',
      v_user_id::text,
      now(),
      now(),
      now()
    );
  else
    -- Keep password in sync when re-running this seed on an existing user.
    update auth.users
    set
      encrypted_password = crypt(v_password, gen_salt('bf')),
      email_confirmed_at = coalesce(email_confirmed_at, now()),
      updated_at = now()
    where id = v_user_id;
  end if;

  insert into public.admins (id, slug, full_name, status, featured)
  values (
    v_user_id,
    'admin-nigeria-parabadminton',
    'Site Admin',
    'published',
    false
  )
  on conflict (id) do update set
    slug = excluded.slug,
    full_name = excluded.full_name,
    status = excluded.status,
    updated_at = now();
end $$;
